---
layout: lesson
title: "Static Analysis with Slither"
lesson_id: "l3-4"
lesson_slug: "static-analysis-slither"
chapter_id: 3
lesson_order: 4
level: intermediate
time: "35 min"
---

<p>Static analysis is the practice of finding bugs without running code. Instead of executing a contract, static analysis tools parse the source code or bytecode and apply pattern-matching rules to detect known vulnerability classes. Slither, developed by Trail of Bits, is the industry standard for Solidity static analysis. It finds real bugs fast — in a mature codebase, running <code>slither .</code> for the first time typically surfaces 5-20 legitimate findings. This lesson covers Slither from installation through CI integration, with a complete breakdown of its most important detectors.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Static vs Dynamic Analysis</div>
  <p>Static analysis examines code structure without execution — it's fast, runs on every build, and catches predictable patterns like unchecked return values or missing zero-address checks. Dynamic analysis (fuzzing, symbolic execution) runs the code with specific or generated inputs — it finds bugs that require particular states but takes longer. Both approaches are complementary: use static analysis to eliminate low-hanging fruit, then apply dynamic analysis to the remaining logic.</p>
</div>

<h2>Installing and Running Slither</h2>

<div class="example">
  <div class="example-header">&#x1F4E6; Installation and Basic Usage</div>
  <div class="example-code"><code><span class="code-comment"># Install Slither via pip3 (requires Python 3.8+)</span>
pip3 install slither-analyzer

<span class="code-comment"># Verify installation</span>
slither --version

<span class="code-comment"># Run on a Foundry project (in the project root)</span>
slither .

<span class="code-comment"># Run on a Hardhat project</span>
slither . --hardhat-artifacts-directory artifacts

<span class="code-comment"># Run on a single file</span>
slither src/MyContract.sol

<span class="code-comment"># Run on a specific contract</span>
slither . --contract-name MyToken

<span class="code-comment"># Filter to specific detector(s)</span>
slither . --detect reentrancy-eth,unchecked-lowlevel

<span class="code-comment"># Exclude test files (important — tests intentionally do unsafe things)</span>
slither . --exclude-dependencies --filter-paths "test/"

<span class="code-comment"># Output as JSON (for CI pipelines)</span>
slither . --json slither-report.json</code></div>
</div>

<h2>Reading Slither Output</h2>

<p>Slither output groups findings by impact and confidence. Understanding how to read this output is the first skill to develop:</p>

<div class="example">
  <div class="example-header">&#x1F4CB; Interpreting Slither Output</div>
  <div class="example-code"><code><span class="code-comment">INFO:Detectors:</span>
