---
layout: lesson
title: "How to Read a New Codebase"
lesson_id: "l6-1"
lesson_slug: "reading-a-codebase"
chapter_id: 6
lesson_order: 1
level: advanced
time: "45 min"
---

<p>The difference between a professional auditor and a beginner is not that the professional knows more vulnerabilities — it's that they can extract maximum signal from a codebase in minimum time. Walking into a 5,000-line codebase with no strategy wastes the most valuable asset in a competitive audit: hours. This lesson gives you a repeatable, battle-tested process for reading any new Solidity codebase efficiently.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; The First 30 Minutes</div>
  <p>Your first 30 minutes on a new codebase set the tone for the entire audit. Resist the urge to immediately read code. Instead, gather context: understand what the protocol claims to do, who has audited it before, what tests exist, and where the money flows. Only then does reading individual contracts become productive.</p>
</div>

<h2>Step 1: Read the Documentation (10 minutes)</h2>

<p>Start with the README. Then the protocol docs (Gitbook, Notion, or website). Then any specifications in the repo. You are looking to answer: What does this protocol do? What problem does it solve? What are the key invariants the developers claim to maintain? What edge cases do they acknowledge?</p>

<div class="example">
  <div class="example-header">&#x1F50D; Documentation Review Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">## What to extract from documentation:</span>

<span class="code-comment">## 1. Protocol purpose</span>
<span class="code-comment"># "This is a lending protocol where users deposit ETH and borrow stablecoins"</span>
<span class="code-comment"># → Sets expectations: look for health factor math, liquidation logic, oracle usage</span>

<span class="code-comment">## 2. Key invariants (often stated explicitly)</span>
<span class="code-comment"># "Total debt can never exceed total deposited collateral"</span>
<span class="code-comment"># "All LP shares are backed 1:1 by underlying tokens"</span>
<span class="code-comment"># → These are your primary targets — find where they could be violated</span>

<span class="code-comment">## 3. Trust model (who is trusted?)</span>
<span class="code-comment"># "Owner can change interest rates but not withdraw user funds"</span>
<span class="code-comment"># → Verify this claim in code — does the owner ACTUALLY have that constraint?</span>

<span class="code-comment">## 4. Known limitations</span>
<span class="code-comment"># "Does not support fee-on-transfer tokens"</span>
<span class="code-comment"># → Check that the code actually enforces this (allowlist? token validation?)</span>

<span class="code-comment">## 5. External integrations</span>
<span class="code-comment"># "Uses Chainlink for prices, Uniswap v3 for swaps"</span>
<span class="code-comment"># → These become your external call review targets</span>
  </code></div>
</div>

<h2>Step 2: Read Previous Audits</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Prior Audit Findings Are Often Repeated</div>
  <p>Studies of competitive audit results consistently show that 20-40% of High/Medium findings in any given contest were also present (though perhaps in different form) in a previous audit. Either the fix was incomplete, the fix introduced a new issue, or a similar pattern exists elsewhere in the codebase. Reading prior audit reports is one of the highest-ROI activities in the first hour of any audit.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Extracting Value from Prior Audit Reports</div>
  <div class="example-code"><code>
<span class="code-comment">## What to note from prior audit reports:</span>

<span class="code-comment">## 1. All High/Critical findings — even if marked "fixed"</span>
<span class="code-comment">#    Question: Was the fix correct? Did it introduce new bugs?</span>
<span class="code-comment">#    Example: A reentrancy fix might use nonReentrant on some functions</span>
<span class="code-comment">#    but miss a different entry point that was added later</span>

<span class="code-comment">## 2. Disputed or "won't fix" findings</span>
<span class="code-comment">#    These are often still present — and the auditor's argument may be valid</span>

<span class="code-comment">## 3. The auditors' threat model</span>
<span class="code-comment">#    What did they focus on? What did they explicitly NOT cover?</span>
<span class="code-comment">#    Areas not covered = your opportunity</span>

<span class="code-comment">## 4. The overall code quality assessment</span>
<span class="code-comment">#    "This codebase has excellent test coverage" vs</span>
<span class="code-comment">#    "Tests are minimal and do not cover edge cases"</span>
<span class="code-comment">#    → The latter is a signal to look harder at edge cases</span>

