---
layout: lesson
title: "Unchecked External Calls"
lesson_id: "l4-4"
lesson_slug: "unchecked-external-calls"
chapter_id: 4
lesson_order: 4
level: advanced
time: "40 min"
---

<p>Every time a Solidity contract communicates with another address — whether it's sending ETH or calling a token's <code>transfer()</code> — that communication can fail. The question is: does your contract know it failed? Unchecked external calls silently swallow failures, leaving contracts with incorrect state, stuck funds, and frozen functionality. Non-standard ERC20 tokens add an additional layer of complexity that has caught dozens of protocols off guard.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Unchecked external calls are among the most common bugs in production contracts. The failure to check a return value from <code>.call()</code>, <code>.send()</code>, or a non-standard ERC20 <code>transfer()</code> can silently corrupt accounting, strand funds permanently, or enable denial-of-service attacks.</p>
</div>

<h2>The Three ETH Transfer Methods</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Method</th><th>Gas Forwarded</th><th>Failure Behavior</th><th>Return Value</th><th>Recommendation</th></tr>
  </thead>
  <tbody>
    <tr><td><code>address.transfer(amount)</code></td><td>2300 (stipend)</td><td>Reverts caller</td><td>None</td><td>Avoid — 2300 gas too restrictive</td></tr>
    <tr><td><code>address.send(amount)</code></td><td>2300 (stipend)</td><td>Returns false</td><td>bool</td><td>Avoid — easy to forget check</td></tr>
    <tr><td><code>address.call{value:}("")</code></td><td>All remaining gas</td><td>Returns false</td><td>(bool, bytes)</td><td>Use this — but always check bool</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Unchecked .call() Return Value</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">UncheckedCallVulnerable</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// ❌ Return value from .call() is completely ignored</span>
    <span class="code-comment">// If the call fails, balance is zeroed but no ETH was sent</span>
    <span class="code-comment">// User loses their funds permanently</span>
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(balances[msg.sender] >= amount);
        balances[msg.sender] -= amount;

        <span class="code-comment">// ❌ Call result discarded — no error if ETH transfer fails</span>
        msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);  <span class="code-comment">// Silently fails!</span>
    }

    <span class="code-comment">// ❌ Using .send() — returns false on failure but nothing checks it</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawSend</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(balances[msg.sender] >= amount);
        balances[msg.sender] -= amount;
        msg.sender.<span class="code-function">send</span>(amount);  <span class="code-comment">// ❌ Returns false but result ignored</span>
    }

    <span class="code-comment">// ✅ CORRECT: Always check the bool return value of .call()</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawSafe</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(balances[msg.sender] >= amount, <span class="code-string">"Insufficient balance"</span>);
        balances[msg.sender] -= amount;

        (bool success, ) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(success, <span class="code-string">"ETH transfer failed"</span>);
    }
}</code></div>

<h2>The 2300 Gas Stipend Problem</h2>

<p><code>.transfer()</code> and <code>.send()</code> forward only 2300 gas to the recipient. This was originally a "safety" measure to prevent reentrancy — with only 2300 gas, the recipient cannot do much in their <code>receive()</code> function. However, this design assumption broke down for two reasons.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Why 2300 Gas Stipend Is a Problem</div>
  <div class="example-code"><code><span class="code-comment">// Problem 1: Smart wallets and multisigs need more than 2300 gas</span>
<span class="code-comment">// Gnosis Safe's receive() requires ~6000-20000 gas for event emission + accounting</span>
<span class="code-comment">// Using .transfer() to a Gnosis Safe will ALWAYS revert</span>

<span class="code-comment">// Problem 2: EIP-1884 (Istanbul) raised SLOAD cost from 200 to 800 gas</span>
<span class="code-comment">// Some receive() functions that used storage were suddenly too expensive</span>

<span class="code-keyword">contract</span> <span class="code-function">PushPaymentContract</span> {
    <span class="code-comment">// ❌ Will revert if recipient is a smart wallet (Gnosis Safe, Argent, etc.)</span>
    <span class="code-keyword">function</span> <span class="code-function">payWithTransfer</span>(<span class="code-keyword">address payable</span> recipient) <span class="code-keyword">external payable</span> {
        recipient.<span class="code-function">transfer</span>(msg.value);  <span class="code-comment">// ❌ 2300 gas — too little for smart wallets</span>
    }

    <span class="code-comment">// ✅ Forward all remaining gas — compatible with smart wallets</span>
    <span class="code-keyword">function</span> <span class="code-function">payWithCall</span>(<span class="code-keyword">address payable</span> recipient) <span class="code-keyword">external payable</span> {
        (bool ok,) = recipient.<span class="code-function">call</span>{value: msg.value}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"Payment failed"</span>);
    }
}</code></div>

