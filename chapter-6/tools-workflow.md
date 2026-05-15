---
layout: lesson
title: "Tools Workflow: Slither + Foundry + Echidna"
lesson_id: "l6-5"
lesson_slug: "tools-workflow"
chapter_id: 6
lesson_order: 5
level: advanced
time: "45 min"
---

<p>A professional auditor's toolbox is carefully chosen and deeply practiced. Using the right tool for the right phase of an audit multiplies your output dramatically — but using tools randomly, without a workflow, wastes time and creates false confidence. This lesson presents the complete four-phase tooling workflow used by top competitive auditors, with specific commands, configurations, and time allocations for a 7-day contest audit.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Tool Philosophy</div>
  <p>Automated tools find the bugs that can be found automatically. These are almost never the highest-value findings in a competitive audit — those require human understanding of protocol logic. Use tools to clear the "known pattern" backlog quickly so your manual review time focuses on the logic bugs that tools cannot find. Tools should take ~30% of your time; human review should take ~50%; PoC writing should take ~20%.</p>
</div>

<h2>Phase 1: First Pass with Slither</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Slither Installation and Setup</div>
  <div class="example-code"><code>
<span class="code-comment"># Install Slither and its dependencies</span>
<span class="code-comment">$ pip3 install slither-analyzer</span>
<span class="code-comment">$ pip3 install crytic-compile</span>

<span class="code-comment"># For Foundry-based repos (most common)</span>
<span class="code-comment">$ cd target-repo && forge build</span>
<span class="code-comment">$ slither . --foundry-compile-all</span>

<span class="code-comment"># For Hardhat repos</span>
<span class="code-comment">$ npm install && npx hardhat compile</span>
<span class="code-comment">$ slither .</span>

<span class="code-comment"># Step 1: Architecture overview BEFORE looking for bugs</span>
<span class="code-comment">$ slither . --print human-summary</span>
<span class="code-comment"># Output: List of all contracts, functions, variables</span>
<span class="code-comment"># Shows: which functions modify state, which are view</span>

<span class="code-comment"># Step 2: Call graph — who calls what</span>
<span class="code-comment">$ slither . --print call-graph</span>
<span class="code-comment">$ dot -Tpng call-graph.dot -o call-graph.png</span>

<span class="code-comment"># Step 3: Inheritance diagram — understand contract hierarchy</span>
<span class="code-comment">$ slither . --print inheritance-graph</span>

<span class="code-comment"># Step 4: Full detector run, save output</span>
<span class="code-comment">$ slither . --json slither-output.json 2>&1 | tee slither-report.txt</span>

<span class="code-comment"># Step 5: Filter to High/Medium only to reduce noise</span>
<span class="code-comment">$ slither . --exclude-low --exclude-informational --exclude-optimization</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Reading Slither Output: True vs False Positives</div>
  <div class="example-code"><code>
<span class="code-comment">// Slither will report many findings. Not all are valid.</span>
<span class="code-comment">// High true-positive rate detectors (always investigate):</span>
<span class="code-comment">// - reentrancy-eth, reentrancy-no-eth</span>
<span class="code-comment">// - unchecked-transfer (SafeERC20 not used)</span>
<span class="code-comment">// - arbitrary-send-eth</span>
<span class="code-comment">// - controlled-delegatecall</span>
<span class="code-comment">// - suicidal (selfdestruct by anyone)</span>
<span class="code-comment">// - uninitialized-state-variable</span>

<span class="code-comment">// Common false positives (investigate but often not valid):</span>
<span class="code-comment">// - reentrancy-benign: flags nonReentrant functions incorrectly sometimes</span>
<span class="code-comment">// - divide-before-multiply: flags correct precision scaling</span>
<span class="code-comment">// - tautology: flags intentional defensive checks</span>

<span class="code-comment">// Mark false positives with Slither's ignore comments:</span>
<span class="code-comment">// // slither-disable-next-line divide-before-multiply</span>
<span class="code-keyword">uint256</span> result = (a / PRECISION) * b; <span class="code-comment">// intentional scaling</span>
  </code></div>
