---
layout: lesson
title: "Low-Level Calls: call, delegatecall, staticcall"
lesson_id: "l2-9"
lesson_slug: "low-level-calls"
chapter_id: 2
lesson_order: 9
level: advanced
time: "45 min"
---

<p>Low-level calls are the raw mechanism through which contracts communicate. Every high-level Solidity function call ultimately compiles down to one of these primitives. Understanding them is mandatory for security research because the most dangerous Solidity vulnerabilities — reentrancy, storage collisions, arbitrary code execution — all flow through low-level call mechanics. This lesson covers all three call types in depth, with the real-world exploit patterns that have drained hundreds of millions of dollars.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; The Most Dangerous Feature in Solidity</div>
  <p>Low-level calls bypass Solidity's type system entirely. When you write <code>target.call(data)</code>, the compiler doesn't check whether <code>target</code> implements the function, whether the data is correctly encoded, or whether the return value is valid. Everything is your responsibility. Getting any one of these wrong can result in silent failures, fund loss, or complete contract takeover.</p>
</div>

<h2>High-Level vs Low-Level Calls</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>High-Level (interface call)</th><th>Low-Level (.call)</th></tr>
  </thead>
  <tbody>
    <tr><td>ABI encoding</td><td>Automatic</td><td>Manual (abi.encode...)</td></tr>
    <tr><td>Return value decoding</td><td>Automatic</td><td>Manual (abi.decode)</td></tr>
    <tr><td>Revert propagation</td><td>Automatic — reverts bubble up</td><td>Returns (bool, bytes) — must check manually</td></tr>
    <tr><td>Type checking</td><td>Compile-time</td><td>None — runtime only</td></tr>
    <tr><td>Gas forwarding</td><td>63/64 of remaining gas</td><td>Configurable via {gas: N}</td></tr>
    <tr><td>ETH forwarding</td><td>{value: N} syntax</td><td>{value: N} syntax</td></tr>
  </tbody>
</table>

<h2>The .call() Function</h2>

<div class="example">
  <div class="example-header">&#x1F4DE; .call() — Syntax, Return Values, Usage</div>
  <div class="example-code"><code><span class="code-comment">// .call() returns a tuple: (bool success, bytes memory returnData)</span>
(bool success, <span class="code-keyword">bytes memory</span> data) = target.<span class="code-function">call</span>(
    <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSignature</span>(<span class="code-string">"transfer(address,uint256)"</span>, recipient, amount)
);

<span class="code-comment">// CRITICAL: .call() does NOT revert on failure!</span>
<span class="code-comment">// success == false if the target reverted</span>
<span class="code-comment">// You MUST check the return value:</span>
<span class="code-keyword">require</span>(success, <span class="code-string">"call failed"</span>);

<span class="code-comment">// Decode return data from a successful call:</span>
<span class="code-keyword">uint256</span> result = <span class="code-keyword">abi</span>.<span class="code-function">decode</span>(data, (<span class="code-keyword">uint256</span>));

<span class="code-comment">// Sending ETH with .call (modern best practice):</span>
(bool sent, ) = payable(recipient).<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
<span class="code-keyword">require</span>(sent, <span class="code-string">"ETH transfer failed"</span>);

<span class="code-comment">// Forward specific gas amount (prevent gas griefing):</span>
(bool ok, ) = target.<span class="code-function">call</span>{gas: <span class="code-number">50000</span>, value: <span class="code-number">0</span>}(calldata);

<span class="code-comment">// .call() to address(0) always returns success=true!</span>
<span class="code-comment">// This is a common gotcha — validate target != address(0) first</span></code></div>
</div>

<h2>.transfer() and .send() — Why They Are Deprecated</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; transfer() vs send() vs call() for ETH</div>
  <div class="example-code"><code><span class="code-comment">// .transfer(): 2300 gas stipend, reverts on failure</span>
payable(recipient).<span class="code-function">transfer</span>(amount);
<span class="code-comment">// PROBLEM: 2300 gas is sometimes not enough</span>
<span class="code-comment">// EIP-1884 raised SLOAD cost — contracts with SLOAD in receive() OOG</span>
<span class="code-comment">// Recipient contract's receive() can't do much with 2300 gas</span>