<h2>Non-Standard ERC20 Tokens: The USDT Problem</h2>

<p>The ERC20 standard says <code>transfer()</code> should return a <code>bool</code> indicating success or failure. However, many widely-used tokens — including USDT (Tether), the largest stablecoin — do not return any value. Calling USDT's <code>transfer()</code> with a standard Solidity interface will revert because Solidity expects a return value and finds none.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Non-Standard ERC20 Return Values</div>
  <div class="example-code"><code><span class="code-comment">// Standard ERC20 interface expects bool return</span>
<span class="code-keyword">interface</span> <span class="code-function">IERC20Standard</span> {
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>);
    <span class="code-keyword">function</span> <span class="code-function">transferFrom</span>(<span class="code-keyword">address</span> from, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>);
}

<span class="code-keyword">contract</span> <span class="code-function">UncheckedERC20</span> {
    <span class="code-comment">// ❌ Problem 1: Calling USDT.transfer() reverts because USDT returns nothing</span>
    <span class="code-comment">// ABI decoder expects (bool) — finds empty return data — panics</span>
    <span class="code-keyword">function</span> <span class="code-function">buggyTransfer</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-function">IERC20Standard</span>(token).<span class="code-function">transfer</span>(to, amount);  <span class="code-comment">// ❌ Reverts for USDT!</span>
    }

    <span class="code-comment">// ❌ Problem 2: Some tokens return false instead of reverting</span>
    <span class="code-comment">// If you don't check the return value, you think transfer succeeded</span>
    <span class="code-keyword">function</span> <span class="code-function">uncheckedTransfer</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        bool success = <span class="code-function">IERC20Standard</span>(token).<span class="code-function">transfer</span>(to, amount);
        <span class="code-comment">// ❌ If success is false, nothing prevents this from continuing</span>
    }

    <span class="code-comment">// ✅ CORRECT: Use SafeERC20 from OpenZeppelin</span>
    <span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol"</span>;
    <span class="code-keyword">using</span> <span class="code-function">SafeERC20</span> <span class="code-keyword">for</span> <span class="code-function">IERC20</span>;

    <span class="code-keyword">function</span> <span class="code-function">safeTransfer</span>(<span class="code-function">IERC20</span> token, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        token.<span class="code-function">safeTransfer</span>(to, amount);  <span class="code-comment">// ✅ Handles all ERC20 variants</span>
    }
}</code></div>

<h2>SafeERC20 Internals: What It Does Differently</h2>

<p>SafeERC20 is a wrapper library that makes ERC20 calls robust against non-standard token implementations. It uses low-level <code>.call()</code> internally and manually inspects the return data — accepting both <code>true</code> returns and empty returns (like USDT), but reverting on explicit <code>false</code> returns.</p>

<div class="example">
  <div class="example-header">&#x1F512; SafeERC20 Logic (Simplified)</div>
  <div class="example-code"><code><span class="code-keyword">library</span> <span class="code-function">SafeERC20</span> {
    <span class="code-keyword">function</span> <span class="code-function">safeTransfer</span>(<span class="code-function">IERC20</span> token, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">internal</span> {
        <span class="code-function">_callOptionalReturn</span>(token, <span class="code-function">abi.encodeCall</span>(token.transfer, (to, amount)));
    }

    <span class="code-keyword">function</span> <span class="code-function">_callOptionalReturn</span>(<span class="code-function">IERC20</span> token, <span class="code-keyword">bytes memory</span> data) <span class="code-keyword">private</span> {
        <span class="code-comment">// Low-level call — captures returndata even if empty</span>
        (bool success, <span class="code-keyword">bytes memory</span> returndata) = <span class="code-keyword">address</span>(token).<span class="code-function">call</span>(data);

        <span class="code-comment">// Must succeed at the call level</span>
        <span class="code-keyword">require</span>(success, <span class="code-string">"SafeERC20: low-level call failed"</span>);

        <span class="code-comment">// If returndata exists, it must decode to true</span>
        <span class="code-comment">// If returndata is empty (USDT pattern), we accept it</span>
        <span class="code-keyword">if</span> (returndata.length > <span class="code-number">0</span>) {
            <span class="code-keyword">require</span>(<span class="code-function">abi.decode</span>(returndata, (<span class="code-keyword">bool</span>)), <span class="code-string">"SafeERC20: operation did not succeed"</span>);
        }
    }
}</code></div>

