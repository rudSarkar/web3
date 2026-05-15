---
layout: lesson
title: "Control Flow & Error Handling"
lesson_id: "l2-3"
lesson_slug: "control-flow-errors"
chapter_id: 2
lesson_order: 3
level: beginner
time: "35 min"
---

<p>Control flow and error handling are where most beginner Solidity bugs live. The difference between <code>require</code>, <code>revert</code>, and <code>assert</code> is not just syntactic — each has dramatically different gas behavior, security properties, and appropriate use cases. This lesson covers every error-handling mechanism, common mistakes that cause real vulnerabilities, and the patterns that make contracts robust.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Why Error Handling Is a Security Topic</div>
  <p>In traditional software, a bug in error handling might cause a crash or incorrect output. In Solidity, a bug in error handling can leave state partially changed, drain funds, or allow an attacker to bypass access control. When a function fails midway and doesn't revert properly, tokens may be transferred without corresponding accounting updates — a recipe for reentrancy or fund theft.</p>
</div>

<h2>Conditional Logic: if/else and Gas Implications</h2>

<div class="example">
  <div class="example-header">&#x1F500; Branching — if/else in Solidity</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ConditionalDemo</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-comment">// Gas note: SLOAD costs 2,100 gas (cold) — cache the value</span>
        <span class="code-keyword">uint256</span> bal = balances[msg.sender];   <span class="code-comment">// one SLOAD</span>

        <span class="code-keyword">if</span> (bal &gt;= amount) {
            balances[msg.sender] = bal - amount; <span class="code-comment">// uses cached value (cheap)</span>
            payable(msg.sender).<span class="code-function">transfer</span>(amount);
        } <span class="code-keyword">else if</span> (amount == <span class="code-number">0</span>) {
            <span class="code-keyword">revert</span>(<span class="code-string">"amount is zero"</span>);
        } <span class="code-keyword">else</span> {
            <span class="code-keyword">revert</span>(<span class="code-string">"insufficient balance"</span>);
        }
    }

    <span class="code-comment">// Nested conditions increase code complexity — keep flat when possible</span>
    <span class="code-comment">// Prefer early returns (fail-fast pattern) over deep nesting</span>
}</code></div>
</div>

<h2>Loops: for, while, do-while</h2>

<div class="example">
  <div class="example-header">&#x1F504; Loop Patterns and When to Use Each</div>
  <div class="example-code"><code><span class="code-comment">// FOR loop: when you know the iteration count</span>
<span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; items.length; i++) {
    process(items[i]);
}

<span class="code-comment">// WHILE loop: when the count depends on runtime state</span>
<span class="code-keyword">uint256</span> remaining = totalSupply;
<span class="code-keyword">while</span> (remaining &gt; <span class="code-number">0</span>) {
    remaining -= distribute(remaining);
}

<span class="code-comment">// DO-WHILE: executes at least once (rare in Solidity)</span>
<span class="code-keyword">uint256</span> x = <span class="code-number">1</span>;
<span class="code-keyword">do</span> {
    x *= <span class="code-number">2</span>;
} <span class="code-keyword">while</span> (x &lt; <span class="code-number">100</span>);

<span class="code-comment">// GAS NOTE: cache array length outside the loop</span>
<span class="code-comment">// BAD:  for (uint i = 0; i &lt; arr.length; i++) — SLOAD on every iteration</span>
<span class="code-comment">// GOOD: uint len = arr.length; for (uint i = 0; i &lt; len; i++)</span>
<span class="code-keyword">uint256</span> len = items.length;   <span class="code-comment">// one SLOAD</span>
<span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; len; i++) {
    process(items[i]);
}</code></div>
</div>

<h2>The Unbounded Loop: Classic DoS Vulnerability</h2>

<p>An unbounded loop is any loop whose upper bound is controlled by data that can be grown without limit — typically an array that users can append to. As the array grows, the gas cost of any function that iterates it grows proportionally until it exceeds the block gas limit, permanently bricking the function:</p>

