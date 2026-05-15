---
layout: lesson
title: "Your First Audit: A Step-by-Step Guide"
lesson_id: "l8-3"
lesson_slug: "your-first-audit"
chapter_id: 8
lesson_order: 3
level: advanced
time: "60 min"
---

<p>Your first competitive audit will be humbling. You will find fewer bugs than you expected, miss findings that seem obvious in the post-contest analysis, and possibly earn nothing if the contest is highly competitive. This is normal and expected — every top auditor went through exactly this. The goal of your first audit is not to earn money. It is to learn the process, calibrate your abilities, and build momentum. This lesson gives you the exact framework to make that first audit as productive as possible.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Realistic Expectations for Your First Audit</div>
  <p>Top auditors on Code4rena and Sherlock typically found zero to two valid findings in their first contest. Low and Medium findings are entirely normal for a beginner. A single valid High finding in your first audit would be an excellent result. The distribution of earnings is extremely top-heavy — the top 5% of auditors earn 80% of rewards. Getting into that bracket takes 12-24 months of consistent effort, not one lucky contest.</p>
</div>

<h2>Choosing Your First Contest</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Contest Selection Criteria for Beginners</div>
  <div class="example-code"><code>
<span class="code-comment">// Green flags (choose this contest):</span>
<span class="code-comment">// - Codebase size: < 1000 SLOC (Source Lines of Code)</span>
<span class="code-comment">// - Protocol type you have studied: lending, AMM, ERC20 — not a novel mechanism</span>
<span class="code-comment">// - Good documentation: README, NatSpec, protocol docs available</span>
<span class="code-comment">// - Foundry-based: easier to write PoCs</span>
<span class="code-comment">// - Medium prize pool ($20K-$100K): competitive but not overwhelming</span>
<span class="code-comment">// - Duration: 7-14 days (not 3 days — you need time to learn the codebase)</span>

<span class="code-comment">// Red flags (skip this contest as a beginner):</span>
<span class="code-comment">// - Novel mechanisms you have never seen (ZK circuits, custom VMs, L2 sequencers)</span>
<span class="code-comment">// - >5000 SLOC — overwhelming for first audit</span>
<span class="code-comment">// - No documentation at all</span>
<span class="code-comment">// - Very large prize pool ($500K+) — hundreds of experienced auditors competing</span>
<span class="code-comment">// - Protocol with many external dependencies (10+ integrations)</span>

<span class="code-comment">// How to find contests:</span>
<span class="code-comment">// Code4rena: code4rena.com/contests — shows all active and upcoming</span>
<span class="code-comment">// Sherlock: app.sherlock.xyz/audits — shows active contests</span>
<span class="code-comment">// Cantina: cantina.xyz — higher bar, invite system, some open</span>
<span class="code-comment">// Hats Finance: hats.finance — smaller bug bounties</span>
  </code></div>
</div>

<h2>Setup: Before Day 1</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Pre-Contest Setup Checklist</div>
  <div class="example-code"><code>
<span class="code-comment"># 1. Fork the contest repository</span>
<span class="code-comment">$ git clone https://github.com/contest-org/contest-repo</span>
<span class="code-comment">$ cd contest-repo</span>

<span class="code-comment"># 2. Install Foundry dependencies</span>
<span class="code-comment">$ forge install</span>
<span class="code-comment">$ forge build</span>

<span class="code-comment"># 3. Run existing tests — make sure they all pass</span>
<span class="code-comment">$ forge test</span>
<span class="code-comment"># If tests fail before you touch anything: note which ones, understand why</span>

<span class="code-comment"># 4. Install analysis tools</span>
<span class="code-comment">$ pip3 install slither-analyzer</span>
<span class="code-comment">$ cargo install aderyn</span>

<span class="code-comment"># 5. Count lines of code in scope</span>
<span class="code-comment">$ cloc src/ --include-lang=Solidity</span>
<span class="code-comment"># or: forge inspect src/Contract.sol:Contract abi | wc -l (rough estimate)</span>

