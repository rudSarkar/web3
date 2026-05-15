---
layout: lesson
title: "Access Control Vulnerabilities"
lesson_id: "l4-2"
lesson_slug: "access-control-vulnerabilities"
chapter_id: 4
lesson_order: 2
level: advanced
time: "50 min"
---

<p>Access control is the most frequently exploited category of smart contract vulnerability in terms of total dollar value lost. The Ronin Bridge lost $625M because a validator key had too much authority. The Parity wallet froze $150M because a public initialization function was never called during deployment. These bugs are often simple to spot once you know what to look for — but catastrophic when missed in production.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Access control bugs account for the largest share of funds stolen from DeFi protocols. Every function that modifies contract state, upgrades logic, or moves funds MUST have an explicit, correct access check. "Public" is not the right default for sensitive functions.</p>
</div>

<h2>The Core Skill: Reading Intent Before Reading Code</h2>

<p>Most auditors fail access control reviews not because they don't know what modifiers are, but because they evaluate code in isolation without first establishing what the protocol <em>intended</em>. A function with <code>onlyOwner</code> is not automatically correct — maybe it should be callable by anyone. A function with no modifier is not automatically wrong — maybe public access is the design. The first step is always to build an expected access model, then compare it to what the code actually enforces.</p>

<div class="note important">
  <div class="note-title">&#x1F9E0; The Mental Model</div>
  <p>Before reading a single modifier, answer: <strong>Who are the actors in this system?</strong> A typical DeFi protocol has: (1) <strong>Users</strong> — deposit, withdraw, trade. (2) <strong>Operators/Keepers</strong> — trigger liquidations, harvest yields, rebalance. (3) <strong>Admin/Governance</strong> — change parameters, upgrade contracts, pause. (4) <strong>The Protocol itself</strong> — internal callbacks, cross-contract calls. Every function belongs to exactly one actor group. If the code says otherwise, that's your finding.</p>
</div>

<h2>The 4-State Access Control Taxonomy</h2>

<p>Every function in a codebase falls into one of four states. Only the first is correct. The other three are all bugs — but they have very different impacts and fixes:</p>

<table class="comparison-table">
  <thead>
    <tr><th>State</th><th>What It Means</th><th>Example</th><th>Severity</th></tr>
  </thead>
  <tbody>
    <tr><td>✅ Correct</td><td>Restriction matches design intent</td><td><code>setFee() onlyGovernance</code> — fees should be governance-controlled</td><td>N/A</td></tr>
    <tr><td>❌ Under-restricted</td><td>Function is open but should be gated</td><td><code>mint() external</code> with no modifier — anyone can print tokens</td><td>Critical / High</td></tr>
    <tr><td>❌ Over-restricted</td><td>Function is gated but should be open (or less restricted)</td><td><code>triggerLiquidation() onlyOwner</code> — liquidators can't act without admin approval, creating bad debt</td><td>Medium / High</td></tr>
    <tr><td>❌ Wrong-role</td><td>Gated to the wrong actor</td><td><code>emergencyPause() onlyOperator</code> when only governance should pause — or vice versa</td><td>Medium / High</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F4CB; Step 1 — Build the Role Map Before Reading Code</div>
  <div class="example-code"><code><span class="code-comment">// BEFORE opening any .sol file, read the README/docs and write this out:</span>

<span class="code-comment">// ACTOR MAP — Example: Lending Protocol</span>
<span class="code-comment">// ─────────────────────────────────────────────────────────────</span>
<span class="code-comment">// Actor: USER (any EOA or contract)</span>
<span class="code-comment">//   SHOULD be able to: deposit(), withdraw(), borrow(), repay()</span>
<span class="code-comment">//   SHOULD NOT be able to: setLTV(), pause(), upgrade(), grantRole()</span>

<span class="code-comment">// Actor: LIQUIDATOR (any address willing to repay bad debt)</span>
<span class="code-comment">//   SHOULD be able to: liquidate() — permissionless, incentivized</span>
<span class="code-comment">//   SHOULD NOT be able to: change liquidation bonus, pause other users</span>

<span class="code-comment">// Actor: OPERATOR (protocol team multisig)</span>
<span class="code-comment">//   SHOULD be able to: pause(), setInterestRate(), add collateral types</span>
<span class="code-comment">//   SHOULD NOT be able to: upgrade implementation, drain funds</span>

<span class="code-comment">// Actor: GOVERNANCE (timelock + token holders)</span>
<span class="code-comment">//   SHOULD be able to: upgrade(), setFee(), grantRole(OPERATOR), emergencyDrain()</span>
<span class="code-comment">//   Time-delayed — not instant</span>

<span class="code-comment">// Actor: PROTOCOL (internal — called by other contracts in the system)</span>
<span class="code-comment">//   SHOULD be able to: internal accounting callbacks</span>
<span class="code-comment">//   SHOULD NOT be triggered by external callers</span>

<span class="code-comment">// Now read the code and check every function against this map.</span>
<span class="code-comment">// Any mismatch = potential finding.</span></code></div>
</div>

<h2>Under-Restriction: Missing Guard (Classic Bug)</h2>