<span class="code-comment">## Where to find prior audits:</span>
<span class="code-comment">#    - /audits/ directory in the repo</span>
<span class="code-comment">#    - Protocol's website security page</span>
<span class="code-comment">#    - Solodit.xyz search by protocol name</span>
  </code></div>
</div>

<h2>Step 3: Survey the Test Suite</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Reading Tests as a Security Signal</div>
  <div class="example-code"><code>
<span class="code-comment">// What good test coverage tells you:</span>
<span class="code-comment">// - Developers understand the happy path thoroughly</span>
<span class="code-comment">// - Edge cases they tested are probably safe</span>
<span class="code-comment">// - Edge cases NOT tested are your hunting ground</span>

<span class="code-comment">// Run: forge coverage --report summary</span>
<span class="code-comment">// Example output:</span>
<span class="code-comment">// | File                      | % Lines | % Statements | % Branches |</span>
<span class="code-comment">// | Vault.sol                 | 94.2%   | 91.8%        | 78.3%      | ← high coverage</span>
<span class="code-comment">// | LiquidationManager.sol    | 43.1%   | 38.9%        | 22.0%      | ← danger zone</span>
<span class="code-comment">// | OracleAdapter.sol         | 61.2%   | 55.0%        | 41.0%      | ← focus here</span>

<span class="code-comment">// Grep for what's NOT tested:</span>
<span class="code-comment">// What revert strings appear in code but never in tests?</span>
<span class="code-comment">// grep -r "require(" src/ | grep -v "test"</span>
<span class="code-comment">// grep -r "revert " src/ | grep -v "test"</span>
<span class="code-comment">// Compare to: grep -r "expectRevert" test/</span>

<span class="code-comment">// ❌ Red flags in test suites:</span>
<span class="code-comment">// - No fuzz tests</span>
<span class="code-comment">// - No fork tests (uses mocks for everything)</span>
<span class="code-comment">// - Only happy-path tests (no "should fail when..." tests)</span>
<span class="code-comment">// - Tests that skip the full liquidation flow</span>
<span class="code-comment">// - No integration tests between contracts</span>
  </code></div>
</div>

<h2>Step 4: Map All Entry Points</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Entry Point Enumeration</div>
  <div class="example-code"><code>
<span class="code-comment">// Command to list all public/external functions:</span>
<span class="code-comment">// forge inspect src/Vault.sol:Vault abi | jq '.[] | select(.type=="function") | .name'</span>

<span class="code-comment">// Or with Slither:</span>
<span class="code-comment">// slither . --print function-summary</span>

<span class="code-comment">// What to record for each entry point:</span>
<span class="code-keyword">struct</span> <span class="code-function">EntryPointAnalysis</span> {
    <span class="code-keyword">string</span> functionName;
    <span class="code-keyword">string</span> visibility;       <span class="code-comment">// public / external</span>
    <span class="code-keyword">string</span> accessControl;   <span class="code-comment">// onlyOwner / onlyRole / anyone</span>
    <span class="code-keyword">bool</span>   hasModifier;     <span class="code-comment">// nonReentrant? whenNotPaused?</span>
    <span class="code-keyword">string</span>[] externalCalls; <span class="code-comment">// What does it call externally?</span>
    <span class="code-keyword">string</span>[] stateChanges;  <span class="code-comment">// What state variables does it modify?</span>
    <span class="code-keyword">uint256</span> valueAtRisk;    <span class="code-comment">// How much can be moved by this function?</span>
}

<span class="code-comment">// Prioritize entry points by value at risk:</span>
<span class="code-comment">// 1. Functions that transfer ETH or ERC20 tokens → highest priority</span>
<span class="code-comment">// 2. Functions that change critical parameters (oracle, LTV, fees)</span>
<span class="code-comment">// 3. Functions that affect access control (grantRole, transferOwnership)</span>
<span class="code-comment">// 4. Pure view functions → lowest priority</span>
  </code></div>
</div>

<h2>Step 5: Trace Asset Flow</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Asset Flow Mapping</div>
  <div class="example-code"><code>
<span class="code-comment">// Every token that can enter the protocol must have a corresponding exit path</span>
<span class="code-comment">// Any mismatch between entry and exit accounting is a vulnerability</span>

