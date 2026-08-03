# 📝 OnChain Todo List

An on-chain Todo List built on the **Injective Testnet** using **CosmWasm smart contracts** and a lightweight **Vanilla JavaScript + Vite** frontend.

Unlike traditional todo applications where data is stored on a centralized database, every task in this application is stored directly on the blockchain. This means your todos are transparent, tamper-resistant, and permanently associated with your wallet address.

---

## ✨ Features

- 🔗 Connect with Keplr Wallet
- 📋 Create new todos
- ✏️ Update existing todos
- ✅ Mark todos as completed
- ❌ Delete todos
- 🧹 Clear all completed tasks
- 🔄 Reorder todo items
- 💾 Fully on-chain data storage
- 👤 Wallet-specific todo lists

---

## 🏗️ Tech Stack

### Smart Contract

- Rust
- CosmWasm
- cw-storage-plus
- CosmWasm Standard Library

### Frontend

- Vanilla JavaScript
- Vite
- CosmJS
- Injective SDK
- Keplr Wallet

### Blockchain

- Injective Testnet
- CosmWasm Smart Contracts

---

# Project Structure

```
OnChainToDoList
│
├── contract
│   ├── src
│   ├── schema
│   ├── tests
│   ├── Cargo.toml
│   └── artifacts
│
├── frontend
│   ├── index.js
│   ├── wallet.js
│   ├── blockchain.js
│   ├── config.js
│   ├── style.css
│   ├── index.html
│   └── package.json
│
└── README.md
```

---

# How It Works

1. The user connects their Keplr wallet.
2. The frontend communicates with the deployed CosmWasm smart contract.
3. Every todo operation is executed as a blockchain transaction.
4. Todos are stored permanently under the connected wallet address.
5. Query operations fetch todos directly from the smart contract.

---

# Smart Contract Functions

## Execute Messages

- CreateTodo
- UpdateTodo
- ToggleTodo
- DeleteTodo
- ClearCompleted
- ReorderTodos

## Query Messages

- Todo
- Todos

---

# Requirements

- Node.js 20+
- Rust
- Cargo
- wasm32 target
- Injective CLI
- Keplr Wallet
- Git

---

# Installation

Clone the repository

```bash
git clone <repository-url>
cd OnChainToDoList
```

---

## Install Frontend

```bash
cd frontend
npm install
```

Run the development server

```bash
npm run dev
```

Build for production

```bash
npm run build
```

---

# Smart Contract

Navigate to the contract directory

```bash
cd contract
```

Build

```bash
cargo wasm
```

Generate schema

```bash
cargo schema
```

Run tests

```bash
cargo test
```

---

# Deploying to Injective Testnet

Upload the compiled WASM contract

```bash
injectived tx wasm store artifacts/onchain_todo_list.wasm
```

Instantiate the contract

```bash
injectived tx wasm instantiate <CODE_ID> '{}'
```

Update the frontend configuration

```javascript
export const CONTRACT_ADDRESS = "<YOUR_CONTRACT_ADDRESS>";
```

---

# Configuration

The frontend configuration can be found in

```
frontend/config.js
```

Configure:

- Chain ID
- RPC Endpoint
- REST Endpoint
- Contract Address
- Gas Price

---

# Architecture

```
┌──────────────────────┐
│     Keplr Wallet     │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│  Frontend (Vite JS)  │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ CosmJS / Injective   │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ CosmWasm Smart       │
│ Contract             │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ Injective Testnet    │
└──────────────────────┘
```

---

# Why On-Chain?

Traditional todo applications store tasks inside centralized databases.

This project demonstrates how everyday applications can leverage blockchain by storing user data directly inside smart contracts. Every modification becomes an authenticated blockchain transaction signed by the user's wallet, providing transparency and ownership without relying on centralized infrastructure.

---

# Future Improvements

- User profiles
- Task categories
- Due dates
- Priority labels
- Search and filtering
- IPFS attachment support
- Mobile-friendly interface
- Multi-chain deployment
- WalletConnect support
- Dark/Light theme toggle

---

# Learning Objectives

This project was built to understand:

- CosmWasm Smart Contracts
- Rust Development
- Injective Blockchain
- Wallet Integration
- CosmJS
- Smart Contract Queries
- Smart Contract Execution
- Frontend–Blockchain Communication

---

# Acknowledgements

Thanks to the Injective ecosystem and the CosmWasm community for providing the tools, documentation, and open-source libraries that made this project possible.

---

# License

This project is licensed under the MIT License.

---

## Author

**Khan Hasnain Abbas**

Computer Science Engineering Student

Built as a learning project to explore decentralized application development on the Injective blockchain using CosmWasm smart contracts.
