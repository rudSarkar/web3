---
layout: lesson
title: "The EVM: How Ethereum Executes Code"
lesson_id: "l1-5"
lesson_slug: "the-evm"
chapter_id: 1
lesson_order: 5
level: intermediate
time: "35 min"
---

<p>The Ethereum Virtual Machine (EVM) is the beating heart of Ethereum. Every smart contract you read, audit, or write runs inside it. Understanding the EVM at a mechanical level is what separates a developer who writes Solidity from a security researcher who can read raw bytecode, spot hidden logic, and reason about gas griefing attacks. This lesson builds that mental model from the ground up.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; What "Virtual Machine" Means</div>
  <p>A virtual machine is a software-implemented computer that runs inside a real computer. The EVM defines a complete instruction set, memory model, and execution rules. Every Ethereum node runs an EVM implementation — in Go (go-ethereum), Rust (reth), C++ (erigon), or other languages — and they all produce identical results for identical inputs. That determinism is what makes consensus possible.</p>
</div>

<h2>The EVM's Core Properties</h2>

<p>Three properties define the EVM and have direct security implications:</p>

<ul>
  <li><strong>Sandboxed:</strong> Contract code cannot access the host filesystem, network, or OS. The only external data it can read is blockchain state and calldata passed by the caller.</li>
  <li><strong>Deterministic:</strong> Given the same state and input, every node in the world gets the same output. No randomness, no side effects. This is why using <code>block.timestamp</code> or <code>block.prevrandao</code> for randomness is exploitable.</li>
  <li><strong>Quasi-Turing Complete:</strong> The EVM can execute arbitrary logic, but gas limits prevent infinite loops. Every computation must terminate because it must be paid for.</li>
</ul>

<h2>Stack Machine Architecture</h2>

<p>The EVM is a <strong>stack-based machine</strong>. It does not have registers like a CPU. Instead, all operations read their inputs from the top of a stack and push their results back onto it. Understanding the stack is fundamental to reading bytecode.</p>

<div class="example">
  <div class="example-header">&#x1F4CA; EVM Stack — How ADD Works</div>
  <div class="example-code"><code><span class="code-comment">// Solidity: uint256 result = a + b;</span>
<span class="code-comment">// Becomes these EVM opcodes:</span>

PUSH1 0x05    <span class="code-comment">// Push value 5 onto stack.    Stack: [5]</span>
PUSH1 0x03    <span class="code-comment">// Push value 3 onto stack.    Stack: [3, 5]</span>
ADD           <span class="code-comment">// Pop 3 and 5, push 8.        Stack: [8]</span>
              <span class="code-comment">// Stack grows downward in EVM convention</span>

<span class="code-comment">// Stack constraints:</span>
<span class="code-comment">// - Maximum depth: 1,024 elements</span>
<span class="code-comment">// - Each slot: exactly 256 bits (32 bytes)</span>
<span class="code-comment">// - Exceeding 1,024 causes a STACK OVERFLOW — the call reverts</span>
<span class="code-comment">// - This is exploitable: see "Stack Depth Attack" section below</span></code></div>
</div>

<p>The 256-bit word size was deliberately chosen to match two key cryptographic primitives: SHA-3 (Keccak-256) hashes and secp256k1 elliptic curve coordinates used in Ethereum's signature scheme. Both produce 256-bit values, so 256-bit words make crypto operations cheap and natural.</p>

<h2>The EVM Execution Environment</h2>

<p>When a contract executes, the EVM provides five distinct data regions. Each has a different cost profile, persistence model, and security implication:</p>

<div class="example">
  <div class="example-header">&#x1F5C4;&#xFE0F; EVM Data Regions — ASCII Overview</div>
  <div class="example-code"><code><span class="code-comment">┌─────────────────────────────────────────────────────────────────┐</span>