<span class="code-comment">// Example: Vault protocol asset flow</span>
<span class="code-comment">//</span>
<span class="code-comment">// Entry paths:</span>
<span class="code-comment">// 1. deposit(token, amount)      → tokens in, shares out</span>
<span class="code-comment">// 2. mint(shares, maxDeposit)    → tokens in, shares out</span>
<span class="code-comment">// 3. harvest()                   → yield tokens in from strategy</span>
<span class="code-comment">//</span>
<span class="code-comment">// Exit paths:</span>
<span class="code-comment">// 1. withdraw(token, amount)     → shares in, tokens out</span>
<span class="code-comment">// 2. redeem(shares, minOut)      → shares in, tokens out</span>
<span class="code-comment">// 3. emergencyWithdraw()         → all tokens out (admin)</span>
<span class="code-comment">//</span>
<span class="code-comment">// Questions to answer:</span>
<span class="code-comment">// - Are there any paths where tokens can enter but never exit?</span>
<span class="code-comment">// - Can shares be created without depositing tokens? (free shares attack)</span>
<span class="code-comment">// - Can tokens leave without burning shares? (share value inflation)</span>
<span class="code-comment">// - What happens to yield tokens if harvest() is never called?</span>
  </code></div>
</div>

<h2>Step 6: Identify Admin Powers</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Admin Powers Are Critical Surface</div>
  <p>In every audited codebase, map every function with an access control modifier. Document: What can the owner do? Can they rug users? Can they frontrun transactions? Can they disable withdrawals? Is there a timelock? Are keys in a hardware wallet? A protocol where the owner can drain funds at will has critical centralization risk — even if it's technically "working as intended." This is a finding, even if it's "acknowledged" in the report.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Admin Power Audit Template</div>
  <div class="example-code"><code>
<span class="code-comment">// Audit all onlyOwner / onlyAdmin / onlyRole functions</span>
<span class="code-comment">// For each, ask: what is the WORST thing this can do?</span>

<span class="code-comment">// Example findings from admin power review:</span>

<span class="code-comment">// LOW RISK: Parameter changes within safe bounds</span>
<span class="code-keyword">function</span> <span class="code-function">setFee</span>(<span class="code-keyword">uint256</span> newFee) <span class="code-keyword">external</span> <span class="code-keyword">onlyOwner</span> {
    <span class="code-keyword">require</span>(newFee <= MAX_FEE); <span class="code-comment">// Max 5% — bounded by constant ✅</span>
    fee = newFee;
}

<span class="code-comment">// MEDIUM RISK: Can pause but not steal</span>
<span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> <span class="code-keyword">onlyOwner</span> {
    _pause(); <span class="code-comment">// ← Blocks deposits/withdrawals — DoS risk</span>
}

<span class="code-comment">// CRITICAL RISK: Can drain the protocol</span>
<span class="code-keyword">function</span> <span class="code-function">recoverERC20</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> <span class="code-keyword">onlyOwner</span> {
    IERC20(token).<span class="code-function">transfer</span>(owner(), amount); <span class="code-comment">// ← Can steal collateral tokens!</span>
    <span class="code-comment">// If token == collateralToken: critical rug vector</span>
}
  </code></div>
</div>

<h2>Code Quality Signals</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Signal</th><th>Good Signs</th><th>Red Flags</th></tr>
  </thead>
  <tbody>
    <tr><td>Naming</td><td>Descriptive names (amountIn, collateralFactor)</td><td>Single letters (a, b, x), misleading names</td></tr>
    <tr><td>NatSpec</td><td>@param, @return, @dev on all public functions</td><td>No comments, or comments that contradict code</td></tr>
    <tr><td>Test Coverage</td><td>&gt;90% branch coverage, fuzz tests, fork tests</td><td>&lt;60% line coverage, no edge case tests</td></tr>
    <tr><td>Audit History</td><td>Multiple audits by reputable firms, findings fixed</td><td>No prior audits, or findings marked "won't fix"</td></tr>
    <tr><td>Recent Changes</td><td>Changes are small, well-documented, tested</td><td>Large refactor days before audit, no new tests</td></tr>
    <tr><td>Complexity</td><td>Functions do one thing clearly</td><td>300-line functions with nested logic</td></tr>
    <tr><td>Inheritance</td><td>Flat, easy-to-trace hierarchy</td><td>10-level deep diamond inheritance</td></tr>
  </tbody>
