---
layout: lesson
title: "Deploying to Testnet with Infura"
lesson_id: "l3-5"
lesson_slug: "deploying-to-testnet"
chapter_id: 3
lesson_order: 5
level: intermediate
time: "45 min"
---

<p>Writing tests locally is essential, but deploying to a public testnet is where theory meets reality. You see real transaction hashes, real gas costs, real block confirmations, and real contract addresses you can share with others. For bug hunters, testnet deployment skills are crucial: many protocols deploy their contracts to testnet before mainnet, and hunting on those deployments is the closest thing to real auditing experience you can get without risking real money.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; What You Will Build</div>
  <p>By the end of this lesson you will have: an Infura account with a working RPC endpoint, a Sepolia testnet wallet funded with test ETH, a Foundry deployment script that deploys and verifies a contract on Sepolia, and the ability to interact with the live contract using <code>cast</code>. You will also understand how to find and interact with testnet deployments from real protocols for bug hunting practice.</p>
</div>

<h2>The Deployment Stack: What Each Piece Does</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Component</th><th>What It Is</th><th>Your Role</th><th>Alternative</th></tr>
  </thead>
  <tbody>
    <tr><td>Infura</td><td>Hosted Ethereum node — your RPC endpoint</td><td>Sign up, get API key, use URL in forge commands</td><td>Alchemy, QuickNode, own node</td></tr>
    <tr><td>Sepolia Testnet</td><td>Ethereum test network with fake ETH</td><td>Deploy and test here before mainnet</td><td>Holesky (validator testing), Goerli (deprecated)</td></tr>
    <tr><td>Foundry forge script</td><td>Solidity deployment script runner</td><td>Write a Script contract, run with <code>forge script</code></td><td>Hardhat deploy, raw cast send</td></tr>
    <tr><td>Etherscan (Sepolia)</td><td>Block explorer — read all on-chain activity</td><td>Verify contract source, read state, watch events</td><td>Blockscout, Tenderly</td></tr>
    <tr><td>cast</td><td>Foundry CLI for on-chain interaction</td><td>Call functions, read storage, decode calldata</td><td>ethers.js scripts, Remix</td></tr>
  </tbody>
</table>

<h2>Step 1 — Set Up Infura</h2>

<p>Infura gives you a hosted Ethereum node so you don't need to sync one yourself. Every blockchain call your tools make — reading state, submitting transactions — goes through Infura's node to the network.</p>

<div class="example">
  <div class="example-header">&#x1F4BB; Infura Setup (5 minutes)</div>
  <div class="example-code"><code><span class="code-comment"># 1. Go to https://app.infura.io and create a free account</span>
<span class="code-comment">#    Free tier: 100,000 requests/day — more than enough for learning</span>

<span class="code-comment"># 2. Create a new API key:</span>
<span class="code-comment">#    Dashboard → Create New API Key → Name it "web3-learning" → Create</span>

<span class="code-comment"># 3. Copy your Sepolia RPC URL — it looks like this:</span>
<span class="code-comment">#    https://sepolia.infura.io/v3/YOUR_API_KEY_HERE</span>

<span class="code-comment"># 4. Create a .env file in your Foundry project root:</span>
<span class="code-comment">#    (NEVER commit this file — add it to .gitignore immediately)</span>

<span class="code-comment"># .env</span>
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_API_KEY_HERE
PRIVATE_KEY=0xYOUR_DEPLOYER_PRIVATE_KEY
ETHERSCAN_API_KEY=YOUR_ETHERSCAN_KEY

<span class="code-comment"># 5. Add .env to .gitignore RIGHT NOW:</span>
echo <span class="code-string">".env"</span> >> .gitignore