<span class="code-comment"># 6. Set up your notes file</span>
<span class="code-comment">$ touch AUDIT_NOTES.md</span>
<span class="code-comment"># Structure: Per-file sections, Leads, Findings, Questions for team</span>

<span class="code-comment"># 7. Join the contest Discord channel if available</span>
<span class="code-comment"># Read all pinned messages — protocol team often clarifies scope there</span>
  </code></div>
</div>

<h2>Day-by-Day Plan: 7-Day Contest</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Day 1: Context and Orientation</div>
  <div class="example-code"><code>
<span class="code-comment">// DAY 1 GOAL: Understand what the protocol does without reading Solidity</span>

<span class="code-comment">// Morning (4 hours):</span>
<span class="code-comment">// 1. Read the FULL README — not just the first paragraph</span>
<span class="code-comment">// 2. Read all linked documentation (Gitbook, etc.)</span>
<span class="code-comment">// 3. Find and read ALL prior audits</span>
<span class="code-comment">// 4. Look up this protocol on Solodit — any known issues in similar protocols?</span>

<span class="code-comment">// Afternoon (4 hours):</span>
<span class="code-comment">// 5. Run: forge coverage --report summary (understand test coverage)</span>
<span class="code-comment">// 6. Run: slither . --print human-summary (architecture overview)</span>
<span class="code-comment">// 7. Draw the contract architecture on paper:</span>
<span class="code-comment">//    - Which contracts call which?</span>
<span class="code-comment">//    - Where does ETH/tokens enter and exit?</span>
<span class="code-comment">//    - Who is the admin? What can they do?</span>
<span class="code-comment">// 8. Write your initial threat model (5-10 bullet points)</span>

<span class="code-comment">// End of Day 1 deliverable:</span>
<span class="code-comment">// A one-page mental model of the protocol — what it does, who uses it,</span>
<span class="code-comment">// where the money is, and your top 5 suspected attack surfaces</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Day 2: Automated Pass</div>
  <div class="example-code"><code>
<span class="code-comment">// DAY 2 GOAL: Clear the "automated findings" backlog</span>

<span class="code-comment">// Morning (4 hours):</span>
<span class="code-comment">// 1. Full Slither run, save output: slither . 2>&1 | tee slither.txt</span>
<span class="code-comment">// 2. For each High/Medium finding: investigate, valid or false positive?</span>
<span class="code-comment">// 3. Run aderyn for a second opinion: aderyn . -o aderyn-report.md</span>
<span class="code-comment">// 4. Note any valid-looking Slither findings as "leads" in AUDIT_NOTES.md</span>

<span class="code-comment">// Afternoon (4 hours):</span>
<span class="code-comment">// 5. Generate Slither call graph: slither . --print call-graph</span>
<span class="code-comment">// 6. List ALL external/public functions — this is your work queue</span>
<span class="code-comment">// 7. Mark each function: HIGH/MED/LOW priority for manual review</span>
<span class="code-comment">//    HIGH: transfers tokens/ETH, modifies core accounting, access control</span>
<span class="code-comment">//    MED: reads from external protocols, governance actions</span>
<span class="code-comment">//    LOW: view functions, admin parameter setters within safe bounds</span>
<span class="code-comment">// 8. Order your manual review queue: HIGH functions first</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Days 3-4: Deep Manual Review</div>
  <div class="example-code"><code>
<span class="code-comment">// DAYS 3-4 GOAL: Methodically review all HIGH and MEDIUM priority functions</span>