</table>

<h2>Note-Taking System for Audits</h2>

<div class="example">
  <div class="example-header">&#x270F;&#xFE0F; Try It: Audit Note Template</div>
  <div class="example-code"><code>
<span class="code-comment">## Audit Notes Template</span>
<span class="code-comment">## File: Vault.sol</span>
<span class="code-comment">## Date: 2025-01-15</span>
<span class="code-comment">## Auditor: [your handle]</span>

<span class="code-comment">### Suspicious Lines (needs deeper review)</span>
<span class="code-comment">## Line 234: accrueInterest() not called before health check — [LEAD]</span>
<span class="code-comment">## Line 456: unchecked arithmetic in reward calculation — [LEAD]</span>
<span class="code-comment">## Line 891: safeTransfer to user before state update — possible CEI violation</span>

<span class="code-comment">### Confirmed Findings</span>
<span class="code-comment">## [HIGH] Missing slippage on internal swap (line 623) — tracked in finding 001</span>

<span class="code-comment">### Questions for Protocol Team</span>
<span class="code-comment">## Q: Is token in the collateralToken whitelist only? Or can any ERC20 be used?</span>
<span class="code-comment">## Q: What is the governance delay on oracle changes?</span>

<span class="code-comment">### Reviewed Clean (no issues)</span>
<span class="code-comment">## deposit() — CEI correct, SafeERC20 used, nonReentrant present</span>
<span class="code-comment">## withdraw() — CEI correct, health check with fresh oracle price</span>
<span class="code-comment">## _accrueInterest() — math checks out, rounding favors protocol</span>
  </code></div>
</div>

<h2>What to Skim vs. What to Read Word-by-Word</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Reading Speed Strategy</div>
  <p><strong>Skim quickly:</strong> Library files (OpenZeppelin imports you know well), getter/view functions, events, errors, constants, structs. These rarely contain bugs.<br><br>
  <strong>Read carefully:</strong> Functions that transfer tokens or ETH, functions that update critical state (debt, collateral, shares), functions with complex math (especially with division), functions that call external contracts, upgrade and initialization logic, any function the protocol's whitepaper says is "the core invariant."<br><br>
  <strong>Read word-by-word:</strong> Any function you've flagged as suspicious, the initialization path of upgradeable contracts, signature verification logic, and oracle price computation paths.</p>
</div>

<h2>Using Slither for the First Pass</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Essential Slither Commands</div>
  <div class="example-code"><code>
<span class="code-comment"># Install Slither</span>
<span class="code-comment">$ pip3 install slither-analyzer</span>

<span class="code-comment"># Basic run — output all findings</span>
<span class="code-comment">$ slither .</span>

<span class="code-comment"># Generate a call graph (who calls what)</span>
<span class="code-comment">$ slither . --print call-graph</span>
<span class="code-comment"># Open: call-graph.dot with Graphviz or xdot</span>

<span class="code-comment"># Generate inheritance diagram</span>
<span class="code-comment">$ slither . --print inheritance-graph</span>

<span class="code-comment"># Human-readable function summary</span>
<span class="code-comment">$ slither . --print human-summary</span>

<span class="code-comment"># List all modifiers applied to each function</span>
<span class="code-comment">$ slither . --print modifiers</span>

<span class="code-comment"># Run only specific detectors</span>
<span class="code-comment">$ slither . --detect reentrancy-eth,unchecked-transfer,divide-before-multiply</span>

<span class="code-comment"># Filter low-severity findings to reduce noise</span>
<span class="code-comment">$ slither . --exclude-low --exclude-informational</span>

<span class="code-comment"># Typical first-pass workflow:</span>
<span class="code-comment"># 1. Run with --print human-summary to understand architecture</span>
<span class="code-comment"># 2. Run full detector pass, save to file</span>
<span class="code-comment"># 3. Read each High/Medium finding carefully</span>
<span class="code-comment"># 4. Mark false positives, investigate true positives</span>
  </code></div>
</div>

