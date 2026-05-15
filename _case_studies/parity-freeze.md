---
layout: case_study
title: "Parity Multi-Sig Wallet Freeze"
date: "November 2017"
amount: "$150,000,000 frozen"
vuln_type: "Uninitialized Library + Accidental Self-Destruct"
summary: "An uninitialized library contract was claimed by a user who then accidentally destroyed it, permanently freezing 513,000 ETH held by ~587 wallets."
order: 2
---

<h2>Background</h2>
<p>Parity Technologies built a popular multi-signature wallet for Ethereum. Their architecture used a <strong>delegatecall pattern</strong>: a shared library contract held all the logic, and individual wallet contracts delegatecall'd into it to execute. This was elegant — one codebase, many wallets.</p>
<p>The library contract was deployed on-chain but never properly initialized.</p>
<h2>The Vulnerability</h2>
<p>The library had an <code>initWallet()</code> function that anyone could call — there was no check that it had already been initialized. This function set the contract's owner list. Since it was never called during deployment, it was open for anyone to claim.</p>
<div class="example">
  <div class="example-header">&#x1F6A8; Vulnerable Library Code</div>
  <div class="example-code"><code><span class="code-comment">// No initialization check — anyone can call this</span>
<span class="code-keyword">function</span> <span class="code-function">initWallet</span>(
    address[] _owners,
    uint _required,
    uint _daylimit
) {
    initDaylimit(_daylimit);
    <span class="code-comment">// Sets owners array — no check if already initialized!</span>
    initMultiowned(_owners, _required);
}

<span class="code-comment">// Only "owner" can call this</span>
<span class="code-keyword">function</span> <span class="code-function">kill</span>(address _to) <span class="code-function">onlyowner</span> {
    <span class="code-keyword">selfdestruct</span>(_to); <span class="code-comment">// Destroys the library forever</span>
}</code></div>
</div>
<h2>The Attack — Step by Step</h2>
<ol>
  <li>A GitHub user noticed the uninitialized library contract</li>
  <li>They called <code>initWallet(["their_address"], 1, 0)</code> — making themselves the sole owner</li>
  <li>Then called <code>kill(their_address)</code> — which executed <code>selfdestruct</code> on the library</li>
  <li>The library contract ceased to exist on-chain</li>
  <li>All ~587 wallet contracts that delegatecall'd into the library now pointed to a non-existent address</li>
  <li>Every transaction to those wallets failed. ~513,000 ETH ($150M) was permanently frozen</li>
</ol>
<p>The user claimed it was accidental. Whether intentional or not, the result was the same: irreversible loss.</p>
<h2>Impact</h2>
<p>Unlike the DAO hack, there was no hard fork to recover these funds. The ETH is still frozen in those wallets to this day. This remains one of the largest permanent losses in Ethereum history from a smart contract bug.</p>
<h2>Lessons Learned</h2>
<div class="note tip">
  <div class="note-title">Key Takeaways</div>
  <p>Always initialize contracts immediately after deployment. Use <code>initializer</code> modifiers (as in OpenZeppelin's Initializable pattern) to prevent double-initialization and unauthorized initialization.</p>
</div>
<ul>
  <li><strong>Initialize immediately</strong>: Call the initialization function in the same deployment transaction</li>
  <li><strong>Guard initialization</strong>: Use a <code>bool initialized</code> flag or OpenZeppelin's <code>Initializable</code></li>
  <li><strong>Think twice about selfdestruct</strong>: Does your contract really need it? The risk often outweighs the benefit</li>
  <li><strong>Audit library contracts</strong>: Shared logic contracts deserve extra scrutiny — one bug affects every dependent contract</li>
</ul>