<span class="code-comment"># 6. Test the connection:</span>
cast block latest --rpc-url $SEPOLIA_RPC_URL
<span class="code-comment"># Expected output: shows the latest Sepolia block number and hash</span></code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Private Key Safety — Read This First</div>
  <p>Create a <strong>dedicated deployer wallet</strong> for testnet work — never use your main wallet's private key. In MetaMask: click account icon → Add Account → give it a name like "Testnet Deployer". Export its private key (Settings → Security → Export Private Key). This wallet should contain ONLY test ETH. Even if you accidentally expose this key, you lose nothing real. Keep your main wallet's key permanently offline.</p>
</div>

<h2>Step 2 — Get Sepolia Test ETH</h2>

<div class="example">
  <div class="example-header">&#x26FD; Getting Free Testnet ETH</div>
  <div class="example-code"><code><span class="code-comment"># Sepolia faucets — visit these in your browser with your wallet address:</span>

<span class="code-comment"># Option 1: Infura Sepolia Faucet (requires Infura account)</span>
<span class="code-comment">#   https://www.infura.io/faucet/sepolia</span>
<span class="code-comment">#   Gives: 0.5 ETH per day</span>

<span class="code-comment"># Option 2: Alchemy Sepolia Faucet (requires Alchemy account)</span>
<span class="code-comment">#   https://sepoliafaucet.com</span>
<span class="code-comment">#   Gives: 0.5 ETH per day</span>

<span class="code-comment"># Option 3: Chainlink Faucet (no account required, but slower)</span>
<span class="code-comment">#   https://faucets.chain.link/sepolia</span>
<span class="code-comment">#   Gives: 0.1 ETH per request</span>

<span class="code-comment"># Verify your balance after claiming:</span>
cast balance YOUR_WALLET_ADDRESS --rpc-url $SEPOLIA_RPC_URL --ether
<span class="code-comment"># Output: 0.500000000000000000</span>

<span class="code-comment"># Sepolia chain ID (useful to know):</span>
<span class="code-comment"># Chain ID: 11155111</span>
<span class="code-comment"># Currency: SepoliaETH (worthless — purely for testing)</span>
<span class="code-comment"># Block explorer: https://sepolia.etherscan.io</span></code></div>
</div>

<h2>Step 3 — Write a Deployment Script</h2>

<p>Foundry uses Solidity scripts for deployment — the same language as your contracts. A script is a contract that inherits from <code>Script</code> and runs in a special mode where <code>vm.startBroadcast()</code> marks which calls become real on-chain transactions.</p>

<div class="example">
  <div class="example-header">&#x1F4DC; The Contract to Deploy — SimpleVault.sol</div>
  <div class="example-code"><code><span class="code-comment">// src/SimpleVault.sol</span>
<span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-comment">// A simple ETH vault — intentionally basic so you can focus on the deployment flow</span>
<span class="code-keyword">contract</span> <span class="code-function">SimpleVault</span> {
    <span class="code-keyword">address public immutable</span> owner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">event</span> <span class="code-function">Deposited</span>(<span class="code-keyword">address indexed</span> user, <span class="code-keyword">uint256</span> amount);
    <span class="code-keyword">event</span> <span class="code-function">Withdrawn</span>(<span class="code-keyword">address indexed</span> user, <span class="code-keyword">uint256</span> amount);

    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;
    }

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value > <span class="code-number">0</span>, <span class="code-string">"Send ETH"</span>);
        balances[msg.sender] += msg.value;
        <span class="code-keyword">emit</span> <span class="code-function">Deposited</span>(msg.sender, msg.value);
    }

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(balances[msg.sender] >= amount, <span class="code-string">"Insufficient balance"</span>);
        balances[msg.sender] -= amount;
        (<span class="code-keyword">bool</span> ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"Transfer failed"</span>);
        <span class="code-keyword">emit</span> <span class="code-function">Withdrawn</span>(msg.sender, amount);
    }

    <span class="code-keyword">function</span> <span class="code-function">getBalance</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return address</span>(<span class="code-keyword">this</span>).balance;
    }
}</code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F680; The Deployment Script — Deploy.s.sol</div>
  <div class="example-code"><code><span class="code-comment">// script/Deploy.s.sol</span>