<h2>Force-Sending ETH: Bypassing receive() Checks</h2>

<p>Some contracts use <code>address(this).balance == 0</code> as an invariant or initialization check. This assumption can be broken because ETH can be forced into any contract — even one with no <code>receive()</code> or <code>fallback()</code> — via <code>selfdestruct(target)</code>. The target contract's code is not executed during a selfdestruct send.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Force-Sending ETH via selfdestruct</div>
  <div class="example-code"><code><span class="code-comment">// Vulnerable: checks balance == 0 as a state guard</span>
<span class="code-keyword">contract</span> <span class="code-function">BalanceGuardVulnerable</span> {
    <span class="code-keyword">bool public</span> initialized;

    <span class="code-comment">// ❌ An attacker can force ETH into this contract via selfdestruct</span>
    <span class="code-comment">// After that, initialize() can never be called again</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(address(<span class="code-keyword">this</span>).balance == <span class="code-number">0</span>, <span class="code-string">"Already has ETH"</span>);
        initialized = <span class="code-keyword">true</span>;
    }
}

<span class="code-comment">// Attacker contract — uses selfdestruct to force ETH</span>
<span class="code-keyword">contract</span> <span class="code-function">ForceFeeder</span> {
    <span class="code-keyword">constructor</span>(<span class="code-keyword">address payable</span> target) <span class="code-keyword">payable</span> {
        <span class="code-comment">// Sends ETH to target even if target has no receive() function</span>
        <span class="code-comment">// Target's receive() is NOT called — ETH arrives silently</span>
        <span class="code-function">selfdestruct</span>(target);
    }
}

<span class="code-comment">// ✅ FIX: Never rely on address(this).balance for security checks</span>
<span class="code-comment">// Use an explicit initialized bool or a tracked deposit counter instead</span>
<span class="code-keyword">contract</span> <span class="code-function">BalanceGuardFixed</span> {
    <span class="code-keyword">bool public</span> initialized;
    <span class="code-keyword">uint256 public</span> trackedDeposits;  <span class="code-comment">// Track deposits explicitly, not via balance</span>

    <span class="code-keyword">function</span> <span class="code-function">initialize</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(!initialized, <span class="code-string">"Already initialized"</span>);
        initialized = <span class="code-keyword">true</span>;
    }
}</code></div>

<h2>Multi-Call Atomicity: One Failure Should Revert All</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Multi-Call Without Atomicity</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BatchPayer</span> {
    <span class="code-comment">// ❌ If any payment fails, others already sent are not rolled back</span>
    <span class="code-keyword">function</span> <span class="code-function">batchPay</span>(<span class="code-keyword">address</span>[] calldata recipients, <span class="code-keyword">uint256</span>[] calldata amounts)
        <span class="code-keyword">external payable</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < recipients.length; ) {
            (bool ok,) = recipients[i].<span class="code-function">call</span>{value: amounts[i]}(<span class="code-string">""</span>);
            <span class="code-comment">// ❌ If ok is false here, previous payments are NOT undone</span>
            <span class="code-comment">// Partial payment — some get paid, some don't</span>
            <span class="code-keyword">unchecked</span> { ++i; }
        }
    }

    <span class="code-comment">// ✅ FIXED: Require all payments succeed or revert everything</span>
    <span class="code-keyword">function</span> <span class="code-function">batchPaySafe</span>(<span class="code-keyword">address</span>[] calldata recipients, <span class="code-keyword">uint256</span>[] calldata amounts)
        <span class="code-keyword">external payable</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < recipients.length; ) {
            (bool ok,) = recipients[i].<span class="code-function">call</span>{value: amounts[i]}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok, <span class="code-string">"Payment failed — reverting all"</span>);  <span class="code-comment">// ✅ Atomic</span>
            <span class="code-keyword">unchecked</span> { ++i; }
        }
    }
}</code></div>

<h2>Foundry Test: Unchecked Call Vulnerability</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — Unchecked External Calls</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-comment">// Contract that rejects all ETH (simulates a contract-only recipient)</span>
<span class="code-keyword">contract</span> <span class="code-function">RejectETH</span> {
    <span class="code-keyword">receive</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">revert</span>(<span class="code-string">"I reject ETH"</span>);
    }
}