<span class="code-comment">// For each function in priority order:</span>
<span class="code-comment">// 1. Read it once for understanding — what does it do?</span>
<span class="code-comment">// 2. Apply the 5-question framework:</span>
<span class="code-comment">//    WHO can call this? (access control correct?)</span>
<span class="code-comment">//    WHEN can this be called? (time-based issues?)</span>
<span class="code-comment">//    WHAT state changes? (CEI pattern?)</span>
<span class="code-comment">//    WHAT external calls? (return values? reentrancy?)</span>
<span class="code-comment">//    WHAT inputs are not validated? (edge cases?)</span>
<span class="code-comment">// 3. Apply token handling checks (fee-on-transfer? SafeERC20?)</span>
<span class="code-comment">// 4. Check oracle usage if present</span>
<span class="code-comment">// 5. Note anything suspicious — even small things</span>

<span class="code-comment">// Reading tips for speed:</span>
<span class="code-comment">// - Read math twice — write it out algebraically if needed</span>
<span class="code-comment">// - Trace every require() — what condition triggers it?</span>
<span class="code-comment">// - Follow every storage variable — where is it written? where read?</span>
<span class="code-comment">// - For every external call: Ctrl+Click to the called contract</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Days 5-6: PoC Development</div>
  <div class="example-code"><code>
<span class="code-comment">// DAYS 5-6 GOAL: Prove each lead is exploitable, draft reports</span>

<span class="code-comment">// For each "lead" in AUDIT_NOTES.md:</span>
<span class="code-comment">// 1. Write a failing test that proves normal operation works</span>
<span class="code-comment">// 2. Write a test that exercises the suspicious edge case</span>
<span class="code-comment">// 3. Does it reproduce the suspected vulnerability?</span>
<span class="code-comment">//    YES: This is a finding — start the report</span>
<span class="code-comment">//    NO: Was your hypothesis wrong? Or just the test?</span>
<span class="code-comment">//    UNSURE: Spend max 2 more hours before moving on</span>

<span class="code-keyword">function</span> <span class="code-function">testLead_MissingSlippageOnSwap</span>() <span class="code-keyword">public</span> {
    <span class="code-comment">// Fork mainnet state</span>
    vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>);

    <span class="code-comment">// Setup: simulate sandwich attacker</span>
    <span class="code-keyword">address</span> sandwicher = <span class="code-function">makeAddr</span>(<span class="code-string">"sandwicher"</span>);
    <span class="code-function">deal</span>(<span class="code-keyword">address</span>(USDC), sandwicher, <span class="code-number">1_000_000e6</span>);

    <span class="code-comment">// Step 1: Sandwicher front-runs</span>
    vm.<span class="code-function">prank</span>(sandwicher);
    <span class="code-comment">// ... buy ETH before victim ...</span>

    <span class="code-comment">// Step 2: Protocol executes vulnerable swap</span>
    protocol.<span class="code-function">rebalance</span>(); <span class="code-comment">// calls router.swap() with amountOutMin=0</span>

    <span class="code-comment">// Step 3: Sandwicher back-runs</span>
    vm.<span class="code-function">prank</span>(sandwicher);
    <span class="code-comment">// ... sell ETH ...</span>

    <span class="code-comment">// Assert sandwicher profited at protocol's expense</span>
    <span class="code-function">assertGt</span>(USDC.<span class="code-function">balanceOf</span>(sandwicher), <span class="code-number">1_000_000e6</span>, <span class="code-string">"Sandwicher should profit"</span>);
}

<span class="code-comment">// Draft your report while the finding is fresh in your mind</span>
<span class="code-comment">// Title + Severity + 3-sentence impact + PoC test + mitigation</span>
  </code></div>
</div>

<h2>Day 7: Finalize and Submit</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Common Submission Mistakes</div>
  <p><strong>Submitting known issues:</strong> Read the contest README for "known issues" — submitting these wastes your time and may penalize you on Sherlock.<br><br>
  <strong>Wrong severity:</strong> A DoS that requires admin action is not Critical. A theoretical issue requiring 12 simultaneous conditions is not High. Overclaiming severity is a common beginner mistake that damages credibility with judges.<br><br>
  <strong>No PoC:</strong> On Code4rena and Sherlock, a Medium/High finding without a PoC is often downgraded or invalidated. Always include a working test.<br><br>
  <strong>Gas-only findings when time is short:</strong> If you are running out of time, skip gas optimization findings. Submit everything ≥ Low severity first.</p>