<div class="example">
  <div class="example-header">&#x1F4A3; Unbounded Loop DoS — Vulnerable Pattern</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VulnerableDistributor</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> recipients;     <span class="code-comment">// grows without limit</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> rewardPerUser = <span class="code-number">1</span> ether;

    <span class="code-comment">// Anyone can push their address</span>
    <span class="code-keyword">function</span> <span class="code-function">register</span>() <span class="code-keyword">external</span> {
        recipients.<span class="code-function">push</span>(msg.sender);   <span class="code-comment">// no limit!</span>
    }

    <span class="code-comment">// Attack: push 10,000 addresses → this function OOGs permanently</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; recipients.length; i++) {
            payable(recipients[i]).<span class="code-function">transfer</span>(rewardPerUser);
        }
    }
}

<span class="code-comment">// Fix: use pull-payment pattern — users claim individually</span>
<span class="code-keyword">contract</span> <span class="code-function">SafeDistributor</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> pendingRewards;

    <span class="code-keyword">function</span> <span class="code-function">claimReward</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = pendingRewards[msg.sender];
        pendingRewards[msg.sender] = <span class="code-number">0</span>;   <span class="code-comment">// CEI pattern</span>
        payable(msg.sender).<span class="code-function">transfer</span>(amount);
    }
}</code></div>
</div>

<h2>require, revert, assert — The Three Pillars</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Mechanism</th><th>Gas Refund?</th><th>Use Case</th><th>Error Data?</th><th>Security Rule</th></tr>
  </thead>
  <tbody>
    <tr><td>require(cond, msg)</td><td>Yes — refunds remaining</td><td>Validate inputs, check external calls</td><td>String message</td><td>Use for ALL user input validation</td></tr>
    <tr><td>revert("msg")</td><td>Yes — refunds remaining</td><td>Complex conditions, custom errors</td><td>String or custom error</td><td>Use in else branches or complex logic</td></tr>
    <tr><td>assert(cond)</td><td>No — burns all gas (pre-0.8)</td><td>Internal invariants that must never fail</td><td>Panic code</td><td>NEVER use for input validation</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F6E1;&#xFE0F; require vs revert vs assert — Correct Usage</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ErrorHandlingExamples</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> totalSupply;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// CORRECT: require for user input validation</span>
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(to != address(<span class="code-number">0</span>), <span class="code-string">"zero address"</span>);     <span class="code-comment">// input check</span>
        <span class="code-keyword">require</span>(amount &gt; <span class="code-number">0</span>, <span class="code-string">"zero amount"</span>);          <span class="code-comment">// input check</span>
        <span class="code-keyword">require</span>(balances[msg.sender] &gt;= amount, <span class="code-string">"insufficient"</span>);

        balances[msg.sender] -= amount;
        balances[to] += amount;

        <span class="code-comment">// CORRECT: assert for INTERNAL invariant — should be mathematically impossible to fail</span>
        <span class="code-keyword">assert</span>(balances[msg.sender] + balances[to] &lt;= totalSupply);
    }

    <span class="code-comment">// WRONG: assert used for input validation (burns all gas on bad input!)</span>
    <span class="code-keyword">function</span> <span class="code-function">badMint</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">assert</span>(amount &gt; <span class="code-number">0</span>);  <span class="code-comment">// BUG: burns caller's gas instead of giving refund</span>
        totalSupply += amount;
        balances[msg.sender] += amount;
    }
}</code></div>
</div>

<h2>Custom Errors (Solidity 0.8.4+)</h2>

<p>Custom errors are cheaper than string revert messages because they only encode a 4-byte selector (just like function selectors) rather than the full string. They also allow structured error data that off-chain tooling can decode:</p>

<div class="example">
  <div class="example-header">&#x1F4B0; Custom Errors — Cheaper and More Informative</div>
  <div class="example-code"><code><span class="code-comment">// Define errors at the contract or file level</span>
<span class="code-keyword">error</span> <span class="code-function">InsufficientBalance</span>(<span class="code-keyword">uint256</span> needed, <span class="code-keyword">uint256</span> available);
<span class="code-keyword">error</span> <span class="code-function">ZeroAddress</span>();
<span class="code-keyword">error</span> <span class="code-function">Unauthorized</span>(<span class="code-keyword">address</span> caller);