<span class="code-keyword">contract</span> <span class="code-function">UncheckedCallTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">UncheckedCallVulnerable</span> <span class="code-keyword">public</span> vulnContract;
    <span class="code-function">UncheckedCallFixed</span> <span class="code-keyword">public</span> fixedContract;
    <span class="code-function">RejectETH</span> <span class="code-keyword">public</span> rejecter;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        vulnContract = <span class="code-keyword">new</span> <span class="code-function">UncheckedCallVulnerable</span>();
        fixedContract = <span class="code-keyword">new</span> <span class="code-function">UncheckedCallFixed</span>();
        rejecter = <span class="code-keyword">new</span> <span class="code-function">RejectETH</span>();
        <span class="code-function">vm.deal</span>(address(vulnContract), <span class="code-number">10</span> ether);
        <span class="code-function">vm.deal</span>(address(fixedContract), <span class="code-number">10</span> ether);
    }

    <span class="code-comment">/// @notice Vulnerable contract silently loses ETH when recipient rejects</span>
    <span class="code-keyword">function</span> <span class="code-function">test_uncheckedCall_silentlyFails</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Register a deposit for the rejecter address</span>
        vulnContract.balances[address(rejecter)] = <span class="code-number">1</span> ether;

        <span class="code-comment">// Trigger withdraw — call to rejecter fails silently</span>
        <span class="code-function">vm.prank</span>(address(rejecter));
        vulnContract.<span class="code-function">withdraw</span>(<span class="code-number">1</span> ether);

        <span class="code-comment">// Balance was zeroed but ETH never arrived — user lost funds!</span>
        <span class="code-function">assertEq</span>(vulnContract.balances[address(rejecter)], <span class="code-number">0</span>);
        <span class="code-function">assertEq</span>(address(rejecter).balance, <span class="code-number">0</span>);  <span class="code-comment">// No ETH received</span>
    }

    <span class="code-comment">/// @notice Fixed contract reverts when recipient rejects</span>
    <span class="code-keyword">function</span> <span class="code-function">test_checkedCall_revertsOnFailure</span>() <span class="code-keyword">public</span> {
        fixedContract.balances[address(rejecter)] = <span class="code-number">1</span> ether;

        <span class="code-function">vm.prank</span>(address(rejecter));
        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"ETH transfer failed"</span>);
        fixedContract.<span class="code-function">withdraw</span>(<span class="code-number">1</span> ether);

        <span class="code-comment">// Balance unchanged — state preserved on revert</span>
        <span class="code-function">assertEq</span>(fixedContract.balances[address(rejecter)], <span class="code-number">1</span> ether);
    }
}</code></div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Bug</th><th>Root Cause</th></tr>
  </thead>
  <tbody>
    <tr><td>King of Ether</td><td>2016</td><td>~0.1 ETH</td><td>Unchecked .send()</td><td>When a king was set, old king's refund silently failed if they were a contract</td></tr>
    <tr><td>BatchOverflow (BEC)</td><td>2018</td><td>$900M market cap</td><td>Unchecked return</td><td>transfer() returned false but caller didn't check — balance never deducted</td></tr>
    <tr><td>Uniswap v1</td><td>2020</td><td>$300k</td><td>Non-standard ERC20</td><td>ERC777 reentrancy via tokensToSend() hook not anticipated</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Always check the bool return of .call().</strong> An unchecked call that silently fails will corrupt your accounting — users lose funds, your state becomes inconsistent.</li>
  <li><strong>Never use .transfer() or .send() in new code.</strong> The 2300 gas stipend breaks smart wallet compatibility and provides false security. Use .call() with a checked return value.</li>
  <li><strong>Always use SafeERC20 for token transfers.</strong> USDT, BNB, and other widely-used tokens do not conform to the standard ERC20 interface. SafeERC20 handles all variants correctly.</li>
  <li><strong>Never rely on address(this).balance for security checks.</strong> ETH can be force-sent via selfdestruct, bypassing receive(). Use an explicit tracking variable instead.</li>
  <li><strong>Treat every external call as a potential failure.</strong> Networks fail, contracts have bugs, gas limits are hit. Design your contract to handle all failure modes correctly.</li>
</ul>