</div>

<h2>How to Ask Clarifying Questions</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Good vs Bad Questions in Audit Channels</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ BAD: Reveals your finding</span>
<span class="code-comment">// "Is it intentional that an attacker can drain the vault via reentrancy?"</span>
<span class="code-comment">// → Now every auditor in the channel knows there's a reentrancy bug</span>

<span class="code-comment">// ❌ BAD: Shows you haven't read the docs</span>
<span class="code-comment">// "What does the withdraw() function do?"</span>
<span class="code-comment">// → Read the README first</span>

<span class="code-comment">// ✅ GOOD: Asks about behavior without revealing vulnerability</span>
<span class="code-comment">// "Is it expected behavior that deposit() accepts fee-on-transfer tokens?"</span>
<span class="code-comment">// "What is the intended behavior of rebalance() if the oracle reverts?"</span>
<span class="code-comment">// "Is the admin key in a hardware wallet / what's the multisig threshold?"</span>
<span class="code-comment">// "Is this contract expected to receive ETH via selfdestruct?"</span>

<span class="code-comment">// Rule of thumb: ask about INTENT and SCOPE, not about vulnerabilities</span>
<span class="code-comment">// "What happens if X" is usually safe</span>
<span class="code-comment">// "Did you know X is exploitable" is always wrong in a public channel</span>
  </code></div>
</div>

<h2>After the Contest: Building on Your First Result</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Result</th><th>What It Means</th><th>What to Do Next</th></tr>
  </thead>
  <tbody>
    <tr><td>0 valid findings</td><td>Normal for first audit; your scope of knowledge doesn't yet match the codebase type</td><td>Study the winning reports; identify which patterns you missed; read one lesson per day</td></tr>
    <tr><td>1-3 Low/Informational</td><td>Good start — you understand code quality issues and Solidity patterns</td><td>Focus next audit on finding Medium-level issues; study oracle and token handling</td></tr>
    <tr><td>1-2 Medium findings</td><td>Excellent for a first audit — you have a solid foundation</td><td>Start aiming for Highs; study the DeFi protocol type you like most in depth</td></tr>
    <tr><td>1 High finding</td><td>Outstanding first result — top 5-10% for beginners</td><td>Write a public post-mortem; keep that momentum; try a more complex contest next</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; The Most Valuable Post-Contest Action</div>
  <p>After every contest, read the published winning reports carefully. For every finding you missed: (1) Understand exactly what the vulnerability was. (2) Ask yourself: "At what point in my review did I see the relevant code? Why did I not flag it?" (3) Add this pattern to your personal checklist. This retrospective habit is what separates auditors who improve quickly from those who repeat the same mistakes.</p>
</div>

<h2>Handling Scope: What Is and Is Not Fair Game</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Understanding Contest Scope Documents</div>
  <div class="example-code"><code>
<span class="code-comment">// Scope document example (from a typical Code4rena contest):</span>
<span class="code-comment">// In scope:</span>
<span class="code-comment">// - src/Vault.sol</span>
<span class="code-comment">// - src/Strategy.sol</span>
<span class="code-comment">// - src/Oracle.sol</span>

<span class="code-comment">// Out of scope:</span>
<span class="code-comment">// - lib/openzeppelin-contracts/ (standard libraries)</span>
<span class="code-comment">// - test/ (test files)</span>
<span class="code-comment">// - scripts/ (deployment scripts)</span>

<span class="code-comment">// Gray areas (always check contest README for clarification):</span>
<span class="code-comment">// - Bugs in out-of-scope files that affect in-scope contracts?</span>
<span class="code-comment">// - Centralization risks (admin can rug)?</span>
<span class="code-comment">// - Gas optimizations?</span>
<span class="code-comment">// - Oracle manipulation if Chainlink goes down?</span>

