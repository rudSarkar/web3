---
layout: lesson
title: "Accounts, Wallets & Transactions"
lesson_id: "l1-2"
lesson_slug: "accounts-wallets-transactions"
chapter_id: 1
lesson_order: 2
level: beginner
time: "25 min"
---

<p>In Ethereum, there are two types of accounts — and understanding the difference is critical for security auditing. Every vulnerability related to authentication, access control, and authorization ultimately comes down to how accounts work and how transactions are processed.</p>

<h2>EOA vs Contract Accounts — Full Comparison</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Externally Owned Account (EOA)</th><th>Contract Account</th></tr>
  </thead>
  <tbody>
    <tr><td>Controlled by</td><td>A private key (a human or bot)</td><td>Code (deployed bytecode)</td></tr>
    <tr><td>Can initiate transactions?</td><td>Yes — only EOAs can start txs</td><td>No — can only react to calls</td></tr>
    <tr><td>Has code?</td><td>No</td><td>Yes (EVM bytecode)</td></tr>
    <tr><td>Has storage?</td><td>No (just balance)</td><td>Yes (key-value store)</td></tr>
    <tr><td>Can hold ETH?</td><td>Yes</td><td>Yes (if designed to)</td></tr>
    <tr><td>Address derivation</td><td>From public key (keccak256)</td><td>From deployer address + nonce</td></tr>
    <tr><td>Example</td><td>MetaMask wallet, bot wallet</td><td>Uniswap, USDC, Aave</td></tr>
    <tr><td>Nonce meaning</td><td>Number of txs sent</td><td>Number of contracts created</td></tr>
  </tbody>
</table>

<div class="note info">
  <div class="note-title">&#x1F4D6; Every Blockchain Action Starts with an EOA</div>
  <p>Smart contracts <em>cannot</em> spontaneously act. They can only execute when triggered by a transaction — and all transactions must be initiated by an EOA. This means that even complex DeFi protocols that call dozens of contracts in sequence are always started by a human (or a bot with a private key).</p>
</div>

<h2>Public Key Cryptography — The Simple Explanation</h2>

<p>Your Ethereum identity is based on <strong>asymmetric cryptography</strong>. You do not need to understand the math, but you need to understand the model:</p>

<div class="example">
  <div class="example-header">&#x1F511; The Key Pair Model</div>
  <div class="example-code"><code><span class="code-comment">PRIVATE KEY (secret — never share this)
  - A random 256-bit number: 0x1a2b3c...f9e8
  - This is your IDENTITY and your SIGNING AUTHORITY
  - Anyone with this can do anything your account can do
  - Lost private key = lost account forever

PUBLIC KEY (safe to share — derived from private key)
  - Mathematically derived from the private key
  - Cannot be reversed: knowing the public key reveals NOTHING about the private key
  - Used by others to VERIFY your signatures

SIGNATURE (proves ownership without revealing the key)
  - You: sign(message, privateKey) → signature
  - Anyone: verify(message, signature, publicKey) → true/false
  - The math guarantees: only the private key holder can produce a valid signature</span></code></div>
</div>

<h2>Address Derivation — Step by Step</h2>

<p>Your Ethereum address is derived deterministically from your private key. Here is the full process:</p>

<div class="example">
  <div class="example-header">&#x1F4CD; From Private Key to Address</div>
  <div class="example-code"><code><span class="code-comment">Step 1: Start with a private key (random 32 bytes)
  privateKey = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

Step 2: Apply elliptic curve multiplication (secp256k1)
  publicKey = ECDSA_pubkey(privateKey)
  → This is a 64-byte (512-bit) uncompressed public key
  publicKey = 0x04 + x_coordinate(32 bytes) + y_coordinate(32 bytes)

Step 3: Hash the public key with Keccak-256
  hash = keccak256(publicKey)
  → 32-byte hash

Step 4: Take the LAST 20 bytes of the hash
  address = "0x" + last_20_bytes(hash)
  → 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

Checksum encoding (EIP-55):
  Mixed-case version of the hex: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
  (Some letters capitalized based on hash — catches typos)</span></code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Address Derivation Is One-Way</div>
  <p>You CANNOT recover a private key from an address. If someone sends you their address, you know nothing about their private key. This is the mathematical guarantee that makes Ethereum secure. However, if you ever see a private key exposed on GitHub, in contract code, or in a transaction's input data — that account is compromised and any funds should be moved immediately.</p>
</div>