<span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Script.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"../src/SimpleVault.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">DeploySimpleVault</span> <span class="code-keyword">is</span> <span class="code-function">Script</span> {
    <span class="code-keyword">function</span> <span class="code-function">run</span>() <span class="code-keyword">external returns</span> (<span class="code-function">SimpleVault</span> vault) {
        <span class="code-comment">// Load the private key from environment — never hardcode it</span>
        <span class="code-keyword">uint256</span> deployerKey = vm.<span class="code-function">envUint</span>(<span class="code-string">"PRIVATE_KEY"</span>);

        <span class="code-comment">// Derive the deployer address from the key (for logging)</span>
        <span class="code-keyword">address</span> deployer = vm.<span class="code-function">addr</span>(deployerKey);
        console.log(<span class="code-string">"Deploying from:"</span>, deployer);
        console.log(<span class="code-string">"Deployer balance:"</span>, deployer.balance);

        <span class="code-comment">// vm.startBroadcast() — everything after this line is a real transaction</span>
        <span class="code-comment">// vm.stopBroadcast()  — everything after this is simulation only</span>
        vm.<span class="code-function">startBroadcast</span>(deployerKey);

        vault = <span class="code-keyword">new</span> <span class="code-function">SimpleVault</span>();

        vm.<span class="code-function">stopBroadcast</span>();

        console.log(<span class="code-string">"SimpleVault deployed at:"</span>, address(vault));
        console.log(<span class="code-string">"Owner:"</span>, vault.owner());
    }
}</code></div>
</div>

<h2>Step 4 — Deploy and Verify</h2>

<div class="example">
  <div class="example-header">&#x1F4E1; Running the Deployment</div>
  <div class="example-code"><code><span class="code-comment"># Load env vars into your shell</span>
source .env

<span class="code-comment"># DRY RUN first — simulates without sending transactions (free, no gas)</span>
forge script script/Deploy.s.sol:DeploySimpleVault \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY

<span class="code-comment"># Expected output:</span>
<span class="code-comment">## Setting up 1 EVM...</span>
<span class="code-comment">## Deploying from: 0xYourAddress</span>
<span class="code-comment">## Deployer balance: 500000000000000000</span>
<span class="code-comment">## SimpleVault deployed at: 0xSIMULATED_ADDRESS</span>
<span class="code-comment">## [SIMULATION] - No transactions broadcast.</span>

<span class="code-comment"># REAL DEPLOYMENT — add --broadcast to actually send the transaction</span>
forge script script/Deploy.s.sol:DeploySimpleVault \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast \
  --verify \                          <span class="code-comment"># Verify source code on Etherscan automatically</span>
  --etherscan-api-key $ETHERSCAN_API_KEY \
  -vvvv                               <span class="code-comment"># Maximum verbosity — see every step</span>

<span class="code-comment"># Successful output includes:</span>
<span class="code-comment">## Transaction hash: 0xabc123...  ← copy this, paste into sepolia.etherscan.io</span>
<span class="code-comment">## Contract address: 0xdef456...  ← your live contract</span>
<span class="code-comment">## Block: 5123456</span>
<span class="code-comment">## Gas used: 312,000</span>
<span class="code-comment">## Verification submitted — check https://sepolia.etherscan.io/address/0xdef456</span></code></div>
</div>

<div class="note info">
  <div class="note-title">&#x1F4D6; What --verify Does</div>
  <p>The <code>--verify</code> flag submits your contract's Solidity source code to Etherscan. Once verified, anyone can read your contract's source, call its functions through Etherscan's UI, and see decoded transaction inputs. For bug hunting, verified contracts are much easier to audit — always check if the testnet deployment is verified.</p>
</div>

<h2>Step 5 — Read Everything on Etherscan</h2>

<p>Once deployed, Etherscan is your window into what the contract is actually doing. Every auditor should be fluent in reading Etherscan — it shows you the ground truth of on-chain state, not what the code says it does.</p>