<span class="code-comment">// General rules for scope ambiguity:</span>
<span class="code-comment">// 1. If the vulnerability only exists in out-of-scope code → don't submit</span>
<span class="code-comment">// 2. If out-of-scope code AFFECTS in-scope code behavior → may be valid</span>
<span class="code-comment">//    But note clearly: "This issue is in [out-of-scope file] but affects [in-scope file]"</span>
<span class="code-comment">// 3. If unsure → submit and let the judge decide</span>
<span class="code-comment">//    Submitting an invalid-but-honest finding rarely penalizes you</span>
<span class="code-comment">// 4. "Known issues" listed in README → NEVER submit these</span>
<span class="code-comment">//    On Sherlock, submitting known issues reduces your accuracy rate</span>
  </code></div>
</div>

<h2>Building Momentum After Your First Contest</h2>

<div class="example">
  <div class="example-header">&#x1F50D; 30-Day Plan After First Contest</div>
  <div class="example-code"><code>
<span class="code-comment">// Week 1 (immediately after contest ends):</span>
<span class="code-comment">// - Write a post-mortem for yourself: what did I find? what did I miss?</span>
<span class="code-comment">// - Read all published High/Critical findings you did not find</span>
<span class="code-comment">// - For each missed finding: trace through the code yourself</span>
<span class="code-comment">// - Add missed patterns to your personal checklist</span>

<span class="code-comment">// Week 2:</span>
<span class="code-comment">// - Write a public writeup of your best finding (even if it was Low)</span>
<span class="code-comment">// - Post the writeup on your platform (GitHub Pages, Hashnode, etc.)</span>
<span class="code-comment">// - Tweet the writeup with relevant hashtags: #smartcontractsecurity #web3security</span>

<span class="code-comment">// Week 3:</span>
<span class="code-comment">// - Start your next audit contest</span>
<span class="code-comment">// - Apply lessons from Week 1 explicitly</span>
<span class="code-comment">// - Test: does your updated checklist catch what you missed last time?</span>

<span class="code-comment">// Week 4:</span>
<span class="code-comment">// - Complete the next contest</span>
<span class="code-comment">// - Community engagement: respond to 3 Twitter posts from security researchers</span>
<span class="code-comment">// - Join one discussion thread in Code4rena or Secureum Discord</span>

<span class="code-comment">// After 3 months of this cycle:</span>
<span class="code-comment">// - 3+ public writeups on your profile</span>
<span class="code-comment">// - 6+ contests completed</span>
<span class="code-comment">// - Personalized checklist with 20+ items</span>
<span class="code-comment">// - Clear pattern: which vulnerability categories you find well, which to study more</span>
  </code></div>
</div>

<h2>First Payout: Practical Details</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; How Contest Payments Work</div>
  <p>Code4rena and Sherlock pay in USDC, typically 2-6 weeks after the contest ends (judging takes time). You need to provide a wallet address during registration. Tax treatment varies by jurisdiction — in most countries, contest winnings are taxable income at your marginal rate. Keep records of all payments received. There are no minimum withdrawal thresholds, but gas costs for small amounts may make claiming impractical on Ethereum mainnet — check if the platform supports Polygon or Arbitrum for lower fees.</p>
</div>

<h2>Reading Protocol Tests as a Security Signal</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Extracting Security Insights from Test Suites</div>
  <div class="example-code"><code>
<span class="code-comment">// Tests reveal the DEVELOPER'S mental model of the protocol</span>
<span class="code-comment">// Things tested = things the developer thought about</span>
<span class="code-comment">// Things NOT tested = blind spots and potential vulnerabilities</span>

<span class="code-comment">// Example: Vault contract test suite</span>
<span class="code-comment">// What IS tested:</span>
<span class="code-comment">// testDeposit() — happy path</span>
<span class="code-comment">// testWithdraw() — happy path</span>
<span class="code-comment">// testYieldAccrual() — basic yield calculation</span>

