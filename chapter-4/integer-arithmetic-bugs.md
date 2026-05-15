---
layout: lesson
title: "Integer Arithmetic Bugs"
lesson_id: "l4-3"
lesson_slug: "integer-arithmetic-bugs"
chapter_id: 4
lesson_order: 3
level: intermediate
time: "45 min"
---

<p>Integer arithmetic bugs have caused some of the most spectacular losses in crypto history. The BEC token hack wiped $900M from the market in minutes using a single integer overflow. Even after Solidity 0.8 introduced automatic overflow/underflow protection, arithmetic bugs remain endemic — they just moved to precision loss, rounding direction errors, type truncation, and the silent dangers of the <code>unchecked</code> block. Understanding numbers in Solidity is essential for any serious auditor.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Solidity 0.8+ prevents overflow/underflow by default, but it did NOT eliminate arithmetic bugs. Precision loss, incorrect rounding direction, type truncation, and unchecked block misuse continue to cause real exploits. These are harder to spot than classic overflows.</p>
</div>

<h2>Integer Types in Solidity</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Type</th><th>Bits</th><th>Min Value</th><th>Max Value</th><th>Common Use</th></tr>
  </thead>
  <tbody>
    <tr><td>uint8</td><td>8</td><td>0</td><td>255</td><td>Small counters, flags</td></tr>
    <tr><td>uint16</td><td>16</td><td>0</td><td>65,535</td><td>Basis points (0-10000)</td></tr>
    <tr><td>uint32</td><td>32</td><td>0</td><td>4,294,967,295</td><td>Timestamps (safe until 2106)</td></tr>
    <tr><td>uint128</td><td>128</td><td>0</td><td>3.4 × 10^38</td><td>Token amounts with 18 decimals</td></tr>
    <tr><td>uint256</td><td>256</td><td>0</td><td>1.16 × 10^77</td><td>Default for all amounts</td></tr>
    <tr><td>int256</td><td>256</td><td>−5.79 × 10^76</td><td>5.79 × 10^76</td><td>Signed balances, deltas</td></tr>
  </tbody>
</table>

<h2>Classic Overflow: uint256 Max + 1 Wraps to 0</h2>

<p>In Solidity before version 0.8, arithmetic would silently wrap around when it exceeded the type's bounds. Adding 1 to <code>uint256</code> max would produce 0. This was the root cause of the BEC and SMT token hacks.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Integer Overflow (Pre-0.8 Solidity)</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.6</span>.<span class="code-number">0</span>;  <span class="code-comment">// Pre-0.8 — no automatic overflow protection</span>

<span class="code-keyword">contract</span> <span class="code-function">VulnerableToken</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// The BEC Token batchTransfer() vulnerability (simplified)</span>
    <span class="code-keyword">function</span> <span class="code-function">batchTransfer</span>(<span class="code-keyword">address</span>[] memory receivers, <span class="code-keyword">uint256</span> value) <span class="code-keyword">public</span> {
        <span class="code-keyword">uint256</span> cnt = receivers.length;

        <span class="code-comment">// ❌ OVERFLOW: If value is huge, cnt * value wraps to a small number</span>
        <span class="code-comment">// Example: cnt=2, value=2^255  →  2 * 2^255 = 2^256 = 0 (overflow!)</span>
        <span class="code-comment">// amount = 0, so the require passes even though value is astronomical</span>
        <span class="code-keyword">uint256</span> amount = cnt * value;
        <span class="code-keyword">require</span>(amount <= balances[msg.sender]);  <span class="code-comment">// 0 <= balance → passes!</span>

        balances[msg.sender] -= amount;  <span class="code-comment">// Deducts 0 from sender</span>
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < cnt; ++i) {
            balances[receivers[i]] += value;  <span class="code-comment">// Each receiver gets 2^255 tokens!</span>
        }
    }
}

<span class="code-comment">// Result: Attacker mints astronomical token supply for free</span>
<span class="code-comment">// BEC token market cap dropped from $900M to near zero in hours</span></code></div>

<h2>Classic Underflow: uint256(0) - 1 Wraps to 2^256 - 1</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Integer Underflow — The Classic Token Hack Pattern</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.6</span>.<span class="code-number">0</span>;