<span class="code-keyword">contract</span> <span class="code-function">CustomErrorDemo</span> {
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> bal = balances[msg.sender];
        <span class="code-keyword">if</span> (bal &lt; amount) {
            <span class="code-keyword">revert</span> <span class="code-function">InsufficientBalance</span>(amount, bal);
            <span class="code-comment">// Returns: 0x4e487b71 + abi.encode(amount, bal)</span>
            <span class="code-comment">// Selector decoded by ethers.js automatically</span>
        }
        <span class="code-comment">// ... proceed</span>
    }

    <span class="code-comment">// Gas comparison:</span>
    <span class="code-comment">// require(false, "Insufficient balance");  → ~300 gas for string</span>
    <span class="code-comment">// revert InsufficientBalance(x, y);        → ~50 gas for selector only</span>
}

<span class="code-comment">// Testing custom errors with Foundry:</span>
<span class="code-comment">// vm.expectRevert(abi.encodeWithSelector(InsufficientBalance.selector, 100, 50));</span></code></div>
</div>

<h2>try/catch — Handling External Call Failures</h2>

<div class="example">
  <div class="example-header">&#x1F9F2; try/catch — Catching External Failures</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> <span class="code-function">IPriceFeed</span> {
    <span class="code-keyword">function</span> <span class="code-function">getPrice</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>);
}

<span class="code-keyword">contract</span> <span class="code-function">TryCatchDemo</span> {
    IPriceFeed <span class="code-keyword">public</span> feed;

    <span class="code-keyword">function</span> <span class="code-function">safeGetPrice</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span> price) {
        <span class="code-keyword">try</span> feed.<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> p) {
            <span class="code-keyword">return</span> p;
        } <span class="code-keyword">catch Error</span>(<span class="code-keyword">string memory</span> reason) {
            <span class="code-comment">// Catches revert("string") and require(false, "string")</span>
            emit <span class="code-function">PriceFeedError</span>(reason);
            <span class="code-keyword">return</span> fallbackPrice;
        } <span class="code-keyword">catch Panic</span>(<span class="code-keyword">uint256</span> code) {
            <span class="code-comment">// Catches assert() failures and arithmetic panics</span>
            <span class="code-comment">// code 0x01 = assert, 0x11 = arithmetic overflow</span>
            <span class="code-keyword">return</span> fallbackPrice;
        } <span class="code-keyword">catch</span> (<span class="code-keyword">bytes memory</span> lowLevelData) {
            <span class="code-comment">// Catches custom errors and other reverts</span>
            <span class="code-keyword">return</span> fallbackPrice;
        }
    }

    <span class="code-comment">// ANTI-PATTERN: empty catch silently ignores all failures</span>
    <span class="code-keyword">function</span> <span class="code-function">badGetPrice</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">try</span> feed.<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> p) {
            <span class="code-keyword">return</span> p;
        } <span class="code-keyword">catch</span> {}   <span class="code-comment">// BUG: returns 0 on failure — may trigger downstream errors</span>
    }
}</code></div>
</div>

<h2>Common Mistakes</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake 1: Wrong Condition in require (Off-By-One)</div>
  <p>A common audit finding is using <code>&gt;</code> instead of <code>&gt;=</code> or vice versa in require statements. For example, <code>require(block.timestamp &gt; deadline)</code> when the intent is to allow actions up to and including the deadline. Always double-check boundary conditions: should the check be strict (<code>&gt;</code>) or inclusive (<code>&gt;=</code>)?</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake 2: assert() for Input Validation</div>
  <p>In Solidity 0.8.x, <code>assert()</code> triggers a Panic error which still refunds remaining gas. But in older Solidity (pre-0.8), <code>assert()</code> consumed ALL gas — meaning users who pass invalid input would lose their entire gas cost rather than getting a refund. Even in 0.8, using <code>assert()</code> for input validation is semantically wrong: reserve it strictly for internal invariants that represent programmer error.</p>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Mistake 3: Empty catch Blocks</div>
  <p>An empty <code>catch</code> block silently swallows external call failures. If the external contract reverts, execution continues in the caller as if nothing happened. This can lead to incorrect state: your contract might record a successful operation when the external call actually failed. Always log failures, return a clear indicator, or revert if the external call result is critical.</p>
</div>

<h2>The Fail-Early Security Pattern</h2>

<div class="example">
  <div class="example-header">&#x1F6E1;&#xFE0F; Fail-Early: Validate All Inputs at Entry</div>
  <div class="example-code"><code><span class="code-comment">// WRONG: validation scattered throughout function</span>