<p>The most dangerous case: a function that should be restricted is fully public. Any address in the world can call it.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Under-Restricted — liquidate() Should Be Open, mint() Should Not</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">LendingProtocol</span> {
    <span class="code-comment">// ✅ CORRECT: liquidate() is intentionally permissionless</span>
    <span class="code-comment">// Any address can liquidate an unhealthy position — this is by design</span>
    <span class="code-comment">// Restricting it would prevent liquidations and create bad debt</span>
    <span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(<span class="code-function">isUndercollateralized</span>(borrower), <span class="code-string">"Position healthy"</span>);
        <span class="code-comment">// Liquidator repays debt, receives collateral at discount</span>
    }

    <span class="code-comment">// ❌ WRONG: mint() should require MINTER_ROLE but is open</span>
    <span class="code-comment">// When reading the docs: "Only whitelisted minters can create new tokens"</span>
    <span class="code-comment">// When reading the code: no modifier — INTENT MISMATCH = FINDING</span>
    <span class="code-keyword">function</span> <span class="code-function">mint</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        balances[to] += amount;  <span class="code-comment">// Anyone can inflate supply</span>
    }

    <span class="code-comment">// ❌ WRONG: harvestYield() looks like it should be restricted</span>
    <span class="code-comment">// But the docs say "anyone can trigger harvests — it's permissionless"</span>
    <span class="code-comment">// Reading code: onlyOwner — OVER-RESTRICTION = FINDING</span>
    <span class="code-keyword">function</span> <span class="code-function">harvestYield</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        <span class="code-comment">// Users can't trigger their own yield harvest without admin help</span>
        <span class="code-comment">// This is a centralization/DoS finding — admin can grief by not harvesting</span>
    }
}</code></div>
</div>

<h2>Over-Restriction: Role-Gating That Creates DoS or Centralization Risk</h2>

<p>The opposite mistake: a function IS gated, but shouldn't be — or is gated to a role that is too narrow. This creates DoS vectors (functionality locked until admin acts) and centralization risk (one address has too much power over user funds).</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Over-Restricted — Liquidation Blocked by Admin Gate</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">OverRestrictedLending</span> {
    <span class="code-keyword">address public</span> admin;

    <span class="code-comment">// ❌ CRITICAL over-restriction: liquidation requires admin approval</span>
    <span class="code-comment">// If admin is offline, slow, or malicious — unhealthy positions accumulate</span>
    <span class="code-comment">// Protocol accrues bad debt that cannot be recovered</span>
    <span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Only admin can liquidate"</span>);
        <span class="code-comment">// ❌ Liquidators have no ability to act — admin is a bottleneck</span>
    }

    <span class="code-comment">// ❌ Medium over-restriction: only admin can trigger reward distribution</span>
    <span class="code-comment">// Users must wait for admin to call this — centralized dependency</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Not admin"</span>);
        <span class="code-comment">// This should be permissionless — a keeper or anyone should trigger it</span>
    }

    <span class="code-comment">// ❌ Medium centralization: admin can pause withdrawals at will</span>
    <span class="code-comment">// Users cannot exit — funds effectively locked by admin decision</span>
    <span class="code-comment">// Even if "intended", this is typically a Medium finding in audit reports</span>
    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin);
        paused = <span class="code-keyword">true</span>;
        <span class="code-comment">// ← No timelock, no governance vote, no delay. Instant fund lock.</span>
    }

    <span class="code-comment">// ✅ FIXED: liquidate is permissionless with a health check</span>
    <span class="code-keyword">function</span> <span class="code-function">liquidateSafe</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(<span class="code-function">healthFactor</span>(borrower) < <span class="code-number">1e18</span>, <span class="code-string">"Position healthy"</span>);
        <span class="code-comment">// Incentive structure ensures liquidators self-select — no admin needed</span>
    }
}</code></div>
</div>

<h2>Wrong-Role: Gated to the Right Concept but Wrong Actor</h2>

<p>A function has access control, and some form of restriction makes sense — but the specific role or address being checked is wrong. These are subtle and require reading the full role architecture to spot.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Wrong-Role — Correct Pattern, Wrong Actor Checked</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">YieldVault</span> {
    bytes32 <span class="code-keyword">public constant</span> STRATEGIST_ROLE = keccak256(<span class="code-string">"STRATEGIST_ROLE"</span>);
    bytes32 <span class="code-keyword">public constant</span> GUARDIAN_ROLE  = keccak256(<span class="code-string">"GUARDIAN_ROLE"</span>);
    bytes32 <span class="code-keyword">public constant</span> GOVERNANCE_ROLE = keccak256(<span class="code-string">"GOVERNANCE_ROLE"</span>);

    <span class="code-comment">// ❌ Wrong role: emergencyExit() is restricted to STRATEGIST</span>
    <span class="code-comment">// Protocol intent (from docs): GUARDIAN should trigger emergency exits</span>
    <span class="code-comment">// if a strategist is compromised — but now strategist controls the escape hatch</span>
    <span class="code-comment">// A compromised strategist can drain AND block emergency response</span>
    <span class="code-keyword">function</span> <span class="code-function">emergencyExit</span>() <span class="code-keyword">external</span> <span class="code-function">onlyRole</span>(STRATEGIST_ROLE) {
        <span class="code-comment">// Should be onlyRole(GUARDIAN_ROLE)</span>
    }

    <span class="code-comment">// ❌ Wrong role: setStrategy() requires GOVERNANCE but should require STRATEGIST</span>
    <span class="code-comment">// Governance changes take 48h (timelock) — during a market emergency,</span>
    <span class="code-comment">// the protocol can't rotate strategies fast enough</span>
    <span class="code-keyword">function</span> <span class="code-function">setStrategy</span>(<span class="code-keyword">address</span> newStrategy) <span class="code-keyword">external</span> <span class="code-function">onlyRole</span>(GOVERNANCE_ROLE) {
        <span class="code-comment">// Routine strategy rotation should be STRATEGIST, not slow governance</span>
    }

    <span class="code-comment">// ✅ CORRECT role mapping:</span>
    <span class="code-comment">// GOVERNANCE → setFee(), upgrade(), add new strategy types</span>
    <span class="code-comment">// STRATEGIST  → setStrategy(), adjustAllocation()</span>
    <span class="code-comment">// GUARDIAN    → emergencyExit(), pause()</span>
    <span class="code-comment">// USER        → deposit(), withdraw(), claimRewards()</span>
}</code></div>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Access Control Audit Walkthrough</div>
  <div class="example-code"><code><span class="code-comment">// STEP-BY-STEP: How to audit access control on a new codebase</span>