<span class="code-keyword">contract</span> <span class="code-function">UnderflowToken</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">public</span> {
        <span class="code-comment">// ❌ No check that sender has enough — underflow attack:</span>
        <span class="code-comment">// If balances[msg.sender] = 0 and amount = 1:</span>
        <span class="code-comment">// 0 - 1 = 2^256 - 1 (max uint256!) — attacker gets enormous balance</span>
        balances[msg.sender] -= amount;
        balances[to] += amount;
    }
}

<span class="code-comment">// ✅ Solidity 0.8+ automatically reverts on underflow:</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;
<span class="code-keyword">contract</span> <span class="code-function">SafeToken</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">public</span> {
        <span class="code-comment">// ✅ This automatically reverts if sender's balance < amount in 0.8+</span>
        balances[msg.sender] -= amount;  <span class="code-comment">// Reverts on underflow</span>
        balances[to] += amount;
    }
}</code></div>
</div>

<h2>The unchecked Block: Power and Danger</h2>

<p>Solidity 0.8's automatic checks cost gas because each arithmetic operation compiles to additional comparison instructions. The <code>unchecked</code> block disables these checks for gas optimization. It is legitimate in loops where you have already proven bounds — but dangerous in any other context.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Dangerous Use of unchecked</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">UncheckedDanger</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// ❌ Legitimate-looking gas optimization that reintroduces underflow</span>
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">unchecked</span> {
            <span class="code-comment">// ❌ NO overflow/underflow protection inside unchecked</span>
            <span class="code-comment">// If balances[msg.sender] = 0 and amount = 1: wraps to max uint256</span>
            balances[msg.sender] -= amount;
        }
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-comment">// ✅ CORRECT: Check first, then use unchecked safely</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawSafe</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(balances[msg.sender] >= amount, <span class="code-string">"Insufficient"</span>);
        <span class="code-keyword">unchecked</span> {
            balances[msg.sender] -= amount;  <span class="code-comment">// ✅ Safe: already proved balance >= amount</span>
        }
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-comment">// ✅ CORRECT: Loop counter unchecked is safe because i < arr.length</span>
    <span class="code-keyword">function</span> <span class="code-function">processArray</span>(<span class="code-keyword">uint256</span>[] calldata arr) <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < arr.length; ) {
            <span class="code-comment">// Process arr[i]</span>
            <span class="code-keyword">unchecked</span> { ++i; }  <span class="code-comment">// ✅ i < arr.length ensures no overflow</span>
        }
    }
}</code></div>
</div>

<h2>Precision Loss from Integer Division</h2>

<p>Solidity uses integer (floor) division. The result is always truncated toward zero — there are no decimals. In financial calculations, this rounding direction matters enormously and determines whether the protocol or the user is favored.</p>

<div class="example">
  <div class="example-header">&#x1F4CA; Division Truncation — Rounding Direction Matters</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">RoundingExamples</span> {
    <span class="code-comment">// Basic truncation:</span>
    <span class="code-comment">// 1 / 3 = 0  (not 0.333...)</span>
    <span class="code-comment">// 10 / 3 = 3  (not 3.333...)</span>
    <span class="code-comment">// 7 / 2 = 3  (not 3.5)</span>

    <span class="code-comment">// ❌ Rounding DOWN when calculating fees (bad — undercharges users)</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFeeWrong</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> (amount * <span class="code-number">3</span>) / <span class="code-number">1000</span>;  <span class="code-comment">// 0.3% fee — rounds DOWN</span>
        <span class="code-comment">// If amount = 100: (100 * 3) / 1000 = 300 / 1000 = 0 ← Zero fee!</span>
    }

    <span class="code-comment">// ✅ Rounding UP when calculating fees (protocol is protected)</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFeeCorrect</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">// Round up: (a + b - 1) / b  =  ceil(a / b)</span>
        <span class="code-keyword">return</span> (amount * <span class="code-number">3</span> + <span class="code-number">999</span>) / <span class="code-number">1000</span>;
        <span class="code-comment">// If amount = 100: (300 + 999) / 1000 = 1299 / 1000 = 1 ← Minimum 1 wei fee</span>
    }

    <span class="code-comment">// ❌ Rounding DOWN collateral value (bad — overvalues user collateral)</span>
    <span class="code-keyword">function</span> <span class="code-function">getCollateralValueWrong</span>(<span class="code-keyword">uint256</span> shares, <span class="code-keyword">uint256</span> pricePerShare)
        <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> shares * pricePerShare / <span class="code-number">1e18</span>;  <span class="code-comment">// Rounds down — user benefits slightly</span>
    }

    <span class="code-comment">// ✅ Rounding DOWN collateral (protocol is protected)</span>
    <span class="code-comment">// For collateral calculations, round DOWN to underestimate collateral value</span>
    <span class="code-comment">// This is intentional — the floor division protects the protocol</span>
}</code></div>

