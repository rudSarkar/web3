---
layout: lesson
title: "The Audit Checklist"
lesson_id: "l6-3"
lesson_slug: "audit-checklist"
chapter_id: 6
lesson_order: 3
level: advanced
time: "50 min"
---

<p>Checklists exist for surgeons, pilots, and nuclear plant operators for one reason: under time pressure, experts skip steps they know they should do. A well-designed checklist does not replace expertise — it ensures that expertise is consistently applied. In competitive audits where you have 7 days and dozens of contracts, a checklist prevents you from spending all your time on reentrancy and forgetting to check oracle staleness on the last day. This lesson presents a comprehensive 60+ item checklist organized by category, with context for each item.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; How to Use This Checklist</div>
  <p>Do not use this as a replacement for understanding the protocol. Use it as a safety net during your final review pass. After you have read all the code and identified findings, run through the checklist to ensure you have not missed an entire category. For each item: (1) confirm it applies to this codebase, (2) check whether the issue exists, (3) mark it done or flag it as a finding.</p>
</div>

<h2>Category 1: Access Control (10 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Access Control Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// AC-1: Are all privileged functions protected by access control?</span>
<span class="code-comment">//       grep for: function.*external without onlyOwner/onlyRole/require(msg.sender ==)</span>

<span class="code-comment">// AC-2: Is the access control modifier at the FUNCTION level, not just caller check inside?</span>
<span class="code-keyword">function</span> <span class="code-function">badExample</span>() <span class="code-keyword">external</span> {
    <span class="code-comment">// Modifier should be here ↑</span>
    <span class="code-keyword">if</span> (msg.sender != owner) <span class="code-keyword">return</span>; <span class="code-comment">// ❌ Silent return instead of revert</span>
}

<span class="code-comment">// AC-3: Can roles be granted to address(0)? → Effective permanent loss of admin role</span>
<span class="code-keyword">require</span>(newOwner != <span class="code-keyword">address</span>(<span class="code-number">0</span>)); <span class="code-comment">// ✅ Must exist</span>

<span class="code-comment">// AC-4: Is the initialize() function of upgradeable contracts protected?</span>
<span class="code-comment">//       Unprotected initialize() on implementation contract → takeover</span>
<span class="code-keyword">function</span> <span class="code-function">initialize</span>() <span class="code-keyword">external</span> <span class="code-keyword">initializer</span> { <span class="code-comment">// ✅ initializer modifier required</span>

<span class="code-comment">// AC-5: Is there a two-step ownership transfer? (transferOwnership + acceptOwnership)</span>
<span class="code-comment">//       One-step transfer can permanently brick if wrong address is set</span>

<span class="code-comment">// AC-6: Are role revocations possible? Can a role holder revoke their own role?</span>
<span class="code-comment">//       AccessControl.renounceRole() — verify this is intentional behavior</span>

<span class="code-comment">// AC-7: Is there separation between admin roles?</span>
<span class="code-comment">//       OPERATOR_ROLE (day-to-day), ADMIN_ROLE (parameter changes), EMERGENCY_ROLE</span>

<span class="code-comment">// AC-8: Can the timelock be bypassed via any admin function?</span>
<span class="code-comment">//       grep for: onlyOwner functions that change critical state without timelock</span>

<span class="code-comment">// AC-9: Is msg.sender checked against the correct state variable?</span>
<span class="code-comment">//       Common bug: checking against a stale cached admin address</span>

<span class="code-comment">// AC-10: For proxies, is there a storage collision between admin slot and logic slot?</span>
<span class="code-comment">//        EIP-1967 specifies admin slot at: bytes32(uint256(keccak256("eip1967.proxy.admin")) - 1)</span>
  </code></div>
</div>

<h2>Category 2: Arithmetic and Math (8 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Arithmetic Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// MATH-1: Division before multiplication (precision loss)</span>
<span class="code-comment">// ❌ Wrong: (a / b) * c — loses precision if a < b</span>
<span class="code-comment">// ✅ Correct: a * c / b — multiply first, then divide</span>
<span class="code-keyword">uint256</span> wrong = (amount / PRECISION) * rate;
<span class="code-keyword">uint256</span> right = amount * rate / PRECISION;

<span class="code-comment">// MATH-2: Unchecked blocks — are all operations within actually safe?</span>
<span class="code-keyword">unchecked</span> {
    totalSupply += amount; <span class="code-comment">// ❌ Can overflow if totalSupply near max</span>
    i++;                  <span class="code-comment">// ✅ Safe for loop counter that cannot overflow</span>
}

<span class="code-comment">// MATH-3: Integer truncation in critical calculations</span>
<span class="code-comment">// shares = assets * totalShares / totalAssets</span>
<span class="code-comment">// If totalAssets = 1e18 + 1, result truncated by up to 1 — is this a rounding attack?</span>

<span class="code-comment">// MATH-4: Rounding direction — does it favor the protocol or the user?</span>
<span class="code-comment">// Rounding up on debt (user owes more), rounding down on shares (user gets less)</span>
<span class="code-comment">// Both should favor protocol to prevent loss accumulation</span>

<span class="code-comment">// MATH-5: Type casting — does uint256 → uint128 safely check for overflow?</span>
<span class="code-keyword">uint128</span> safeAmount = <span class="code-function">SafeCast</span>.<span class="code-function">toUint128</span>(largeAmount); <span class="code-comment">// ✅</span>
<span class="code-keyword">uint128</span> unsafeAmount = <span class="code-keyword">uint128</span>(largeAmount);          <span class="code-comment">// ❌ Silently truncates</span>

<span class="code-comment">// MATH-6: Price oracle multiplication overflow</span>
<span class="code-comment">// amount (1e18) * price (1e8 Chainlink) = 1e26 — does this fit in uint256? Yes.</span>
<span class="code-comment">// But: amount (1e18) * price (1e18) * ratio (1e18) = 1e54 — OVERFLOW</span>

<span class="code-comment">// MATH-7: ERC4626 / vault share inflation attack</span>
<span class="code-comment">// If totalSupply = 0 and attacker sends 1 wei directly to vault:</span>
<span class="code-comment">// First depositor gets shares = amount * 0 / 1 = 0 shares! (if not handled)</span>

<span class="code-comment">// MATH-8: Compound interest precision — does borrowIndex use enough precision?</span>
<span class="code-comment">// Per-block accrual on low values can round to 0 for months before anything accrues</span>
  </code></div>
</div>

<h2>Category 3: External Calls and Reentrancy (10 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; External Calls and Reentrancy Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// RE-1: Checks-Effects-Interactions pattern — all state updated before external calls?</span>
<span class="code-comment">// grep for: .call{value/ .transfer( / IERC20.transfer( AFTER state changes</span>

<span class="code-comment">// RE-2: nonReentrant modifier on all state-changing external functions?</span>
<span class="code-comment">// At minimum: deposit, withdraw, borrow, repay, liquidate</span>

<span class="code-comment">// RE-3: Cross-function reentrancy — can a reentrant call invoke a DIFFERENT function?</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> <span class="code-keyword">nonReentrant</span> {
    <span class="code-comment">// nonReentrant prevents re-entering withdraw()</span>
    <span class="code-comment">// But can attacker reenter borrow() or liquidate()? — separate reentrancy state</span>
}

<span class="code-comment">// RE-4: ETH transfers — using .call{value:} with gas stipend check?</span>
<span class="code-keyword">bool</span> success = payable(recipient).<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
<span class="code-keyword">require</span>(success, <span class="code-string">"ETH transfer failed"</span>); <span class="code-comment">// ✅ Check return value</span>

<span class="code-comment">// RE-5: ERC721.safeTransferFrom() triggers onERC721Received — is this handled?</span>
<span class="code-comment">// Use transferFrom() if callback is not needed and reentrancy is a concern</span>

<span class="code-comment">// RE-6: Read-only reentrancy — does any view function read external state mid-execution?</span>
<span class="code-comment">// Curve get_virtual_price() example — check for similar patterns</span>

<span class="code-comment">// RE-7: Low-level calls — is return value checked? Is calldata sanitized?</span>
<span class="code-comment">// (bool success, bytes memory data) = target.call(data);</span>
<span class="code-comment">// require(success) — must be present</span>

<span class="code-comment">// RE-8: try/catch blocks — does a failed external call brick the protocol?</span>
<span class="code-keyword">try</span> oracle.<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> price) {
    <span class="code-comment">// use price</span>
} <span class="code-keyword">catch</span> {
    <span class="code-keyword">revert</span>(<span class="code-string">"Oracle unavailable"</span>); <span class="code-comment">// ✅ Fail safely, don't silently use 0</span>
}

<span class="code-comment">// RE-9: Callback-based patterns (flash loans, flash swaps) — can attacker control callback?</span>
<span class="code-comment">// The callback receiver is msg.sender — fully untrusted</span>

<span class="code-comment">// RE-10: Delegate calls — does delegatecall target change storage in unexpected slots?</span>
  </code></div>
</div>

<h2>Category 4: Token Handling (8 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Token Handling Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// TOK-1: SafeERC20 used for all token transfers?</span>
<span class="code-comment">// token.safeTransfer(), token.safeTransferFrom(), token.safeApprove()</span>

<span class="code-comment">// TOK-2: Balance delta measured for deposits (handles fee-on-transfer tokens)?</span>
<span class="code-keyword">uint256</span> before = token.<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
token.<span class="code-function">transferFrom</span>(user, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
<span class="code-keyword">uint256</span> received = token.<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>)) - before; <span class="code-comment">// ✅</span>

<span class="code-comment">// TOK-3: Rebasing token shares tracked (not absolute amounts)?</span>

<span class="code-comment">// TOK-4: Token decimals read dynamically, not assumed to be 18?</span>
<span class="code-keyword">uint8</span> decimals = IERC20Metadata(token).<span class="code-function">decimals</span>(); <span class="code-comment">// ✅</span>

<span class="code-comment">// TOK-5: ERC777 tokens — is tokensReceived() a reentrancy vector here?</span>

<span class="code-comment">// TOK-6: ERC20.approve() race condition handled?</span>
<span class="code-comment">// Reset to 0 before setting new value, or use increaseAllowance/decreaseAllowance</span>

<span class="code-comment">// TOK-7: Is the zero address accepted as a token? Does address(0) have special behavior?</span>
<span class="code-keyword">require</span>(token != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Invalid token"</span>); <span class="code-comment">// ✅ Should exist on whitelist/validation</span>

<span class="code-comment">// TOK-8: Can a malicious ERC20 token reenter the protocol via transfer callbacks?</span>
<span class="code-comment">// Only a risk if token whitelist is open or ERC777-compatible tokens are accepted</span>
  </code></div>
</div>

<h2>Category 5: Oracle and Price Feed (8 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Oracle Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// ORA-1: Chainlink latestRoundData() has all 5 safety checks?</span>
<span class="code-comment">// answer > 0, answeredInRound >= roundId, updatedAt freshness,</span>
<span class="code-comment">// updatedAt != 0, price within min/max circuit breaker bounds</span>

<span class="code-comment">// ORA-2: Is spot price from a DEX pool used as an oracle? → Critical finding</span>

<span class="code-comment">// ORA-3: Is TWAP window long enough for the pool's liquidity?</span>
<span class="code-comment">// min 30 minutes for high-liquidity pools, longer for thin pools</span>

<span class="code-comment">// ORA-4: Is there a fallback oracle if primary fails?</span>

<span class="code-comment">// ORA-5: Can oracle updates be front-run? (Synthetix-style oracle front-running)</span>

<span class="code-comment">// ORA-6: Are prices denominated in the same currency across all uses?</span>
<span class="code-comment">// Mixing USD-denominated and ETH-denominated prices without conversion → error</span>

<span class="code-comment">// ORA-7: If oracle reverts, does it propagate and brick the entire protocol?</span>
<span class="code-keyword">try</span> oracle.<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> p) { ... }
<span class="code-keyword">catch</span> { <span class="code-keyword">revert</span>(<span class="code-string">"Price unavailable"</span>); } <span class="code-comment">// ✅ Controlled failure</span>

<span class="code-comment">// ORA-8: Protocol-owned oracle (admin-controlled price) — is this centralization risk documented?</span>
  </code></div>
</div>

<h2>Categories 6–9: Gas, Randomness, Upgradability, Governance</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Category</th><th>Item</th><th>What to Check</th></tr>
  </thead>
  <tbody>
    <tr><td>Gas/DoS</td><td>GAS-1</td><td>Unbounded loops — can an attacker add enough entries to make loop OOG?</td></tr>
    <tr><td>Gas/DoS</td><td>GAS-2</td><td>Push-based payments — use pull pattern to isolate individual failures</td></tr>
    <tr><td>Gas/DoS</td><td>GAS-3</td><td>Block gas limit — can single function hit 30M gas limit?</td></tr>
    <tr><td>Gas/DoS</td><td>GAS-4</td><td>Mapping vs array — unbounded arrays are DoS vectors</td></tr>
    <tr><td>Randomness</td><td>RNG-1</td><td>block.timestamp or blockhash used for randomness? → miner-manipulable</td></tr>
    <tr><td>Randomness</td><td>RNG-2</td><td>Chainlink VRF used correctly? (commit-reveal, subscription funded)</td></tr>
    <tr><td>Upgradability</td><td>UPG-1</td><td>Storage layout preserved between upgrades? (use OpenZeppelin storage gap)</td></tr>
    <tr><td>Upgradability</td><td>UPG-2</td><td>Constructor logic moved to initialize()? No constructor in upgradeable contracts</td></tr>
    <tr><td>Upgradability</td><td>UPG-3</td><td>initializer modifier on initialize() prevents re-initialization?</td></tr>
    <tr><td>Upgradability</td><td>UPG-4</td><td>Is upgradeability protected by timelock and multisig?</td></tr>
    <tr><td>Governance</td><td>GOV-1</td><td>Voting power snapshot at proposal creation, not execution time?</td></tr>
    <tr><td>Governance</td><td>GOV-2</td><td>Timelock minimum delay enforced with hardcoded constant?</td></tr>
    <tr><td>Governance</td><td>GOV-3</td><td>Quorum cannot be set to 0 through governance proposal?</td></tr>
  </tbody>
</table>

<h2>General Solidity Pitfalls (10 Items)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; General Solidity Pitfall Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// SOL-1: tx.origin used for authentication? → phishing attack vector</span>
<span class="code-keyword">require</span>(msg.sender == owner); <span class="code-comment">// ✅</span>
<span class="code-keyword">require</span>(tx.origin == owner);  <span class="code-comment">// ❌ Dangerous</span>

<span class="code-comment">// SOL-2: block.timestamp used for time-sensitive logic?</span>
<span class="code-comment">// Validators can manipulate timestamp by ~15 seconds in either direction</span>
<span class="code-comment">// Fine for deadlines measured in hours, risky for subsecond precision</span>

<span class="code-comment">// SOL-3: Signature malleability — are ECDSA signatures checked with OpenZeppelin ECDSA?</span>
<span class="code-comment">// Raw ecrecover allows s-value manipulation; OZ ECDSA library prevents this</span>

<span class="code-comment">// SOL-4: Front-running vulnerability — does function outcome depend on ordering?</span>
<span class="code-comment">// Commit-reveal schemes or AMM slippage params as mitigation</span>

<span class="code-comment">// SOL-5: Emit events for all state-changing operations?</span>
<span class="code-comment">// Missing events make off-chain monitoring impossible → RE (Repudiation) threat</span>

<span class="code-comment">// SOL-6: assert() vs require() — assert() should only be used for invariants</span>
<span class="code-comment">// assert() consumes ALL gas (pre-0.8.0 behavior, now uses Panic)</span>

<span class="code-comment">// SOL-7: Self-destruct (deprecated but still in older code) — can it be called?</span>
<span class="code-comment">// selfdestruct sends ETH balance — could brick protocols relying on the contract</span>

<span class="code-comment">// SOL-8: delegatecall to user-controlled address?</span>
<span class="code-comment">// Allows arbitrary code to run in the protocol's storage context → critical</span>

<span class="code-comment">// SOL-9: Visibility — are all functions correctly marked?</span>
<span class="code-comment">// internal functions that should be private, public that should be external</span>

<span class="code-comment">// SOL-10: Immutables and constants — are magic numbers explained or named?</span>
<span class="code-comment">// uint256 constant MAX_LTV = 8000; // 80% in basis points ← ✅</span>
<span class="code-comment">// return amount * 8000 / 10000; // What is 8000? ← ❌</span>
  </code></div>
</div>

<h2>Checklist for Common Protocol Types</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol Type</th><th>Extra Items Beyond Generic Checklist</th></tr>
  </thead>
  <tbody>
    <tr><td>ERC20 Token</td><td>allowance race condition, max supply enforcement, mint access control, pausability DoS</td></tr>
    <tr><td>NFT (ERC721)</td><td>onERC721Received reentrancy, tokenId collision, royalty enforcement, metadata immutability</td></tr>
    <tr><td>DEX / AMM</td><td>k-invariant check after all paths, slippage params, fee-on-transfer tokens, read-only reentrancy</td></tr>
    <tr><td>Lending Protocol</td><td>accrueInterest() before health checks, oracle circuit breaker, fee token balance delta, pause blocks repayment</td></tr>
    <tr><td>Bridge</td><td>message validation, replay protection with chainId, ecrecover(0) check, amount decimal normalization</td></tr>
    <tr><td>Governance</td><td>snapshot at proposal creation, timelock minimum delay, quorum cannot be 0, parameter change minimums</td></tr>
    <tr><td>ERC4626 Vault</td><td>share inflation attack, totalAssets includes donated tokens, fee-on-transfer collateral, virtual offset</td></tr>
    <tr><td>Upgradeable Proxy</td><td>storage slot collision, initialize() protection, implementation self-destruct, selfselector clash</td></tr>
  </tbody>
</table>

<h2>Checklist Item: Upgradeable Contract Storage Layout</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Storage Collision in Upgrades</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ DANGEROUS: Adding storage to base contract breaks derived storage</span>
<span class="code-keyword">contract</span> <span class="code-function">BaseV1</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value; <span class="code-comment">// Slot 0</span>
    <span class="code-comment">// storage gap for upgrades</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">49</span>] <span class="code-keyword">private</span> __gap; <span class="code-comment">// Slots 1-49</span>
}

<span class="code-keyword">contract</span> <span class="code-function">DerivedV1</span> <span class="code-keyword">is</span> BaseV1 {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner; <span class="code-comment">// Slot 50 (after gap)</span>
}

<span class="code-comment">// Upgrade: Add a variable to BaseV1 WITHOUT storage gap</span>
<span class="code-keyword">contract</span> <span class="code-function">BaseV2_BUGGY</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value;   <span class="code-comment">// Slot 0</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> newVar;  <span class="code-comment">// Slot 1 ← COLLISION! Was part of __gap</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">48</span>] <span class="code-keyword">private</span> __gap; <span class="code-comment">// Slots 2-49</span>
}
<span class="code-comment">// DerivedV1.owner is still at Slot 50 — no collision here</span>
<span class="code-comment">// But BaseV1's slot 1 (formerly part of __gap) now has a new meaning</span>
<span class="code-comment">// If __gap was used as padding, old state at slot 1 is now interpreted as newVar</span>

<span class="code-comment">// ✅ CORRECT: Use storage gap pattern correctly</span>
<span class="code-comment">// Never insert variables in the MIDDLE of base contract storage</span>
<span class="code-comment">// Always append at end; consume from __gap</span>
<span class="code-comment">// Use OpenZeppelin Upgrades plugin to check storage layout compatibility</span>
<span class="code-comment">$ npx hardhat check --network hardhat  # checks storage compatibility</span>
  </code></div>
</div>

<h2>Automated Tooling to Complement the Checklist</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tools That Cover Parts of This Checklist Automatically</div>
  <p><strong>Slither:</strong> Covers reentrancy, unchecked calls, tx.origin, missing return values, integer overflow, and more (~40% of checklist items automated).<br><br>
  <strong>4naly3er:</strong> Generates an automated report from common detectors — good first-pass before manual review.<br><br>
  <strong>aderyn:</strong> Rust-based analyzer with different detector coverage than Slither — run both.<br><br>
  <strong>Semgrep:</strong> Custom rules for protocol-specific patterns — useful for checking a specific issue across a large codebase.<br><br>
  No tool covers logical bugs, protocol-specific invariant violations, or economic attacks. Those require the human auditor.</p>
</div>

<h2>Building Your Personal Checklist</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It: Personalized Checklist System</div>
  <div class="example-code"><code>
<span class="code-comment">// After every contest: add to your personal checklist</span>
<span class="code-comment">// Format for each item:</span>
<span class="code-comment">// [CATEGORY] [ITEM] [SEVERITY] [SOURCE]</span>

<span class="code-comment">// Example entries you should add after studying this course:</span>

<span class="code-comment">// [ORACLE] Chainlink circuit breaker bounds not checked [HIGH] [Lesson 5-3]</span>
<span class="code-comment">//   grep: latestRoundData, check for minAnswer/maxAnswer comparison</span>

<span class="code-comment">// [BRIDGE] ecrecover not checked for address(0) result [HIGH] [Lesson 5-4]</span>
<span class="code-comment">//   grep: ecrecover, ECDSA.recover; check: require(signer != address(0))</span>

<span class="code-comment">// [TOKEN] Fee-on-transfer: balance delta not measured [HIGH] [Lesson 5-6]</span>
<span class="code-comment">//   grep: transferFrom; check: balanceBefore/balanceAfter pattern</span>

<span class="code-comment">// [GOVERNANCE] Voting power read at execution not snapshot [CRITICAL] [Lesson 5-5]</span>
<span class="code-comment">//   grep: balanceOf in vote counting; check: getPriorVotes with snapshotBlock</span>

<span class="code-comment">// [VAULT] No virtual offset in ERC4626 [MEDIUM] [Lesson 5-6]</span>
<span class="code-comment">//   grep: totalSupply() == 0 branch; check: virtual offset or dead address burn</span>

<span class="code-comment">// Over 6 months, your checklist grows to 100+ personalized items</span>
<span class="code-comment">// Each item has: grep pattern, what to check, severity, which lesson/contest you learned it from</span>
  </code></div>
</div>

<h2>Cross-Protocol Interaction Checklist</h2>

<p>Modern DeFi protocols do not exist in isolation — they call into each other, use shared liquidity, and rely on external governance decisions. This interaction surface is responsible for a growing percentage of high-value exploits. The following checklist items specifically address cross-protocol risk.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Cross-Protocol Security Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// CROSS-PROTOCOL INTERACTION CHECKLIST</span>
<span class="code-comment">// =====================================</span>

<span class="code-comment">// CP-1: External Contract Upgradability</span>
<span class="code-comment">// Are any external contracts called by this protocol upgradeable?</span>
<span class="code-comment">// If yes: is there protection if the upstream contract is upgraded maliciously?</span>
<span class="code-comment">// grep: IExternalProtocol(<span class="code-keyword">address</span>(<span class="code-string">"0x..."</span>))  ← hardcoded addresses are safer</span>
<span class="code-comment">// check: is the external address immutable or can an admin change it?</span>

<span class="code-comment">// CP-2: Flash Loan Integration Risk</span>
<span class="code-comment">// Does the protocol integrate with flash loan providers (Aave, dYdX, Uniswap)?</span>
<span class="code-comment">// Trace: can a user obtain flash loan then call any sensitive function in same tx?</span>
<span class="code-comment">// check: governance snapshot timing, liquidation timing, oracle update timing</span>

<span class="code-comment">// CP-3: Price Impact Assumptions</span>
<span class="code-comment">// Does the protocol assume it can swap any size without price impact?</span>
<span class="code-comment">// check: rebalance(), harvest(), liquidate() — are they MEV-sandwichable?</span>
<span class="code-comment">// grep: swap(, check: amountOutMin != 0</span>

<span class="code-comment">// CP-4: Composability Invariants</span>
<span class="code-comment">// Does the protocol maintain invariants that can be violated via external calls?</span>
<span class="code-comment">// Example: "totalDeposits == sum of individual deposits"</span>
<span class="code-comment">// Can a reentrant call violate this before both sides update?</span>

<span class="code-comment">// CP-5: Protocol Shutdown / Pause Propagation</span>
<span class="code-comment">// If Protocol A (dependency) pauses, what happens to Protocol B (this contract)?</span>
<span class="code-comment">// check: does a call to paused external contract propagate a revert?</span>
<span class="code-comment">// check: are there try/catch blocks around external calls that can fail?</span>

<span class="code-comment">// CP-6: Callback / Hook Reentrancy</span>
<span class="code-comment">// Does any external call give control to an unknown address?</span>
<span class="code-comment">// Pattern: safeTransferFrom (ERC721/1155), tokensReceived (ERC777)</span>
<span class="code-comment">//          onERC1155Received, flash loan callback, Uniswap swap callback</span>
<span class="code-comment">// check: is all state written BEFORE any external call that passes control?</span>
  </code></div>
</div>

<h2>Time-Boxed Checklist Execution</h2>

<p>A checklist is only useful if it gets executed. In a time-pressured audit, you must allocate checklist time explicitly — otherwise the deep-dive on one function eats all available time and you never run the checklist. Here is a time-boxed execution approach for a 7-day audit.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Day</th><th>Checklist Activity</th><th>Time Budget</th><th>Output</th></tr>
  </thead>
  <tbody>
    <tr><td>Day 1</td><td>Run automated tools (Slither, aderyn, 4naly3er)</td><td>1-2 hours</td><td>Automated report, triage results</td></tr>
    <tr><td>Day 2</td><td>Access Control section (AC-1 through AC-10)</td><td>2 hours</td><td>All AC items checked or flagged</td></tr>
    <tr><td>Day 3</td><td>Arithmetic + External Calls sections</td><td>3 hours</td><td>Math checks done, reentrancy paths traced</td></tr>
    <tr><td>Day 4</td><td>Token + Oracle sections (if applicable)</td><td>2 hours</td><td>Token interactions verified, oracle checks confirmed</td></tr>
    <tr><td>Day 5</td><td>Protocol-specific items (bridge/AMM/lending)</td><td>2 hours</td><td>Domain-specific items complete</td></tr>
    <tr><td>Day 6</td><td>Full checklist rapid-fire review</td><td>2 hours</td><td>Any remaining unchecked items investigated</td></tr>
    <tr><td>Day 7</td><td>Write PoC for top findings, submit</td><td>All day</td><td>Submitted findings with PoC tests</td></tr>
  </tbody>
</table>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Checklist Paralysis</div>
  <p>Some auditors become so focused on completing every checklist item that they fail to follow promising leads deeply. Checklists are a floor, not a ceiling. If while checking AC-3 you notice unusual delegate call patterns, pivot and investigate — do not finish the checklist first. Mark the current item as "pending investigation" and follow the lead. Mechanical checklist completion at the cost of depth is a beginner's trap. The checklist catches the patterns you know; your intuition catches the ones you don't yet have patterns for.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Checklists are safety nets, not replacements for understanding — use them on your final review pass, not as a substitute for threat modeling and deep reading.</li>
  <li>Organize your checklist by category so that under time pressure you can quickly identify which categories you have covered and which you have not.</li>
  <li>Access control issues and external call / reentrancy issues are the two highest-yield categories for Critical and High findings.</li>
  <li>Automated tools (Slither, 4naly3er, aderyn) cover roughly 40% of checklist items — they are a productivity multiplier, not a replacement for manual review.</li>
  <li>Build your own personalized checklist by adding items every time you miss a finding or learn about a new attack pattern.</li>
  <li>Protocol-specific checklists matter: a bridge audit needs bridge-specific items (message validation, replay protection) that a generic checklist will not include.</li>
</ul>

<div class="resources">
  <a href="https://solodit.xyz/checklist" target="_blank" class="resource-card">
    <div class="resource-icon">&#x2705;</div>
    <div class="resource-content"><div class="resource-type">Checklist</div><div class="resource-title">Solodit 380-Item Security Checklist</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/slither/wiki/Detector-Documentation" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Slither Detector Documentation — Full List</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/Cyfrin/aderyn" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Aderyn — Rust-Based Solidity Analyzer</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/4naly3er/4naly3er" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">4naly3er — Automated Audit Report Generator</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