<span class="code-keyword">function</span> <span class="code-function">badMint</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    balances[to] += amount;             <span class="code-comment">// state change BEFORE validation!</span>
    totalMinted += amount;
    <span class="code-keyword">require</span>(to != address(<span class="code-number">0</span>));        <span class="code-comment">// too late — state already changed</span>
    <span class="code-keyword">require</span>(amount &gt; <span class="code-number">0</span>);
    emit <span class="code-function">Minted</span>(to, amount);
}

<span class="code-comment">// CORRECT: CEI pattern — Check, Effect, Interact</span>
<span class="code-keyword">function</span> <span class="code-function">goodMint</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// 1. CHECK — all validation upfront</span>
    <span class="code-keyword">require</span>(to != address(<span class="code-number">0</span>), <span class="code-string">"zero address"</span>);
    <span class="code-keyword">require</span>(amount &gt; <span class="code-number">0</span>, <span class="code-string">"zero amount"</span>);
    <span class="code-keyword">require</span>(totalMinted + amount &lt;= MAX_SUPPLY, <span class="code-string">"exceeds max"</span>);

    <span class="code-comment">// 2. EFFECT — state changes</span>
    balances[to] += amount;
    totalMinted += amount;

    <span class="code-comment">// 3. INTERACT — external calls last</span>
    emit <span class="code-function">Minted</span>(to, amount);
}</code></div>
</div>

<h2>Overflow and Underflow Behavior</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Overflow Behavior by Solidity Version</div>
  <div class="example-code"><code><span class="code-comment">// Solidity 0.8.x and above — arithmetic reverts on overflow</span>
<span class="code-keyword">uint256</span> a = type(<span class="code-keyword">uint256</span>).max;
<span class="code-keyword">uint256</span> b = a + <span class="code-number">1</span>;  <span class="code-comment">// REVERTS with Panic(0x11) — arithmetic overflow</span>

<span class="code-comment">// Solidity 0.7.x and below — arithmetic wraps silently</span>
<span class="code-keyword">uint256</span> c = type(<span class="code-keyword">uint256</span>).max;
<span class="code-keyword">uint256</span> d = c + <span class="code-number">1</span>;  <span class="code-comment">// d = 0 (wraps around — NO revert)</span>

<span class="code-comment">// Explicit unchecked block — use when you need wrap-around math</span>
<span class="code-keyword">unchecked</span> {
    <span class="code-keyword">uint256</span> e = type(<span class="code-keyword">uint256</span>).max + <span class="code-number">1</span>;  <span class="code-comment">// e = 0 (intentional wrap)</span>
    <span class="code-comment">// Saves gas: avoids overflow checks — use only when bounds are proven</span>
}

<span class="code-comment">// Compile flag to check: look for pragma solidity in old contracts</span>
<span class="code-comment">// pragma solidity ^0.6.0;  ← no overflow protection! SafeMath needed</span>
<span class="code-comment">// pragma solidity ^0.8.0;  ← overflow reverts by default</span></code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Use <code>require()</code> for all user-input validation — it reverts and refunds remaining gas. Use <code>revert CustomError()</code> for complex conditions where you need structured error data.</li>
  <li>Reserve <code>assert()</code> strictly for mathematical invariants that must be impossible to violate — never for checking user inputs.</li>
  <li>Unbounded loops are a permanent DoS vector. Any loop over a user-growable array must be replaced with a pull-payment or pagination pattern.</li>
  <li>Custom errors (Solidity 0.8.4+) are 4-6x cheaper than string revert messages and provide structured, decodable error information.</li>
  <li>Empty <code>catch</code> blocks silently swallow failures — always handle or propagate errors from external calls.</li>
  <li>The fail-early (CEI) pattern validates all inputs at function entry before any state changes, preventing partial-state corruption on revert.</li>
  <li>Solidity 0.8.x reverts on arithmetic overflow/underflow by default. Use <code>unchecked</code> blocks only when you have proven the arithmetic cannot exceed bounds.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/control-structures.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Control Structures and Error Handling</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.soliditylang.org/en/latest/security-considerations.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Solidity Docs — Security Considerations</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-101" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Registry</div>
      <div class="resource-title">SWC-101 — Integer Overflow and Underflow</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-113" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Registry</div>
      <div class="resource-title">SWC-113 — DoS with Failed Call</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