</div>

<h2>Phase 2: Manual Review with Foundry</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Setting Up a Fork Test Environment</div>
  <div class="example-code"><code>
<span class="code-comment">// foundry.toml — fork configuration</span>
[profile.default]
src = <span class="code-string">"src"</span>
out = <span class="code-string">"out"</span>
libs = [<span class="code-string">"lib"</span>]

[rpc_endpoints]
mainnet = <span class="code-string">"${ETH_RPC_URL}"</span>      <span class="code-comment">// Alchemy or Infura</span>
arbitrum = <span class="code-string">"${ARB_RPC_URL}"</span>
polygon = <span class="code-string">"${POLYGON_RPC_URL}"</span>

[etherscan]
mainnet = { key = <span class="code-string">"${ETHERSCAN_KEY}"</span> }

<span class="code-comment">// Fork test template for investigating a suspicious function</span>
<span class="code-keyword">contract</span> <span class="code-function">InvestigationTest</span> <span class="code-keyword">is</span> Test {
    IProtocol target;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Fork mainnet at a recent block</span>
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>);

        <span class="code-comment">// Point to deployed protocol</span>
        target = IProtocol(<span class="code-number">0x1234...</span>);

        <span class="code-comment">// Label addresses for readable traces</span>
        vm.<span class="code-function">label</span>(<span class="code-keyword">address</span>(target), <span class="code-string">"TargetProtocol"</span>);
        vm.<span class="code-function">label</span>(<span class="code-number">0xA0b8...</span>, <span class="code-string">"USDC"</span>);
    }

    <span class="code-comment">// Run with: forge test --match-test testInvestigate -vvvv</span>
    <span class="code-comment">// -vvvv shows full call traces including reverts</span>
}
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Key Foundry Cheatcodes for Exploit Development</div>
  <div class="example-code"><code>
<span class="code-comment">// vm.prank(address) — next call comes from this address</span>
vm.<span class="code-function">prank</span>(attacker);
vault.<span class="code-function">withdraw</span>(<span class="code-number">1000e18</span>); <span class="code-comment">// executes as attacker</span>

<span class="code-comment">// vm.startPrank(address) / vm.stopPrank() — multiple calls as same address</span>
vm.<span class="code-function">startPrank</span>(attacker);
token.<span class="code-function">approve</span>(<span class="code-keyword">address</span>(vault), <span class="code-keyword">type</span>(<span class="code-keyword">uint256</span>).<span class="code-function">max</span>);
vault.<span class="code-function">deposit</span>(<span class="code-number">1000e18</span>);
vm.<span class="code-function">stopPrank</span>();

<span class="code-comment">// vm.deal(address, amount) — set ETH balance</span>
vm.<span class="code-function">deal</span>(attacker, <span class="code-number">100</span> ether);

<span class="code-comment">// deal(token, address, amount) — set ERC20 balance</span>
<span class="code-function">deal</span>(<span class="code-keyword">address</span>(USDC), attacker, <span class="code-number">1_000_000e6</span>); <span class="code-comment">// 1M USDC</span>

<span class="code-comment">// vm.warp(timestamp) — set block.timestamp</span>
vm.<span class="code-function">warp</span>(block.timestamp + <span class="code-number">7</span> days); <span class="code-comment">// skip 7 days</span>

<span class="code-comment">// vm.roll(blockNumber) — set block.number</span>
vm.<span class="code-function">roll</span>(block.number + <span class="code-number">100</span>); <span class="code-comment">// advance 100 blocks</span>

<span class="code-comment">// vm.expectRevert() — assert next call reverts with specific message</span>
vm.<span class="code-function">expectRevert</span>(<span class="code-string">"Insufficient balance"</span>);
vault.<span class="code-function">withdraw</span>(<span class="code-number">1000e18</span>);