<h2>Reading Speed: Identifying High-ROI Areas Quickly</h2>

<p>In a 7-day contest, time is your scarcest resource. The difference between top auditors and average ones is not just skill — it is knowing where to spend time. The following heuristics help you identify the highest-return areas of any codebase within the first two hours.</p>

<div class="example">
  <div class="example-header">&#x1F50D; High-ROI Patterns to Look For First</div>
  <div class="example-code"><code>
<span class="code-comment">// Grep patterns that frequently lead to findings:</span>

<span class="code-comment">// 1. External calls before state updates (CEI violations)</span>
<span class="code-comment">$ grep -n "\.call{" src/ -r  # ETH transfers</span>
<span class="code-comment">$ grep -n "\.transfer(" src/ -r  # ERC20 transfers</span>
<span class="code-comment">// After each: is state updated BEFORE or AFTER this line?</span>

<span class="code-comment">// 2. Unchecked blocks around non-loop code</span>
<span class="code-comment">$ grep -n "unchecked {" src/ -r</span>
<span class="code-comment">// After each: verify ALL operations inside are actually safe to not check</span>

<span class="code-comment">// 3. Division operations (precision loss)</span>
<span class="code-comment">$ grep -n " / " src/ -r | grep -v "test\|//\|*\*"</span>
<span class="code-comment">// After each: is multiplication done first? Is rounding correct?</span>

<span class="code-comment">// 4. Chainlink latestRoundData calls</span>
<span class="code-comment">$ grep -rn "latestRoundData" src/</span>
<span class="code-comment">// After each: are all 5 safety checks present?</span>

<span class="code-comment">// 5. Block.timestamp usage</span>
<span class="code-comment">$ grep -rn "block.timestamp" src/</span>
<span class="code-comment">// After each: is this manipulable by validators? Is precision needed?</span>

<span class="code-comment">// 6. tx.origin authentication</span>
<span class="code-comment">$ grep -rn "tx.origin" src/</span>
<span class="code-comment">// Almost always a finding — phishing attack vector</span>

<span class="code-comment">// 7. Signature verification without zero-address check</span>
<span class="code-comment">$ grep -rn "ecrecover\|ECDSA.recover" src/</span>
<span class="code-comment">// After each: is signer != address(0) checked?</span>

<span class="code-comment">// 8. Initialize functions on implementation contracts</span>
<span class="code-comment">$ grep -rn "function initialize" src/</span>
<span class="code-comment">// Is the initializer modifier present? Is it protected?</span>
  </code></div>
</div>

<h2>Reading Inheritance Hierarchies</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Navigating Multi-Inheritance in Solidity</div>
  <div class="example-code"><code>
<span class="code-comment">// Deep inheritance is a common source of subtle bugs</span>
<span class="code-comment">// Example: Protocol with complex inheritance</span>

<span class="code-keyword">contract</span> <span class="code-function">Vault</span> <span class="code-keyword">is</span> ERC4626, AccessControl, Pausable, ReentrancyGuard, Ownable {
    <span class="code-comment">// This contract inherits behavior from 5 different contracts</span>
    <span class="code-comment">// Key questions:</span>
    <span class="code-comment">// - Who is "owner" vs who has "DEFAULT_ADMIN_ROLE"?</span>
    <span class="code-comment">// - Does Ownable.transferOwnership() transfer AccessControl admin too?</span>
    <span class="code-comment">// - Which functions from ERC4626 are overridden here?</span>
    <span class="code-comment">// - Is there a storage collision between ERC4626 and AccessControl?</span>

    <span class="code-comment">// C3 linearization order for Solidity:</span>
    <span class="code-comment">// When the same function is in multiple parents, which one runs?</span>
    <span class="code-comment">// Answer: the most-derived contract's version, following C3 algorithm</span>
    <span class="code-comment">// Solidity shows you the order: it's the order in the "is" list, right-to-left</span>
}

<span class="code-comment">// How to trace inheritance quickly with Slither:</span>
<span class="code-comment">$ slither . --print inheritance-graph</span>
<span class="code-comment">// Then: grep for function overrides in the target contract</span>
<span class="code-comment">$ grep -n "override" src/Vault.sol</span>
<span class="code-comment">// Each override: check what the parent does, what is changed in child</span>