<h2>What a Wallet Actually Is</h2>

<p>One of the most common misconceptions in crypto: <strong>your coins are NOT stored in your wallet</strong>. The blockchain stores the balance. Your wallet stores and manages your private keys.</p>

<div class="example">
  <div class="example-header">&#x1F4B0; What a Wallet Really Does</div>
  <div class="example-code"><code><span class="code-comment">What MetaMask (or any wallet) does:

  1. KEY MANAGEMENT: Stores your private key (encrypted with your password)
  2. SIGNING: Signs transactions with your private key before broadcasting
  3. BROADCASTING: Sends signed transactions to Ethereum nodes
  4. BALANCE DISPLAY: Queries the blockchain to show your current balance
  5. ADDRESS BOOK: Remembers addresses you've used

What MetaMask does NOT do:
  ✗ Store your ETH (the blockchain does)
  ✗ Hold your tokens (contract state holds them)

Analogy: A wallet is like a keychain for a safe-deposit box.
  The money is in the BANK (blockchain).
  The keychain (wallet) holds the KEY (private key).
  If you lose the keychain → you can still get in with the key itself
  If you lose the key (private key / seed phrase) → you're locked out forever</span></code></div>
</div>

<h2>Transaction Anatomy — Every Field Explained</h2>

<p>A signed Ethereum transaction contains these fields. Auditors must understand each one to trace exploits:</p>

<div class="example">
  <div class="example-header">&#x1F4DC; Full Transaction Structure</div>
  <div class="example-code"><code><span class="code-comment">// A complete Ethereum transaction (EIP-1559 format)</span>
{
  <span class="code-string">"from"</span>: <span class="code-string">"0xAlice..."</span>,         <span class="code-comment">// Recovered from signature (not in raw tx!)</span>
  <span class="code-string">"to"</span>: <span class="code-string">"0xContractAddress"</span>,  <span class="code-comment">// Recipient — null for contract deployment</span>
  <span class="code-string">"value"</span>: <span class="code-string">"1000000000000000000"</span>, <span class="code-comment">// ETH in wei (1 ETH = 10^18 wei)</span>
  <span class="code-string">"data"</span>: <span class="code-string">"0xa9059cbb..."</span>,    <span class="code-comment">// ABI-encoded function call (or bytecode)</span>
  <span class="code-string">"nonce"</span>: <span class="code-number">42</span>,                <span class="code-comment">// Number of txs sent from this address</span>
  <span class="code-string">"maxFeePerGas"</span>: <span class="code-string">"30000000000"</span>, <span class="code-comment">// Max you'll pay per gas unit (in gwei)</span>
  <span class="code-string">"maxPriorityFeePerGas"</span>: <span class="code-string">"2000000000"</span>, <span class="code-comment">// Tip to validator</span>
  <span class="code-string">"gasLimit"</span>: <span class="code-number">100000</span>,          <span class="code-comment">// Max gas units you'll consume</span>
  <span class="code-string">"chainId"</span>: <span class="code-number">1</span>,               <span class="code-comment">// 1 = Mainnet, 11155111 = Sepolia</span>
  <span class="code-string">"v"</span>: <span class="code-string">"0x1"</span>,                  <span class="code-comment">// Signature component (recovery bit)</span>
  <span class="code-string">"r"</span>: <span class="code-string">"0x3a7b..."</span>,            <span class="code-comment">// Signature component</span>
  <span class="code-string">"s"</span>: <span class="code-string">"0xf29c..."</span>             <span class="code-comment">// Signature component</span>
}</code></div>
</div>

<h3>The tx.data Field — ABI Encoding</h3>
<p>When you call a smart contract function, the function call is encoded into the <code>data</code> field of the transaction. Here is how it works:</p>

<div class="example">
  <div class="example-header">&#x1F50E; ABI Encoding Breakdown</div>
  <div class="example-code"><code><span class="code-comment">Calling: transfer(address recipient, uint256 amount)
  with:    recipient = 0xBob..., amount = 1000

Step 1: Function selector (4 bytes)
  keccak256("transfer(address,uint256)") = 0xa9059cbb2ab09eb219583f4a59a5d0623ade346d962bcd4e46b11da047c9049b
  First 4 bytes: 0xa9059cbb