<span class="code-comment">// STEP 1: Read docs, extract actor list</span>
<span class="code-comment">// → "Keepers trigger harvests. Governance sets fees. Users deposit/withdraw."</span>

<span class="code-comment">// STEP 2: List every external/public function + expected caller</span>
<span class="code-comment">// deposit()         → USER        → open ✓</span>
<span class="code-comment">// withdraw()        → USER        → open ✓</span>
<span class="code-comment">// harvest()         → KEEPER      → open (permissionless) ✓</span>
<span class="code-comment">// setFee()          → GOVERNANCE  → timelocked ✓</span>
<span class="code-comment">// pause()           → GUARDIAN    → fast, no delay ✓</span>
<span class="code-comment">// upgrade()         → GOVERNANCE  → timelocked ✓</span>

<span class="code-comment">// STEP 3: Read actual modifiers and compare</span>
<span class="code-comment">// deposit()   → no modifier        → ✅ matches: open</span>
<span class="code-comment">// harvest()   → onlyOwner          → ❌ MISMATCH: should be permissionless</span>
<span class="code-comment">// setFee()    → onlyOwner          → ❌ MISMATCH: should be governance (timelocked)</span>
<span class="code-comment">// pause()     → onlyOwner          → ❌ MISMATCH: should be guardian role</span>
<span class="code-comment">// upgrade()   → onlyOwner          → ❌ MISMATCH: no timelock, instant upgrade</span>

<span class="code-comment">// STEP 4: Write findings</span>
<span class="code-comment">// Finding 1 (Medium): harvest() restricted to owner — centralization DoS risk</span>
<span class="code-comment">// Finding 2 (High):   setFee() has no timelock — admin can frontrun users</span>
<span class="code-comment">// Finding 3 (Medium): no role separation — single owner controls all functions</span>
<span class="code-comment">// Finding 4 (High):   upgrade() has no timelock — instant rug vector</span></code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; The Auditor's Rule of Thumb</div>
  <p>When you see <code>onlyOwner</code> on a function, ask three questions in order: (1) <strong>Should this be restricted at all?</strong> (liquidate, harvest, and claim functions usually shouldn't be). (2) <strong>Is this the right role?</strong> (single owner vs role-based vs timelock-gated governance). (3) <strong>Is the role itself secure?</strong> (is the owner a multisig? is there a timelock?). A function can pass question 3 and still be a finding if it fails question 1 or 2.</p>
</div>

<h2>Type 1: Missing Access Control — Public Admin Functions</h2>

<p>The most basic form: a sensitive function is marked <code>public</code> or <code>external</code> with no modifier. Any address in the world can call it.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Vulnerable — Anyone Can Become Owner</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">VulnerableToken</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;
    }

    <span class="code-comment">// ❌ CRITICAL: No access control — anyone can call this</span>
    <span class="code-keyword">function</span> <span class="code-function">setOwner</span>(<span class="code-keyword">address</span> newOwner) <span class="code-keyword">external</span> {
        owner = newOwner;  <span class="code-comment">// Attacker calls setOwner(attackerAddress)</span>
    }

    <span class="code-comment">// ❌ No modifier — anyone who becomes "owner" can drain all funds</span>
    <span class="code-keyword">function</span> <span class="code-function">drainFunds</span>(<span class="code-keyword">address</span> to) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        (<span class="code-keyword">bool</span> ok,) = to.<span class="code-function">call</span>{value: address(<span class="code-keyword">this</span>).balance}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}

<span class="code-comment">// ✅ FIXED: Proper onlyOwner modifier</span>
<span class="code-keyword">contract</span> <span class="code-function">SecureToken</span> {
    <span class="code-keyword">address public</span> owner;

    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwner</span>() {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        _;
    }

    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;
    }

    <span class="code-comment">// ✅ Protected — only current owner can call this</span>
    <span class="code-keyword">function</span> <span class="code-function">transferOwnership</span>(<span class="code-keyword">address</span> newOwner) <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        <span class="code-keyword">require</span>(newOwner != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Zero address"</span>);
        owner = newOwner;
    }
}</code></div>
</div>

