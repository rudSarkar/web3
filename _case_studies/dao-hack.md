---
layout: case_study
title: "The DAO Hack"
date: "June 2016"
amount: "$60,000,000"
vuln_type: "Reentrancy Attack"
summary: "The original reentrancy attack — drained 3.6M ETH from a decentralized venture fund holding 15% of all ETH in existence."
order: 1
---

<h2>Background</h2>
<p>The DAO was a decentralized venture fund built on Ethereum. In 2016 it completed one of the largest crowdfunding campaigns in history, raising $150M (at the time). It held roughly 15% of all ETH in existence. The idea: token holders voted on which projects to fund. No company. No executives. Just code.</p>
<h2>The Vulnerability</h2>
<p>The <code>splitDAO()</code> function sent ETH to the caller <strong>before</strong> updating their balance in storage. An attacker's malicious contract could call back into <code>splitDAO()</code> from its fallback function before the balance was zeroed — draining ETH each time.</p>
<div class="example">
  <div class="example-header">&#x1F6A8; Vulnerable Code</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: sends ETH before updating balance</span>
<span class="code-keyword">function</span> <span class="code-function">splitDAO</span>(uint _proposalID, address _newCurator) {
    <span class="code-comment">// ...</span>
    <span class="code-comment">// ETH sent to attacker here — attacker re-enters splitDAO()</span>
    <span class="code-keyword">if</span> (!msg.sender.call.value(
        p.splitData[<span class="code-number">0</span>].balanceInTheDAO * actualBalance /
        p.splitData[<span class="code-number">0</span>].totalSupply
    )()) <span class="code-keyword">throw</span>;
    
    <span class="code-comment">// Balance zeroed AFTER ETH sent — too late!</span>
    p.splitData[<span class="code-number">0</span>].balanceInTheDAO = <span class="code-number">0</span>;
}</code></div>
</div>
<h2>The Attack — Step by Step</h2>
<ol>
  <li>Attacker deposits ETH into The DAO</li>
  <li>Attacker deploys a malicious contract with a fallback function that calls <code>splitDAO()</code> again</li>
  <li>Attacker calls <code>splitDAO()</code> — ETH is sent to the malicious contract</li>
  <li>The malicious contract's fallback fires, calling <code>splitDAO()</code> again before the balance is zeroed</li>
  <li>Each recursive call drains more ETH. The loop continues until the gas limit is hit</li>
  <li>Attacker drains ~3.6M ETH (~$60M at the time)</li>
</ol>
<h2>Impact</h2>
<p>This was the most significant event in Ethereum's history. The community faced an impossible choice: accept the theft and uphold immutability, or fork the blockchain to restore the funds.</p>
<p>The controversial decision to hard-fork led to the split of Ethereum into:</p>
<ul>
  <li><strong>ETH (Ethereum)</strong>: The forked chain where funds were restored</li>
  <li><strong>ETC (Ethereum Classic)</strong>: The original chain preserving immutability</li>
</ul>
<h2>Lessons Learned</h2>
<div class="note tip">
  <div class="note-title">&#x1F6E1;&#xFE0F; The Fix: Checks-Effects-Interactions Pattern</div>
  <p>Always update state (effects) <strong>before</strong> making external calls (interactions). Check preconditions first. This ordering prevents reentrancy by ensuring state is already updated when a re-entrant call occurs.</p>
</div>
<div class="example">
  <div class="example-header">&#x2705; Fixed Pattern</div>
  <div class="example-code"><code><span class="code-keyword">function</span> <span class="code-function">withdraw</span>(uint amount) <span class="code-keyword">public</span> {
    <span class="code-comment">// 1. CHECKS: verify conditions</span>
    <span class="code-keyword">require</span>(balances[msg.sender] &gt;= amount);
    
    <span class="code-comment">// 2. EFFECTS: update state FIRST</span>
    balances[msg.sender] -= amount;
    
    <span class="code-comment">// 3. INTERACTIONS: external call last</span>
    payable(msg.sender).transfer(amount);
}</code></div>
</div>
<p>Additionally: use OpenZeppelin's <code>ReentrancyGuard</code> modifier on sensitive functions as a defense-in-depth measure.</p>