Step 2: Encode arguments (32 bytes each, padded)
  address: 0x000000000000000000000000[Bob's address without 0x, 20 bytes]
  uint256: 0x00000000000000000000000000000000000000000000000000000000000003e8

Full tx.data:
  0xa9059cbb
  000000000000000000000000Bob_address_here...
  00000000000000000000000000000000000000000000000000000000000003e8</span></code></div>
</div>

<h2>Transaction Lifecycle — From Signature to Confirmation</h2>

<div class="example">
  <div class="example-header">&#x1F504; Transaction Flow Diagram</div>
  <div class="example-code"><code><span class="code-comment">1. CREATE: User constructs transaction object
   ↓
2. SIGN: Wallet signs with private key → v, r, s values added
   ↓
3. BROADCAST: Signed tx sent to an Ethereum node via JSON-RPC
   ↓
4. MEMPOOL: Node validates tx (signature ok? nonce ok? balance ok?)
             → Valid tx added to the mempool (public waiting room)
             → MEV bots can see your tx here! (front-running risk)
   ↓
5. INCLUDED: A validator selects your tx for the next block
             → EVM executes the transaction
             → State changes applied (balances updated, storage written)
   ↓
6. CONFIRMED: Block propagated to all nodes, they accept it
   ↓
7. FINALIZED: After ~13 minutes, block is economically finalized
              → Now practically irreversible</span></code></div>
</div>

<h2>The Nonce — Replay Attack Prevention</h2>

<p>Every transaction from an EOA has a <strong>nonce</strong> — a counter that increments with each transaction. This prevents <strong>replay attacks</strong>.</p>

<div class="example">
  <div class="example-header">&#x1F6E1;&#xFE0F; Nonce Replay Protection</div>
  <div class="example-code"><code><span class="code-comment">WITHOUT nonces (hypothetical attack):
  Alice sends 1 ETH to Bob → transaction signed
  Bob copies the signed transaction and resubmits it 10 times
  → Alice loses 10 ETH!

WITH nonces:
  Alice's account nonce: 5
  Alice sends 1 ETH to Bob → tx has nonce=5, gets included
  Alice's account nonce becomes: 6
  
  Bob tries to replay the nonce=5 tx → REJECTED ("nonce too low")
  The network will only accept nonce=6 next from Alice

Important: Nonces must be used in ORDER
  If Alice has nonce=5 and submits nonce=7 first,
  that tx sits in mempool until a nonce=6 tx is submitted
  → This can cause "stuck" transactions</span></code></div>
</div>

<h2>msg.sender vs tx.origin — CRITICAL Security Difference</h2>

<p>This is one of the most important distinctions in Solidity. <strong>msg.sender</strong> is the immediate caller of the function. <strong>tx.origin</strong> is the original EOA that started the entire transaction chain. They are the same for simple calls — but differ in contract-to-contract calls.</p>

<div class="example">
  <div class="example-header">&#x1F5FA;&#xFE0F; msg.sender vs tx.origin Diagram</div>
  <div class="example-code"><code><span class="code-comment">Simple call (EOA → Contract):
  Alice (EOA) → calls Victim.withdraw()
  Inside Victim: msg.sender = Alice, tx.origin = Alice

Multi-hop call (EOA → Contract → Contract):
  Alice (EOA) → calls AttackContract.attack()
                → which calls Victim.withdraw()
  Inside Victim: msg.sender = AttackContract, tx.origin = Alice

KEY INSIGHT:
  msg.sender tells you WHO called this function directly
  tx.origin tells you WHICH EOA started the entire transaction
  
  tx.origin is ALWAYS an EOA (contracts can't initiate transactions)
  msg.sender can be a CONTRACT</span></code></div>
</div>

<h3>The tx.origin Authentication Bypass Exploit</h3>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical Vulnerability: tx.origin Authentication</div>
  <p>Never use <code>tx.origin</code> for authentication. Here is a complete exploit:</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; tx.origin Exploit — Full Example</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE CONTRACT</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableWallet</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    
    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;
    }
    
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">address payable</span> dest) <span class="code-keyword">public</span> {
        <span class="code-comment">// BUG: uses tx.origin instead of msg.sender</span>
        <span class="code-keyword">require</span>(tx.origin == owner, <span class="code-string">"Not owner"</span>);
        dest.<span class="code-function">transfer</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance);
    }
}

