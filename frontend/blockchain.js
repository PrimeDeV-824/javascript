import { CosmWasmClient } from "@cosmjs/cosmwasm";
import { Network } from "@injectivelabs/networks";
import { MsgExecuteContract } from "@injectivelabs/sdk-ts";
import { MsgBroadcaster } from "@injectivelabs/wallet-ts";

import { CONTRACT_ADDRESS, GAS, NETWORK, TODO_PAGE_LIMIT } from "./config.js";
import {
  getWalletAddress,
  getWalletStrategy,
  isWalletConnected,
} from "./wallet.js";

let queryClientPromise = null;
let broadcaster = null;

function createBroadcasterWalletStrategy() {
  const strategy = getWalletStrategy();
  const keplrStrategy = strategy.getStrategy();

  return {
    wallet: strategy.getWallet(),
    getWallet: () => strategy.getWallet(),
    getWalletDeviceType: () => strategy.getWalletDeviceType(),
    getPubKey: (address) => strategy.getPubKey(address),
    sendTransaction: (transaction, options) =>
      strategy.sendTransaction(transaction, options),
    signCosmosTransaction: (transaction) =>
      keplrStrategy.signCosmosTransaction(transaction),
    signAminoCosmosTransaction: (transaction) =>
      keplrStrategy.signAminoCosmosTransaction(transaction),
  };
}

function requireContractAddress() {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "Set CONTRACT_ADDRESS in config.js after deploying the contract.",
    );
  }

  return CONTRACT_ADDRESS;
}

function requireWalletAddress() {
  const address = getWalletAddress();

  if (!isWalletConnected() || !address) {
    throw new Error("Connect Keplr before submitting a transaction.");
  }

  return address;
}

function requireTodoId(id) {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("Todo ID must be a positive integer.");
  }
}

function requireTodoText(text) {
  const value = String(text ?? "").trim();

  if (!value) {
    throw new Error("Todo text cannot be empty.");
  }

  if (new TextEncoder().encode(value).length > 280) {
    throw new Error("Todo text cannot exceed 280 bytes.");
  }

  return value;
}

function requireOwner(owner) {
  const value = owner ?? getWalletAddress();

  if (
    typeof value !== "string" ||
    !value.startsWith(`${NETWORK.addressPrefix}1`)
  ) {
    throw new Error(`A valid ${NETWORK.name} address is required.`);
  }

  return value;
}

function transactionError(action, error) {
  const detail = error instanceof Error ? error.message : String(error);
  return new Error(`${action} failed: ${detail}`, { cause: error });
}

function transactionResponse(result) {
  return {
    transactionHash: result.txHash,
    height: result.height,
    gasWanted: result.gasWanted,
    gasUsed: result.gasUsed,
    events: result.events,
    rawLog: result.rawLog,
  };
}

function getMsgBroadcaster() {
  if (!broadcaster) {
    broadcaster = new MsgBroadcaster({
      chainId: NETWORK.chainId,
      network: Network.Testnet,
      walletStrategy: createBroadcasterWalletStrategy(),
    });
  }

  return broadcaster;
}

async function executeContract(message, action) {
  try {
    const sender = requireWalletAddress();
    const executeMessage = MsgExecuteContract.fromJSON({
      sender,
      contractAddress: requireContractAddress(),
      msg: message,
    });
    const result = await getMsgBroadcaster().broadcast({
      injectiveAddress: sender,
      msgs: executeMessage,
      gas: { gasPrice: GAS.price },
    });

    return transactionResponse(result);
  } catch (error) {
    throw transactionError(action, error);
  }
}

export function getQueryClient() {
  if (!queryClientPromise) {
    queryClientPromise = CosmWasmClient.connect(NETWORK.rpcEndpoint).catch(
      (error) => {
        queryClientPromise = null;
        throw new Error(
          `Unable to connect to ${NETWORK.name}: ${error.message}`,
          { cause: error },
        );
      },
    );
  }

  return queryClientPromise;
}

export async function queryTodos(
  owner,
  startAfterPosition = null,
  limit = TODO_PAGE_LIMIT,
) {
  const client = await getQueryClient();
  const response = await client.queryContractSmart(requireContractAddress(), {
    todos: {
      owner: requireOwner(owner),
      start_after_position: startAfterPosition,
      limit,
    },
  });

  return {
    todos: response.todos,
    nextStartAfterPosition: response.next_start_after_position,
  };
}

export async function queryTodo(id, owner) {
  requireTodoId(id);

  const client = await getQueryClient();
  return client.queryContractSmart(requireContractAddress(), {
    todo: {
      owner: requireOwner(owner),
      id,
    },
  });
}

export function createTodo(text) {
  return executeContract(
    { create_todo: { text: requireTodoText(text) } },
    "Create todo",
  );
}

export function updateTodo(id, text) {
  requireTodoId(id);
  return executeContract(
    { update_todo: { id, text: requireTodoText(text) } },
    "Update todo",
  );
}

export function toggleTodo(id) {
  requireTodoId(id);
  return executeContract({ toggle_todo: { id } }, "Toggle todo");
}

export function deleteTodo(id) {
  requireTodoId(id);
  return executeContract({ delete_todo: { id } }, "Delete todo");
}

export function clearCompleted() {
  return executeContract({ clear_completed: {} }, "Clear completed todos");
}

export function reorderTodos(todoIds) {
  if (
    !Array.isArray(todoIds) ||
    todoIds.some((id) => !Number.isSafeInteger(id) || id < 1)
  ) {
    throw new Error("Todo order must contain positive integer IDs.");
  }

  return executeContract(
    { reorder_todos: { todo_ids: todoIds } },
    "Reorder todos",
  );
}

export function resetClients() {
  queryClientPromise = null;
  broadcaster = null;
}