<span class="code-comment">Reentrancy in VulnerableBank.withdraw() (src/Bank.sol#45-54):</span>
<span class="code-comment">        External calls:</span>
<span class="code-comment">        - (ok) = msg.sender.call{value: amount}() (src/Bank.sol#50)</span>
<span class="code-comment">        State variables written after the call(s):</span>
<span class="code-comment">        - balances[msg.sender] = 0 (src/Bank.sol#52)</span>
<span class="code-comment">Reference: https://github.com/crytic/slither/wiki/Detector-Documentation#reentrancy-vulnerabilities</span>

<span class="code-comment">┌────────────────────────────────────────────────────────────┐</span>
<span class="code-comment">│  Severity │  Impact    │  Confidence │  Detector Name       │</span>
<span class="code-comment">├───────────┼────────────┼─────────────┼──────────────────────┤</span>
<span class="code-comment">│  HIGH     │  High      │  Medium     │  reentrancy-eth      │</span>
<span class="code-comment">│  HIGH     │  High      │  High       │  unprotected-upgrade │</span>
<span class="code-comment">│  MEDIUM   │  Medium    │  High       │  missing-zero-check  │</span>
<span class="code-comment">│  LOW      │  Low       │  High       │  events-maths        │</span>
<span class="code-comment">│  INFO     │  Informal  │  High       │  naming-convention   │</span>
<span class="code-comment">└───────────┴────────────┴─────────────┴──────────────────────┘</span>

<span class="code-comment">Prioritize: High Impact + High Confidence first</span>
<span class="code-comment">Review:     High Impact + Medium Confidence (may be false positive)</span>
<span class="code-comment">Skip:       Low/Info findings in initial triage</span></code></div>
</div>

<h2>Top Built-In Detectors — High Impact</h2>

<div class="example">
  <div class="example-header">&#x1F6A8; Critical Detectors — What They Find</div>
  <div class="example-code"><code><span class="code-comment">// reentrancy-eth: ETH transfer before state update</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
    msg.sender.<span class="code-function">call</span>{value: balances[msg.sender]}(<span class="code-string">""</span>);
    balances[msg.sender] = <span class="code-number">0</span>;  <span class="code-comment">// ← state write AFTER call — DETECTED</span>
}

<span class="code-comment">// unprotected-upgrade: upgradeTo callable by anyone</span>
<span class="code-keyword">function</span> <span class="code-function">upgradeTo</span>(<span class="code-keyword">address</span> newImpl) <span class="code-keyword">external</span> {  <span class="code-comment">// missing onlyOwner → DETECTED</span>
    implementation = newImpl;
}

<span class="code-comment">// arbitrary-send-eth: ETH sent to user-controlled address without restriction</span>
<span class="code-keyword">function</span> <span class="code-function">sendFees</span>(<span class="code-keyword">address</span> to) <span class="code-keyword">external</span> {
    payable(to).<span class="code-function">transfer</span>(fees);  <span class="code-comment">// if 'to' is from user input → DETECTED</span>
}

<span class="code-comment">// controlled-delegatecall: delegatecall target from user input</span>
<span class="code-keyword">function</span> <span class="code-function">execute</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data) <span class="code-keyword">external</span> {
    target.<span class="code-function">delegatecall</span>(data);  <span class="code-comment">// user controls target → DETECTED</span>
}

<span class="code-comment">// suicidal: selfdestruct callable by anyone</span>
<span class="code-keyword">function</span> <span class="code-function">kill</span>() <span class="code-keyword">external</span> {
    <span class="code-keyword">selfdestruct</span>(payable(msg.sender));  <span class="code-comment">// no auth → DETECTED</span>
}</code></div>
</div>

<h2>Medium and Low Impact Detectors</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Detector</th><th>Impact</th><th>What It Catches</th><th>Example Finding</th></tr>
  </thead>
  <tbody>
    <tr><td>reentrancy-no-eth</td><td>Medium</td><td>CEI violation with non-ETH tokens</td><td>Token transfer before state update</td></tr>
    <tr><td>missing-zero-check</td><td>Low</td><td>address param not checked for zero</td><td><code>owner = newOwner</code> without null check</td></tr>
    <tr><td>tx-origin</td><td>Medium</td><td>tx.origin used for auth</td><td><code>require(tx.origin == owner)</code></td></tr>
    <tr><td>unchecked-lowlevel</td><td>Medium</td><td>.call() return value ignored</td><td><code>target.call(data)</code> without checking bool</td></tr>
    <tr><td>unchecked-send</td><td>Medium</td><td>.send() return value ignored</td><td><code>addr.send(amount)</code> without check</td></tr>
    <tr><td>timestamp</td><td>Low</td><td>block.timestamp used for RNG or critical logic</td><td><code>rand = block.timestamp % 100</code></td></tr>
    <tr><td>weak-prng</td><td>High</td><td>On-chain randomness from predictable sources</td><td>Using blockhash as random seed</td></tr>
    <tr><td>locked-ether</td><td>Medium</td><td>Contract receives ETH but has no withdraw</td><td>payable function, no payable withdraw</td></tr>
    <tr><td>divide-before-multiply</td><td>Medium</td><td>Integer division truncation order</td><td><code>(a/b) * c</code> loses precision vs <code>(a*c)/b</code></td></tr>
    <tr><td>shadowing-local</td><td>Low</td><td>Local variable shadows state variable</td><td><code>uint owner = ...</code> shadows <code>address owner</code></td></tr>
  </tbody>
</table>

<h2>Filtering False Positives</h2>

<div class="example">
  <div class="example-header">&#x1F6AB; Suppressing Slither Findings — When and How</div>
  <div class="example-code"><code><span class="code-comment">// Method 1: disable a single line with inline comment</span>
<span class="code-keyword">function</span> <span class="code-function">getTimestamp</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> block.timestamp; <span class="code-comment">// slither-disable-next-line timestamp</span>
}

<span class="code-comment">// Method 2: disable for a whole function</span>
<span class="code-comment">// slither-disable-start reentrancy-eth</span>
<span class="code-keyword">function</span> <span class="code-function">trustedWithdraw</span>() <span class="code-keyword">external</span> {
    <span class="code-comment">// This function is safe because nonReentrant modifier is used</span>
}
<span class="code-comment">// slither-disable-end reentrancy-eth</span>

<span class="code-comment">// Method 3: .slither.config.json — project-level configuration</span>
{
    <span class="code-string">"filter_paths"</span>: <span class="code-string">"test/,lib/,node_modules/"</span>,
    <span class="code-string">"exclude_informational"</span>: <span class="code-keyword">true</span>,
    <span class="code-string">"detectors_to_exclude"</span>: <span class="code-string">"naming-convention"</span>
}