<span class="code-comment">// ATTACKER CONTRACT</span>
<span class="code-keyword">contract</span> <span class="code-function">Attacker</span> {
    <span class="code-keyword">address</span> victim;
    <span class="code-keyword">address payable</span> attacker;
    
    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> _victim) {
        victim = _victim;
        attacker = <span class="code-keyword">payable</span>(msg.sender);
    }
    
    <span class="code-comment">// Victim is tricked into calling this (e.g., via phishing)</span>
    <span class="code-keyword">receive</span>() <span class="code-keyword">external payable</span> {
        <span class="code-comment">// Victim (the wallet owner) calls this contract with ETH
        // tx.origin = wallet owner (they initiated the tx)
        // msg.sender inside VulnerableWallet = this contract (Attacker)
        // The require(tx.origin == owner) PASSES because tx.origin is the owner!</span>
        VulnerableWallet(victim).<span class="code-function">withdraw</span>(attacker);
    }
}

<span class="code-comment">// ATTACK VECTOR:
// 1. Attacker sends phishing link to wallet owner
// 2. Owner clicks it, sends 0.001 ETH to Attacker contract
// 3. Attacker.receive() is triggered — with owner as tx.origin
// 4. Attacker drains the VulnerableWallet!

// FIX: Replace tx.origin with msg.sender</span>
<span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>); <span class="code-comment">// Correct</span></code></div>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Read a Real Transaction on Etherscan</div>
  <div class="example-code"><code><span class="code-comment">1. Go to https://etherscan.io
2. Search for a known DeFi transaction hash, e.g.:
   0x356cfd6f0bfe4d0e1de2de1df93c72e87f29b4e4f4afe66b1d8bfb33f3d1a2e
3. On the transaction page, find:
   - "From" (the EOA that sent the tx)
   - "To" (contract or EOA that received it)
   - "Value" (ETH sent)
   - "Input Data" → click "Decode Input Data" to see the function call
   - "Gas Used / Gas Limit" — efficiency ratio
   - "Nonce" — how many txs this address has sent
   
Key exercise: Find the "Input Data" tab and decode it.
You'll see the function name + arguments clearly.</span></code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Using tx.origin for Authentication</div>
  <p>Always use <code>msg.sender</code> for auth checks, never <code>tx.origin</code>. The only legitimate use of <code>tx.origin</code> is to check "was this transaction started by an EOA (not a contract)?" — but even that pattern is problematic and should be avoided.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Assuming msg.sender is Always an EOA</div>
  <p>In contract-to-contract calls, <code>msg.sender</code> is a contract address. If your function has logic like "only an EOA can call this", you cannot reliably enforce it on-chain. The common trick of checking <code>msg.sender == tx.origin</code> prevents contract callers, but note that some chains (with account abstraction) may change this assumption.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Thinking ETH is Stored in the Wallet App</div>
  <p>ETH balances are stored in the blockchain's world state, indexed by address. Deleting MetaMask doesn't delete your ETH. Recovering a seed phrase on a new device gives you full access again. But lose the seed phrase → lose the ETH forever, no matter how much you paid for MetaMask Premium.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Fact</th><th>Security Relevance</th></tr>
  </thead>
  <tbody>
    <tr><td>EOA</td><td>Controlled by private key, initiates txs</td><td>Compromised key = total loss</td></tr>
    <tr><td>Contract Account</td><td>Controlled by code, reactive only</td><td>Bugs in code = exploitable</td></tr>
    <tr><td>Private Key</td><td>256-bit random number, never share</td><td>Loss = permanent, no recovery</td></tr>
    <tr><td>Address</td><td>Last 20 bytes of keccak256(pubkey)</td><td>Pseudonymous, not anonymous</td></tr>
    <tr><td>Transaction Nonce</td><td>Incrementing counter per sender</td><td>Prevents replay attacks</td></tr>
    <tr><td>msg.sender</td><td>Immediate caller of the function</td><td>Use for auth, not tx.origin</td></tr>
    <tr><td>tx.origin</td><td>EOA that initiated the entire chain</td><td>NEVER use for authentication</td></tr>
    <tr><td>tx.data</td><td>ABI-encoded function call</td><td>Can encode arbitrary calls</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://ethereum.org/en/developers/docs/accounts/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Ethereum.org — Accounts Explained</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.soliditylang.org/en/latest/units-and-global-variables.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity — Global Variables (msg, tx, block)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-115" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6A8;</div>
    <div class="resource-content">
      <div class="resource-type">Vulnerability DB</div>
      <div class="resource-title">SWC-115: tx.origin Authentication Bypass</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://etherscan.io" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Etherscan — Explore Real Transactions</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/transactions/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DC;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Ethereum Transactions — Full Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
