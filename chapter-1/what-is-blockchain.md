---
layout: lesson
title: "What is a Blockchain?"
lesson_id: "l1-1"
lesson_slug: "what-is-blockchain"
chapter_id: 1
lesson_order: 1
level: beginner
time: "20 min"
---

<p>Before diving into smart contract security, you need a solid mental model of what a blockchain actually is. The best analogy: think of it as a <strong>shared spreadsheet that the entire world can read, but that no single person can secretly edit</strong>. Unlike a normal database controlled by one company, a blockchain is maintained by thousands of computers simultaneously — and they all agree on what the data says.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Database Analogy</div>
  <p>A traditional database (like MySQL or PostgreSQL) is controlled by one organization. They can change records, delete rows, or go offline. A blockchain replaces that central authority with cryptographic math and a global network — no single party can alter history unilaterally.</p>
</div>

<h2>Blockchain vs Traditional Database</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Traditional Database (SQL)</th><th>Blockchain</th></tr>
  </thead>
  <tbody>
    <tr><td>Who controls it?</td><td>One company / admin</td><td>All nodes collectively</td></tr>
    <tr><td>Can data be changed?</td><td>Yes, easily</td><td>Practically impossible once confirmed</td></tr>
    <tr><td>Who can read it?</td><td>Whoever has permission</td><td>Anyone (public chains)</td></tr>
    <tr><td>Speed</td><td>Thousands of writes/sec</td><td>10-30 transactions/sec (Ethereum)</td></tr>
    <tr><td>Cost to write</td><td>Near zero</td><td>Gas fee (real money)</td></tr>
    <tr><td>Downtime</td><td>Possible (server crashes)</td><td>Never (globally distributed)</td></tr>
    <tr><td>Trust model</td><td>Trust the company</td><td>Trust the math and code</td></tr>
    <tr><td>Privacy</td><td>Data can be private</td><td>All data is public by default</td></tr>
  </tbody>
</table>

<h2>Block Anatomy — What's Inside a Block?</h2>

<p>Every block in the chain is a data structure containing several key fields. Here is what a simplified block looks like in JSON format:</p>

<div class="example">
  <div class="example-header">&#x1F4CB; Block Data Structure</div>
  <div class="example-code"><code><span class="code-comment">// Simplified Ethereum block structure</span>
{
  <span class="code-string">"blockNumber"</span>: <span class="code-number">19500000</span>,
  <span class="code-string">"hash"</span>: <span class="code-string">"0x4a3b...f9e2"</span>,          <span class="code-comment">// SHA-256 fingerprint of THIS block</span>
  <span class="code-string">"parentHash"</span>: <span class="code-string">"0x7c1d...a4b8"</span>,    <span class="code-comment">// Hash of the PREVIOUS block</span>
  <span class="code-string">"timestamp"</span>: <span class="code-number">1710000000</span>,          <span class="code-comment">// Unix timestamp</span>
  <span class="code-string">"miner"</span>: <span class="code-string">"0xd3cd...8f12"</span>,          <span class="code-comment">// Validator who proposed this block</span>
  <span class="code-string">"nonce"</span>: <span class="code-string">"0x0000000000000000"</span>,    <span class="code-comment">// Used in Proof of Work (now 0 in PoS)</span>
  <span class="code-string">"gasLimit"</span>: <span class="code-number">30000000</span>,             <span class="code-comment">// Max gas this block can consume</span>
  <span class="code-string">"gasUsed"</span>: <span class="code-number">14532891</span>,              <span class="code-comment">// Actual gas used</span>
  <span class="code-string">"transactions"</span>: [                   <span class="code-comment">// List of all txs in this block</span>
    <span class="code-string">"0xabc...001"</span>,
    <span class="code-string">"0xabc...002"</span>,
    <span class="code-comment">// ... up to ~200 transactions</span>
  ],
  <span class="code-string">"stateRoot"</span>: <span class="code-string">"0x9f2a...c3e1"</span>,      <span class="code-comment">// Merkle root of ALL account states</span>
  <span class="code-string">"transactionsRoot"</span>: <span class="code-string">"0x5b7f...d2a9"</span>, <span class="code-comment">// Merkle root of transactions</span>
  <span class="code-string">"receiptsRoot"</span>: <span class="code-string">"0x3e8c...f1b4"</span>    <span class="code-comment">// Merkle root of tx receipts</span>
}</code></div>
</div>