<span class="code-comment">│                    EVM EXECUTION CONTEXT                        │</span>
<span class="code-comment">├──────────────┬──────────────────────────────────────────────────┤</span>
<span class="code-comment">│ STACK        │ 256-bit slots, max 1024 deep, volatile           │</span>
<span class="code-comment">│              │ Used for: operands, return values, local vars    │</span>
<span class="code-comment">│              │ Cost: ~2-3 gas to push/pop                       │</span>
<span class="code-comment">├──────────────┼──────────────────────────────────────────────────┤</span>
<span class="code-comment">│ MEMORY       │ Byte-addressable, expands dynamically, volatile  │</span>
<span class="code-comment">│              │ Used for: abi.encode output, return data, bytes  │</span>
<span class="code-comment">│              │ Cost: grows QUADRATICALLY — 3 gas/word + memory  │</span>
<span class="code-comment">├──────────────┼──────────────────────────────────────────────────┤</span>
<span class="code-comment">│ STORAGE      │ 256-bit → 256-bit map, PERSISTENT across txs    │</span>
<span class="code-comment">│              │ Used for: state variables (balances, settings)   │</span>
<span class="code-comment">│              │ Cost: SSTORE cold = 22,100 gas. SLOAD = 2,100   │</span>
<span class="code-comment">├──────────────┼──────────────────────────────────────────────────┤</span>
<span class="code-comment">│ CALLDATA     │ Read-only input from the transaction caller      │</span>
<span class="code-comment">│              │ Used for: function arguments (cheapest input)    │</span>
<span class="code-comment">│              │ Cost: 4 gas/zero byte, 16 gas/non-zero byte      │</span>
<span class="code-comment">├──────────────┼──────────────────────────────────────────────────┤</span>
<span class="code-comment">│ CODE         │ Immutable bytecode of the contract               │</span>
<span class="code-comment">│              │ Used for: the program itself                     │</span>
<span class="code-comment">│              │ Read via: CODECOPY, EXTCODECOPY, EXTCODESIZE     │</span>
<span class="code-comment">└──────────────┴──────────────────────────────────────────────────┘</span></code></div>
</div>

<h2>Opcodes — The EVM Instruction Set</h2>

<p>Every Solidity statement compiles into one or more opcodes. Each opcode has a fixed gas cost. Here are the most important ones for security researchers:</p>

<table class="comparison-table">
  <thead>
    <tr><th>Opcode</th><th>Hex</th><th>Gas Cost</th><th>What It Does</th><th>Security Note</th></tr>
  </thead>
  <tbody>
    <tr><td>ADD</td><td>0x01</td><td>3</td><td>Pop a, b; push a+b</td><td>Wraps in unchecked blocks</td></tr>
    <tr><td>MUL</td><td>0x02</td><td>5</td><td>Pop a, b; push a*b</td><td>Overflow risk in old Solidity</td></tr>
    <tr><td>SLOAD</td><td>0x54</td><td>2,100 (cold)</td><td>Load from storage slot</td><td>Cache in memory to avoid repeated SLOADs</td></tr>
    <tr><td>SSTORE</td><td>0x55</td><td>22,100 (cold)</td><td>Write to storage slot</td><td>Most expensive op — avoid in loops</td></tr>
    <tr><td>CALL</td><td>0xf1</td><td>100 + gas</td><td>Call another contract</td><td>Reentrancy entry point</td></tr>
    <tr><td>DELEGATECALL</td><td>0xf4</td><td>100 + gas</td><td>Call in caller's context</td><td>Storage collision risk</td></tr>
    <tr><td>STATICCALL</td><td>0xfa</td><td>100 + gas</td><td>Read-only call</td><td>Reverts if callee writes state</td></tr>
    <tr><td>MSTORE</td><td>0x52</td><td>3+</td><td>Write 32 bytes to memory</td><td>Memory expansion costs can surprise</td></tr>
    <tr><td>MLOAD</td><td>0x51</td><td>3+</td><td>Read 32 bytes from memory</td><td>Same expansion cost applies</td></tr>
    <tr><td>KECCAK256</td><td>0x20</td><td>30 + 6/word</td><td>Hash memory region</td><td>Used to compute mapping slots</td></tr>
    <tr><td>JUMPI</td><td>0x57</td><td>10</td><td>Conditional jump</td><td>Core of if/require/loop</td></tr>
    <tr><td>REVERT</td><td>0xfd</td><td>0</td><td>Abort, return error data</td><td>Refunds unused gas</td></tr>
    <tr><td>SELFDESTRUCT</td><td>0xff</td><td>5,000+</td><td>Kill contract, send ETH</td><td>Permanent — never add lightly</td></tr>
  </tbody>