<span class="code-comment">// vm.expectEmit() — assert next call emits specific event</span>
vm.<span class="code-function">expectEmit</span>(<span class="code-keyword">true</span>, <span class="code-keyword">true</span>, <span class="code-keyword">false</span>, <span class="code-keyword">true</span>);
<span class="code-keyword">emit</span> <span class="code-function">Withdrawn</span>(attacker, <span class="code-number">1000e18</span>);
vault.<span class="code-function">withdraw</span>(<span class="code-number">1000e18</span>);

<span class="code-comment">// vm.load / vm.store — direct storage manipulation for testing</span>
<span class="code-comment">// Read slot 0 of a contract</span>
<span class="code-keyword">bytes32</span> slot0 = vm.<span class="code-function">load</span>(<span class="code-keyword">address</span>(vault), <span class="code-keyword">bytes32</span>(<span class="code-keyword">uint256</span>(<span class="code-number">0</span>)));
<span class="code-comment">// Override: set the owner slot directly</span>
vm.<span class="code-function">store</span>(<span class="code-keyword">address</span>(vault), ownerSlot, <span class="code-keyword">bytes32</span>(<span class="code-keyword">uint256</span>(<span class="code-keyword">uint160</span>(attacker))));
  </code></div>
</div>

<h2>Phase 3: Fuzzing with Echidna and Foundry Invariant Tests</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Foundry Invariant Testing</div>
  <div class="example-code"><code>
<span class="code-comment">// Foundry invariant test — runs random sequences of function calls</span>
<span class="code-comment">// and checks that your invariant holds after every call</span>

<span class="code-keyword">contract</span> <span class="code-function">VaultInvariantTest</span> <span class="code-keyword">is</span> Test {
    Vault vault;
    Handler handler;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        vault = <span class="code-keyword">new</span> <span class="code-function">Vault</span>();
        handler = <span class="code-keyword">new</span> <span class="code-function">Handler</span>(vault);
        <span class="code-comment">// Only fuzz calls to the handler — handler calls vault</span>
        <span class="code-function">targetContract</span>(<span class="code-keyword">address</span>(handler));
    }

    <span class="code-comment">// Invariant: total assets always >= total shares (no share inflation)</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_totalAssets_geq_totalShares</span>() <span class="code-keyword">public</span> {
        <span class="code-function">assertGe</span>(
            vault.<span class="code-function">totalAssets</span>(),
            vault.<span class="code-function">totalSupply</span>(),
            <span class="code-string">"Invariant violated: totalAssets < totalSupply"</span>
        );
    }

    <span class="code-comment">// Invariant: no user can withdraw more than they deposited (ignoring yield)</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_noTheft</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < handler.actorCount(); i++) {
            <span class="code-keyword">address</span> actor = handler.<span class="code-function">actors</span>(i);
            <span class="code-function">assertLe</span>(
                handler.<span class="code-function">withdrawnByActor</span>(actor),
                handler.<span class="code-function">depositedByActor</span>(actor) + vault.<span class="code-function">earned</span>(actor),
                <span class="code-string">"Actor withdrew more than deposited + earned"</span>
            );
        }
    }
}
<span class="code-comment">// Run: forge test --match-contract VaultInvariantTest</span>
<span class="code-comment">// Configure: [invariant] in foundry.toml</span>
<span class="code-comment">// runs = 1000 (number of random sequences)</span>
<span class="code-comment">// depth = 100 (max calls per sequence)</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Echidna: Property-Based Fuzzing</div>
  <div class="example-code"><code>
<span class="code-comment">// echidna-test.sol — Echidna property file</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.19</span>;

