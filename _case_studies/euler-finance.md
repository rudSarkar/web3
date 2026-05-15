---
layout: case_study
title: "Euler Finance Exploit"
date: "March 2023"
amount: "$197,000,000"
vuln_type: "Flawed Health Check in Donate/Mint Logic"
summary: "A missing health check in the mint() function allowed an attacker to create leveraged positions and exploit accounting inconsistencies to drain $197M — most of which was later returned."
order: 3
---

<h2>Background</h2>
<p>Euler Finance was a permissionless lending protocol on Ethereum that allowed users to lend and borrow various tokens with leveraged positions. It was audited multiple times and considered secure. The exploit came from a subtle interaction between two features: <code>mint()</code> and <code>donateToReserves()</code>.</p>
<h2>The Vulnerability</h2>
<p>The <code>mint()</code> function allowed creating synthetic leveraged positions — it created both collateral tokens (eTokens) and debt tokens (dTokens) simultaneously. The critical bug: <strong>no health check after minting</strong>. A healthy position check would have prevented undercollateralized positions from being created.</p>
<div class="example">
  <div class="example-header">&#x1F6A8; Key Vulnerable Concept</div>
  <div class="example-code"><code><span class="code-comment">// mint() created leveraged positions without a health check</span>
<span class="code-keyword">function</span> <span class="code-function">mint</span>(uint subAccountId, uint amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// Creates eToken (collateral) AND dToken (debt) simultaneously</span>
    eToken.mint(amount);
    dToken.mint(amount);
    
    <span class="code-comment">// BUG: No health check here!</span>
    <span class="code-comment">// A healthy position check would have prevented the attack</span>
    <span class="code-comment">// checkLiquidity(msg.sender); &lt;-- this line was missing</span>
}</code></div>
</div>
<h2>The Attack — Simplified</h2>
<ol>
  <li>Flash loan 30M DAI from Aave</li>
  <li>Deposit 20M DAI into Euler as collateral (receive eDAI)</li>
  <li>Call <code>mint()</code> to create 200M eDAI + 200M dDAI debt (10x leverage, no health check)</li>
  <li>Call <code>donateToReserves(100M eDAI)</code> — this reduces attacker's collateral dramatically</li>
  <li>Position is now massively undercollateralized and liquidatable</li>
  <li>Self-liquidate: claim the donated collateral as a liquidation "bonus" at a steep discount</li>
  <li>Repay flash loan, keep the profit from the accounting discrepancy</li>
  <li>Repeat with different assets. Total drained: ~$197M across DAI, USDC, WBTC, stETH</li>
</ol>
<h2>Impact &amp; Recovery</h2>
<p>This was one of the largest DeFi exploits of 2023. However, through on-chain negotiation and off-chain communication, the attacker returned almost all of the funds within weeks — reportedly motivated by concerns about legal exposure.</p>
<p>Euler Finance has since relaunched with a new codebase.</p>
<h2>Lessons Learned</h2>
<div class="note tip">
  <div class="note-title">&#x1F4A1; Always Check Position Health After State Changes</div>
  <p>Any function that modifies collateral or debt balances must verify that resulting positions are still healthy. This is especially critical for functions that create debt.</p>
</div>
<ul>
  <li><strong>Health checks everywhere</strong>: After every state change involving debt or collateral, verify position health</li>
  <li><strong>Beware of donate-style functions</strong>: Any function that removes collateral should trigger a health check</li>
  <li><strong>Test feature interactions</strong>: Security audits must consider how features combine, not just each feature in isolation</li>
  <li><strong>Fuzz accounting invariants</strong>: Use Foundry's fuzzer to verify that no sequence of operations can break collateralization ratios</li>
</ul>