<h2>Type 2: tx.origin Authentication Bypass</h2>

<p><code>tx.origin</code> is the original EOA (externally owned account) that initiated the transaction. Using it for authentication allows a phishing attack: trick the real owner into calling a malicious contract, which then calls your protected function. Since <code>tx.origin</code> is the original owner's address, the check passes even though the intermediary contract is the direct caller.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; tx.origin Phishing Attack</div>
  <div class="example-code"><code><span class="code-comment">// Vulnerable contract using tx.origin</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableWallet</span> {
    <span class="code-keyword">address public</span> owner;

    <span class="code-keyword">constructor</span>() { owner = msg.sender; }

    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address payable</span> dest, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-comment">// ❌ tx.origin = the human who signed the transaction</span>
        <span class="code-comment">// This is NOT necessarily msg.sender when called through a contract</span>
        <span class="code-keyword">require</span>(tx.origin == owner, <span class="code-string">"Not owner"</span>);
        dest.<span class="code-function">transfer</span>(amount);
    }
}

<span class="code-comment">// Malicious contract — owner is tricked into calling this</span>
<span class="code-comment">// e.g., "Claim your free NFT!" — actually calls attack()</span>
<span class="code-keyword">contract</span> <span class="code-function">PhishingContract</span> {
    <span class="code-function">VulnerableWallet</span> <span class="code-keyword">public</span> wallet;
    <span class="code-keyword">address payable</span> <span class="code-keyword">public</span> attacker;

    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> _wallet, <span class="code-keyword">address payable</span> _attacker) {
        wallet = <span class="code-function">VulnerableWallet</span>(_wallet);
        attacker = _attacker;
    }

    <span class="code-comment">// Owner calls this thinking it's a legitimate airdrop claim</span>
    <span class="code-keyword">function</span> <span class="code-function">claimFreeNFT</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// During this call: tx.origin = owner's EOA, msg.sender = this contract</span>
        <span class="code-comment">// The wallet's tx.origin check passes! Funds drained to attacker.</span>
        wallet.<span class="code-function">transfer</span>(attacker, address(wallet).balance);
    }
}

<span class="code-comment">// ✅ FIXED: Use msg.sender instead of tx.origin</span>
<span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address payable</span> dest, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);  <span class="code-comment">// ✅ Direct caller check</span>
    dest.<span class="code-function">transfer</span>(amount);
}</code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Warning</div>
  <p><code>tx.origin</code> has one legitimate use case: checking that the caller is a human EOA and not a contract (e.g., some anti-bot protections). However, it should NEVER be used to authorize privileged operations because of this phishing vector.</p>
</div>

<h2>Type 3: Incorrect Modifier — Guard That Does Not Guard</h2>

<p>A modifier can appear correct but fail to actually restrict access if it contains a logic error, is missing the <code>_</code> placeholder, or uses the wrong comparison.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Modifier That Fails to Protect</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BrokenModifiers</span> {
    <span class="code-keyword">address public</span> owner;

    <span class="code-comment">// ❌ Bug 1: Missing underscore — function body NEVER executes</span>
    <span class="code-comment">// Everyone is blocked, including the owner</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwnerBroken1</span>() {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        <span class="code-comment">// ← Missing _; — function body is never reached</span>
    }

    <span class="code-comment">// ❌ Bug 2: Wrong operator — allows everyone EXCEPT the owner</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwnerBroken2</span>() {
        <span class="code-keyword">require</span>(msg.sender != owner, <span class="code-string">"Not owner"</span>);  <span class="code-comment">// != should be ==</span>
        _;
    }

    <span class="code-comment">// ❌ Bug 3: Modifier exists but isn't applied to the function</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwner</span>() {
        <span class="code-keyword">require</span>(msg.sender == owner);
        _;
    }
    <span class="code-comment">// The modifier is defined but not used here:</span>
    <span class="code-keyword">function</span> <span class="code-function">adminAction</span>() <span class="code-keyword">external</span> { <span class="code-comment">/* ❌ No modifier applied */</span> }

    <span class="code-comment">// ❌ Bug 4: Empty require — always passes</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwnerBroken4</span>() {
        <span class="code-keyword">require</span>(true);  <span class="code-comment">// Hardcoded true — anyone passes</span>
        _;
    }
}</code></div>
</div>

<h2>Type 4: Unprotected Initializer — The Parity Hack</h2>

<p>Proxy-based contracts cannot use constructors to set initial state — they use <code>initialize()</code> functions instead. If this function has no access control and is called during deployment but left callable afterward, anyone can reinitialize the contract and take ownership.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Unprotected Initializer (Parity Pattern)</div>
  <div class="example-code"><code><span class="code-comment">// This is similar to what brought down Parity's multisig library</span>