<span class="code-keyword">import</span> <span class="code-string">"./Vault.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">EchidnaVaultTest</span> {
    Vault vault;
    <span class="code-keyword">address</span>[] actors;

    <span class="code-keyword">constructor</span>() {
        vault = <span class="code-keyword">new</span> <span class="code-function">Vault</span>();
        actors.push(<span class="code-keyword">address</span>(<span class="code-number">0x1</span>));
        actors.push(<span class="code-keyword">address</span>(<span class="code-number">0x2</span>));
    }

    <span class="code-comment">// Echidna tests all functions named echidna_* as invariants</span>
    <span class="code-comment">// Returns true if invariant holds, false if violated</span>
    <span class="code-keyword">function</span> <span class="code-function">echidna_balance_never_negative</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-keyword">return</span> <span class="code-keyword">address</span>(vault).balance >= <span class="code-number">0</span>; <span class="code-comment">// Always true for uint</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">echidna_totalShares_matches_sum</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-keyword">uint256</span> sum = <span class="code-number">0</span>;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < actors.length; i++) {
            sum += vault.<span class="code-function">balanceOf</span>(actors[i]);
        }
        <span class="code-keyword">return</span> sum == vault.<span class="code-function">totalSupply</span>();
    }
}
<span class="code-comment">// Run: echidna . --contract EchidnaVaultTest --config echidna.yaml</span>

<span class="code-comment">// echidna.yaml</span>
<span class="code-comment">// testLimit: 50000</span>
<span class="code-comment">// seqLen: 100</span>
<span class="code-comment">// coverage: true</span>
  </code></div>
</div>

<h2>Supporting Tools Reference</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Tool</th><th>Purpose</th><th>When to Use</th><th>Install Command</th></tr>
  </thead>
  <tbody>
    <tr><td>Slither</td><td>Static analysis, pattern detection</td><td>Phase 1 — every audit</td><td>pip3 install slither-analyzer</td></tr>
    <tr><td>Foundry</td><td>Testing, fork tests, PoC writing</td><td>Phase 2 — every audit</td><td>curl -L foundry.paradigm.xyz | bash</td></tr>
    <tr><td>Echidna</td><td>Property-based fuzzing</td><td>Phase 3 — complex state machines</td><td>github.com/crytic/echidna releases</td></tr>
    <tr><td>4naly3er</td><td>Automated report generation</td><td>Phase 1 — quick first-pass report</td><td>npx 4naly3er src/</td></tr>
    <tr><td>aderyn</td><td>Rust-based static analysis</td><td>Phase 1 — run alongside Slither</td><td>cargo install aderyn</td></tr>
    <tr><td>Tenderly</td><td>Transaction simulation, debugging</td><td>Reproducing mainnet transactions</td><td>tenderly.co (web-based)</td></tr>
    <tr><td>Semgrep</td><td>Custom pattern matching</td><td>Checking a specific pattern across large codebase</td><td>pip3 install semgrep</td></tr>
    <tr><td>Halmos</td><td>Symbolic execution</td><td>Phase 4 — proving properties exhaustively</td><td>pip3 install halmos</td></tr>
  </tbody>
</table>

<h2>Full 7-Day Audit Workflow</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Time Allocation for a 7-Day Contest</div>
  <div class="example-code"><code>
<span class="code-comment">// Day 1: Context and architecture (8 hours)</span>
<span class="code-comment">// Hours 1-2: Read README, docs, prior audits</span>
<span class="code-comment">// Hours 3-4: Run Slither printers (human-summary, call-graph, inheritance)</span>
<span class="code-comment">// Hours 5-6: Read test suite, note coverage gaps</span>
<span class="code-comment">// Hours 7-8: List all entry points, trace asset flows, draft threat model</span>

<span class="code-comment">// Day 2: Automated analysis (6 hours)</span>
<span class="code-comment">// Hours 1-2: Full Slither detector run, triage findings</span>
<span class="code-comment">// Hours 3-4: 4naly3er and aderyn, note non-overlapping findings</span>
<span class="code-comment">// Hours 5-6: Run existing test suite, check for failures</span>

<span class="code-comment">// Day 3-4: Deep manual review (16 hours)</span>
<span class="code-comment">// Focus on: high-value functions, coverage gaps, suspicious Slither flags</span>
<span class="code-comment">// Use: threat model to guide priorities</span>
<span class="code-comment">// Document: every suspicious finding in notes</span>

<span class="code-comment">// Day 5-6: PoC development and fuzzing (14 hours)</span>
<span class="code-comment">// Hours 1-4: Write invariant fuzz tests for core protocol properties</span>
<span class="code-comment">// Hours 5-10: Write PoC tests for each lead from manual review</span>
<span class="code-comment">// Hours 11-14: Investigate any invariant violations found by fuzzing</span>