<span class="code-comment">// RULE: document WHY you're suppressing, not just that you are</span>
<span class="code-comment">// An unexplained suppression in an audit is a red flag</span></code></div>
</div>

<h2>Slither in CI</h2>

<div class="example">
  <div class="example-header">&#x1F9F0; GitHub Actions CI Integration</div>
  <div class="example-code"><code><span class="code-comment"># .github/workflows/slither.yml</span>
name: Slither Analysis
<span class="code-keyword">on</span>: [push, pull_request]

jobs:
  analyze:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Run Slither
        uses: crytic/slither-action@v0.3.0
        id: slither
        with:
          target: <span class="code-string">'.'</span>
          slither-args: <span class="code-string">'--exclude-dependencies --filter-paths "test/"'</span>
          fail-on: high       <span class="code-comment"># fail CI on high-severity findings</span>
          sarif: results.sarif

      - name: Upload SARIF results
        uses: github/codeql-action/upload-sarif@v2
        with:
          sarif_file: results.sarif

<span class="code-comment">## Alternative: direct pip install in workflow</span>
<span class="code-comment"># - run: pip3 install slither-analyzer</span>
<span class="code-comment"># - run: slither . --json slither-report.json --no-fail-pedantic</span>
<span class="code-comment"># --no-fail-pedantic: exits 0 even with findings (inspect report separately)</span></code></div>
</div>

<h2>Slither Printers — Beyond Bug Detection</h2>

<div class="example">
  <div class="example-header">&#x1F4CA; Slither Printers for Code Understanding</div>
  <div class="example-code"><code><span class="code-comment"># Human-readable summary of all contracts</span>
slither . --print human-summary

<span class="code-comment"># Call graph — who calls what</span>
slither . --print call-graph
<span class="code-comment"># Outputs: mycontract.call-graph.dot (visualize with Graphviz)</span>

<span class="code-comment"># Inheritance tree</span>
slither . --print inheritance
slither . --print inheritance-graph

<span class="code-comment"># Function visibility — which functions are external?</span>
slither . --print function-summary

<span class="code-comment"># Variable access — which functions read/write which state variables?</span>
slither . --print vars-and-auth

<span class="code-comment"># Contract summary for quick audit triage</span>
slither . --print contract-summary

<span class="code-comment"># Detectors that are relevant only in specific contexts</span>
slither . --print modifiers   # lists all modifiers and where they're used
slither . --print require     # lists all require() conditions</code></div>
</div>

<h2>What Slither Misses — Limitations</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Slither Does Not Replace Manual Review</div>
  <p>Slither is a pattern matcher — it finds predictable, structural bugs. It cannot reason about business logic. It doesn't know if a fee calculation is correct, if an oracle is being manipulated, if a governance proposal is malicious, or if the protocol's economic invariants hold under adversarial conditions. Every Slither finding must be triaged by a human, and Slither's absence of findings does not mean a contract is safe.</p>
</div>

<div class="example">
  <div class="example-header">&#x26D4; Categories Slither Misses</div>
  <div class="example-code"><code><span class="code-comment">// 1. Business logic bugs — requires understanding intent</span>
<span class="code-keyword">function</span> <span class="code-function">calculateInterest</span>(<span class="code-keyword">uint256</span> principal) <span class="code-keyword">public view returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> principal * interestRate / <span class="code-number">10000</span>;  <span class="code-comment">// is 10000 the right basis? Slither won't know</span>
}

<span class="code-comment">// 2. Oracle manipulation — requires DeFi context</span>
<span class="code-keyword">function</span> <span class="code-function">getPrice</span>() <span class="code-keyword">public view returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> uniswapPool.<span class="code-function">slot0</span>().sqrtPriceX96;  <span class="code-comment">// spot price — manipulable</span>
    <span class="code-comment">// Slither won't flag this — it doesn't understand TWAP vs spot</span>
}

<span class="code-comment">// 3. Complex state dependencies</span>
<span class="code-comment">// If contract X is safe when Y.state == Active but vulnerable when Y.state == Paused</span>
<span class="code-comment">// Slither analyzes X in isolation — misses the cross-contract dependency</span>

<span class="code-comment">// 4. Access control correctness</span>
<span class="code-comment">// Slither can detect MISSING access control</span>
<span class="code-comment">// It cannot detect WRONG access control (function guarded by MINTER_ROLE</span>
<span class="code-comment">// when it should be ADMIN_ROLE)</span></code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Document Your Suppressions in Audit Reports</div>
  <p>When a project uses <code>// slither-disable-next-line</code> extensively, it's a sign that the development team understands the tool. When a suppression appears without a comment explaining why it's safe, treat it as a finding to investigate — the developer may have dismissed a real vulnerability as a false positive. In your audit reports, call out unexplained suppressions explicitly.</p>
