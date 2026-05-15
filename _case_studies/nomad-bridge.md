---
layout: case_study
title: "Nomad Bridge Exploit"
date: "August 2022"
amount: "$190,000,000"
vuln_type: "Improper Initialization (trusted root = bytes32(0))"
summary: "A routine upgrade set the trusted root to bytes32(0), making every message hash valid. Hundreds of attackers simply copied the first exploit transaction to drain $190M in hours."
order: 4
---

<h2>Background</h2>
<p>Nomad was a cross-chain messaging bridge that allowed assets to move between Ethereum, Avalanche, Moonbeam, and other chains. Messages from one chain were validated using a Merkle root — a cryptographic commitment to a set of valid messages.</p>
<p>A routine upgrade to the contract introduced a catastrophic initialization bug.</p>
<h2>The Vulnerability</h2>
<p>During the upgrade, the "committed root" — the trusted Merkle root against which messages were validated — was accidentally set to <code>bytes32(0)</code>. The message processing code checked if a message was proven against an acceptable root.</p>
<p>The problem: <code>messages[anyUnknownHash]</code> returns <code>0</code> (the default mapping value in Solidity). And <code>bytes32(0)</code> was now a trusted root. So <strong>every message was valid</strong>.</p>
<div class="example">
  <div class="example-header">&#x1F6A8; Vulnerable Message Processor</div>
  <div class="example-code"><code><span class="code-keyword">function</span> <span class="code-function">process</span>(bytes memory _message) <span class="code-keyword">public returns</span> (bool) {
    bytes32 _messageHash = _message.keccak();
    
    <span class="code-comment">// messages[unknown hash] returns 0 by default in Solidity</span>
    <span class="code-comment">// acceptableRoot(0) returns true because 0x000... was set as trusted!</span>
    <span class="code-keyword">require</span>(
        acceptableRoot(messages[_messageHash]),
        <span class="code-string">"!proven"</span>
    );
    
    <span class="code-comment">// Attacker just needed to craft a message claiming to bridge tokens</span>
    <span class="code-comment">// Any message hash would pass the require above</span>
    _process(_message);
}</code></div>
</div>
<h2>What Happened</h2>
<ol>
  <li>One attacker noticed the vulnerability and crafted a transaction claiming to bridge $100M USDC to themselves</li>
  <li>The transaction succeeded because the zero-root made any message valid</li>
  <li>Other observers on Etherscan and the mempool noticed the transaction</li>
  <li>They simply copied it, changing only their own recipient address — no hacking skill required</li>
  <li>Within hours, hundreds of "copycats" drained the remaining $90M</li>
  <li>It became the most "democratic" exploit in DeFi history — literally anyone could participate</li>
</ol>
<h2>Impact</h2>
<p>$190M drained in hours. The bridge was completely emptied. Unlike Euler Finance, the Nomad exploit funds were largely not returned. The protocol shut down and has not relaunched.</p>
<h2>Lessons Learned</h2>
<div class="note important">
  <div class="note-title">&#x26A0;&#xFE0F; Never Trust Default Values</div>
  <p>The zero value (<code>0</code>, <code>false</code>, <code>address(0)</code>, <code>bytes32(0)</code>) is the default in Solidity. Using defaults as "trusted" or "valid" states is a critical anti-pattern.</p>
</div>
<ul>
  <li><strong>Verify initialization values</strong>: After every upgrade, verify that critical security parameters are set correctly — not just set</li>
  <li><strong>Never use zero as a trusted value</strong>: Default Solidity values (0, false, 0x0) should never be treated as valid or trusted</li>
  <li><strong>Add post-upgrade invariant checks</strong>: Write automated tests that assert critical security invariants after each upgrade</li>
  <li><strong>Timelocks on upgrades</strong>: A timelock would have given the community time to spot the misconfiguration before funds were at risk</li>
  <li><strong>Monitor your contracts</strong>: Real-time monitoring would have caught the first exploit transaction and allowed emergency pausing</li>
</ul>