<div class="example">
  <div class="example-header">&#x1F50D; What to Read on Etherscan After Deployment</div>
  <div class="example-code"><code><span class="code-comment"># Open: https://sepolia.etherscan.io/address/YOUR_CONTRACT_ADDRESS</span>

<span class="code-comment">## TAB: "Contract" → "Read Contract"</span>
<span class="code-comment"># Shows all public view/pure functions you can call for free:</span>
<span class="code-comment"># owner()        → your deployer address</span>
<span class="code-comment"># getBalance()   → 0 (nothing deposited yet)</span>
<span class="code-comment"># balances(addr) → 0 for any address</span>

<span class="code-comment">## TAB: "Contract" → "Write Contract"</span>
<span class="code-comment"># Connect MetaMask → call deposit() with ETH, withdraw(), etc.</span>
<span class="code-comment"># This is what your users will see — tests the actual UX</span>

<span class="code-comment">## TAB: "Events"</span>
<span class="code-comment"># Every Deposited and Withdrawn event with decoded arguments</span>
<span class="code-comment"># For auditors: events are the audit log — missing events = missing transparency</span>

<span class="code-comment">## TAB: "Internal Txns"</span>
<span class="code-comment"># Shows ETH transfers made by the contract</span>
<span class="code-comment"># Critical for spotting unexpected ETH movements in complex protocols</span>

<span class="code-comment">## TRANSACTION PAGE (click any tx hash)</span>
<span class="code-comment"># Input Data → "Decode Input Data" shows the function + arguments called</span>
<span class="code-comment"># This is how you reverse-engineer what an attacker did in a hack post-mortem</span></code></div>
</div>

<h2>Step 6 — Interact With Your Live Contract Using cast</h2>

<div class="example">
  <div class="example-header">&#x1F527; cast — Full Interaction Workflow</div>
  <div class="example-code"><code><span class="code-comment"># Set your contract address as a variable for convenience</span>
VAULT=0xYOUR_DEPLOYED_CONTRACT_ADDRESS

<span class="code-comment"># ── READ STATE ──────────────────────────────────────────────</span>

<span class="code-comment"># Call owner() — no gas, no signature</span>
cast call $VAULT <span class="code-string">"owner()(address)"</span> --rpc-url $SEPOLIA_RPC_URL

<span class="code-comment"># Call getBalance() — shows ETH in the vault</span>
cast call $VAULT <span class="code-string">"getBalance()(uint256)"</span> --rpc-url $SEPOLIA_RPC_URL

<span class="code-comment"># Check balance of a specific depositor</span>
cast call $VAULT <span class="code-string">"balances(address)(uint256)"</span> $YOUR_WALLET --rpc-url $SEPOLIA_RPC_URL

<span class="code-comment"># Read raw storage slot 0 (stores 'owner' since it's the first state var)</span>
cast storage $VAULT 0 --rpc-url $SEPOLIA_RPC_URL
<span class="code-comment"># Returns: 0x000000000000000000000000YOUR_OWNER_ADDRESS (padded to 32 bytes)</span>

<span class="code-comment"># ── WRITE TRANSACTIONS ───────────────────────────────────────</span>

<span class="code-comment"># Deposit 0.01 ETH into the vault</span>
cast send $VAULT <span class="code-string">"deposit()"</span> \
  --value 0.01ether \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY

<span class="code-comment"># Output includes transaction hash — paste into Etherscan to verify</span>

<span class="code-comment"># Withdraw 0.005 ETH</span>
cast send $VAULT <span class="code-string">"withdraw(uint256)"</span> 5000000000000000 \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY

<span class="code-comment"># ── DECODE AND INVESTIGATE ──────────────────────────────────</span>

<span class="code-comment"># Decode any calldata (e.g., from a transaction you see on Etherscan)</span>
cast 4byte-decode 0xd0e30db0
<span class="code-comment"># Output: deposit() — 0xd0e30db0 is the function selector for deposit()</span>