<span class="code-keyword">contract</span> <span class="code-function">WalletLibrary</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">bool private</span> initialized;

    <span class="code-comment">// ❌ CRITICAL: Anyone can call this after deployment</span>
    <span class="code-comment">// The Parity library was deployed but initWallet() was never called</span>
    <span class="code-comment">// An attacker called it, became owner, then called kill()</span>
    <span class="code-keyword">function</span> <span class="code-function">initWallet</span>(<span class="code-keyword">address</span>[] memory _owners) <span class="code-keyword">public</span> {
        owner = msg.sender;  <span class="code-comment">// No check — anyone can become owner</span>
        initialized = <span class="code-keyword">true</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">kill</span>(<span class="code-keyword">address payable</span> _to) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner);
        <span class="code-function">selfdestruct</span>(_to);  <span class="code-comment">// Attacker destroyed the shared library</span>
    }
}

<span class="code-comment">// ✅ FIXED: OpenZeppelin Initializable pattern</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/proxy/utils/Initializable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SecureWalletImplementation</span> <span class="code-keyword">is</span> <span class="code-function">Initializable</span> {
    <span class="code-keyword">address public</span> owner;

    <span class="code-comment">// ✅ initializer modifier ensures this runs exactly once</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> _owner) <span class="code-keyword">external</span> <span class="code-function">initializer</span> {
        owner = _owner;
    }

    <span class="code-comment">// ✅ Disable initializers in implementation constructor</span>
    <span class="code-comment">// Prevents direct initialization of the implementation contract</span>
    <span class="code-keyword">constructor</span>() {
        <span class="code-function">_disableInitializers</span>();
    }
}</code></div>

<h2>Type 5: Privilege Escalation</h2>

<p>A function grants roles without verifying the caller already has authority to grant them. This allows any address to self-promote to admin or mint new roles without authorization.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Privilege Escalation — Unguarded Role Grant</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VulnerableRoles</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> isAdmin;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> isMinter;

    <span class="code-keyword">constructor</span>() { isAdmin[msg.sender] = <span class="code-keyword">true</span>; }

    <span class="code-comment">// ❌ Anyone can call this and grant themselves minter role</span>
    <span class="code-keyword">function</span> <span class="code-function">grantMinter</span>(<span class="code-keyword">address</span> account) <span class="code-keyword">external</span> {
        isMinter[account] = <span class="code-keyword">true</span>;  <span class="code-comment">// No check that msg.sender is admin</span>
    }

    <span class="code-comment">// ✅ FIXED: Require caller to have the admin role</span>
    <span class="code-keyword">function</span> <span class="code-function">grantMinterFixed</span>(<span class="code-keyword">address</span> account) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(isAdmin[msg.sender], <span class="code-string">"Not admin"</span>);
        isMinter[account] = <span class="code-keyword">true</span>;
    }
}</code></div>
</div>

<h2>Type 6: Owner Renouncement — Permanent Lock</h2>

<p>Calling <code>renounceOwnership()</code> sets the owner to the zero address. If any admin functions are protected by <code>onlyOwner</code>, they become permanently uncallable. Protocols that rely on admin functions for upgrades, emergency stops, or parameter adjustments are bricked.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Renouncement Risk — Permanently Locked</div>
  <div class="example-code"><code><span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/access/Ownable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">UpgradableProtocol</span> <span class="code-keyword">is</span> <span class="code-function">Ownable</span> {
    <span class="code-keyword">address public</span> implementation;

    <span class="code-keyword">function</span> <span class="code-function">upgrade</span>(<span class="code-keyword">address</span> newImpl) <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        implementation = newImpl;
    }

    <span class="code-keyword">function</span> <span class="code-function">emergencyPause</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> { <span class="code-comment">/* ... */</span> }

    <span class="code-comment">// ❌ After calling renounceOwnership(), upgrade() and emergencyPause()</span>
    <span class="code-comment">// are PERMANENTLY inaccessible — no one can call them ever again</span>
    <span class="code-comment">// Inherited from Ownable — caller must understand this risk</span>
}

<span class="code-comment">// ✅ Better: Override renounceOwnership to prevent accidental use</span>
<span class="code-keyword">function</span> <span class="code-function">renounceOwnership</span>() <span class="code-keyword">public virtual override</span> {
    <span class="code-keyword">revert</span>(<span class="code-string">"Renouncement disabled"</span>);
}</code></div>
</div>

<h2>Access Control Patterns Comparison</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Pattern</th><th>Use Case</th><th>Strengths</th><th>Weaknesses</th></tr>
  </thead>
  <tbody>
    <tr><td>Ownable (single owner)</td><td>Simple contracts, tokens</td><td>Simple, low gas</td><td>Single point of failure, renouncement risk</td></tr>
    <tr><td>Ownable2Step</td><td>Production protocols</td><td>Prevents accidental ownership transfer</td><td>Still single owner</td></tr>
    <tr><td>AccessControl (OZ)</td><td>Multi-role protocols</td><td>Granular roles, role admin system</td><td>More complex, higher gas</td></tr>
    <tr><td>Custom modifier</td><td>Specific conditions</td><td>Flexible</td><td>Easy to write incorrectly</td></tr>
    <tr><td>Gnosis Safe multisig</td><td>High-value admin ops</td><td>No single point of failure</td><td>Slow, requires coordination</td></tr>
    <tr><td>Timelock + multisig</td><td>Protocol governance</td><td>Community can detect and react to changes</td><td>Delay can slow emergency response</td></tr>
  </tbody>
