import { CosmosWalletStrategy, Wallet } from "@injectivelabs/wallet-ts";

import { NETWORK } from "./config.js";
import { resetClients } from "./blockchain.js";

let walletStrategy = null;
let offlineSigner = null;
let address = null;
let connectionState = "disconnected";
let connectionPromise = null;
let accountChangeListenerRegistered = false;
const listeners = new Set();

function getStrategy() {
  if (!walletStrategy) {
    walletStrategy = new CosmosWalletStrategy({
      chainId: NETWORK.chainId,
      wallet: Wallet.Keplr,
    });
  }

  return walletStrategy;
}

function emitChange(type) {
  const wallet = getWalletState();
  listeners.forEach((listener) => listener({ type, wallet }));
}

function setDisconnected(type = "disconnected") {
  offlineSigner = null;
  address = null;
  connectionState = "disconnected";
  emitChange(type);
}

function requireInjectiveAddress(candidate) {
  if (
    typeof candidate !== "string" ||
    !candidate.startsWith(`${NETWORK.addressPrefix}1`)
  ) {
    throw new Error(`Keplr did not provide a valid ${NETWORK.name} account.`);
  }

  return candidate;
}

async function registerAccountChangeListener(strategy) {
  if (accountChangeListenerRegistered) {
    return;
  }

  await strategy.getStrategy().onAccountChange((nextAddress) => {
    const previousAddress = address;

    try {
      address = requireInjectiveAddress(nextAddress);
      connectionState = "connected";
      emitChange(address === previousAddress ? "chain_changed" : "account_changed");
    } catch (_error) {
      setDisconnected("wallet_unavailable");
    }
  });

  accountChangeListenerRegistered = true;
}

async function resolveWallet({ requestAccess }) {
  const strategy = getStrategy();

  if (requestAccess) {
    await strategy.enable();
  }

  const [nextAddress] = await strategy.getAddresses();
  address = requireInjectiveAddress(nextAddress);
  offlineSigner = await strategy.getStrategy().keplrWallet.getOfflineSigner();
  connectionState = "connected";
  await registerAccountChangeListener(strategy);

  return getWalletState();
}

async function connect({ requestAccess }) {
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionState = "connecting";
  emitChange("connecting");

  connectionPromise = resolveWallet({ requestAccess })
    .then((wallet) => {
      emitChange("connected");
      return wallet;
    })
    .catch((error) => {
      offlineSigner = null;
      address = null;
      connectionState = "error";
      emitChange("error");
      throw error;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
}

export function connectWallet() {
  return connect({ requestAccess: true });
}

export function disconnectWallet() {
  resetClients();
  getStrategy().disconnect();
  accountChangeListenerRegistered = false;
  setDisconnected();
}

export async function reconnectWallet() {
  try {
    return await connect({ requestAccess: false });
  } catch (_error) {
    setDisconnected();
    return null;
  }
}

export function getWalletAddress() {
  return address;
}

export function isWalletConnected() {
  return connectionState === "connected" && Boolean(address);
}

export function getOfflineSigner() {
  if (!isWalletConnected() || !offlineSigner) {
    throw new Error("Connect Keplr before requesting an offline signer.");
  }

  return offlineSigner;
}

export function getWalletStrategy() {
  if (!isWalletConnected()) {
    throw new Error("Connect Keplr before submitting a transaction.");
  }

  return getStrategy();
}

export function getWalletState() {
  return {
    address,
    connectionState,
    connected: isWalletConnected(),
  };
}

export function onWalletChange(listener) {
  listeners.add(listener);

  return () => listeners.delete(listener);
}
