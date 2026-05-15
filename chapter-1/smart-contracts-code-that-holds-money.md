---
layout: lesson
title: "Smart Contracts: Code That Holds Money"
lesson_id: "l1-4"
lesson_slug: "smart-contracts-code-that-holds-money"
chapter_id: 1
lesson_order: 4
level: beginner
time: "25 min"
---

<p>A <strong>smart contract</strong> is a program stored on the blockchain that automatically executes when predefined conditions are met. No bank. No lawyer. No middleman. The code is the agreement — and it holds real money.</p>

<h2>The Vending Machine Analogy</h2>

<p>The best mental model for a smart contract is a vending machine:</p>

<div class="example">
  <div class="example-header">&#x1F99E; Vending Machine vs Smart Contract</div>
  <div class="example-code"><code><span class="code-comment">Vending Machine:
  You insert $2.00
  You press B4 (Chips)
  Machine automatically dispenses chips
  No cashier needed
  Rules are mechanical — cannot be bribed

Smart Contract:
  You send 0.5 ETH
  You call buyToken(tokenId)
  Contract automatically transfers token to you
  No intermediary needed
  Rules are in code — cannot be bribed or overridden</span></code></div>
</div>

<p>The critical difference: the vending machine lives in one physical location. The smart contract lives on thousands of computers simultaneously and is enforced by cryptographic consensus — not by any single party.</p>

<h2>How Smart Contracts Differ from Web APIs</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Traditional Web API</th><th>Smart Contract</th></tr>
  </thead>
  <tbody>
    <tr><td>Code is visible to everyone?</td><td>No (private server-side code)</td><td>Yes (verified on blockchain)</td></tr>
    <tr><td>Can hold money?</td><td>No (payments go to bank)</td><td>Yes (ETH/tokens stored in contract)</td></tr>
    <tr><td>Can be updated?</td><td>Yes (redeploy anytime)</td><td>No (immutable unless proxied)</td></tr>
    <tr><td>Who controls execution?</td><td>The company's servers</td><td>The Ethereum network (no one)</td></tr>
    <tr><td>Can be censored?</td><td>Yes (company decides)</td><td>No (anyone can call it)</td></tr>
    <tr><td>Bug discovered?</td><td>Patch and redeploy</td><td>Fork, upgrade proxy, or accept loss</td></tr>
    <tr><td>Source of trust</td><td>Trust the company</td><td>Trust the verified code</td></tr>
    <tr><td>Who audits it?</td><td>Company's QA team</td><td>External security auditors (public code)</td></tr>
  </tbody>
</table>

<h2>Contract Deployment — What Actually Happens</h2>

<div class="example">
  <div class="example-header">&#x1F680; Deployment Lifecycle</div>
  <div class="example-code"><code><span class="code-comment">Step 1: Write Solidity source code
  You write: MyToken.sol

Step 2: Compile to bytecode
  solc MyToken.sol --bin --abi
  → MyToken.bin (bytecode for EVM execution)
  → MyToken.abi (interface definition for callers)

Step 3: Send a deployment transaction
  from: 0xYou
  to: null (no recipient = contract deployment)
  data: 0x6080604052... (your bytecode + constructor args)
  value: 0 (or initial ETH if constructor is payable)

Step 4: EVM creates the contract
  Contract address = keccak256(rlp(deployerAddress, nonce))[12:]
  → 0xContractAddress is deterministic from deployer + nonce
  Bytecode is stored permanently at that address

Step 5: Constructor runs ONCE
  Any initialization code runs
  Constructor is NOT stored — only the runtime bytecode remains

Step 6: Contract is live
  Anyone can call it using its ABI
  Address never changes
  Code never changes (unless proxy pattern used)</span></code></div>
</div>

<h2>The EVM — Stack Machine Execution Model</h2>

<p>The Ethereum Virtual Machine is a <strong>stack-based machine</strong>. Unlike register-based CPUs, the EVM operates on a stack of 256-bit words. Understanding this helps when reading exploit traces and decompiled bytecode.</p>

<div class="example">
  <div class="example-header">&#x1F5A5;&#xFE0F; EVM Stack Machine (Simplified)</div>
  <div class="example-code"><code><span class="code-comment">Solidity: a + b * c

Compiles to EVM opcodes:
  PUSH1 0x05   // Push 'c' (value 5) onto stack
  PUSH1 0x03   // Push 'b' (value 3) onto stack
  MUL          // Pop b and c, push (b * c = 15)
  PUSH1 0x02   // Push 'a' (value 2) onto stack
  ADD          // Pop a and (b*c), push (a + b*c = 17)