</table>

<h2>Constructor vs Initialize: Why Proxies Are Dangerous</h2>

<p>Proxy contracts separate storage (proxy) from logic (implementation). Because the proxy uses <code>delegatecall</code> to run the implementation's code in the proxy's storage context, the implementation's <code>constructor</code> runs in the implementation's own storage — not the proxy's. This means the constructor cannot initialize the proxy's storage. An <code>initialize()</code> function must be called on the proxy separately, creating a window where the proxy is uninitialized and potentially exploitable.</p>

<div class="example">
  <div class="example-header">&#x1F4CB; Why Constructor Cannot Initialize Proxy State</div>
  <div class="example-code"><code><span class="code-comment">// DEPLOYMENT FLOW FOR UPGRADEABLE CONTRACTS:</span>
<span class="code-comment">// 1. Deploy Implementation contract → constructor() runs → sets Implementation's storage</span>
<span class="code-comment">// 2. Deploy Proxy contract → points to Implementation</span>
<span class="code-comment">// 3. Call proxy.initialize() → runs Implementation's initialize() via delegatecall</span>
<span class="code-comment">//    → sets Proxy's storage (this is where user data lives)</span>

<span class="code-comment">// ❌ If step 3 is skipped or can be called again, attacker takes over</span>

<span class="code-comment">// Audit checklist for upgradeable contracts:</span>
<span class="code-comment">// □ Is initialize() protected by the initializer modifier?</span>
<span class="code-comment">// □ Does the implementation constructor call _disableInitializers()?</span>
<span class="code-comment">// □ Is there a reinitializer guard for V2/V3 upgrades?</span>
<span class="code-comment">// □ Is the proxy admin address controlled by a multisig, not an EOA?</span>

<span class="code-keyword">contract</span> <span class="code-function">SafeImplementation</span> <span class="code-keyword">is</span> <span class="code-function">Initializable</span>, <span class="code-function">OwnableUpgradeable</span> {
    <span class="code-keyword">uint256 public</span> criticalValue;

    <span class="code-comment">// ✅ Prevents anyone from calling initialize() on the implementation directly</span>
    <span class="code-keyword">constructor</span>() {
        <span class="code-function">_disableInitializers</span>();
    }

    <span class="code-comment">// ✅ Only callable once, on the proxy, by the deployer via the deployment script</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> _owner, <span class="code-keyword">uint256</span> _criticalValue)
        <span class="code-keyword">external initializer</span> {
        <span class="code-function">__Ownable_init</span>(_owner);
        criticalValue = _criticalValue;
    }
}</code></div>
</div>

<h2>Time-Lock Bypass: Frontrunning Governance</h2>

<p>Governance timelocks give the community time to react to malicious proposals. But if the timelock delay is too short, or if certain functions bypass the timelock, attackers can push through changes before the community can respond.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Timelock Bypass Patterns</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">TimelockController</span> {
    <span class="code-keyword">uint256 public constant</span> MINIMUM_DELAY = <span class="code-number">2</span> days;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> operationTimestamp;

    <span class="code-comment">// ❌ Pattern 1: Delay too short — 2 minutes not 2 days</span>
    <span class="code-keyword">uint256 public</span> delay = <span class="code-number">2</span> minutes; <span class="code-comment">// Community has no time to react</span>

    <span class="code-comment">// ❌ Pattern 2: Admin can bypass timelock for "emergency" changes</span>
    <span class="code-keyword">function</span> <span class="code-function">emergencyExecute</span>(<span class="code-keyword">bytes</span> calldata data) <span class="code-keyword">external</span> <span class="code-function">onlyAdmin</span> {
        <span class="code-comment">// Executes immediately without timelock — admin becomes single point of failure</span>
        (bool ok,) = address(<span class="code-keyword">this</span>).<span class="code-function">call</span>(data);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-comment">// ❌ Pattern 3: Timelock can be cancelled by the proposer</span>
    <span class="code-comment">// Attacker: queue malicious op → community reacts → cancel → try again</span>
    <span class="code-comment">// With enough proposals, can tire out community defenders</span>

    <span class="code-comment">// ✅ BEST PRACTICE:</span>
    <span class="code-comment">// - Minimum 48-72 hour delay for critical operations</span>
    <span class="code-comment">// - Cancellation requires higher threshold than execution</span>
    <span class="code-comment">// - No bypass functions — emergencies handled by circuit breakers, not admin override</span>
    <span class="code-comment">// - Timelock admin should be a multisig, not an EOA</span>
}</code></div>
</div>

<h2>Detection Checklist: Auditing Access Control</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Audit Checklist</div>
  <p>For every function in the codebase, ask: (1) Who is allowed to call this? (2) Is there a modifier or require that enforces that? (3) Is the modifier implemented correctly? (4) Can the access check be bypassed through a proxy, delegatecall, or another function? (5) Are all admin key holders using multisig wallets?</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Slither Detection Commands</div>
  <div class="example-code"><code><span class="code-comment"># Run all access control detectors</span>
slither . --detect unprotected-upgrade,suicidal,arbitrary-send,controlled-delegatecall

<span class="code-comment"># Check for missing modifier on functions that match admin patterns</span>
slither . --detect missing-zero-check,tx-origin