</div>

<h2>Combining Slither with Other Tools</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Tool</th><th>Type</th><th>Best For</th><th>Limitation</th></tr>
  </thead>
  <tbody>
    <tr><td>Slither</td><td>Static analysis</td><td>Pattern-based bugs, quick triage</td><td>Misses logic bugs, has false positives</td></tr>
    <tr><td>Mythril</td><td>Symbolic execution</td><td>Deep path exploration, integer issues</td><td>Slow, times out on complex contracts</td></tr>
    <tr><td>Foundry Fuzz</td><td>Fuzzing</td><td>Edge cases in arithmetic, state machines</td><td>Needs good invariants defined manually</td></tr>
    <tr><td>Foundry Invariant</td><td>Property testing</td><td>Protocol-level guarantees</td><td>Handler contracts needed, slow</td></tr>
    <tr><td>Semgrep</td><td>Custom rules (regex-style)</td><td>Project-specific patterns, custom checks</td><td>Requires rule writing expertise</td></tr>
    <tr><td>4naly3er</td><td>Report generator</td><td>Gas optimizations, common findings list</td><td>Output needs human triage, many false positives</td></tr>
    <tr><td>Manual Review</td><td>Human analysis</td><td>Business logic, economic attacks, composability</td><td>Slow, expensive, requires expertise</td></tr>
  </tbody>
</table>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Run Slither on a Known Vulnerable Contract</div>
  <div class="example-code"><code><span class="code-comment"># Create a test vulnerable contract</span>
cat &gt; /tmp/VulnerableBank.sol &lt;&lt; 'EOF'
pragma solidity ^0.8.0;
contract VulnerableBank {
    mapping(address => uint256) public balances;
    function deposit() external payable { balances[msg.sender] += msg.value; }
    function withdraw() external {
        uint256 amount = balances[msg.sender];
        require(amount > 0);
        msg.sender.call{value: amount}("");  // reentrancy!
        balances[msg.sender] = 0;
    }
}
EOF

<span class="code-comment"># Run Slither — should detect reentrancy-eth</span>
slither /tmp/VulnerableBank.sol

<span class="code-comment"># Expected output:</span>
<span class="code-comment"># INFO:Detectors:</span>
<span class="code-comment"># Reentrancy in VulnerableBank.withdraw() ...</span>
<span class="code-comment"># Reference: reentrancy-vulnerabilities</span>

<span class="code-comment"># Run on your own project:</span>
cd /your/foundry/project
slither . --exclude-dependencies --filter-paths "test/" --print human-summary</code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Audit Workflow — Slither First, Manual Second</div>
  <p>The most efficient audit workflow: run Slither first to eliminate all the mechanical bugs (unchecked returns, missing zero checks, obvious reentrancy). Document each finding and either confirm it's a real bug or dismiss it with reasoning. Then spend your expensive manual review time on protocol logic, economic invariants, cross-contract interactions, and access control correctness — areas where tools systematically fail. This gives you the best bugs-per-hour ratio.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Slither is a static analysis tool — it finds bugs by pattern matching against source code without executing it. Install with <code>pip3 install slither-analyzer</code> and run with <code>slither .</code> in your project root.</li>
  <li>Findings are organized by impact (High/Medium/Low/Info) and confidence (High/Medium/Low). Prioritize High Impact + High Confidence findings first in triage.</li>
  <li>Critical detectors include <code>reentrancy-eth</code>, <code>unprotected-upgrade</code>, <code>controlled-delegatecall</code>, <code>arbitrary-send-eth</code>, and <code>suicidal</code> — these catch entire categories of high-severity vulnerabilities automatically.</li>
  <li>Suppress false positives with <code>// slither-disable-next-line detector-name</code> and always document why the suppression is justified.</li>
  <li>Integrate Slither into CI with <code>crytic/slither-action</code> to catch regressions before they reach deployment.</li>
  <li>Slither misses business logic bugs, oracle manipulation, economic attack vectors, and cross-contract state dependencies — always follow static analysis with thorough manual review focused on these areas.</li>
</ul>

<div class="resources">
  <a href="https://github.com/crytic/slither" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Repository</div>
      <div class="resource-title">Slither — Trail of Bits Official Repository</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/slither/wiki/Detector-Documentation" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Slither — Complete Detector Documentation</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/slither-action" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Slither Action — GitHub CI Integration</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://mythril-classic.readthedocs.io/en/master/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Mythril — Symbolic Execution for Deeper Analysis</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/a16z/helios" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Semgrep Solidity Rules — Custom Pattern Matching</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>