Stack state visualized:
  After PUSH c:  [5]
  After PUSH b:  [3, 5]
  After MUL:     [15]      (3*5=15, both popped, 15 pushed)
  After PUSH a:  [2, 15]
  After ADD:     [17]      (2+15=17, both popped, 17 pushed)

Key properties:
  Stack depth: max 1,024 items (stack too deep = revert)
  Word size: 256 bits (32 bytes) — everything is uint256 internally
  Memory: byte-addressable, temporary (cleared after tx)
  Storage: persistent key-value store (survives transactions)</span></code></div>
</div>

<h2>State Variables vs Local Variables — Storage Locations</h2>

<div class="example">
  <div class="example-header">&#x1F4CA; Storage Locations Explained</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">StorageExample</span> {
    <span class="code-comment">// STATE VARIABLES — stored in CONTRACT STORAGE (persistent, expensive)</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> totalSupply;      <span class="code-comment">// Lives at storage slot 0</span>
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;            <span class="code-comment">// Lives at storage slot 1</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) balances;  <span class="code-comment">// keccak256(key, slot) for each entry</span>

    <span class="code-keyword">function</span> <span class="code-function">example</span>(<span class="code-keyword">uint256</span> input) <span class="code-keyword">external</span> {
        <span class="code-comment">// LOCAL VARIABLE — stored in MEMORY (temporary, cheap)</span>
        <span class="code-keyword">uint256</span> localVar = input * <span class="code-number">2</span>;    <span class="code-comment">// Gone when function returns</span>

        <span class="code-comment">// CALLDATA — input data, read-only, cheapest</span>
        <span class="code-comment">// function params marked 'calldata' stay in the tx input buffer</span>

        <span class="code-comment">// Reading storage is expensive! Cache it:</span>
        <span class="code-keyword">uint256</span> cachedSupply = totalSupply;  <span class="code-comment">// One SLOAD (2,100 gas)</span>
        <span class="code-keyword">for</span> (<span class="code-keyword">uint</span> i = <span class="code-number">0</span>; i &lt; <span class="code-number">10</span>; i++) {
            <span class="code-comment">// Use cachedSupply (memory, 3 gas) not totalSupply (storage, 2,100 gas)</span>
            <span class="code-function">doSomething</span>(cachedSupply);
        }
    }
}</code></div>
</div>

<h2>A Complete Real Example — The Simple Bank</h2>

<p>Here is a complete contract that demonstrates all the core concepts. We will walk through it line by line:</p>

<div class="example">
  <div class="example-header">&#x1F3E6; Simple Bank Contract — Full Annotated Example</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.20</span>;

<span class="code-keyword">contract</span> <span class="code-function">SimpleBank</span> {
    <span class="code-comment">// ═══ STATE VARIABLES (live in contract storage) ═══</span>

    <span class="code-comment">// Tracks how much ETH each address has deposited</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">private</span> balances;

    <span class="code-comment">// Who controls admin functions</span>
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;

    <span class="code-comment">// ═══ EVENTS (cheap storage in logs, not queryable by contracts) ═══</span>
    <span class="code-keyword">event</span> <span class="code-function">Deposited</span>(<span class="code-keyword">address indexed</span> user, <span class="code-keyword">uint256</span> amount);
    <span class="code-keyword">event</span> <span class="code-function">Withdrawn</span>(<span class="code-keyword">address indexed</span> user, <span class="code-keyword">uint256</span> amount);

    <span class="code-comment">// ═══ CONSTRUCTOR (runs exactly once at deployment) ═══</span>
    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;  <span class="code-comment">// Deployer becomes owner</span>
    }

    <span class="code-comment">// ═══ DEPOSIT: Accepts ETH and records the balance ═══</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> {
        <span class="code-comment">// msg.value: ETH sent with this transaction (in wei)</span>
        <span class="code-keyword">require</span>(msg.value &gt; <span class="code-number">0</span>, <span class="code-string">"Must deposit something"</span>);
        balances[msg.sender] += msg.value;
        <span class="code-keyword">emit</span> <span class="code-function">Deposited</span>(msg.sender, msg.value);
    }

    <span class="code-comment">// ═══ WITHDRAW: Sends ETH back to the caller ═══</span>
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-comment">// CHECKS: Verify preconditions</span>
        <span class="code-keyword">require</span>(balances[msg.sender] &gt;= amount, <span class="code-string">"Insufficient balance"</span>);

        <span class="code-comment">// EFFECTS: Update state BEFORE the external call (prevents reentrancy)</span>
        balances[msg.sender] -= amount;

        <span class="code-comment">// INTERACTIONS: External call last</span>
        (<span class="code-keyword">bool</span> success, ) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(success, <span class="code-string">"Transfer failed"</span>);

        <span class="code-keyword">emit</span> <span class="code-function">Withdrawn</span>(msg.sender, amount);
    }

    <span class="code-comment">// ═══ VIEW: Read-only, no state change, no gas when called externally ═══</span>
    <span class="code-keyword">function</span> <span class="code-function">getBalance</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> balances[user];
    }

    <span class="code-comment">// ═══ FALLBACK: Catches ETH sent directly to contract address ═══</span>
    <span class="code-keyword">receive</span>() <span class="code-keyword">external payable</span> {
        <span class="code-comment">// Called when ETH is sent with no data</span>
        balances[msg.sender] += msg.value;
        <span class="code-keyword">emit</span> <span class="code-function">Deposited</span>(msg.sender, msg.value);
    }
}</code></div>
</div>