<h3>Key Fields Explained</h3>
<ul>
  <li><strong>hash</strong>: A cryptographic fingerprint (SHA-3/Keccak256) of all block contents. Change anything in the block and the hash changes completely.</li>
  <li><strong>parentHash</strong>: This is what creates the "chain". Every block references the block before it. This linkage makes history tamper-evident.</li>
  <li><strong>stateRoot</strong>: A Merkle root that captures the entire state of all accounts (balances, contract storage) after this block's transactions executed.</li>
  <li><strong>gasUsed / gasLimit</strong>: Ethereum limits computation per block. These fields track how much was used versus the maximum allowed.</li>
</ul>

<h2>How the Chain Is Formed — The Linked Hash Diagram</h2>

<p>The critical insight of blockchain design is that each block contains the hash of the previous block. This creates a chain where any tampering is immediately detectable:</p>

<div class="example">
  <div class="example-header">&#x1F517; Chain Linkage (ASCII Diagram)</div>
  <div class="example-code"><code><span class="code-comment">┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
│     Block #100      │    │     Block #101      │    │     Block #102      │
│─────────────────────│    │─────────────────────│    │─────────────────────│
│ hash: 0x7c1d...     │◄───│ parentHash: 0x7c1d  │    │ parentHash: 0x4a3b  │
│ parentHash: 0x3f2a  │    │ hash: 0x4a3b...     │◄───│ hash: 0x8e5c...     │
│ transactions: [...]  │    │ transactions: [...]  │    │ transactions: [...]  │
│ timestamp: 12000000 │    │ timestamp: 12000012 │    │ timestamp: 12000024 │
└─────────────────────┘    └─────────────────────┘    └─────────────────────┘

If you change ANY data in Block #100:
  → Its hash changes to 0xXXXX
  → Block #101's parentHash now DOESN'T MATCH
  → Block #102's parentHash doesn't match either
  → The ENTIRE chain from that point forward is invalidated
  → All honest nodes REJECT your modified version</span></code></div>
</div>

<p>To successfully rewrite history, an attacker would need to redo the cryptographic work for the altered block AND every block that came after it — while the rest of the network is adding new blocks. On Ethereum with thousands of validators, this is computationally infeasible.</p>

<h2>Consensus Mechanisms: How Nodes Agree</h2>

<p>A blockchain is useless without a way for thousands of independent nodes to agree on which version of history is correct. This is called a <strong>consensus mechanism</strong>.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Proof of Work (PoW)</th><th>Proof of Stake (PoS)</th></tr>
  </thead>
  <tbody>
    <tr><td>How you earn right to add a block</td><td>Solve a hard math puzzle (hashing)</td><td>Lock up (stake) ETH as collateral</td></tr>
    <tr><td>Who does it?</td><td>Miners with GPUs/ASICs</td><td>Validators with 32 ETH staked</td></tr>
    <tr><td>Energy usage</td><td>Massive (as much as a country)</td><td>~99.95% less than PoW</td></tr>
    <tr><td>Attack cost</td><td>Buy 51% of mining hardware</td><td>Buy 33%+ of staked ETH ($20B+)</td></tr>
    <tr><td>Used by</td><td>Bitcoin, Litecoin</td><td>Ethereum (since The Merge, Sep 2022)</td></tr>
    <tr><td>Slashing</td><td>No (just wasted electricity)</td><td>Yes — bad validators lose staked ETH</td></tr>
    <tr><td>Finality</td><td>Probabilistic (6 confirmations)</td><td>Economic finality (~2 epochs / 13 min)</td></tr>
  </tbody>
</table>

<h3>Why Proof of Stake Matters for Security Auditors</h3>
<p>Under PoS, validators are pseudorandom — you cannot predict exactly which validator will propose the next block. However, the validator does know they will propose a block a few slots in advance. This is relevant for <strong>MEV (Maximal Extractable Value)</strong> and <strong>sandwich attack</strong> vulnerabilities that auditors encounter in DeFi protocols.</p>