<span class="code-comment"># Get the function selector yourself</span>
cast sig <span class="code-string">"deposit()"</span>              <span class="code-comment"># → 0xd0e30db0</span>
cast sig <span class="code-string">"withdraw(uint256)"</span>      <span class="code-comment"># → 0x2e1a7d4d</span>

<span class="code-comment"># Watch events in real-time (like tail -f for the blockchain)</span>
cast logs --rpc-url $SEPOLIA_RPC_URL --address $VAULT --follow</code></div>
</div>

<h2>Understanding What You See: Reading a Real Transaction</h2>

<p>When you call <code>deposit()</code>, a full sequence of events happens. Understanding each step is what separates someone who "deploys contracts" from someone who truly understands what is happening on-chain — and that understanding is what lets you spot subtle bugs.</p>

<div class="example">
  <div class="example-header">&#x1F50D; What Happens When You Call deposit()</div>
  <div class="example-code"><code><span class="code-comment">// STEP 1: Your wallet signs a transaction object</span>
<span class="code-comment">// {</span>
<span class="code-comment">//   from:     0xYourWallet,</span>
<span class="code-comment">//   to:       0xVaultAddress,</span>
<span class="code-comment">//   value:    10000000000000000  (0.01 ETH in wei),</span>
<span class="code-comment">//   data:     0xd0e30db0         (keccak256("deposit()")[0:4] = function selector),</span>
<span class="code-comment">//   gasLimit: 50000,</span>
<span class="code-comment">//   gasPrice: 5 gwei,</span>
<span class="code-comment">//   nonce:    3                  (your 4th ever transaction from this wallet)</span>
<span class="code-comment">// }</span>

<span class="code-comment">// STEP 2: Transaction goes to the Sepolia mempool</span>
<span class="code-comment">// Other nodes see it before it's included in a block</span>
<span class="code-comment">// → On mainnet: MEV bots are watching this. For large swaps, sandwich attacks happen here.</span>

<span class="code-comment">// STEP 3: A validator includes it in a block</span>
<span class="code-comment">// The EVM executes your calldata against the vault's bytecode:</span>
<span class="code-comment">//   - msg.sender = 0xYourWallet</span>
<span class="code-comment">//   - msg.value  = 10000000000000000</span>
<span class="code-comment">//   - Executes: balances[msg.sender] += msg.value</span>
<span class="code-comment">//   - Emits: Deposited(0xYourWallet, 10000000000000000)</span>

<span class="code-comment">// STEP 4: State is committed to the blockchain</span>
<span class="code-comment">// balances[0xYourWallet] is now 10000000000000000 in storage slot keccak256(wallet . 1)</span>
<span class="code-comment">// The vault's ETH balance increased by 0.01 ETH</span>
<span class="code-comment">// This state change is permanent and publicly visible forever</span>

<span class="code-comment">// STEP 5: You can verify all of this with cast</span>
cast call $VAULT <span class="code-string">"balances(address)(uint256)"</span> $YOUR_WALLET --rpc-url $SEPOLIA_RPC_URL
<span class="code-comment">// → 10000000000000000  (your balance in the vault)</span>

cast balance $VAULT --rpc-url $SEPOLIA_RPC_URL --ether
<span class="code-comment">// → 0.010000000000000000  (ETH held by the contract)</span></code></div>
</div>

<h2>Bug Hunting on Testnet Deployments</h2>

<p>Many protocols deploy to Sepolia (or Holesky) before mainnet. These testnet deployments are your best practice ground: real codebases, real deployment environments, real complexity — but no financial risk. Here is exactly how to find and work with them.</p>

<div class="example">
  <div class="example-header">&#x1F3AF; Finding and Auditing Testnet Protocol Deployments</div>
  <div class="example-code"><code><span class="code-comment">// WHERE TO FIND TESTNET DEPLOYMENTS:</span>
<span class="code-comment">// 1. Protocol GitHub repos — look for deployments/ or addresses.json</span>
<span class="code-comment">//    e.g., https://github.com/aave/aave-v3-core/blob/master/deployments/</span>