<h2>Fixed-Point Math: Why Protocols Use 1e18</h2>

<p>Since Solidity has no floating-point numbers, protocols represent fractional values by scaling them up by a large constant. The most common is <code>1e18</code> (WAD), meaning 1.0 is stored as 1000000000000000000. Operations must account for this scaling factor or precision will be lost.</p>

<div class="example">
  <div class="example-header">&#x1F4D0; WAD and RAY Fixed-Point Math</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">FixedPointMath</span> {
    <span class="code-keyword">uint256 constant</span> WAD = <span class="code-number">1e18</span>;   <span class="code-comment">// 18 decimals — used for tokens, ratios</span>
    <span class="code-keyword">uint256 constant</span> RAY = <span class="code-number">1e27</span>;   <span class="code-comment">// 27 decimals — used for MakerDAO interest rates</span>

    <span class="code-comment">// ✅ Correct: WAD multiplication (result divided by WAD to maintain scale)</span>
    <span class="code-keyword">function</span> <span class="code-function">wadMul</span>(<span class="code-keyword">uint256</span> a, <span class="code-keyword">uint256</span> b) <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> (a * b) / WAD;
    }

    <span class="code-comment">// ❌ Wrong: Multiplying two WAD values without dividing gives WAD^2 scale</span>
    <span class="code-keyword">function</span> <span class="code-function">wadMulBroken</span>(<span class="code-keyword">uint256</span> a, <span class="code-keyword">uint256</span> b) <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> a * b;  <span class="code-comment">// ❌ Result is 1e36 scale, not 1e18!</span>
    }

    <span class="code-comment">// Example: Calculate 1.5% of 1000 tokens (with 18 decimals)</span>
    <span class="code-keyword">function</span> <span class="code-function">applyFee</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">uint256</span> feeRate = <span class="code-number">15</span> * WAD / <span class="code-number">1000</span>;  <span class="code-comment">// 1.5% as WAD = 0.015 * 1e18</span>
        <span class="code-keyword">return</span> <span class="code-function">wadMul</span>(amount, feeRate);         <span class="code-comment">// Returns 1.5% of amount</span>
    }
}</code></div>

<h2>Type Casting Bugs: Silent Truncation</h2>

<p>Casting a larger integer type to a smaller one silently discards the high-order bits. In Solidity 0.8, this does NOT revert — it silently truncates. This is one of the most common sources of precision and correctness bugs in DeFi protocols.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Silent Truncation in Type Casting</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">CastingBugs</span> {
    <span class="code-comment">// ❌ Silent truncation — no revert, just wrong answer</span>
    <span class="code-keyword">function</span> <span class="code-function">badCast</span>(<span class="code-keyword">uint256</span> largeAmount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint128</span>) {
        <span class="code-comment">// If largeAmount > type(uint128).max (3.4e38), truncation occurs</span>
        <span class="code-comment">// Example: largeAmount = 2^128 + 1 → cast result = 1</span>
        <span class="code-keyword">return</span> <span class="code-keyword">uint128</span>(largeAmount);  <span class="code-comment">// ❌ Silently drops high bits</span>
    }

    <span class="code-comment">// ✅ Safe casting with bounds check</span>
    <span class="code-keyword">function</span> <span class="code-function">safeCast128</span>(<span class="code-keyword">uint256</span> value) <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint128</span>) {
        <span class="code-keyword">require</span>(value <= type(<span class="code-keyword">uint128</span>).max, <span class="code-string">"Value exceeds uint128"</span>);
        <span class="code-keyword">return</span> <span class="code-keyword">uint128</span>(value);
    }

    <span class="code-comment">// ✅ Use OpenZeppelin SafeCast library</span>
    <span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/utils/math/SafeCast.sol"</span>;
    <span class="code-keyword">using</span> <span class="code-function">SafeCast</span> <span class="code-keyword">for</span> <span class="code-keyword">uint256</span>;

    <span class="code-keyword">function</span> <span class="code-function">safeConversion</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint128</span>) {
        <span class="code-keyword">return</span> amount.<span class="code-function">toUint128</span>();  <span class="code-comment">// ✅ Reverts if value doesn't fit</span>
    }
}</code></div>