<h2>Contract Interactions: How Contracts Call Each Other</h2>

<div class="example">
  <div class="example-header">&#x1F4DE; Call Types — EOA, Contract, and Delegatecall</div>
  <div class="example-code"><code><span class="code-comment">1. EOA → Contract (standard transaction)
   Alice sends tx → calls myContract.doSomething()
   msg.sender = Alice, msg.value = tx.value

2. Contract → Contract (external call)
   MyContract.doSomething() calls OtherContract.helper()
   Inside OtherContract: msg.sender = MyContract address

3. CALL: execute other contract's code in OTHER contract's context
   otherContract.call(data)
   → OtherContract's storage is modified
   → msg.sender = MyContract

4. DELEGATECALL: execute other contract's code in YOUR context
   otherContract.delegatecall(data)
   → YOUR storage is modified (not OtherContract's!)
   → msg.sender = original caller (preserved!)
   → This is HOW PROXY CONTRACTS WORK
   → Also how STORAGE COLLISION vulnerabilities happen</span></code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Security Implication: delegatecall Is Dangerous</div>
  <p><code>delegatecall</code> executes external code in your contract's own storage context. If the called contract has a storage layout that differs from yours, it can overwrite critical variables. The Parity Multisig wallet hack ($150M frozen) exploited <code>delegatecall</code> with an unprotected initialization function. Always audit the storage layout compatibility when using <code>delegatecall</code>.</p>
</div>

<h2>Upgradability Patterns — Proxies and Their Risks</h2>

<div class="example">
  <div class="example-header">&#x1F504; The Proxy Pattern (How Upgradeable Contracts Work)</div>
  <div class="example-code"><code><span class="code-comment">Standard (non-upgradeable):
  User → MyContract (logic + storage in same contract)
  Cannot change logic without redeploying to new address

Proxy Pattern:
  User → ProxyContract → ImplementationContract
         (stores data)    (has the logic)

  ProxyContract: stores all state, delegates calls via delegatecall
  ImplementationContract: has all the logic, no state

  To "upgrade": admin changes which ImplementationContract proxy points to
  User address never changes — seamless for users

Risks introduced by proxy pattern:
  1. Storage collision: Proxy and Implementation must agree on storage layout
  2. Initialization: Implementation's constructor doesn't run — must call init()
  3. Centralization: Who controls the upgrade? Can they steal funds?
  4. Selfdestruct: If implementation selfdestructs, proxy becomes useless
  5. Function clashes: Proxy's functions (upgradeTo) vs Implementation's functions</span></code></div>
</div>

<h2>Solidity Contract Structure Overview</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Full Contract Structure Template</div>
  <div class="example-code"><code><span class="code-comment">// 1. License identifier (required)</span>
<span class="code-comment">// SPDX-License-Identifier: MIT</span>

<span class="code-comment">// 2. Compiler version</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.20</span>;

<span class="code-comment">// 3. Imports</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/access/Ownable.sol"</span>;

<span class="code-comment">// 4. Interfaces (define external contract ABIs)</span>
<span class="code-keyword">interface</span> <span class="code-function">IToken</span> {
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>);
}

<span class="code-comment">// 5. Libraries</span>
<span class="code-comment">// 6. Errors (custom errors, cheaper than strings)</span>
<span class="code-keyword">error</span> <span class="code-function">InsufficientBalance</span>(<span class="code-keyword">uint256</span> requested, <span class="code-keyword">uint256</span> available);