<h2>Decentralization — Why No Single Point of Failure</h2>

<p>Ethereum has over <strong>8,000 nodes</strong> worldwide. Each node holds a complete copy of the blockchain. Here is what that network looks like:</p>

<div class="example">
  <div class="example-header">&#x1F310; Node Network (Simplified)</div>
  <div class="example-code"><code><span class="code-comment">         [Node - Tokyo]
               |
[Node - NYC]--[Node - Frankfurt]--[Node - London]
               |                       |
        [Node - Sydney]         [Node - Seoul]
               |
        [Node - Singapore]

Every node has:
  ✓ Full copy of all blocks since genesis
  ✓ Current state of every account
  ✓ Independent ability to verify all transactions
  ✓ Ability to reject invalid blocks

If Frankfurt goes offline → rest of network continues
If 1000 nodes are hacked → 7000+ honest nodes dominate
If one country bans Ethereum → nodes in other countries continue</span></code></div>
</div>

<h2>Immutability — Why Bugs Are Permanent</h2>

<p>When data is written to the blockchain and confirmed in a finalized block, it cannot be changed. This is Ethereum's greatest security property — and its greatest operational risk.</p>

<div class="example">
  <div class="example-header">&#x1F512; What Immutability Means in Practice</div>
  <div class="example-code"><code><span class="code-comment">Traditional web app:
  1. Discover SQL injection vulnerability
  2. Push patch to server
  3. Database records corrected
  4. Users unaffected
  Time to fix: hours

Ethereum smart contract:
  1. Discover reentrancy vulnerability
  2. Contract address is PERMANENT — cannot be updated
  3. All ETH locked in contract is accessible to attacker
  4. Options: emergency pause (if coded in), upgrade proxy (if designed for it),
     convince users to migrate, or accept the loss
  Time to fix: N/A — the bug is in immutable code

Real examples:
  - The DAO hack (2016): $60M stolen, required a hard fork to reverse
  - Parity multisig (2017): $150M frozen PERMANENTLY (not stolen, just frozen)
  - Ronin Bridge (2022): $625M stolen, no recovery from on-chain code</span></code></div>
</div>

<h2>The Ethereum Virtual Machine (EVM)</h2>

<p>Ethereum is not just a ledger of transactions. It is a <strong>world computer</strong> — a globally distributed virtual machine that executes code. The EVM is what makes smart contracts possible.</p>

<div class="example">
  <div class="example-header">&#x1F5A5;&#xFE0F; EVM Execution Model</div>
  <div class="example-code"><code><span class="code-comment">When you call a smart contract function:

1. Your transaction carries:
   - Target contract address
   - Function selector (4 bytes)
   - Encoded arguments
   - ETH value (optional)
   - Gas limit

2. Every Ethereum node runs the EVM:
   - Loads contract bytecode from state
   - Executes opcodes one by one
   - Each opcode costs gas
   - State changes are tracked

3. All nodes reach IDENTICAL results:
   - Same bytecode + same inputs = same output (deterministic)
   - This is how global consensus on state is maintained

4. If gas runs out mid-execution:
   - Transaction REVERTS (all state changes undone)
   - But you STILL PAY for the gas consumed</span></code></div>
</div>

<h2>Common Misconceptions</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Misconception: "Blockchain is Private"</div>
  <p>Public blockchains like Ethereum are completely transparent. Every transaction, every contract call, every storage write is visible to anyone. There is no privacy by default. Auditors can see every historical exploit transaction on Etherscan. If you write sensitive data (passwords, private keys, personal info) to a smart contract — even in a "private" variable — it is readable by anyone who queries the node's state.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Misconception: "Decentralized = Anonymous"</div>
  <p>Addresses are pseudonymous, not anonymous. Every transaction from an address is permanently public. Chain analysis firms (Chainalysis, TRM Labs) can often de-anonymize wallets by correlating on-chain patterns with off-chain data (exchanges with KYC, IP addresses, etc.). Most hackers who stole crypto have eventually been identified.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Misconception: "Smart Contracts Are Smart"</div>
  <p>Smart contracts are dumb programs that execute exactly what they are coded to do — including their bugs. There is no AI, no judgment, no error recovery. If you coded <code>transfer(attacker, balance)</code> to be reachable by anyone, the contract will happily do it.</p>