<span class="code-comment">// Day 7: Report writing and finalization (8 hours)</span>
<span class="code-comment">// Hours 1-4: Write all finding reports (Title through Mitigation)</span>
<span class="code-comment">// Hours 5-6: Review all findings — are severities correct?</span>
<span class="code-comment">// Hours 7-8: Final checklist pass, submit</span>

<span class="code-comment">// Time allocation summary:</span>
<span class="code-comment">// Tools/automation: ~30% (17 hours)</span>
<span class="code-comment">// Manual review:    ~50% (27 hours)</span>
<span class="code-comment">// PoC + reports:    ~20% (11 hours)</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Maximizing Findings in Competitive Audits</div>
  <p>In a competitive audit, spending 6 days on one potential Critical is less valuable than finding 3 Highs and 5 Mediums. Build a triage habit: spend no more than 2 hours investigating any single lead before deciding to either escalate it (write the PoC now) or flag it for later and move on. The lowest-hanging fruit is often found by methodically checking the same pattern across all functions, not by going deep on one function early.</p>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It: Your Personal Audit Script</div>
  <div class="example-code"><code>
<span class="code-comment">#!/bin/bash</span>
<span class="code-comment"># audit-init.sh — run at start of every new audit</span>

REPO_PATH=$<span class="code-number">1</span>
<span class="code-function">cd</span> $REPO_PATH

<span class="code-comment">## 1. Build the project</span>
forge build <span class="code-number">2</span>&>1 | tail -<span class="code-number">5</span>

<span class="code-comment">## 2. Run existing tests</span>
forge test --summary <span class="code-number">2</span>&>1 | tail -<span class="code-number">10</span>

<span class="code-comment">## 3. Coverage report</span>
forge coverage --report summary <span class="code-number">2</span>&>1 | grep -E <span class="code-string">"sol|%"</span>

<span class="code-comment">## 4. Slither — architecture first</span>
slither . --print human-summary <span class="code-number">2</span>&>1 | tee slither-summary.txt

<span class="code-comment">## 5. Slither — full detector run</span>
slither . --exclude-low --exclude-informational --json slither.json <span class="code-number">2</span>&>1 | tee slither-findings.txt

<span class="code-comment">## 6. Count external functions (entry points)</span>
grep -r <span class="code-string">"function.*external"</span> src/ | grep -v <span class="code-string">"view\|pure"</span> | wc -l

<span class="code-comment">## 7. Open everything for review</span>
echo <span class="code-string">"Setup complete. External function count above. Start with slither-findings.txt"</span>
  </code></div>
</div>

<h2>Tenderly: Transaction Simulation for Live Protocols</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Using Tenderly to Debug and Prove Exploits</div>
  <div class="example-code"><code>
<span class="code-comment">// Tenderly lets you simulate transactions against mainnet state</span>
<span class="code-comment">// Essential for: reproducing past exploits, testing fixes on live contracts</span>

<span class="code-comment">// Use case 1: Replay a mainnet transaction to understand it</span>
<span class="code-comment">// Go to Tenderly.co → Transaction Simulator</span>
<span class="code-comment">// Paste the exploit transaction hash</span>
<span class="code-comment">// Tenderly shows: full call trace, state changes, emitted events</span>
<span class="code-comment">// Much more readable than raw Etherscan trace</span>

<span class="code-comment">// Use case 2: Test your exploit PoC on mainnet before writing the Foundry test</span>
<span class="code-comment">// Fork mainnet at latest block</span>
<span class="code-comment">// Deploy your attacker contract in simulation</span>
<span class="code-comment">// Execute the attack — see if it works and what the exact outcome is</span>
<span class="code-comment">// Use the output to write the Foundry test accurately</span>

<span class="code-comment">// Use case 3: Verify a protocol fix works</span>
<span class="code-comment">// Simulate applying the patch to the live contract</span>
<span class="code-comment">// Re-run the exploit — does it now revert?</span>