<span class="code-comment">// Common inheritance bugs:</span>
<span class="code-comment">// 1. Missing super.functionName() call in overridden function</span>
<span class="code-comment">//    → Parent's logic (e.g., pause check) skipped entirely</span>
<span class="code-comment">// 2. Incorrect modifier order: modifier runs on wrong version of function</span>
<span class="code-comment">// 3. Storage variable shadows parent's variable with same name</span>
  </code></div>
</div>

<h2>Building a Mental Model: The State Machine Approach</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; State Machine Thinking</div>
  <p>Every smart contract is a state machine. The state is defined by its storage variables, and the transitions are its external functions. Before reading individual functions, draw the state machine: What are the possible states? What transitions exist between them? What transitions should be impossible? Impossible transitions that are actually possible in code are findings. For example: a position that goes from "open" to "closed" and then can be re-opened is a double-exit bug. A function that can be called during "paused" state when it should not is an access control finding.</p>
</div>

<h2>Common Time-Wasters to Avoid</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Time-Waster</th><th>Why to Avoid</th><th>What to Do Instead</th></tr>
  </thead>
  <tbody>
    <tr><td>Reading OpenZeppelin code</td><td>It is battle-tested and well-audited; bugs are extremely rare</td><td>Know OZ's behavior; only read overridden functions</td></tr>
    <tr><td>Understanding every math formula</td><td>Most math is correct; symbolic analysis takes hours</td><td>Focus on rounding direction, overflow, and division-before-multiply</td></tr>
    <tr><td>Reading the test suite line-by-line</td><td>Tests show the happy path; you need the edges</td><td>Look at what is NOT tested (coverage gaps)</td></tr>
    <tr><td>Chasing gas optimization</td><td>Gas findings are low priority; they do not win contests</td><td>Submit gas findings only after all security findings are done</td></tr>
    <tr><td>Re-reading the same function 5 times</td><td>If it is not clear after 2 reads, ask a clarifying question</td><td>Mark as "needs clarification" and move to the next function</td></tr>
  </tbody>
</table>

<h2>Reading Protocol Upgrades and Migration Code</h2>

<p>Upgrade mechanisms and migration scripts are among the most dangerous and least-reviewed code paths in a protocol. They run once, often with elevated privileges, and are rarely covered by the existing test suite. When a codebase uses upgradeable proxies or has migration logic, read these sections with extra care.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Upgrade and Migration Code Review</div>
  <div class="example-code"><code>
<span class="code-comment">// When you encounter upgradeable contracts, check:</span>

<span class="code-comment">// 1. Implementation contract access</span>
<span class="code-comment">// grep: initialize( — does the implementation have an initialize() function?</span>
<span class="code-comment">// If yes: is it protected? Unprotected initialize() on implementation = Critical</span>
<span class="code-comment">// Attack: attacker calls initialize() on the implementation directly</span>
<span class="code-comment">// → Takes ownership of implementation → calls delegatecall to selfdestruct proxy</span>
<span class="code-comment">// Fix: OpenZeppelin's _disableInitializers() in implementation constructor</span>

<span class="code-comment">// 2. Upgrade authorization</span>
<span class="code-comment">// grep: upgradeTo( or upgradeToAndCall( — who can call this?</span>
<span class="code-comment">// Acceptable: governance + timelock</span>
<span class="code-comment">// Dangerous: single admin address</span>
<span class="code-comment">// UUPS pattern: _authorizeUpgrade() — what modifier protects it?</span>

<span class="code-comment">// 3. Migration script security</span>
<span class="code-comment">// Look in: scripts/, deploy/, migrations/ directories</span>
<span class="code-comment">// Common bugs in migration scripts:</span>
<span class="code-comment">// - Wrong address passed to initialize()</span>
<span class="code-comment">// - Ownership transferred to wrong address</span>
<span class="code-comment">// - State not properly migrated (old users cannot claim in new system)</span>

<span class="code-comment">// 4. Storage layout compatibility</span>
<span class="code-comment">// When reviewing V2 of a proxy contract:</span>
<span class="code-comment">// New variables must be APPENDED — never inserted between existing ones</span>
<span class="code-comment">// Use: cast storage [proxyAddress] --rpc-url $RPC to inspect live storage</span>
<span class="code-comment">// Compare V1 storage layout vs V2 — any shift in slot positions = bug</span>