<h2>Multiplication Before Division</h2>

<p>Always multiply before you divide. Dividing first truncates the result, and that truncated value is then multiplied — compounding the precision loss. The rule: <strong>never divide an intermediate value that will be multiplied later</strong>.</p>

<div class="example">
  <div class="example-header">&#x1F4D0; Multiply First — Preserve Precision</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">PrecisionOrder</span> {
    <span class="code-comment">// Scenario: Calculate 1/3 of 1000 tokens, then apply 10x multiplier</span>

    <span class="code-comment">// ❌ WRONG: Divide first — severe precision loss</span>
    <span class="code-keyword">function</span> <span class="code-function">divFirst</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> (amount / <span class="code-number">3</span>) * <span class="code-number">10</span>;
        <span class="code-comment">// 1000 / 3 = 333 (truncated), 333 * 10 = 3330</span>
        <span class="code-comment">// Should be: 1000 * 10 / 3 = 3333</span>
        <span class="code-comment">// Error: 3 tokens lost due to premature truncation</span>
    }

    <span class="code-comment">// ✅ CORRECT: Multiply first — minimal precision loss</span>
    <span class="code-keyword">function</span> <span class="code-function">mulFirst</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> (amount * <span class="code-number">10</span>) / <span class="code-number">3</span>;
        <span class="code-comment">// 1000 * 10 = 10000, 10000 / 3 = 3333 ✅</span>
    }

    <span class="code-comment">// Real DeFi example: Interest rate calculation</span>
    <span class="code-comment">// Annual rate = 5%, elapsed = 30 days, total = 365 days, principal = 1000e18</span>
    <span class="code-keyword">function</span> <span class="code-function">interestWrong</span>(<span class="code-keyword">uint256</span> principal, <span class="code-keyword">uint256</span> rate, <span class="code-keyword">uint256</span> elapsed)
        <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">// ❌ Divides principal/365 first — truncates almost everything</span>
        <span class="code-keyword">return</span> (principal / <span class="code-number">365</span>) * rate * elapsed / <span class="code-number">1e18</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">interestCorrect</span>(<span class="code-keyword">uint256</span> principal, <span class="code-keyword">uint256</span> rate, <span class="code-keyword">uint256</span> elapsed)
        <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">// ✅ Multiplies all numerators first, divides all denominators at the end</span>
        <span class="code-keyword">return</span> principal * rate * elapsed / (<span class="code-number">365</span> * <span class="code-number">1e18</span>);
    }
}</code></div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip</div>
  <p>The general rule: collect all multiplication factors in the numerator and all division factors in the denominator. Do one division at the end. Watch out for overflow — if multiplying large numbers before dividing could exceed uint256 max, use a library like PRBMath or Solmate's mulDivUp/mulDivDown which use 512-bit intermediate results.</p>
</div>