</table>

<h2>From Solidity to Bytecode to Opcodes</h2>

<p>When you compile a Solidity contract, the compiler produces bytecode — a sequence of opcode bytes. Let's trace a simple function all the way down:</p>

<div class="example">
  <div class="example-header">&#x1F527; Solidity → Bytecode → Opcodes</div>
  <div class="example-code"><code><span class="code-comment">// Solidity source:</span>
<span class="code-keyword">function</span> <span class="code-function">add</span>(<span class="code-keyword">uint256</span> a, <span class="code-keyword">uint256</span> b) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> a + b;
}

<span class="code-comment">// Compiled bytecode (hex):</span>
<span class="code-string">0x60806040...771b6020526040519081900360200190f35b</span>

<span class="code-comment">// Disassembled opcodes (simplified — the key arithmetic part):</span>
CALLDATALOAD  <span class="code-comment">// Load parameter 'a' from calldata offset 4</span>
CALLDATALOAD  <span class="code-comment">// Load parameter 'b' from calldata offset 36</span>
ADD           <span class="code-comment">// a + b</span>
MSTORE        <span class="code-comment">// Write result to memory for return</span>
RETURN        <span class="code-comment">// Return 32 bytes from memory</span>

<span class="code-comment">// Tools to disassemble:</span>
<span class="code-comment">// forge inspect MyContract opcodes</span>
<span class="code-comment">// cast disassemble &lt;bytecode&gt;</span>
<span class="code-comment">// https://www.evm.codes/playground</span></code></div>
</div>

<h2>The Call Stack and Context Variables</h2>

<p>Each time a contract calls another contract, a new execution frame is pushed onto the call stack. Each frame has its own <code>msg.sender</code>, <code>msg.value</code>, and execution context. This is critical for understanding cross-contract interactions:</p>

<div class="example">
  <div class="example-header">&#x1F4DE; Call Context Changes Across Frames</div>
  <div class="example-code"><code><span class="code-comment">// EOA (Alice) calls ContractA, which calls ContractB</span>
<span class="code-comment">// Frame 1 — ContractA execution:</span>
<span class="code-comment">//   msg.sender = Alice's address</span>
<span class="code-comment">//   msg.value  = ETH sent by Alice</span>
<span class="code-comment">//   address(this) = ContractA</span>

<span class="code-comment">// Frame 2 — ContractB execution (called by ContractA):</span>
<span class="code-comment">//   msg.sender = ContractA's address  ← NOT Alice!</span>
<span class="code-comment">//   msg.value  = ETH forwarded by ContractA (often 0)</span>
<span class="code-comment">//   address(this) = ContractB</span>

<span class="code-comment">// tx.origin is ALWAYS Alice (the original EOA)</span>
<span class="code-comment">// Using tx.origin for auth is dangerous — ContractA can exploit it</span>

<span class="code-keyword">contract</span> <span class="code-function">VulnerableAuth</span> {
    <span class="code-keyword">address public</span> owner = msg.sender;
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// BUG: tx.origin check can be bypassed via phishing contract</span>
        <span class="code-keyword">require</span>(tx.origin == owner, <span class="code-string">"not owner"</span>);
        payable(owner).transfer(address(<span class="code-keyword">this</span>).balance);
    }
}</code></div>
</div>

<h2>Gas: The Cost of Computation</h2>

<p>Every opcode costs gas. Gas prevents denial-of-service attacks and makes computation economically rational. The most important gas costs for security auditors are storage operations, because they dominate transaction costs and create griefing vectors:</p>

<div class="example">
  <div class="example-header">&#x26FD; Gas Cost Breakdown — Why Storage Is Expensive</div>
  <div class="example-code"><code><span class="code-comment">// Gas costs that matter most (EIP-2929 / post-Berlin):</span>