<span class="code-comment">// 2. Protocol documentation sites</span>
<span class="code-comment">//    Most protocols list testnet contract addresses in their docs</span>

<span class="code-comment">// 3. Immunefi bug bounty scope pages</span>
<span class="code-comment">//    Some bounties explicitly list testnet addresses in scope</span>

<span class="code-comment">// 4. Twitter / Discord announcements</span>
<span class="code-comment">//    "We just deployed to Sepolia — help us test!"</span>

<span class="code-comment">// WORKFLOW: Once you have a testnet contract address</span>

<span class="code-comment">// Step 1: Get the ABI (application binary interface)</span>
<span class="code-comment">// If verified on Etherscan, download the ABI from the contract page</span>
<span class="code-comment">// Or use cast to get function signatures:</span>
cast etherscan-source $CONTRACT_ADDRESS --chain sepolia
<span class="code-comment">// → Downloads and prints the verified source code</span>

<span class="code-comment">// Step 2: Read all public state</span>
cast call $CONTRACT <span class="code-string">"owner()(address)"</span>        --rpc-url $SEPOLIA_RPC_URL
cast call $CONTRACT <span class="code-string">"totalSupply()(uint256)"</span>  --rpc-url $SEPOLIA_RPC_URL
cast call $CONTRACT <span class="code-string">"paused()(bool)"</span>          --rpc-url $SEPOLIA_RPC_URL

<span class="code-comment">// Step 3: Understand the role structure — who holds what role?</span>
<span class="code-comment">// OpenZeppelin AccessControl: roles are bytes32 hashes</span>
<span class="code-keyword">bytes32</span> MINTER_ROLE = keccak256(<span class="code-string">"MINTER_ROLE"</span>);
<span class="code-comment">// = 0x9f2df0fed2c77648de5860a4cc508cd0818c85b8b8a1ab4ceeef8d981c8956a6</span>

cast call $CONTRACT \
  <span class="code-string">"hasRole(bytes32,address)(bool)"</span> \
  <span class="code-string">"0x9f2df0fed2c77648de5860a4cc508cd0818c85b8b8a1ab4ceeef8d981c8956a6"</span> \
  $SUSPECT_ADDRESS \
  --rpc-url $SEPOLIA_RPC_URL
<span class="code-comment">// → true means that address has MINTER_ROLE — is that expected?</span>

<span class="code-comment">// Step 4: Replay interesting transactions locally in a fork</span>
<span class="code-comment">// Fork Sepolia at the block BEFORE a suspicious transaction</span>
anvil --fork-url $SEPOLIA_RPC_URL --fork-block-number BLOCK_BEFORE_TX

<span class="code-comment">// Then replay the exact transaction to study its effects:</span>
cast run TX_HASH --rpc-url $SEPOLIA_RPC_URL
<span class="code-comment">// → Shows full execution trace with every SSTORE, SLOAD, CALL, and EVENT</span></code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F9E0; The Bug Hunter Mindset on Testnet</div>
  <p>Testnet deployments often have subtle differences from mainnet: different deployer addresses, different initial parameters, sometimes different contract versions. When studying a testnet deployment, always cross-reference with the protocol's official GitHub. If a function exists on-chain but isn't in the source code — that's a finding. If a parameter (like a fee cap) is set differently than documented — that might be a configuration bug. If an admin address on testnet is an EOA rather than a multisig — report it, because the same pattern on mainnet is a critical centralization risk.</p>
</div>

<h2>Foundry Fork: Test Your Exploit Against the Live Testnet State</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Fork the Live Testnet — Test With Real State</div>
  <div class="example-code"><code><span class="code-comment">// test/LiveVaultTest.t.sol</span>