<h2>Foundry Fuzz Test for Arithmetic Bugs</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Fuzz Test — Arithmetic Invariants</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"../src/FeeCalculator.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">ArithmeticFuzzTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">FeeCalculator</span> calc;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        calc = <span class="code-keyword">new</span> <span class="code-function">FeeCalculator</span>();
    }

    <span class="code-comment">/// @notice Fee should never exceed 1% of amount</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_feeBoundedByOnePercent</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">public</span> {
        <span class="code-function">vm.assume</span>(amount > <span class="code-number">0</span> && amount <= type(<span class="code-keyword">uint128</span>).max);  <span class="code-comment">// Reasonable range</span>
        <span class="code-keyword">uint256</span> fee = calc.<span class="code-function">calculateFee</span>(amount);
        <span class="code-comment">// Invariant: fee must be <= 1% of amount</span>
        <span class="code-function">assertLe</span>(fee, amount / <span class="code-number">100</span> + <span class="code-number">1</span>, <span class="code-string">"Fee exceeds 1%"</span>);
        <span class="code-comment">// Invariant: fee must be >= 0.05% of amount (not under-charging)</span>
        <span class="code-function">assertGe</span>(fee * <span class="code-number">2000</span>, amount, <span class="code-string">"Fee below minimum"</span>);
    }

    <span class="code-comment">/// @notice Cast should never silently lose data</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_safeCastNeverTruncates</span>(<span class="code-keyword">uint256</span> value) <span class="code-keyword">public</span> {
        <span class="code-keyword">if</span> (value > type(<span class="code-keyword">uint128</span>).max) {
            <span class="code-function">vm.expectRevert</span>();
            calc.<span class="code-function">safeCastToUint128</span>(value);
        } <span class="code-keyword">else</span> {
            <span class="code-keyword">uint128</span> result = calc.<span class="code-function">safeCastToUint128</span>(value);
            <span class="code-function">assertEq</span>(<span class="code-keyword">uint256</span>(result), value, <span class="code-string">"Cast lost data"</span>);
        }
    }
}</code></div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Bug Type</th><th>Root Cause</th></tr>
  </thead>
  <tbody>
    <tr><td>BEC Token</td><td>2018</td><td>$900M market cap</td><td>Overflow</td><td>batchTransfer() overflow: cnt * value wrapped to 0</td></tr>
    <tr><td>SMT Token</td><td>2018</td><td>$69M market cap</td><td>Overflow</td><td>Same pattern as BEC — multiplication overflow</td></tr>
    <tr><td>Compound</td><td>2021</td><td>$80M</td><td>Logic / Precision</td><td>COMP distribution bug — incorrect reward calculation</td></tr>
    <tr><td>bZx Fulcrum</td><td>2020</td><td>$954k</td><td>Precision Loss</td><td>Oracle manipulation + precision loss in collateral ratio</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Solidity 0.8 checked math is not a silver bullet.</strong> It prevents classic overflow/underflow, but precision loss, casting bugs, and unchecked block misuse remain real attack surfaces.</li>
  <li><strong>Always multiply before dividing.</strong> Premature division causes truncation that compounds when multiplied again.</li>
  <li><strong>Round in the direction that protects the protocol.</strong> When calculating fees to charge, round up. When valuing collateral, round down. When minting shares, round down.</li>
  <li><strong>Use SafeCast for all downcasts.</strong> Casting from uint256 to uint128 silently truncates without SafeCast. One bad cast can corrupt all accounting.</li>
  <li><strong>Treat unchecked blocks like assembly.</strong> They disable safety guarantees. Only use them when you have mathematically proven that overflow cannot occur in that code path.</li>
  <li><strong>Write fuzz tests for arithmetic invariants.</strong> Properties like "fee never exceeds X% of amount" are easy to express as fuzz test assertions and will catch rounding bugs across thousands of inputs.</li>
</ul>

<div class="resources">
  <a href="https://swcregistry.io/docs/SWC-101" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-101: Integer Overflow and Underflow</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.soliditylang.org/en/latest/control-structures.html#checked-or-unchecked-arithmetic" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D6;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Solidity Checked/Unchecked Arithmetic</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/paulrberg/prb-math" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F9EE;</div>
    <div class="resource-content"><div class="resource-type">Library</div><div class="resource-title">PRBMath — Fixed-Point Math Library</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>




<h2>Common DeFi Precision Bugs</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Fee Calculation Rounding Errors</div>
  <div class="example-code"><code><span class="code-comment">// Example: Protocol charges 0.3% fee on deposits</span>
<span class="code-comment">// With 18-decimal tokens (standard ERC20):</span>