<span class="code-comment">// 7. Main contract</span>
<span class="code-keyword">contract</span> <span class="code-function">MyContract</span> <span class="code-keyword">is</span> <span class="code-function">Ownable</span> {
    <span class="code-comment">// 7a. Type declarations</span>
    <span class="code-keyword">enum</span> <span class="code-function">Status</span> { Active, Paused, Ended }

    <span class="code-comment">// 7b. State variables</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MAX_SUPPLY = <span class="code-number">1_000_000</span>;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public immutable</span> deployedAt;
    Status <span class="code-keyword">public</span> status;

    <span class="code-comment">// 7c. Events</span>
    <span class="code-keyword">event</span> <span class="code-function">StatusChanged</span>(Status newStatus);

    <span class="code-comment">// 7d. Modifiers</span>
    <span class="code-keyword">modifier</span> <span class="code-function">whenActive</span>() {
        <span class="code-keyword">require</span>(status == Status.Active);
        <span class="code-keyword">_</span>;
    }

    <span class="code-comment">// 7e. Constructor</span>
    <span class="code-keyword">constructor</span>() <span class="code-function">Ownable</span>(msg.sender) {
        deployedAt = block.timestamp;
        status = Status.Active;
    }

    <span class="code-comment">// 7f. Functions (external, public, internal, private)</span>
    <span class="code-keyword">receive</span>() <span class="code-keyword">external payable</span> {}
    <span class="code-keyword">fallback</span>() <span class="code-keyword">external payable</span> {}
}</code></div>
</div>

<h2>Common Beginner Mistakes</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Missing payable Keyword</div>
  <p>If you want your function to receive ETH, mark it <code>payable</code>. Without it, any ETH sent with the call will cause the transaction to revert. Many tokens have been lost this way — users trying to send ETH to a non-payable contract address (not a function, but the contract directly) will have their transactions fail.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Wrong Visibility — Unintended Public Functions</div>
  <p>Functions default to <code>public</code> in older Solidity (pre-0.5). In 0.8.x you must specify visibility — but beginner errors still happen. An admin function accidentally left <code>public</code> instead of <code>onlyOwner</code> means anyone can call it. The $34M Nomad bridge hack had a related root cause.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: No Access Control on Critical Functions</div>
  <p>Functions that change ownership, pause the contract, upgrade the implementation, or withdraw funds MUST be access-controlled. The most common audit finding: a function that should be <code>onlyOwner</code> but has no modifier at all.</p>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Security Mindset: Every Line Is an Attack Surface</div>
  <p>Traditional software security cares about data leaks and service outages. Smart contract security also cares about direct financial theft. <strong>Every line of Solidity code that touches ETH or ERC-20 tokens is potentially an attack surface.</strong> A security-conscious developer asks of every function: "What is the worst thing an adversarial caller could do here?" Before you write production smart contracts, have them audited by professionals.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Fact</th><th>Security Implication</th></tr>
  </thead>
  <tbody>
    <tr><td>Smart Contract</td><td>Immutable code on blockchain</td><td>Bugs are permanent — audit before deploy</td></tr>
    <tr><td>Deployment</td><td>One-time bytecode storage at address</td><td>Address fixed — cannot patch code</td></tr>
    <tr><td>Storage</td><td>Persistent key-value per contract</td><td>Expensive to write, public to read</td></tr>
    <tr><td>constructor()</td><td>Runs once at deploy, not stored</td><td>Init bugs are a common attack vector</td></tr>
    <tr><td>delegatecall</td><td>Runs code in caller's storage context</td><td>Storage collision can wipe state</td></tr>
    <tr><td>Proxy pattern</td><td>Upgradeable contracts via delegatecall</td><td>Adds centralization and storage risks</td></tr>
    <tr><td>payable</td><td>Required to receive ETH</td><td>Missing = ETH send reverts</td></tr>
    <tr><td>receive()</td><td>Handles plain ETH sends</td><td>Can be exploited for unexpected ETH</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Solidity Documentation — Full Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/smart-contracts/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Ethereum.org — Smart Contracts Introduction</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Library Reference</div>
      <div class="resource-title">OpenZeppelin Contracts — Security Patterns</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Best Practices</div>
      <div class="resource-title">Consensys Smart Contract Best Practices</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://remix.ethereum.org" target="_blank" class="resource-card">
    <div class="resource-icon">&#x2699;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Remix IDE — Browser-Based Solidity Playground</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