<span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"../src/SimpleVault.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">LiveVaultTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-comment">// Pin to a specific Sepolia block — reproducible regardless of when you run it</span>
    <span class="code-keyword">uint256</span> constant SEPOLIA_FORK_BLOCK = <span class="code-number">6500000</span>;

    <span class="code-comment">// Your deployed contract's address on Sepolia</span>
    <span class="code-keyword">address constant</span> VAULT_ADDRESS = <span class="code-number">0xYOUR_DEPLOYED_CONTRACT</span>;

    <span class="code-function">SimpleVault</span> vault;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Fork Sepolia — your test now runs against the actual deployed state</span>
        <span class="code-function">vm.createSelectFork</span>(
            vm.<span class="code-function">envString</span>(<span class="code-string">"SEPOLIA_RPC_URL"</span>),
            SEPOLIA_FORK_BLOCK
        );

        <span class="code-comment">// Cast the already-deployed contract — no need to redeploy</span>
        vault = <span class="code-function">SimpleVault</span>(payable(VAULT_ADDRESS));
    }

    <span class="code-keyword">function</span> <span class="code-function">test_LiveOwner</span>() <span class="code-keyword">public view</span> {
        <span class="code-comment">// Reads the ACTUAL owner from the REAL testnet deployment</span>
        console.log(<span class="code-string">"Live owner:"</span>, vault.<span class="code-function">owner</span>());
        <span class="code-function">assertNotEq</span>(vault.<span class="code-function">owner</span>(), <span class="code-keyword">address</span>(<span class="code-number">0</span>));
    }

    <span class="code-keyword">function</span> <span class="code-function">test_DepositAndWithdraw_LiveFork</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> user = <span class="code-function">makeAddr</span>(<span class="code-string">"user"</span>);
        <span class="code-function">vm.deal</span>(user, <span class="code-number">1</span> ether);  <span class="code-comment">// Give test user ETH on the fork</span>

        <span class="code-function">vm.prank</span>(user);
        vault.<span class="code-function">deposit</span>{value: <span class="code-number">1</span> ether}();

        <span class="code-function">assertEq</span>(vault.<span class="code-function">balances</span>(user), <span class="code-number">1</span> ether);

        <span class="code-function">vm.prank</span>(user);
        vault.<span class="code-function">withdraw</span>(<span class="code-number">1</span> ether);

        <span class="code-function">assertEq</span>(vault.<span class="code-function">balances</span>(user), <span class="code-number">0</span>);
    }
}

<span class="code-comment">// Run against the live Sepolia fork:</span>
<span class="code-comment">// forge test --match-contract LiveVaultTest --rpc-url $SEPOLIA_RPC_URL -vvvv</span></code></div>
</div>

<h2>Common Deployment Mistakes and How to Avoid Them</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Mistake</th><th>Consequence</th><th>Prevention</th></tr>
  </thead>
  <tbody>
    <tr><td>Committing .env to git</td><td>Private key exposed — bots drain your wallet within seconds</td><td>Add .env to .gitignore before your first commit. Use <code>git status</code> to check before every push.</td></tr>
    <tr><td>Using your main wallet as deployer</td><td>If key is exposed, real funds are at risk</td><td>Always use a dedicated testnet-only wallet with zero real ETH</td></tr>
    <tr><td>Not pinning the fork block</td><td>Tests fail non-deterministically as chain advances</td><td>Always use <code>--fork-block-number</code></td></tr>
    <tr><td>Deploying without verification</td><td>Etherscan shows bytecode only — cannot inspect state or call functions via UI</td><td>Always add <code>--verify --etherscan-api-key</code></td></tr>
    <tr><td>Not testing locally before testnet</td><td>Wasted gas on broken deployments (testnet ETH is limited)</td><td>Run <code>forge test</code> locally first, then dry-run with <code>forge script</code> without <code>--broadcast</code></td></tr>
    <tr><td>Hardcoded addresses in scripts</td><td>Script breaks when redeployed to a different chain</td><td>Use environment variables or config files per network</td></tr>
  </tbody>
</table>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Full End-to-End Checklist</div>
  <div class="example-code"><code><span class="code-comment"># Complete deployment workflow — run these in order:</span>