<span class="code-comment">// What is NOT tested (and likely not considered by developer):</span>
<span class="code-comment">// - deposit() with a fee-on-transfer token</span>
<span class="code-comment">// - withdraw() with a blacklisted USDC recipient</span>
<span class="code-comment">// - deposit() and immediate withdraw() in the same block</span>
<span class="code-comment">// - withdraw() when the vault is at maximum utilization</span>
<span class="code-comment">// - What happens if the oracle reverts during withdraw()</span>
<span class="code-comment">// Each of these is a potential finding</span>

<span class="code-comment">// How to systematically find test gaps:</span>
<span class="code-comment">// 1. Run: forge coverage --report lcov</span>
<span class="code-comment">// 2. Open lcov report in browser: genhtml lcov.info -o coverage/</span>
<span class="code-comment">// 3. Find all RED lines (uncovered code)</span>
<span class="code-comment">// 4. Each red line in a security-critical function = priority investigation</span>

<span class="code-comment">// Grep for untested require() statements:</span>
<span class="code-comment">$ grep -n "require(" src/Vault.sol | wc -l  # Total require count: 23</span>
<span class="code-comment">$ grep -n "expectRevert" test/Vault.t.sol | wc -l  # Tested reverts: 8</span>
<span class="code-comment">// 15 untested require() paths → 15 leads to investigate</span>
  </code></div>
</div>

<h2>Disputing Judge Decisions After Contest</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; When and How to Dispute</div>
  <p>After contest results are published, you can often dispute judge decisions within a defined window (usually 24-72 hours). Dispute only when: (1) you have a clear technical argument that the judge made an error, (2) you have evidence the judge misunderstood your finding, or (3) a duplicate grouping is incorrect. Do NOT dispute because you disagree with severity (this almost never succeeds). Write a short, professional dispute explaining the technical error clearly. Aggressive or personal disputes are always counterproductive — judges remember repeat offenders.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Good vs Bad Dispute</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ BAD DISPUTE: Emotional, vague, unhelpful</span>
<span class="code-comment">// "This is clearly a Critical finding and should not be marked as a duplicate.</span>
<span class="code-comment">// The judge made a mistake. My finding is different and should be rewarded fully."</span>

<span class="code-comment">// ✅ GOOD DISPUTE: Technical, specific, respectful</span>
<span class="code-comment">// "I believe my finding #47 (missing slippage in rebalance()) was incorrectly</span>
<span class="code-comment">// grouped as a duplicate of finding #23 (missing slippage in harvest()).</span>
<span class="code-comment">// The root causes are different:</span>
<span class="code-comment">// - Finding #23: protocol calls swap() without amountOutMin (line 456)</span>
<span class="code-comment">// - Finding #47: protocol passes 0 to existing amountOutMin parameter (line 891)</span>
<span class="code-comment">// The fix for each is different: #23 needs a new parameter, #47 needs to use</span>
<span class="code-comment">// the expected output from an oracle instead of hardcoded 0.</span>
<span class="code-comment">// These are two separate issues with two separate fixes."</span>

<span class="code-comment">// What makes a dispute succeed:</span>
<span class="code-comment">// - Clear technical distinction (not just "they're different, trust me")</span>
<span class="code-comment">// - Reference specific line numbers</span>
<span class="code-comment">// - Explain what the correct fix would be for EACH finding separately</span>
<span class="code-comment">// - Short (3-5 sentences) — judges read hundreds of disputes</span>
  </code></div>
</div>

<h2>Tracking Your Progress Over Time</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Metric</th><th>How to Track</th><th>Target After 6 Months</th><th>Target After 12 Months</th></tr>
  </thead>
  <tbody>
    <tr><td>Valid findings per contest</td><td>Spreadsheet: contest name, findings count, severity</td><td>3-5 Low/Med per contest</td><td>1+ High per contest</td></tr>
    <tr><td>Total earnings</td><td>Spreadsheet: contest, payout date, USDC amount</td><td>$500-$5K cumulative</td><td>$5K-$30K cumulative</td></tr>
    <tr><td>Findings missed</td><td>After each contest: count published Highs you did not find</td><td>Missing &lt;80% of Highs</td><td>Missing &lt;50% of Highs</td></tr>
    <tr><td>Contest participation rate</td><td>Track: audits started vs audits completed</td><td>3-4 contests per month</td><td>2-3 focused contests per month</td></tr>
    <tr><td>Leaderboard position</td><td>Monthly screenshot of C4/Sherlock leaderboard</td><td>Top 200</td><td>Top 50</td></tr>
  </tbody>