<span class="code-comment"># List all functions with no access control (manual review candidates)</span>
slither . --print function-summary | grep <span class="code-string">"external"</span>

<span class="code-comment"># Generate a function visibility report</span>
slither . --print contract-summary</code></div>
</div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Bug Type</th><th>What Happened</th></tr>
  </thead>
  <tbody>
    <tr><td>Parity Wallet</td><td>2017</td><td>$150M frozen</td><td>Unprotected initializer</td><td>Library's initWallet() was public; attacker called it, became owner, called kill()</td></tr>
    <tr><td>Ronin Bridge</td><td>2022</td><td>$625M</td><td>Over-broad validator access</td><td>Sky Mavis controlled 5 of 9 validator keys; attacker compromised Sky Mavis private keys</td></tr>
    <tr><td>Nomad Bridge</td><td>2022</td><td>$190M</td><td>Missing validation</td><td>A zero-value root was trusted; anyone could replay messages with arbitrary amounts</td></tr>
    <tr><td>Euler Finance</td><td>2023</td><td>$197M</td><td>Missing access check</td><td>donateToReserves() had no health check — combined with flash loan to bypass solvency</td></tr>
    <tr><td>Vulcan Forged</td><td>2021</td><td>$140M</td><td>Centralized key</td><td>Single private key controlled all wallets; key was compromised</td></tr>
  </tbody>
</table>

<h2>Foundry Test: Access Control Enforcement</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test Template — Access Control</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"../src/SecureToken.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">AccessControlTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">SecureToken</span> <span class="code-keyword">public</span> token;
    <span class="code-keyword">address</span> owner = <span class="code-function">makeAddr</span>(<span class="code-string">"owner"</span>);
    <span class="code-keyword">address</span> attacker = <span class="code-function">makeAddr</span>(<span class="code-string">"attacker"</span>);

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-function">vm.prank</span>(owner);
        token = <span class="code-keyword">new</span> <span class="code-function">SecureToken</span>();
    }

    <span class="code-comment">/// @notice Attacker cannot transfer ownership</span>
    <span class="code-keyword">function</span> <span class="code-function">test_transferOwnership_onlyOwner</span>() <span class="code-keyword">public</span> {
        <span class="code-function">vm.prank</span>(attacker);
        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Not owner"</span>);
        token.<span class="code-function">transferOwnership</span>(attacker);
    }

    <span class="code-comment">/// @notice Owner can transfer ownership successfully</span>
    <span class="code-keyword">function</span> <span class="code-function">test_transferOwnership_succeeds</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> newOwner = <span class="code-function">makeAddr</span>(<span class="code-string">"newOwner"</span>);
        <span class="code-function">vm.prank</span>(owner);
        token.<span class="code-function">transferOwnership</span>(newOwner);
        <span class="code-function">assertEq</span>(token.owner(), newOwner);
    }

    <span class="code-comment">/// @notice tx.origin bypass fails with msg.sender check</span>
    <span class="code-keyword">function</span> <span class="code-function">test_txOriginBypass_fails</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Simulate owner calling a phishing contract</span>
        <span class="code-comment">// tx.origin = owner, msg.sender = phishingContract</span>
        <span class="code-function">PhishingContract</span> phisher = <span class="code-keyword">new</span> <span class="code-function">PhishingContract</span>(address(token));
        <span class="code-function">vm.prank</span>(owner);  <span class="code-comment">// owner initiates the call chain</span>
        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Not owner"</span>);
        phisher.<span class="code-function">attack</span>();
    }

    <span class="code-comment">/// @notice Fuzz: no random address can gain ownership</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_onlyOwnerCanTransfer</span>(<span class="code-keyword">address</span> caller) <span class="code-keyword">public</span> {
        <span class="code-function">vm.assume</span>(caller != owner);
        <span class="code-function">vm.prank</span>(caller);
        <span class="code-function">vm.expectRevert</span>();
        token.<span class="code-function">transferOwnership</span>(caller);
    }
}</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Every state-changing function needs an explicit access check.</strong> Never rely on "it's obviously not supposed to be called by anyone" — make that assumption code.</li>
  <li><strong>Never use tx.origin for authorization.</strong> It is always bypassable through a phishing intermediary contract. Use <code>msg.sender</code>.</li>
  <li><strong>Proxy contracts must call _disableInitializers() in the implementation constructor.</strong> If the implementation's initialize() is callable, an attacker can take control of the implementation and potentially brick all proxies pointing to it.</li>
  <li><strong>Apply nonReentrant and access modifiers to all related functions.</strong> Partial protection often creates worse attack surfaces than no protection because it gives false confidence.</li>
  <li><strong>Admin keys should be multisigs with timelocks.</strong> A single compromised EOA should not be able to drain a protocol. Ronin Bridge's $625M loss was one private key breach.</li>
  <li><strong>Audit initializer functions first.</strong> They are the most commonly forgotten access control surface in upgradeable contract codebases.</li>
</ul>

<div class="resources">
  <a href="https://swcregistry.io/docs/SWC-106" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-106: Unprotected SELFDESTRUCT</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/access-control" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin Access Control Docs</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/parity-wallet-hack-reloaded" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Parity Wallet Hack — OZ Blog</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://roninblockchain.substack.com/p/community-alert-ronin-validators" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Ronin Bridge $625M Hack Report</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Role Hierarchy and Admin Key Management</h2>