<span class="code-comment">// .send(): 2300 gas stipend, returns bool — does NOT revert</span>
<span class="code-keyword">bool</span> sent = payable(recipient).<span class="code-function">send</span>(amount);
<span class="code-comment">// Worst of both worlds: too little gas AND silent failure</span>

<span class="code-comment">// .call{value:}("") — RECOMMENDED: forwards gas, explicit check</span>
(bool ok, ) = payable(recipient).<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
<span class="code-keyword">require</span>(ok, <span class="code-string">"ETH send failed"</span>);
<span class="code-comment">// Forwards all remaining gas (63/64 rule applies)</span>
<span class="code-comment">// Use nonReentrant modifier when forwarding significant gas</span>

<span class="code-comment">// Summary: use .call{value:} everywhere. Protect with nonReentrant.</span></code></div>
</div>

<h2>delegatecall: Running Code in Your Own Context</h2>

<p><code>delegatecall</code> is the most powerful and most dangerous of the three call types. It runs the callee's bytecode but in the caller's storage, msg.sender, and msg.value context. This is the foundation of every upgradeable proxy pattern:</p>

<div class="example">
  <div class="example-header">&#x1F4E6; delegatecall — Storage Context Diagram</div>
  <div class="example-code"><code><span class="code-comment">// CALL: runs in target's own storage</span>
<span class="code-comment">// Proxy.delegatecall(impl) → runs impl's code in Proxy's storage</span>

<span class="code-comment">┌─────────────────┐         ┌─────────────────┐</span>
<span class="code-comment">│   PROXY         │         │  IMPLEMENTATION │</span>
<span class="code-comment">│ Storage slot 0  │◄────────│  Storage slot 0 │  (proxy slot 0 is written)</span>
<span class="code-comment">│ Storage slot 1  │◄────────│  Storage slot 1 │  (proxy slot 1 is written)</span>
<span class="code-comment">│                 │ delegate│                 │</span>
<span class="code-comment">│ msg.sender=User │  call   │ msg.sender=User  │  (sender preserved!)</span>
<span class="code-comment">│ address(this)   │         │ address(this)=   │  (this = proxy addr)</span>
<span class="code-comment">│  = Proxy        │         │   Proxy          │</span>
<span class="code-comment">└─────────────────┘         └─────────────────┘</span>

<span class="code-comment">// The critical requirement: proxy and impl must have IDENTICAL storage layouts</span>
<span class="code-comment">// If impl has: uint256 value at slot 0</span>
<span class="code-comment">// But proxy has: address owner at slot 0</span>
<span class="code-comment">// → writing to impl's 'value' corrupts proxy's 'owner'!</span></code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F4A3; The Parity Hack — delegatecall to User-Controlled Address</div>
  <div class="example-code"><code><span class="code-comment">// Simplified Parity Wallet pattern (2017, $150M lost)</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableWallet</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">address public</span> library;   <span class="code-comment">// set by owner during deployment</span>

    <span class="code-comment">// FATAL BUG: delegates to user-controlled library address</span>
    <span class="code-keyword">function</span>() <span class="code-keyword">payable public</span> {
        library.<span class="code-function">delegatecall</span>(msg.data);
        <span class="code-comment">// Attacker sets library = their malicious contract</span>
        <span class="code-comment">// Then calls initWallet(attackerAddress) — which runs in THIS storage</span>
        <span class="code-comment">// This overwrites `owner` slot with attacker's address</span>
        <span class="code-comment">// Now attacker can drain all ETH</span>
    }
}

<span class="code-comment">// Fix: NEVER delegatecall to a user-controlled address</span>
<span class="code-comment">// Fix: Validate the target is a specific, immutable contract</span>
<span class="code-comment">// Fix: Use OZ's UUPS or Transparent proxy — hardened patterns</span></code></div>
</div>

<h2>staticcall: Read-Only External Calls</h2>

<div class="example">
  <div class="example-header">&#x1F4D6; staticcall — Enforcing Read-Only Guarantees</div>
  <div class="example-code"><code><span class="code-comment">// staticcall: like call, but reverts if callee tries to write state</span>