<span class="code-comment"># 1. Project setup</span>
forge init my-vault && cd my-vault
echo <span class="code-string">".env"</span> >> .gitignore
<span class="code-comment"># → Create .env with SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY</span>

<span class="code-comment"># 2. Write your contract in src/ and tests in test/</span>

<span class="code-comment"># 3. Run local tests — must pass before touching testnet</span>
forge test -vvv

<span class="code-comment"># 4. Dry-run the deployment script (no broadcast)</span>
source .env
forge script script/Deploy.s.sol:DeploySimpleVault \
  --rpc-url $SEPOLIA_RPC_URL --private-key $PRIVATE_KEY

<span class="code-comment"># 5. Deploy for real</span>
forge script script/Deploy.s.sol:DeploySimpleVault \
  --rpc-url $SEPOLIA_RPC_URL --private-key $PRIVATE_KEY \
  --broadcast --verify --etherscan-api-key $ETHERSCAN_API_KEY -vvvv

<span class="code-comment"># 6. Verify on Etherscan — check contract is verified</span>
<span class="code-comment">#    https://sepolia.etherscan.io/address/YOUR_CONTRACT</span>

<span class="code-comment"># 7. Interact with cast</span>
cast call $VAULT <span class="code-string">"owner()(address)"</span> --rpc-url $SEPOLIA_RPC_URL
cast send $VAULT <span class="code-string">"deposit()"</span> --value 0.001ether \
  --rpc-url $SEPOLIA_RPC_URL --private-key $PRIVATE_KEY

<span class="code-comment"># 8. Run fork test against the live deployment</span>
forge test --match-contract LiveVaultTest \
  --rpc-url $SEPOLIA_RPC_URL --fork-block-number LATEST -vvvv

<span class="code-comment"># 9. Watch live events from the contract</span>
cast logs --address $VAULT --rpc-url $SEPOLIA_RPC_URL --follow</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Always use a dedicated testnet wallet.</strong> Export its private key, put it in <code>.env</code>, add <code>.env</code> to <code>.gitignore</code> before your first commit. This is the single most important security habit in deployment work.</li>
  <li><strong>Dry-run before broadcasting.</strong> <code>forge script</code> without <code>--broadcast</code> simulates the full deployment locally — catch errors before spending testnet gas.</li>
  <li><strong>Verify your contract on Etherscan.</strong> Unverified contracts show only bytecode. Verification unlocks the Read/Write UI, decoded events, and makes your deployment auditable by others.</li>
  <li><strong><code>cast</code> is your on-chain shell.</strong> <code>cast call</code> reads state for free, <code>cast send</code> writes transactions, <code>cast storage</code> reads raw slots, <code>cast run</code> replays any historical transaction with a full trace.</li>
  <li><strong>Fork testnet deployments to test locally.</strong> <code>vm.createSelectFork(SEPOLIA_RPC_URL, blockNumber)</code> gives you an exact snapshot of the real deployment to run Foundry tests against — no gas needed.</li>
  <li><strong>Testnet deployments of real protocols are your training ground.</strong> Find them via GitHub, docs, and Immunefi scope pages. Study their role structure with <code>cast call</code>, watch their events, replay suspicious transactions — this is real auditing with no financial risk.</li>
</ul>

<div class="resources">
  <a href="https://app.infura.io" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F517;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Infura — Sign Up for Free RPC Access</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://sepolia.etherscan.io" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content"><div class="resource-type">Explorer</div><div class="resource-title">Sepolia Etherscan — Block Explorer</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/tutorials/solidity-scripting" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Foundry Book — Solidity Scripting Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.infura.io/faucet/sepolia" target="_blank" class="resource-card">
    <div class="resource-icon">&#x26FD;</div>
    <div class="resource-content"><div class="resource-type">Faucet</div><div class="resource-title">Infura Sepolia Faucet — Get Free Test ETH</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/reference/cast/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">cast CLI — Full Command Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