<div class="resources">
  <a href="https://swcregistry.io/docs/SWC-104" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-104: Unchecked Call Return Value</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/token/ERC20/utils/SafeERC20.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">OpenZeppelin SafeERC20 Implementation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/development-recommendations/general/external-calls/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Guide</div><div class="resource-title">Consensys: External Call Best Practices</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>






<h2>ERC20 allowance() and approve() Interaction Bugs</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Double-Spend via allowance Race Condition</div>
  <div class="example-code"><code><span class="code-comment">// Classic ERC20 approve() race condition:</span>
<span class="code-comment">// Alice approves Bob for 10 tokens, then wants to change to 20</span>
<span class="code-comment">// If Bob is watching: he spends the 10 before Alice's new tx,</span>
<span class="code-comment">// then spends the 20 after. Bob got 30 instead of either 10 or 20.</span>

<span class="code-comment">// ❌ Sequential approve calls are not safe against racing spenders</span>
token.<span class="code-function">approve</span>(bob, <span class="code-number">20</span>);  <span class="code-comment">// Bob front-runs: spend old 10, then spend new 20</span>

<span class="code-comment">// ✅ SAFE PATTERN 1: Always set to 0 first, then set new value</span>
token.<span class="code-function">approve</span>(bob, <span class="code-number">0</span>);    <span class="code-comment">// Revoke first</span>
token.<span class="code-function">approve</span>(bob, <span class="code-number">20</span>);  <span class="code-comment">// Then set new amount</span>

<span class="code-comment">// ✅ SAFE PATTERN 2: Use increaseAllowance / decreaseAllowance</span>
<span class="code-comment">// These are atomic and don't have the race condition</span>
token.<span class="code-function">increaseAllowance</span>(bob, <span class="code-number">10</span>);   <span class="code-comment">// Safely adds 10 to existing</span>
token.<span class="code-function">decreaseAllowance</span>(bob, <span class="code-number">5</span>);    <span class="code-comment">// Safely subtracts 5</span>

<span class="code-comment">// Note: increaseAllowance/decreaseAllowance were removed from OZ 5.x</span>
<span class="code-comment">// because they don't solve all race conditions either</span>
<span class="code-comment">// The fundamental recommendation: use permit() (EIP-2612) instead</span></code></div>
</div>

<h2>Audit Checklist: External Calls</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Check</th><th>What to Look For</th><th>Correct Pattern</th></tr>
  </thead>
  <tbody>
    <tr><td>ETH transfer method</td><td>.transfer() or .send() in new code</td><td>Use .call{value:}("") with bool check</td></tr>
    <tr><td>ERC20 transfer</td><td>Direct IERC20.transfer() without SafeERC20</td><td>Use SafeERC20.safeTransfer()</td></tr>
    <tr><td>Return value</td><td>Discarded (bool success, ) from .call()</td><td>require(success) after every .call()</td></tr>
    <tr><td>Force ETH</td><td>require(balance == 0) for initialization</td><td>Use explicit bool initialized flag</td></tr>
    <tr><td>Batch atomicity</td><td>Loop of calls without all-or-nothing</td><td>Require each call succeeds or revert all</td></tr>
    <tr><td>Gas forwarding</td><td>2300 gas stipend to smart contract recipients</td><td>Forward all gas via .call()</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip</div>
  <p>When auditing, search for every occurrence of <code>.transfer(</code>, <code>.send(</code>, and <code>.call{value</code> in the codebase. For each one: check if the return value is handled, check if the recipient could be a contract, and check if failure is possible and how it's handled. A single missed return value check in a payout function can permanently strand user funds.</p>
</div>

<h2>Real-World Consequences of Unchecked Calls</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; What Happens When a Call Fails Silently</div>
  <div class="example-code"><code><span class="code-comment">// Scenario: Token distribution contract with unchecked .call()</span>
<span class="code-comment">// Protocol: distributes yield to 100 depositors every week</span>

<span class="code-keyword">contract</span> <span class="code-function">YieldDistributorBroken</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> depositors;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> owed;

    <span class="code-keyword">function</span> <span class="code-function">distribute</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < depositors.length; ) {
            <span class="code-keyword">address</span> dep = depositors[i];
            <span class="code-keyword">uint256</span> amount = owed[dep];
            <span class="code-keyword">if</span> (amount > <span class="code-number">0</span>) {
                owed[dep] = <span class="code-number">0</span>;                           <span class="code-comment">// Cleared ✓</span>
                dep.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);            <span class="code-comment">// ❌ Return ignored</span>
                <span class="code-comment">// If dep is a contract without receive(): call fails silently</span>
                <span class="code-comment">// owed[dep] is now 0 and ETH was NOT sent — funds permanently lost</span>
            }
            <span class="code-keyword">unchecked</span> { ++i; }
        }
    }

    <span class="code-comment">// Consequences of silent failure:</span>
    <span class="code-comment">// 1. User's balance cleared — they can't claim again</span>
    <span class="code-comment">// 2. ETH remains in contract — unattributed, unrecoverable</span>
    <span class="code-comment">// 3. Protocol appears to have distributed but didn't</span>
    <span class="code-comment">// 4. No event logged for the failed payment — invisible bug</span>

    <span class="code-comment">// ✅ FIXED: Use pull pattern — users claim their own funds</span>
    <span class="code-keyword">function</span> <span class="code-function">claim</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = owed[msg.sender];
        <span class="code-keyword">require</span>(amount > <span class="code-number">0</span>, <span class="code-string">"Nothing owed"</span>);
        owed[msg.sender] = <span class="code-number">0</span>;
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"Transfer failed"</span>);
    }
}</code></div>
</div>