<span class="code-comment">// Tenderly CLI (for automation):</span>
<span class="code-comment">$ npm install -g @tenderly/cli</span>
<span class="code-comment">$ tenderly login</span>
<span class="code-comment">$ tenderly simulate tx 0xabc... --network mainnet</span>

<span class="code-comment">// Foundry's built-in debug output (alternative to Tenderly):</span>
<span class="code-comment">$ forge test --match-test testExploit -vvvv 2>&1 | head -200</span>
<span class="code-comment">// -vvvv shows: call depth, function calls, storage reads/writes</span>
<span class="code-comment">// This is usually sufficient for PoC development without Tenderly</span>
  </code></div>
</div>

<h2>Semgrep: Custom Pattern Detection</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Writing a Custom Semgrep Rule</div>
  <div class="example-code"><code>
<span class="code-comment"># Custom Semgrep rule: detect missing Chainlink staleness check</span>
<span class="code-comment"># File: rules/chainlink-staleness.yml</span>

rules:
  - id: missing-chainlink-staleness-check
    patterns:
      - pattern: |
          (, $PRICE, , , ) = $FEED.latestRoundData();
          ...
          return $PRICE;
      - pattern-not: |
          (, $PRICE, , $UPDATED_AT, ) = $FEED.latestRoundData();
          require(block.timestamp - $UPDATED_AT <= $THRESHOLD);
    message: >
      Chainlink latestRoundData() result used without staleness check.
      Price data could be hours old.
    severity: WARNING
    languages: [solidity]

<span class="code-comment"># Run against target codebase:</span>
<span class="code-comment">$ semgrep --config rules/chainlink-staleness.yml src/</span>

<span class="code-comment">// More useful custom rules to write:</span>
<span class="code-comment">// - ecrecover without address(0) check</span>
<span class="code-comment">// - transfer() without return value check (non-SafeERC20 usage)</span>
<span class="code-comment">// - block.timestamp used for randomness</span>
<span class="code-comment">// - delegatecall to user-controlled address</span>
<span class="code-comment">// - tx.origin authentication</span>
  </code></div>
</div>

<h2>Building Your Personal Toolkit</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Script / Template</th><th>Purpose</th><th>Time to Build</th></tr>
  </thead>
  <tbody>
    <tr><td>audit-init.sh</td><td>One command to clone, build, run Slither, generate coverage — run at start of every audit</td><td>30 minutes</td></tr>
    <tr><td>finding-template.md</td><td>Pre-filled report template with all 7 sections — never start from blank</td><td>15 minutes</td></tr>
    <tr><td>InvariantTest.t.sol template</td><td>Handler + invariant test skeleton for common protocol types</td><td>1-2 hours</td></tr>
    <tr><td>ForkTest.t.sol template</td><td>Pre-configured fork test with labeling and common deal() calls</td><td>30 minutes</td></tr>
    <tr><td>personal-checklist.md</td><td>Your accumulated checklist from all audits — add one item per missed finding</td><td>Ongoing</td></tr>
    <tr><td>Custom Slither detectors</td><td>Protocol-pattern-specific detectors you write after finding recurring issues</td><td>2-4 hours each</td></tr>
    <tr><td>Custom Semgrep rules</td><td>YAML rules for patterns you check manually but could automate</td><td>30 min each</td></tr>
  </tbody>
</table>

<h2>Triage Workflow: From Raw Tool Output to Investigation Leads</html2>

<p>Raw tool output is not actionable — it requires triage to separate genuine findings from false positives and low-priority noise. A structured triage workflow prevents the common mistake of spending hours investigating a Slither false positive while missing a critical logic bug.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Structured Tool Output Triage</div>
  <div class="example-code"><code>
<span class="code-comment">// Step 1: Categorize each finding as Investigate / Likely FP / Known Issue</span>
<span class="code-comment">$ slither . 2&gt;&amp;1 | tee slither-raw.txt</span>
<span class="code-comment">$ wc -l slither-raw.txt  # How big is the output?</span>