<span class="code-keyword">contract</span> <span class="code-function">FeeCalculationBugs</span> {
    <span class="code-keyword">uint256 public constant</span> FEE_BPS = <span class="code-number">30</span>;   <span class="code-comment">// 30 basis points = 0.3%</span>
    <span class="code-keyword">uint256 public constant</span> BPS_DENOM = <span class="code-number">10000</span>;

    <span class="code-comment">// ❌ WRONG ORDER: Divides first, multiplies second</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFeeWrong</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> amount / BPS_DENOM * FEE_BPS;
        <span class="code-comment">// For amount = 999: 999/10000 = 0, 0*30 = 0 → Zero fee!</span>
        <span class="code-comment">// For amount = 9999: 9999/10000 = 0, 0*30 = 0 → Zero fee!</span>
        <span class="code-comment">// Fee is zero for all amounts < 10000 wei (very small deposits)</span>
    }

    <span class="code-comment">// ✅ CORRECT: Multiplies first, then divides</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFeeCorrect</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> (amount * FEE_BPS) / BPS_DENOM;
        <span class="code-comment">// For amount = 999: 999*30 = 29970, 29970/10000 = 2 (rounds down)</span>
        <span class="code-comment">// For amount = 9999: 9999*30 = 299970, 299970/10000 = 29</span>
    }

    <span class="code-comment">// Interest accrual: shares vs absolute amounts</span>
    <span class="code-comment">// WRONG: Track absolute interest amounts (rounding each period)</span>
    <span class="code-comment">// CORRECT: Track a growing interest index (single rounding per operation)</span>
    <span class="code-keyword">uint256 public</span> interestIndex = <span class="code-number">1e18</span>;  <span class="code-comment">// Starts at 1.0 in WAD</span>

    <span class="code-keyword">function</span> <span class="code-function">accrueInterest</span>(<span class="code-keyword">uint256</span> ratePerSecond) <span class="code-keyword">external</span> {
        <span class="code-comment">// Interest compounds: index grows by rate each second</span>
        interestIndex = interestIndex * (<span class="code-number">1e18</span> + ratePerSecond) / <span class="code-number">1e18</span>;
    }
}</code></div>
</div>

<h2>Share Price Manipulation via Donation</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Share Price Inflation — Vault Donation Attack</div>
  <div class="example-code"><code><span class="code-comment">// Any vault where assets can be sent directly (not via deposit)</span>
<span class="code-comment">// is vulnerable to share price inflation by a first depositor</span>

<span class="code-keyword">contract</span> <span class="code-function">VulnerableVault</span> {
    <span class="code-keyword">uint256 public</span> totalShares;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> shares;
    <span class="code-function">IERC20</span> <span class="code-keyword">public</span> asset;

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> assets) <span class="code-keyword">external returns</span> (<span class="code-keyword">uint256</span> sharesToMint) {
        <span class="code-keyword">uint256</span> totalAssets = asset.<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>));

        <span class="code-keyword">if</span> (totalShares == <span class="code-number">0</span>) {
            sharesToMint = assets;  <span class="code-comment">// First deposit: 1:1 ratio</span>
        } <span class="code-keyword">else</span> {
            sharesToMint = (assets * totalShares) / totalAssets;
        }

        asset.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), assets);
        shares[msg.sender] += sharesToMint;
        totalShares += sharesToMint;
    }
}

<span class="code-comment">// Attack with 10,000 USDC in vault (from other users):</span>
<span class="code-comment">// 1. Deposit 1 wei → get 1 share (totalShares=1, totalAssets=1 wei)</span>
<span class="code-comment">// 2. Donate 10,000 USDC directly to vault (totalShares=1, totalAssets≈10000 USDC)</span>
<span class="code-comment">// 3. Next depositor: 5000 USDC × 1 / 10000 = 0 shares! Gets nothing.</span>
<span class="code-comment">// 4. Attacker redeems 1 share → gets entire vault balance</span>

<span class="code-comment">// ✅ FIX: Virtual shares (dead shares) — OZ ERC4626 offset approach</span>
<span class="code-keyword">uint256 private constant</span> VIRTUAL_SHARES = <span class="code-number">1e3</span>;  <span class="code-comment">// Dead shares offset</span>
<span class="code-keyword">uint256 private constant</span> VIRTUAL_ASSETS = <span class="code-number">1</span>;   <span class="code-comment">// Dead assets offset</span>