<h2>Token Return Value Inconsistencies in the Wild</h2>

<p>Beyond USDT, dozens of ERC20 tokens have non-standard behavior that surprises developers. Understanding the full landscape of token quirks is essential for building integrations that work correctly with any token.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Token Behavior</th><th>Examples</th><th>Problem</th><th>Fix</th></tr>
  </thead>
  <tbody>
    <tr><td>Returns false instead of reverting</td><td>USDT (mainnet), ZRX</td><td>Unchecked call misses failure</td><td>SafeERC20.safeTransfer()</td></tr>
    <tr><td>No return value at all</td><td>USDT (pre-fix), BNB</td><td>High-level call reverts on decode</td><td>SafeERC20 with assembly fallback</td></tr>
    <tr><td>Fee on transfer</td><td>USDT (configured), STA, PAXG</td><td>Received amount less than requested</td><td>Check balance before/after</td></tr>
    <tr><td>Rebase (supply changes)</td><td>stETH, AMPL, aTokens</td><td>Stored balance stale after rebase</td><td>Use shares, not raw balances</td></tr>
    <tr><td>Pausable transfers</td><td>USDC, many stablecoins</td><td>Transfers can be frozen mid-operation</td><td>Handle transfer failure gracefully</td></tr>
    <tr><td>Blacklist</td><td>USDC, USDT</td><td>Specific addresses cannot transfer</td><td>Avoid relying on guaranteed transferability</td></tr>
    <tr><td>Approval required reset</td><td>USDT (must zero first)</td><td>approve(max) fails if allowance nonzero</td><td>forceApprove() or zero then set</td></tr>
    <tr><td>Transfer to self</td><td>Some tokens revert</td><td>Protocol internal transfers break</td><td>Skip if from == to</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">Comprehensive Token Transfer Wrapper</div>
  <div class="example-code"><code><span class="code-keyword">library</span> <span class="code-function">TokenHelper</span> {
    <span class="code-keyword">using</span> SafeERC20 <span class="code-keyword">for</span> IERC20;

    <span class="code-comment">/// @notice Transfer tokens and return actual amount received
    /// @dev Handles fee-on-transfer tokens by measuring balance delta</span>
    <span class="code-keyword">function</span> <span class="code-function">safeTransferFromAndMeasure</span>(
        IERC20 token,
        address from,
        address to,
        <span class="code-keyword">uint256</span> amount
    ) <span class="code-keyword">internal</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> received) {
        <span class="code-keyword">uint256</span> balBefore = token.<span class="code-function">balanceOf</span>(to);
        token.<span class="code-function">safeTransferFrom</span>(from, to, amount);
        received = token.<span class="code-function">balanceOf</span>(to) - balBefore;
        <span class="code-keyword">require</span>(received > <span class="code-number">0</span>, <span class="code-string">"Zero received after transfer"</span>);
    }

    <span class="code-comment">/// @notice Approve with reset for tokens that require it (USDT pattern)</span>
    <span class="code-keyword">function</span> <span class="code-function">safeApproveMax</span>(IERC20 token, address spender) <span class="code-keyword">internal</span> {
        <span class="code-keyword">uint256</span> current = token.<span class="code-function">allowance</span>(address(<span class="code-keyword">this</span>), spender);
        <span class="code-keyword">if</span> (current > <span class="code-number">0</span>) {
            token.<span class="code-function">forceApprove</span>(spender, <span class="code-number">0</span>);
        }
        token.<span class="code-function">forceApprove</span>(spender, type(<span class="code-keyword">uint256</span>).max);
    }
}</code></div>
</div>