<span class="code-comment">// Step 2: Sort by severity — focus on High before Medium before Low</span>
<span class="code-comment">$ slither . --json slither-output.json 2&gt;/dev/null</span>
<span class="code-comment">$ cat slither-output.json | jq '.results.detectors[] | select(.impact=="High") | .check'</span>

<span class="code-comment">// Step 3: False positive quick-filter — these are usually FP</span>
<span class="code-comment">// - "reentrancy-no-eth" on pure accounting functions (no ETH transfer)</span>
<span class="code-comment">// - "arbitrary-send-eth" on functions with access control</span>
<span class="code-comment">// - "controlled-array-length" on functions that only the owner can call</span>
<span class="code-comment">// - "tx-origin" on functions that correctly check msg.sender first</span>

<span class="code-comment">// Step 4: Genuine Slither findings worth investigating (not FP)</span>
<span class="code-comment">// - "reentrancy-eth" on public functions that send ETH</span>
<span class="code-comment">// - "uninitialized-local" — can indicate missing initialization bug</span>
<span class="code-comment">// - "incorrect-equality" — dangerous strict equality check (block.number ==, balance ==)</span>
<span class="code-comment">// - "suicidal" — delegatecall + selfdestruct combination</span>
<span class="code-comment">// - "unchecked-lowlevel" — .call() without checking return value</span>

<span class="code-comment">// Step 5: Cross-reference with 4naly3er output</span>
<span class="code-comment">// 4naly3er often finds different patterns than Slither</span>
<span class="code-comment">// Findings in BOTH tools = high confidence it is real, investigate first</span>
<span class="code-comment">// Findings in only one tool = still investigate, but check the other first</span>

<span class="code-comment">// Step 6: Build investigation queue</span>
<span class="code-comment">// Format: [tool] [finding] [file:line] [triage status]</span>
<span class="code-comment">// [slither] reentrancy-eth  Vault.sol:145  INVESTIGATE</span>
<span class="code-comment">// [4naly3er] missing-events  Protocol.sol:89  LOW PRIORITY</span>
<span class="code-comment">// [slither] arbitrary-send-eth  Owner.sol:45  LIKELY FP (onlyOwner)</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; When Tools Contradict Your Analysis</div>
  <p>Sometimes Slither flags code that you have manually verified as safe. Do not simply mark it as a false positive — understand WHY Slither flags it. Slither uses pattern matching and may be overly conservative. But occasionally, Slither's pattern matching reveals a subtlety you missed in manual review. When in doubt: write a test that exercises the flagged code path and confirm safety programmatically. "I looked at it and it seems fine" is not a valid reason to dismiss a tool finding — "I wrote a test that proves it cannot be exploited" is.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Tools should consume 30% of audit time — not 80% and not 0%. They clear the known-pattern backlog so human time focuses on logic bugs.</li>
  <li>Slither's printers (human-summary, call-graph, inheritance) provide architectural understanding faster than reading code — always run these first.</li>
  <li>Foundry's cheatcodes (vm.prank, vm.deal, vm.warp, vm.store) give you surgical control for reproducing and proving vulnerabilities in fork tests.</li>
  <li>Invariant fuzzing with Foundry or Echidna systematically finds property violations that manual review misses — write invariants before you start manual review.</li>
  <li>Tenderly's transaction simulation lets you reproduce mainnet exploits and test fixes without deploying contracts — use it when Foundry traces are insufficient.</li>
  <li>Custom Semgrep rules automate recurring manual checks — each rule you write saves hours across future audits.</li>
  <li>The 7-day time allocation (30% tools, 50% manual, 20% PoC+reports) is a starting point — adjust based on codebase size and complexity.</li>
  <li>Build a personal audit starter script that runs your standard tool suite automatically on any new codebase — consistency beats heroics.</li>
</ul>

<div class="resources">
  <a href="https://github.com/crytic/slither/wiki/Usage" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Slither Usage Wiki — Full Command Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/cheatcodes/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Foundry Cheatcodes Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/echidna/wiki/Config" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Echidna Configuration Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.tenderly.co/debugger" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Tenderly Debugger — Transaction Simulation</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