<span class="code-comment">// SSTORE (cold, new value non-zero):  22,100 gas</span>
<span class="code-comment">// SSTORE (cold, clearing to zero):     5,000 gas  (+ 4800 refund)</span>
<span class="code-comment">// SSTORE (warm, dirty):                  100 gas</span>
<span class="code-comment">// SLOAD  (cold):                       2,100 gas</span>
<span class="code-comment">// SLOAD  (warm):                         100 gas</span>
<span class="code-comment">// ADD / SUB / MUL:                         3-5 gas</span>
<span class="code-comment">// CALL (empty account):               25,000 gas</span>

<span class="code-comment">// Gas griefing example — unbounded array loop:</span>
<span class="code-keyword">contract</span> <span class="code-function">GasGriefing</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> users;

    <span class="code-comment">// Anyone can push to users array — DoS vector!</span>
    <span class="code-keyword">function</span> <span class="code-function">register</span>() <span class="code-keyword">external</span> {
        users.<span class="code-function">push</span>(msg.sender);
    }

    <span class="code-comment">// After 1000 users this may hit block gas limit</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint</span> i = <span class="code-number">0</span>; i &lt; users.length; i++) {
            <span class="code-comment">// 2,100 gas SLOAD + 22,100 gas SSTORE per iteration!</span>
            rewards[users[i]] += <span class="code-number">100</span>;
        }
    }
}</code></div>
</div>

<h2>EVM Precompiles</h2>

<p>Precompiles are special contracts at addresses 0x01 through 0x0a that implement cryptographic operations in native code rather than EVM opcodes. They are dramatically cheaper and faster than equivalent EVM implementations:</p>

<table class="comparison-table">
  <thead>
    <tr><th>Address</th><th>Name</th><th>Purpose</th><th>Security Use</th></tr>
  </thead>
  <tbody>
    <tr><td>0x01</td><td>ecRecover</td><td>Recover signer from ECDSA signature</td><td>Signature verification — malleability risk</td></tr>
    <tr><td>0x02</td><td>SHA2-256</td><td>SHA-256 hash</td><td>Bitcoin compatibility</td></tr>
    <tr><td>0x03</td><td>RIPEMD-160</td><td>RIPEMD hash</td><td>Bitcoin address derivation</td></tr>
    <tr><td>0x04</td><td>identity</td><td>Copy bytes (memcpy)</td><td>Cheap memory copy</td></tr>
    <tr><td>0x05</td><td>modexp</td><td>Modular exponentiation</td><td>RSA, Diffie-Hellman</td></tr>
    <tr><td>0x06-0x08</td><td>BN256 ops</td><td>Elliptic curve pairing</td><td>ZK proof verification</td></tr>
    <tr><td>0x09</td><td>BLAKE2F</td><td>BLAKE2 compression</td><td>Zcash compatibility</td></tr>
  </tbody>
</table>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; ecRecover Signature Malleability</div>
  <p>The <code>ecRecover</code> precompile has a known quirk: for every valid signature <code>(r, s)</code>, the signature <code>(r, n-s)</code> is also valid for the same message. This means an attacker can replay a transaction with a different signature that still verifies. Always use OpenZeppelin's <code>ECDSA.recover()</code> which normalizes <code>s</code> to the lower half.</p>
</div>

<h2>Reading Bytecode: A Practical Auditor Skill</h2>

<p>Sometimes contracts are deployed without verified source code. A security researcher must be able to extract meaning from raw bytecode. Here is the essential toolkit:</p>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Disassemble Bytecode with Foundry</div>
  <div class="example-code"><code><span class="code-comment"># Get bytecode of a deployed contract</span>
cast code 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --rpc-url mainnet

<span class="code-comment"># Disassemble with cast</span>
cast disassemble $(cast code 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --rpc-url mainnet)

<span class="code-comment"># Look for function selectors in bytecode</span>
<span class="code-comment"># First 4 bytes after 0x: the selector routing table</span>
<span class="code-comment"># Pattern: PUSH4 &lt;selector&gt;, EQ, PUSH2 &lt;dest&gt;, JUMPI</span>

<span class="code-comment"># Decode a selector to function name:</span>
cast 4byte 0x70a08231
<span class="code-comment"># Output: balanceOf(address)</span>

<span class="code-comment"># Interactive EVM playground for learning:</span>
<span class="code-comment"># https://www.evm.codes/playground</span></code></div>
</div>