</table>

<h2>Scope Ambiguity and Out-of-Scope Findings</h2>

<p>Every audit has a defined scope — specific contracts and commit hashes. Sometimes you find a critical vulnerability that is technically outside the scope but closely related. Handling this correctly protects your reputation and maximizes your payout.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Handling Scope Boundaries</div>
  <div class="example-code"><code>
<span class="code-comment">// Scenario 1: Vulnerability in an out-of-scope contract</span>
<span class="code-comment">// The Vault.sol (in scope) calls ExternalOracle.sol (out of scope)</span>
<span class="code-comment">// ExternalOracle has a critical bug that allows price manipulation</span>

<span class="code-comment">// What to do:</span>
<span class="code-comment">// Submit a finding with title: "Vault.sol trusts ExternalOracle.sol which has X vulnerability"</span>
<span class="code-comment">// Frame it as an IN-SCOPE issue: the in-scope vault's reliance on a vulnerable external contract</span>
<span class="code-comment">// Most judges will accept this framing if you focus on the in-scope contract's failure</span>

<span class="code-comment">// Scenario 2: Finding in a library used by in-scope contracts</span>
<span class="code-comment">// Libraries are usually implicitly in scope if the in-scope contracts use them</span>
<span class="code-comment">// Check the scope description: "all contracts in src/" usually includes libraries in src/lib/</span>
<span class="code-comment">// When in doubt: ask in Discord (ask about scope, NOT about the vulnerability)</span>

<span class="code-comment">// Scenario 3: Known issues from previous audits</span>
<span class="code-comment">// Many contest scope descriptions include: "The following known issues are out of scope:"</span>
<span class="code-comment">// Read this list carefully BEFORE you start — don't waste time on acknowledged issues</span>
<span class="code-comment">// If you find the same issue via a different attack path → submit with that distinction</span>

<span class="code-comment">// Scenario 4: Governance or admin attack vectors</span>
<span class="code-comment">// Sherlock specifically excludes "admin private key compromise" as a valid finding</span>
<span class="code-comment">// But "admin can rug users without timelock" IS valid if admin trust is not accepted</span>
<span class="code-comment">// Read platform-specific judging rules before the contest, not after</span>
  </code></div>
</div>

<h2>The Post-Contest Learning Protocol</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; The Most Valuable 3 Hours After a Contest</div>
  <p>When a contest ends and findings are published, block 3 hours for a structured post-mortem. This is the highest-leverage learning time available to an auditor. Compare every published High and Critical finding against your notes. For every finding you missed: identify (1) what pattern you did not recognize, (2) what code path you did not trace, and (3) what test you could have written to find it mechanically. Then add that pattern to your personal checklist. Over six months, this systematic practice compounds dramatically.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Post-Contest Retrospective Structure</div>
  <div class="example-code"><code>
<span class="code-comment">// Post-contest retrospective template (run after every contest)</span>

<span class="code-comment">// 1. FINDINGS I SUBMITTED (count each by severity)</span>
<span class="code-comment">// Critical: 0  High: 1  Medium: 2  Low: 4  Info: 2</span>

<span class="code-comment">// 2. FINDINGS I MISSED (from published report)</span>
<span class="code-comment">// H-1: Flash loan reentrancy in stake()</span>
<span class="code-comment">// → Why I missed: Did not trace the callback path in ERC777 transfer</span>
<span class="code-comment">// → Pattern to add to checklist: "ERC777 tokensReceived callback = reentrancy surface"</span>
<span class="code-comment">// → Test I should have written: deploy ERC777 token, hook tokensReceived, call stake()</span>