<span class="code-comment">// 5. Initialization state</span>
<span class="code-comment">// Can initialize() be called twice?</span>
<span class="code-comment">// grep: initializer modifier from OpenZeppelin — correct usage</span>
<span class="code-comment">// grep: bool private initialized — custom pattern, check for reentrancy in init</span>
  </code></div>
</div>

<h2>Building an Annotation Layer as You Read</h2>

<p>Professional auditors do not read code passively — they annotate it as they go. Annotations create a queryable record of your understanding, flag questions for later, and prevent re-reading the same code multiple times. Here is how to build an effective annotation layer using inline comments and a separate notes file.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Annotation System for Code Review</div>
  <div class="example-code"><code>
<span class="code-comment">// Copy the repository to a personal annotation branch:</span>
<span class="code-comment">$ git checkout -b audit/my-annotations</span>
<span class="code-comment">// Now add inline comments freely — never send these back to the protocol</span>

<span class="code-comment">// Annotation tag system:</span>
<span class="code-comment">// @audit-issue - Confirmed finding, needs PoC</span>
<span class="code-comment">// @audit-lead  - Suspicious, needs more investigation</span>
<span class="code-comment">// @audit-ok    - Reviewed and confirmed safe, note why</span>
<span class="code-comment">// @audit-q     - Question for the protocol team / needs clarification</span>
<span class="code-comment">// @audit-note  - Important design decision to remember</span>

<span class="code-comment">// Example annotated code:</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// @audit-issue reentrancy: ETH transfer before state update</span>
    (bool success,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
    require(success);
    balances[msg.sender] -= amount; <span class="code-comment">// @audit-issue CEI violation: effect after interaction</span>
}

<span class="code-keyword">function</span> <span class="code-function">setAdmin</span>(<span class="code-keyword">address</span> newAdmin) <span class="code-keyword">external</span> onlyOwner {
    admin = newAdmin; <span class="code-comment">// @audit-ok onlyOwner protected; no timelock needed per scope</span>
}

<span class="code-keyword">function</span> <span class="code-function">compound</span>() <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> rewards = pendingRewards();
    <span class="code-comment">// @audit-lead does pendingRewards() revert if oracle is stale? check behavior</span>
    <span class="code-function">deposit</span>(rewards);
}

<span class="code-comment">// At end of each session, grep your annotations for a summary:</span>
<span class="code-comment">$ grep -rn "@audit-issue" src/</span>
<span class="code-comment">// Shows every confirmed finding across all files in one view</span>
<span class="code-comment">$ grep -rn "@audit-lead" src/ | wc -l  # How many leads remain?</span>
  </code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Spend your first 30 minutes on documentation, prior audits, and test coverage before reading any contract code.</li>
  <li>Prior audit findings recur — always check whether fixes were complete and whether similar patterns exist elsewhere in the codebase.</li>
  <li>Test coverage gaps are a map of where developers are least confident — focus your manual review on uncovered branches and functions.</li>
  <li>Map all entry points, trace all asset flows, and document all admin powers before diving into individual functions.</li>
  <li>Grep-based pattern searches (ecrecover, latestRoundData, tx.origin, unchecked) surface high-priority areas in minutes without reading all the code.</li>
  <li>Code quality signals (naming, NatSpec, recent changes, test coverage) are strong predictors of where bugs will be found.</li>
  <li>Slither's printers (call-graph, human-summary, modifiers) are faster and more reliable for architecture understanding than reading inheritance chains manually.</li>
  <li>Think in state machines — impossible state transitions that are actually possible in code are almost always findings.</li>
</ul>

<div class="resources">
  <a href="https://github.com/crytic/slither" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Slither — Static Analysis Framework for Solidity</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://solodit.xyz" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content"><div class="resource-type">Database</div><div class="resource-title">Solodit — Prior Audit Findings Database</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/reference/forge/forge-coverage" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Foundry Coverage Reporting Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/nascentxyz/simple-security-toolkit" target="_blank" class="resource-card">
    <div class="resource-icon">&#x2705;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Nascent Simple Security Toolkit</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