<span class="code-comment">// Used automatically by the compiler for 'view' and 'pure' external calls</span>

(bool ok, <span class="code-keyword">bytes memory</span> data) = oracle.<span class="code-function">staticcall</span>(
    <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSignature</span>(<span class="code-string">"latestPrice()"</span>)
);
<span class="code-keyword">require</span>(ok, <span class="code-string">"oracle read failed"</span>);
<span class="code-keyword">uint256</span> price = <span class="code-keyword">abi</span>.<span class="code-function">decode</span>(data, (<span class="code-keyword">uint256</span>));

<span class="code-comment">// staticcall reverts if the target tries to:</span>
<span class="code-comment">// - SSTORE (write storage)</span>
<span class="code-comment">// - LOG (emit events)</span>
<span class="code-comment">// - SELFDESTRUCT</span>
<span class="code-comment">// - CREATE / CREATE2</span>
<span class="code-comment">// - CALL with value</span>

<span class="code-comment">// Security use: use staticcall when you need to call an untrusted</span>
<span class="code-comment">// contract for read data — it prevents the callee from modifying your state</span>
<span class="code-comment">// even if the callee is malicious</span>

<span class="code-comment">// Solidity automatically uses staticcall for interface.function() when</span>
<span class="code-comment">// the function is marked 'view' or 'pure'</span></code></div>
</div>

<h2>Common Vulnerabilities</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Unchecked Return Value — Silent Failure</div>
  <p>The most common low-level call vulnerability is simply not checking the <code>bool success</code> return value. A failed <code>.call()</code> returns <code>false</code> — it doesn't revert the caller. If your contract credits a user's balance after a <code>.call()</code> that silently failed, the user received credit for a transfer that never happened. The Slither detector <code>unchecked-lowlevel</code> specifically catches this pattern.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A3; Reentrancy via .call{value:} — Full Example</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: state updated AFTER external call</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableBank</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = balances[msg.sender];
        <span class="code-keyword">require</span>(amount &gt; <span class="code-number">0</span>);

        <span class="code-comment">// CALL HAPPENS BEFORE STATE UPDATE — reentrant call works!</span>
        (bool ok, ) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"send failed"</span>);

        balances[msg.sender] = <span class="code-number">0</span>;  <span class="code-comment">// too late — already reentered</span>
    }
}