<span class="code-comment">// H-2: TWAP manipulation window = only 1 block</span>
<span class="code-comment">// → Why I missed: I saw "TWAP" and assumed it was safe, did not check window length</span>
<span class="code-comment">// → Pattern to add: "Always check TWAP window in seconds, not just 'is it a TWAP'"</span>
<span class="code-comment">// → Test I should have written: oracle.getTWAP() on block 0 vs block 1</span>

<span class="code-comment">// 3. FINDINGS I FOUND THAT OTHERS MISSED</span>
<span class="code-comment">// M-3: Missing deadline check on swaps (only 3 others found this)</span>
<span class="code-comment">// → What made me find it: my checklist item "all swaps need deadline"</span>
<span class="code-comment">// → Reinforce: this checklist item is high-value, keep it prominent</span>

<span class="code-comment">// 4. PATTERN LIBRARY UPDATE</span>
<span class="code-comment">// New patterns added this contest: 2</span>
<span class="code-comment">// Checklist items added: 2</span>
<span class="code-comment">// Total checklist items: 73</span>

<span class="code-comment">// 5. NEXT CONTEST FOCUS AREA</span>
<span class="code-comment">// I consistently miss: token callback reentrancy patterns</span>
<span class="code-comment">// Before next contest: read TokenSecurity lesson + Euler Finance post-mortem</span>
  </code></div>
</div>

<h2>Your First Payout: Practical Considerations</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; Getting Paid in Competitive Audits</div>
  <p>Most competitive audit platforms pay in USDC or ETH. Code4rena requires a Polygon address for payouts. Sherlock pays on Ethereum mainnet. Immunefi pays directly from the protocol to an address you provide. You will need to provide wallet information, and some platforms require KYC verification before releasing significant payouts (&gt;$5K on some platforms). Set up a dedicated auditor wallet — never use your primary wallet for public platform profiles. Tax implications vary by jurisdiction: consult a tax professional before your first significant payout, as crypto audit income is generally treated as self-employment income.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Your first audit goal is learning the process, not earning money — calibrate expectations accordingly and judge success by what you learned, not what you earned.</li>
  <li>Choose contests with codebases under 1000 SLOC in protocol categories you have already studied — familiarity with the domain dramatically increases finding rate.</li>
  <li>The 7-day plan (Day 1: context, Day 2: automated, Days 3-4: manual, Days 5-6: PoC, Day 7: submit) gives your audit structure and prevents the common mistake of spending too much time on one area.</li>
  <li>Untested <code>require()</code> paths in the test suite are a map of the developer's blind spots — count them and prioritize investigation accordingly.</li>
  <li>Submit everything ≥ Low severity — even a Low finding demonstrates you read the code carefully and understand Solidity best practices.</li>
  <li>Disputes should be short, technical, and focused on factual errors — never dispute severity disagreements alone.</li>
  <li>Never ask questions in public channels that reveal your findings — ask about intent and scope, not about vulnerabilities.</li>
  <li>Post-contest retrospective analysis of winning reports is the single highest-leverage learning activity between contests — schedule this time explicitly.</li>
</ul>

<div class="resources">
  <a href="https://code4rena.com/contests" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3C6;</div>
    <div class="resource-content"><div class="resource-type">Platform</div><div class="resource-title">Code4rena — Active and Upcoming Contests</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://app.sherlock.xyz/audits" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3C6;</div>
    <div class="resource-content"><div class="resource-type">Platform</div><div class="resource-title">Sherlock — Active Audit Contests</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://solodit.xyz" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content"><div class="resource-type">Database</div><div class="resource-title">Solodit — Prior Findings for Contest Research</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/Cyfrin/security-and-auditing-full-course-s23" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Course</div><div class="resource-title">Cyfrin Security and Auditing Full Course</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