<p>Even correctly implemented access control fails when admin private keys are compromised. The Ronin Bridge attack ($625M) exploited social engineering to compromise validator keys — the code was correct but the key management was not. Access control is only as strong as the key management behind it.</p>

<div class="example">
  <div class="example-header">Multi-Signature and Timelock Defense Pattern</div>
  <div class="example-code"><code><span class="code-comment">// ✅ Best practice: Critical operations require multisig + timelock</span>
<span class="code-keyword">contract</span> <span class="code-function">GovernedProtocol</span> <span class="code-keyword">is</span> AccessControl {
    bytes32 <span class="code-keyword">public constant</span> ADMIN_ROLE = keccak256(<span class="code-string">"ADMIN_ROLE"</span>);
    bytes32 <span class="code-keyword">public constant</span> OPERATOR_ROLE = keccak256(<span class="code-string">"OPERATOR_ROLE"</span>);
    bytes32 <span class="code-keyword">public constant</span> PAUSER_ROLE = keccak256(<span class="code-string">"PAUSER_ROLE"</span>);

    TimelockController <span class="code-keyword">public immutable</span> timelock;

    <span class="code-keyword">constructor</span>(address multisig, address timelockAddress) {
        timelock = TimelockController(payable(timelockAddress));

        <span class="code-comment">// ✅ Admin role is held by Timelock (which is controlled by multisig)
        // To change admin: multisig proposes → 48h delay → execution
        // No single EOA can make instant admin changes</span>
        _grantRole(ADMIN_ROLE, timelockAddress);
        _grantRole(DEFAULT_ADMIN_ROLE, timelockAddress);

        <span class="code-comment">// ✅ Operator can pause/unpause but cannot change critical parameters</span>
        _grantRole(OPERATOR_ROLE, multisig);
        _grantRole(PAUSER_ROLE, multisig);

        <span class="code-comment">// ✅ Revoke deployer's admin — deployment address has no ongoing power</span>
        _revokeRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    <span class="code-comment">/// Pausable without timelock — emergency response must be fast</span>
    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> <span class="code-function">onlyRole</span>(PAUSER_ROLE) { _pause(); }

    <span class="code-comment">/// Parameter changes require timelock — governance decisions need delay</span>
    <span class="code-keyword">function</span> <span class="code-function">setFee</span>(<span class="code-keyword">uint256</span> newFee) <span class="code-keyword">external</span> <span class="code-function">onlyRole</span>(ADMIN_ROLE) {
        <span class="code-keyword">require</span>(newFee <= <span class="code-number">1000</span>, <span class="code-string">"Fee too high"</span>); <span class="code-comment">// Sanity check</span>
        fee = newFee;
    }
}</code></div>
</div>

<h2>Access Control Audit Checklist</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Check</th><th>Question</th><th>Red Flag</th></tr>
  </thead>
  <tbody>
    <tr><td>No modifiers</td><td>Do all state-changing functions have access control?</td><td>Public function with no modifier on admin action</td></tr>
    <tr><td>tx.origin usage</td><td>Is tx.origin used for authorization?</td><td>require(tx.origin == owner) anywhere</td></tr>
    <tr><td>Deployer key</td><td>Does the deployer retain admin after deployment?</td><td>Constructor grants DEFAULT_ADMIN_ROLE to msg.sender permanently</td></tr>
    <tr><td>Upgrade authorization</td><td>Who can upgrade the proxy?</td><td>_authorizeUpgrade with empty body or missing</td></tr>
    <tr><td>Initialization</td><td>Can initialize() be called after deployment?</td><td>Missing initializer modifier on upgradeable contract</td></tr>
    <tr><td>Key management</td><td>Is the admin a multisig with time delay?</td><td>Admin is a single EOA with no timelock</td></tr>
    <tr><td>Role separation</td><td>Are emergency and governance roles separate?</td><td>Same key controls pause and parameter changes</td></tr>
    <tr><td>Renouncement risk</td><td>Can owner accidentally renounce, locking funds?</td><td>renounceOwnership available with no safeguard</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Every state-changing function must have explicit access control — the absence of a modifier is a vulnerability, not an oversight.</li>
  <li>Never use <code>tx.origin</code> for authorization — it is vulnerable to phishing via malicious intermediary contracts. Use <code>msg.sender</code>.</li>
  <li>Upgradeable contracts must protect the <code>initialize()</code> function with OpenZeppelin's <code>initializer</code> modifier — the Parity hack froze $150M by calling an unprotected initWallet.</li>
  <li>Admin keys should be multisigs with hardware wallets; critical operations should go through a Timelock so users can exit before changes take effect.</li>
  <li>Role separation matters — emergency pause should be fast (no timelock), but parameter changes should have a delay for user protection.</li>
  <li>After deployment, the deployer EOA should retain no special privileges — all admin power should flow through governance or a multisig.</li>
</ul>

<div class="resources">
  <a href="https://docs.openzeppelin.com/contracts/5.x/access-control" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin Access Control Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/defender/v2/guide/timelock" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin Defender — Timelock Controller</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