<span class="code-comment">// Modified share calculation:</span>
<span class="code-comment">// sharesToMint = assets * (totalShares + VIRTUAL_SHARES) / (totalAssets + VIRTUAL_ASSETS)</span>
<span class="code-comment">// The virtual shares/assets make the initial price manipulation very expensive</span></code></div>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Arithmetic Bug</th><th>Detection Method</th><th>Slither Detector</th></tr>
  </thead>
  <tbody>
    <tr><td>Classic overflow (pre-0.8)</td><td>Look for uint arithmetic without SafeMath</td><td>integer-overflow</td></tr>
    <tr><td>unchecked block misuse</td><td>Grep for unchecked blocks, review each</td><td>tautology (indirect)</td></tr>
    <tr><td>Division before multiplication</td><td>Manual code review of calculations</td><td>divide-before-multiply</td></tr>
    <tr><td>Type casting truncation</td><td>Grep for uint128(x), uint32(x) downcasts</td><td>tautology</td></tr>
    <tr><td>Wrong rounding direction</td><td>Verify each division favors protocol</td><td>Manual review required</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Solidity 0.8+ checks overflow/underflow by default — but <code>unchecked</code> blocks opt out. Every <code>unchecked</code> block must be manually verified to be safe.</li>
  <li>Integer division truncates toward zero — always multiply before dividing, and round in the protocol's favor (up for debts owed, down for withdrawals claimed).</li>
  <li>The BEC token overflow exploit ($900M paper loss) was caused by a multiplication overflow in a batch transfer — a single missing SafeMath call.</li>
  <li>Fixed-point arithmetic (WAD/RAY scaling) is the standard for precision in DeFi — use MulDiv-style libraries for safe intermediate computation without overflow.</li>
  <li>ERC4626 share price inflation attacks can drain vaults — mitigated by virtual shares or minimum first deposit requirements enforced at the contract level.</li>
  <li>Unsafe type casting (<code>uint128(x)</code> when x > type(uint128).max) silently truncates — use OpenZeppelin's SafeCast library for all downcasts.</li>
</ul>

<div class="resources">
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/utils#SafeCast" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin SafeCast Library</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/transmissions11/solmate/blob/main/src/utils/FixedPointMathLib.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">Solmate FixedPointMathLib — WAD/RAY Math</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/utils/math/Math.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">OpenZeppelin Math.mulDiv — Safe Intermediate Multiplication</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Foundry Fuzz Test for Arithmetic Invariants</h2>

<div class="example">
  <div class="example-header">Fuzz Testing Rounding and Overflow Properties</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ArithmeticFuzzTest</span> <span class="code-keyword">is</span> Test {
    MathLibrary lib;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> { lib = <span class="code-keyword">new</span> MathLibrary(); }

    <span class="code-comment">/// @dev Fuzz: mulDiv should never overflow and should satisfy a*b/c <= result+1</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_MulDivRoundingDown</span>(
        <span class="code-keyword">uint256</span> a,
        <span class="code-keyword">uint256</span> b,
        <span class="code-keyword">uint256</span> c
    ) <span class="code-keyword">public</span> {
        vm.<span class="code-function">assume</span>(c > <span class="code-number">0</span>);
        vm.<span class="code-function">assume</span>(a < type(<span class="code-keyword">uint256</span>).max / b + <span class="code-number">1</span>); <span class="code-comment">// Prevent overflow</span>

        <span class="code-keyword">uint256</span> result = Math.<span class="code-function">mulDiv</span>(a, b, c);

        <span class="code-comment">// Result should never exceed the true value</span>
        <span class="code-keyword">assertLe</span>(result, (a * b) / c + <span class="code-number">1</span>);
        <span class="code-comment">// Result should be within 1 of true value</span>
        <span class="code-keyword">assertGe</span>(result + <span class="code-number">1</span>, (a * b) / c);
    }

    <span class="code-comment">/// @dev Fuzz: deposit then withdraw should never profit (rounding in protocol's favor)</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_DepositWithdrawNeverProfit</span>(<span class="code-keyword">uint256</span> depositAmount) <span class="code-keyword">public</span> {
        vm.<span class="code-function">assume</span>(depositAmount >= <span class="code-number">1000</span> && depositAmount <= <span class="code-number">1e36</span>);

        <span class="code-keyword">uint256</span> shares = vault.<span class="code-function">deposit</span>(depositAmount, address(<span class="code-keyword">this</span>));
        <span class="code-keyword">uint256</span> assets = vault.<span class="code-function">redeem</span>(shares, address(<span class="code-keyword">this</span>), address(<span class="code-keyword">this</span>));

        <span class="code-comment">// User should never receive MORE than they deposited</span>
        <span class="code-keyword">assertLe</span>(assets, depositAmount, <span class="code-string">"Vault rounding gives profit to user"</span>);
    }
}</code></div>
</div>