<span class="code-comment">// SAFE: state updated BEFORE external call (CEI pattern)</span>
<span class="code-keyword">contract</span> <span class="code-function">SafeBank</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = balances[msg.sender];
        <span class="code-keyword">require</span>(amount &gt; <span class="code-number">0</span>);
        balances[msg.sender] = <span class="code-number">0</span>;  <span class="code-comment">// EFFECT first</span>
        (bool ok, ) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>); <span class="code-comment">// INTERACT last</span>
        <span class="code-keyword">require</span>(ok, <span class="code-string">"send failed"</span>);
    }
}</code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; User-Supplied calldata in .call()</div>
  <p>Passing user-controlled bytes directly to <code>target.call(userData)</code> is a backdoor. The user can encode any function selector they want, calling arbitrary functions on the target — including admin functions, upgrade functions, or self-destruct. If you must forward user-supplied data, validate the function selector against an allowlist before making the call.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Calling address(0).call() Always Returns True</div>
  <p>Calling the zero address with <code>.call()</code> always returns <code>(true, "")</code> because there is no code at <code>address(0)</code> — the EVM treats it as a successful call to a non-existent account. If your contract sends ETH to an address that might be zero (e.g., before it's initialized), the ETH is lost and the call is reported as successful. Always validate <code>target != address(0)</code> before any <code>.call()</code>.</p>
</div>

<h2>The Address.functionCall() Helper from OpenZeppelin</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — OZ Address Library vs Raw .call()</div>
  <div class="example-code"><code><span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/utils/Address.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SafeCaller</span> {
    <span class="code-keyword">using</span> <span class="code-function">Address</span> <span class="code-keyword">for</span> <span class="code-keyword">address</span>;

    <span class="code-comment">// Address.functionCall adds:</span>
    <span class="code-comment">// 1. Checks target has code (not EOA or address(0))</span>
    <span class="code-comment">// 2. Bubbles up revert reason from failed call</span>
    <span class="code-comment">// 3. Reverts if success == false</span>
    <span class="code-keyword">function</span> <span class="code-function">safeCall</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> data)
        <span class="code-keyword">external returns</span> (<span class="code-keyword">bytes memory</span>) {
        <span class="code-keyword">return</span> target.<span class="code-function">functionCall</span>(data, <span class="code-string">"call failed"</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">safeCallWithValue</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> data, <span class="code-keyword">uint256</span> value)
        <span class="code-keyword">external payable returns</span> (<span class="code-keyword">bytes memory</span>) {
        <span class="code-keyword">return</span> target.<span class="code-function">functionCallWithValue</span>(data, value, <span class="code-string">"call failed"</span>);
    }

    <span class="code-comment">// For delegatecall:</span>
    <span class="code-comment">// target.functionDelegateCall(data, "error") — same safety wrappers</span>
}</code></div>
</div>

<h2>Sending ETH to Contracts Without receive()</h2>

<div class="example">
  <div class="example-header">&#x1F4B8; ETH Forwarding — receive() and fallback() Requirements</div>
  <div class="example-code"><code><span class="code-comment">// A contract can only receive ETH via .call() if it has:</span>
<span class="code-comment">// receive() external payable { ... }  ← for plain ETH (no calldata)</span>
<span class="code-comment">// fallback() external payable { ... } ← for ETH with calldata</span>

<span class="code-comment">// If neither exists and you send ETH, the call returns false</span>
<span class="code-comment">// (or reverts if you use .transfer())</span>

<span class="code-comment">// Contracts that should NOT receive ETH:</span>
<span class="code-keyword">contract</span> <span class="code-function">NoETH</span> {
    <span class="code-comment">// No receive() or fallback() — ETH sends revert automatically</span>
    <span class="code-comment">// Good for contracts that only work with ERC20 tokens</span>
}

<span class="code-comment">// SELFDESTRUCT bypass: force-send ETH even to contracts without receive()</span>
<span class="code-comment">// selfdestruct(payable(targetContract)) skips receive() entirely</span>
<span class="code-comment">// This is an attack vector: if a protocol assumes its ETH balance</span>
<span class="code-comment">// can only change via its own logic, selfdestruct breaks that assumption</span>
<span class="code-comment">// Never use address(this).balance as a strict accounting value!</span></code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li><code>.call()</code> returns <code>(bool success, bytes data)</code> — it never reverts on callee failure. Always check the bool and revert manually if needed.</li>
  <li>Use <code>.call{value: amount}("")</code> for ETH transfers — not <code>.transfer()</code> or <code>.send()</code> which have a restrictive 2300 gas stipend that breaks with smart contract recipients.</li>
  <li><code>delegatecall</code> runs the callee's bytecode in the caller's storage context — the proxy and implementation must have identical storage layouts or slots will collide and corrupt state.</li>
  <li>Never pass user-controlled calldata to <code>.call()</code> or user-controlled addresses to <code>delegatecall</code> — this enables arbitrary code execution in your contract's context.</li>
  <li><code>staticcall</code> enforces read-only execution — the EVM reverts if the callee attempts any state write. Use it when calling untrusted external contracts for price data or other read operations.</li>
  <li>Calling <code>address(0).call()</code> always returns <code>true</code> — validate all target addresses are non-zero before calling.</li>
  <li>ETH can be force-sent via <code>selfdestruct</code> bypassing <code>receive()</code> — never use <code>address(this).balance</code> as a strict invariant.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/units-and-global-variables.html#members-of-address-types" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Address Members (call, delegatecall, staticcall)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-104" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Registry</div>
      <div class="resource-title">SWC-104 — Unchecked Call Return Value</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/on-the-parity-wallet-multisig-hack" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Post-Mortem</div>
      <div class="resource-title">OZ — Parity Wallet Hack Analysis (delegatecall exploit)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/attacks/reentrancy/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Guide</div>
      <div class="resource-title">ConsenSys — Reentrancy Attack Patterns via .call()</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/utils/Address.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Code</div>
      <div class="resource-title">OZ Address.sol — Safe Call Wrappers Source</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