</div>

<h2>Why Auditors Must Understand This</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Security Implication: Immutable = Permanent Bugs</div>
  <p>When you audit a smart contract, you are the <strong>last line of defense</strong>. Once deployed, a vulnerable contract cannot be patched like a web app. The bug lives on the blockchain forever. The total value locked (TVL) in DeFi protocols routinely exceeds $50 billion. A single critical vulnerability can result in a loss that cannot be undone. This is why smart contract auditing pays extremely well — and why precision matters.</p>
</div>

<h2>Step-by-Step: What Happens When You Send ETH</h2>

<div class="example">
  <div class="example-header">&#x1F4B8; Transaction Lifecycle</div>
  <div class="example-code"><code><span class="code-comment">You: "Send 1 ETH to Alice"

Step 1 — Sign the transaction
  Your wallet signs the tx with your private key
  Nobody can forge this signature without your key

Step 2 — Broadcast to the network
  Transaction enters the mempool (waiting room)
  All nodes see it immediately
  It is NOT yet confirmed

Step 3 — Validator picks it up
  A validator building the next block selects your tx
  Higher gas price = higher chance of being included sooner
  This is the basis of MEV (miners/validators reordering txs for profit)

Step 4 — Block is proposed and validated
  Other validators check: Is the signature valid? Enough gas? No double-spend?
  If valid: block is accepted, your tx is now CONFIRMED

Step 5 — Finalization
  After 2 epochs (~13 minutes), the block is economically finalized
  Reversing it would require destroying billions of dollars of staked ETH</span></code></div>
</div>

<h2>Security Implications Box</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; This Is Why Bugs Cost Millions</div>
  <p>In traditional software, a bug costs time and reputation to fix. In blockchain:</p>
  <ul>
    <li>Code is public — anyone can read and probe it</li>
    <li>Exploits are instant — no delay between discovery and attack</li>
    <li>Transactions are irreversible — no chargebacks, no reversals</li>
    <li>Bugs are permanent — cannot patch deployed bytecode</li>
    <li>Value is on-chain — the code directly controls real money</li>
  </ul>
  <p>The <strong>Euler Finance hack (2023)</strong> drained $197M in a single transaction. The <strong>Wormhole bridge hack (2022)</strong> lost $320M due to a signature verification bug. These are not hypotheticals — they are the consequences of shipping vulnerable code to an immutable, public, value-holding system.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Fact</th><th>Why It Matters for Security</th></tr>
  </thead>
  <tbody>
    <tr><td>Blockchain</td><td>Append-only distributed ledger</td><td>Bugs cannot be deleted</td></tr>
    <tr><td>Block Hash</td><td>Cryptographic fingerprint of block data</td><td>Any tamper breaks the chain</td></tr>
    <tr><td>Consensus</td><td>PoW (compute) or PoS (stake)</td><td>Attack cost is extremely high</td></tr>
    <tr><td>Decentralization</td><td>8,000+ independent nodes</td><td>No single point of failure/control</td></tr>
    <tr><td>Immutability</td><td>Finalized blocks cannot be changed</td><td>Deployed code with bugs is permanent</td></tr>
    <tr><td>EVM</td><td>Deterministic world computer</td><td>Same code = same result on all nodes</td></tr>
    <tr><td>Public state</td><td>All data visible on-chain</td><td>Attackers can read your contract too</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://ethereum.org/en/developers/docs/intro-to-ethereum/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Ethereum.org — Intro to Ethereum</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://andersbrownworth.com/blockchain/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3AE;</div>
    <div class="resource-content">
      <div class="resource-type">Interactive Demo</div>
      <div class="resource-title">Anders Brownworth — Blockchain Visual Demo</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/evm/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Ethereum Virtual Machine (EVM) Deep Dive</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content">
      <div class="resource-type">News / Research</div>
      <div class="resource-title">Rekt.news — DeFi Hack Post-Mortems</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/consensus-mechanisms/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Ethereum Consensus Mechanisms Explained</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