<h2>Multicall Atomicity Bugs</h2>

<p>Multicall patterns allow batching multiple operations into a single transaction, but they introduce subtle atomicity risks. When one call in the batch involves an external call that silently fails, subsequent operations in the batch may operate on stale or incorrect state — the transaction as a whole succeeds, but the outcome is wrong.</p>

<div class="example">
  <div class="example-header">Multicall with Silent Failure Propagation</div>
  <div class="example-code"><code><span class="code-comment">// ❌ VULNERABLE: Multicall ignores individual call failures</span>
<span class="code-keyword">function</span> <span class="code-function">multicall</span>(bytes[] calldata calls) <span class="code-keyword">external</span> {
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < calls.length; ++i) {
        (bool success,) = address(<span class="code-keyword">this</span>).<span class="code-function">call</span>(calls[i]);
        <span class="code-comment">// BUG: success not checked — failed calls silently propagate</span>
    }
}

<span class="code-comment">// Attacker can craft: [withdraw(1000 ETH), anotherAction()]
// If withdraw() fails silently, anotherAction() executes with wrong state</span>

<span class="code-comment">// ✅ FIXED: Revert entire batch if any call fails</span>
<span class="code-keyword">function</span> <span class="code-function">multicall</span>(bytes[] calldata calls)
    <span class="code-keyword">external</span>
    <span class="code-keyword">returns</span> (bytes[] memory results)
{
    results = <span class="code-keyword">new</span> bytes[](calls.length);
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < calls.length; ++i) {
        (bool success, bytes memory result) = address(<span class="code-keyword">this</span>).<span class="code-function">delegatecall</span>(calls[i]);
        <span class="code-keyword">if</span> (!success) {
            <span class="code-comment">// Bubble up revert reason from inner call</span>
            assembly { <span class="code-keyword">revert</span>(add(result, <span class="code-number">32</span>), mload(result)) }
        }
        results[i] = result;
    }
}

<span class="code-comment">// ⚠️  WARNING: delegatecall-based multicall + msg.value is dangerous
// Multiple calls share msg.value → each call can spend the full ETH</span></code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Multicall + msg.value Double-Spend</div>
  <p>If a multicall uses <code>delegatecall</code> and accepts <code>payable</code> functions, the same <code>msg.value</code> is visible across all calls in the batch. An attacker can call <code>[deposit(1 ETH), deposit(1 ETH)]</code> with only 1 ETH attached, effectively doubling their deposit. This exact pattern was used in the Opyn hack. Only allow <code>payable</code> in multicall if exactly one call in the batch uses <code>msg.value</code>, or track consumed value explicitly.</p>
</div>

<h2>Key Takeaways</h2>
<ul>
  <li>Never use <code>transfer()</code> or <code>send()</code> — the 2300 gas stipend breaks with any non-trivial recipient logic. Always use <code>call{value: amount}("")</code> with return value checking.</li>
  <li>Use OpenZeppelin's <code>SafeERC20</code> for all token interactions — it handles missing return values, false returns, and the USDT approval reset pattern.</li>
  <li>For fee-on-transfer tokens, always measure the actual balance delta after a transfer — the amount you asked for is not the amount you receive.</li>
  <li>Force-sending ETH via <code>selfdestruct</code> or coinbase can cause protocols that assert <code>address(this).balance == internalBalance</code> to permanently lock funds.</li>
  <li>Multicall with <code>delegatecall</code> and payable functions is a well-known double-spend vector — validate this pattern carefully in any protocol that implements it.</li>
  <li>Pull payment patterns (users withdraw their own funds) are safer than push patterns (protocol pushes to users) — they eliminate single-point failure and reentrancy risk from ETH distributions.</li>
</ul>

<div class="resources">
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/token/erc20#SafeERC20" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin SafeERC20 API Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/d-xo/weird-erc20" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Repository</div><div class="resource-title">Weird ERC20 — Token Edge Case Catalogue</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/development-recommendations/general/external-calls/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Consensys — External Call Best Practices</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