<h2>Security Implications of EVM Architecture</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Stack Depth Limit Attack (Call Depth Attack)</div>
  <p>The EVM enforces a maximum call depth of 1,024. Before EIP-150 (2016), an attacker could pre-fill the call stack to 1,023 frames and then call a victim contract — causing any sub-calls within it to fail silently. Modern contracts are protected by EIP-150's 63/64 gas rule, but re-entrancy and call depth awareness still matter for complex call chains.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Hidden Logic in Unverified Bytecode</div>
  <p>Malicious contracts can hide functionality that doesn't appear in "verified" source code if the deployed bytecode doesn't match what was submitted to Etherscan. Always verify that the on-chain bytecode hash matches the compiled artifact hash. Check for mismatches using <code>forge verify-check</code> or by comparing <code>cast code &lt;addr&gt;</code> against <code>forge inspect MyContract bytecode</code>.</p>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Audit Tip: Look at Opcodes for Hidden SELFDESTRUCT</div>
  <p>Searching the raw bytecode for opcode <code>0xff</code> (SELFDESTRUCT) and <code>0xf4</code> (DELEGATECALL) is a quick sanity check when reviewing suspicious contracts. Even if the Solidity source looks safe, the compiler might generate unexpected bytecode from optimizer or via assembly blocks.</p>
</div>

<h2>Common EVM Security Issues</h2>

<div class="example">
  <div class="example-header">&#x1F6AB; Gas Griefing via Memory Expansion</div>
  <div class="example-code"><code><span class="code-comment">// Memory expansion cost is quadratic — cheap early, expensive late</span>
<span class="code-comment">// Cost formula: 3 * words + words^2 / 512</span>
<span class="code-comment">//</span>
<span class="code-comment">// First 724 bytes: ~3 gas/word (cheap)</span>
<span class="code-comment">// At 1 MB:         ~1500 gas/word (expensive)</span>
<span class="code-comment">// At 100 MB:       gas limit exceeded</span>

<span class="code-keyword">function</span> <span class="code-function">vulnerableConcat</span>(<span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> userInput) <span class="code-keyword">external</span> {
    <span class="code-comment">// If userInput is very large, memory expansion can exhaust gas</span>
    <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> result = <span class="code-keyword">abi</span>.<span class="code-function">encodePacked</span>(prefix, userInput, suffix);
    <span class="code-comment">// Attacker passes 10MB calldata → memory expands → OOG revert</span>
}

<span class="code-comment">// Fix: cap input length</span>
<span class="code-keyword">require</span>(userInput.length &lt;= <span class="code-number">1024</span>, <span class="code-string">"input too large"</span>);</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>The EVM is a 256-bit stack machine with a 1,024-element stack limit, five data regions (stack, memory, storage, calldata, code), and a gas metering system for every opcode.</li>
  <li>Storage operations (SSTORE/SLOAD) are 100-7,000x more expensive than arithmetic — avoid them in loops and cache storage values in memory variables.</li>
  <li>Each cross-contract call creates a new execution frame with a new <code>msg.sender</code>. Never confuse <code>msg.sender</code> with <code>tx.origin</code>.</li>
  <li>Precompiles at 0x01-0x0a provide cheap native crypto operations — ecRecover has signature malleability, always use a wrapper.</li>
  <li>Auditors can read raw bytecode using <code>cast disassemble</code> and <code>cast 4byte</code> to identify hidden selectors or dangerous opcodes even without source code.</li>
  <li>Memory expansion is quadratic — user-controlled input sizes must be capped to prevent gas griefing.</li>
</ul>

<div class="resources">
  <a href="https://www.evm.codes/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">evm.codes — Complete Opcode Reference with Gas Costs</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/evm/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Ethereum.org — EVM Technical Overview</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/CoinCulture/evm-tools/blob/master/analysis/guide.md" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Guide</div>
      <div class="resource-title">EVM Tools — Practical Bytecode Analysis Guide</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://noxx.substack.com/p/evm-deep-dives-the-path-to-shadowy" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Deep Dive</div>
      <div class="resource-title">noxx — EVM Deep Dives: Path to Shadowy Super Coder</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.evm.codes/playground" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3AE;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">EVM Playground — Interactive Opcode Execution</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
