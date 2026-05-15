---
layout: lesson
title: "Inheritance & Interfaces"
lesson_id: "l2-6"
lesson_slug: "inheritance-interfaces"
chapter_id: 2
lesson_order: 6
level: intermediate
time: "35 min"
---

<p>Inheritance is how Solidity contracts reuse code. OpenZeppelin's entire security library — Ownable, ReentrancyGuard, Pausable, AccessControl — is delivered through inheritance. But inheritance also introduces subtle hazards: storage collisions in proxy upgrades, unimplemented functions deployed by mistake, and constructor logic that doesn't run in upgradeable contracts. This lesson covers the complete inheritance system with full security implications.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Why Inheritance Matters for Security</div>
  <p>When you inherit from a contract, you inherit its state variables, functions, and storage layout. Changing inheritance order in an upgradeable contract shifts every storage slot, potentially corrupting all stored data. The Nomad bridge hack ($190M) and several Compound governance incidents trace back to inheritance-related storage layout issues in proxy deployments.</p>
</div>

<h2>Single and Multiple Inheritance</h2>

<div class="example">
  <div class="example-header">&#x1F9EC; Inheritance Syntax</div>
  <div class="example-code"><code><span class="code-comment">// Single inheritance</span>
<span class="code-keyword">contract</span> <span class="code-function">Animal</span> {
    <span class="code-keyword">string</span> <span class="code-keyword">public</span> name;
    <span class="code-keyword">function</span> <span class="code-function">speak</span>() <span class="code-keyword">external virtual returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) {
        <span class="code-keyword">return</span> <span class="code-string">"..."</span>;
    }
}

<span class="code-keyword">contract</span> <span class="code-function">Dog</span> <span class="code-keyword">is</span> <span class="code-function">Animal</span> {
    <span class="code-keyword">function</span> <span class="code-function">speak</span>() <span class="code-keyword">external override returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) {
        <span class="code-keyword">return</span> <span class="code-string">"Woof"</span>;
    }
}

<span class="code-comment">// Multiple inheritance — order matters (C3 linearization)</span>
<span class="code-keyword">contract</span> <span class="code-function">A</span> { <span class="code-keyword">function</span> <span class="code-function">hello</span>() <span class="code-keyword">public virtual returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) { <span class="code-keyword">return</span> <span class="code-string">"A"</span>; } }
<span class="code-keyword">contract</span> <span class="code-function">B</span> <span class="code-keyword">is</span> <span class="code-function">A</span> { <span class="code-keyword">function</span> <span class="code-function">hello</span>() <span class="code-keyword">public virtual override returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) { <span class="code-keyword">return</span> <span class="code-string">"B"</span>; } }
<span class="code-keyword">contract</span> <span class="code-function">C</span> <span class="code-keyword">is</span> <span class="code-function">A</span> { <span class="code-keyword">function</span> <span class="code-function">hello</span>() <span class="code-keyword">public virtual override returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) { <span class="code-keyword">return</span> <span class="code-string">"C"</span>; } }

<span class="code-comment">// C3 linearization: most derived first in `is` list</span>
<span class="code-keyword">contract</span> <span class="code-function">D</span> <span class="code-keyword">is</span> <span class="code-function">B</span>, <span class="code-function">C</span> {
    <span class="code-keyword">function</span> <span class="code-function">hello</span>() <span class="code-keyword">public override</span>(<span class="code-function">B</span>, <span class="code-function">C</span>) <span class="code-keyword">returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) {
        <span class="code-keyword">return</span> <span class="code-keyword">super</span>.<span class="code-function">hello</span>();  <span class="code-comment">// calls C.hello() — rightmost in linearization</span>
    }
    <span class="code-comment">// MRO for D: D → C → B → A</span>
}</code></div>
</div>

<h2>virtual and override Keywords</h2>

<div class="example">
  <div class="example-header">&#x1F4BB; virtual, override, and super</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">Base</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> fee = <span class="code-number">100</span>;

    <span class="code-comment">// virtual: this function CAN be overridden by children</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFee</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">public view virtual returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> amount * fee / <span class="code-number">10000</span>;
    }
}

<span class="code-keyword">contract</span> <span class="code-function">Child</span> <span class="code-keyword">is</span> <span class="code-function">Base</span> {
    <span class="code-comment">// override: MUST specify if this replaces a virtual function</span>
    <span class="code-keyword">function</span> <span class="code-function">calculateFee</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">public view override returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">// super.calculateFee() calls Base.calculateFee()</span>
        <span class="code-keyword">uint256</span> baseFee = <span class="code-keyword">super</span>.<span class="code-function">calculateFee</span>(amount);
        <span class="code-keyword">return</span> baseFee + <span class="code-number">50</span>;  <span class="code-comment">// adds a flat surcharge</span>
    }
}

<span class="code-comment">// Solidity 0.8 REQUIRES override — without it, the compiler errors</span>
<span class="code-comment">// In Solidity 0.7 and below, shadowing a parent function without</span>
<span class="code-comment">// override was a silent bug — the parent function was replaced without notice</span>

<span class="code-comment">// functions NOT marked virtual CANNOT be overridden:</span>
<span class="code-keyword">function</span> <span class="code-function">lockedFunction</span>() <span class="code-keyword">external</span> {  <span class="code-comment">// no 'virtual' — final</span>
    <span class="code-comment">// Child cannot override this</span>
}</code></div>
</div>

<h2>Abstract Contracts vs Interfaces</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Interface</th><th>Abstract Contract</th></tr>
  </thead>
  <tbody>
    <tr><td>State variables</td><td>Not allowed</td><td>Allowed</td></tr>
    <tr><td>Constructor</td><td>Not allowed</td><td>Allowed</td></tr>
    <tr><td>Implemented functions</td><td>Not allowed (all external)</td><td>Allowed (mix of implemented and abstract)</td></tr>
    <tr><td>Inheritance</td><td>Can inherit interfaces only</td><td>Can inherit contracts and interfaces</td></tr>
    <tr><td>Deployable?</td><td>No</td><td>No (unless all functions implemented)</td></tr>
    <tr><td>Primary use case</td><td>ERC20, ERC721, ERC165 ABI definitions</td><td>Shared logic with extension points</td></tr>
    <tr><td>Modifier access</td><td>Not allowed</td><td>Allowed</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F4CB; Interface vs Abstract Contract Examples</div>
  <div class="example-code"><code><span class="code-comment">// INTERFACE: only declarations, all external</span>
<span class="code-keyword">interface</span> <span class="code-function">IERC20</span> {
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>);
    <span class="code-keyword">function</span> <span class="code-function">balanceOf</span>(<span class="code-keyword">address</span> account) <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>);
    <span class="code-keyword">event</span> <span class="code-function">Transfer</span>(<span class="code-keyword">address indexed</span> from, <span class="code-keyword">address indexed</span> to, <span class="code-keyword">uint256</span> value);
}

<span class="code-comment">// ABSTRACT CONTRACT: can have state, implementation, and abstract functions</span>
<span class="code-keyword">abstract contract</span> <span class="code-function">BaseToken</span> <span class="code-keyword">is</span> <span class="code-function">IERC20</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">internal</span> _balances;  <span class="code-comment">// state variable</span>

    <span class="code-comment">// Implemented function</span>
    <span class="code-keyword">function</span> <span class="code-function">balanceOf</span>(<span class="code-keyword">address</span> a) <span class="code-keyword">external view override returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> _balances[a];
    }

    <span class="code-comment">// Abstract function — child MUST implement</span>
    <span class="code-keyword">function</span> <span class="code-function">_beforeTransfer</span>(<span class="code-keyword">address</span> from, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">internal virtual</span>;
}</code></div>
</div>

<h2>OpenZeppelin Inheritance Patterns</h2>

<div class="example">
  <div class="example-header">&#x1F6E1;&#xFE0F; OpenZeppelin Pattern — Composing Safety Modules</div>
  <div class="example-code"><code><span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/token/ERC20/ERC20.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/access/Ownable.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/security/Pausable.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/security/ReentrancyGuard.sol"</span>;

<span class="code-comment">// Multiple inheritance — order matters for storage layout!</span>
<span class="code-keyword">contract</span> <span class="code-function">MyToken</span> <span class="code-keyword">is</span> <span class="code-function">ERC20</span>, <span class="code-function">Ownable</span>, <span class="code-function">Pausable</span>, <span class="code-function">ReentrancyGuard</span> {

    <span class="code-keyword">constructor</span>() <span class="code-function">ERC20</span>(<span class="code-string">"MyToken"</span>, <span class="code-string">"MTK"</span>) <span class="code-function">Ownable</span>(msg.sender) {
        _mint(msg.sender, <span class="code-number">1_000_000e18</span>);
    }

    <span class="code-comment">// whenNotPaused modifier from Pausable</span>
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount)
        <span class="code-keyword">public override whenNotPaused returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-keyword">return</span> <span class="code-keyword">super</span>.<span class="code-function">transfer</span>(to, amount);
    }

    <span class="code-comment">// onlyOwner modifier from Ownable</span>
    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external onlyOwner</span> { _pause(); }
    <span class="code-keyword">function</span> <span class="code-function">unpause</span>() <span class="code-keyword">external onlyOwner</span> { _unpause(); }
}</code></div>
</div>

<h2>Storage Layout Inheritance — Critical for Proxies</h2>

<p>In an upgradeable proxy pattern, the proxy contract and the implementation contract share the same storage. The storage layout is determined by inheritance order. Adding or reordering inherited contracts in an upgrade breaks all existing data:</p>

<div class="example">
  <div class="example-header">&#x1F4A3; Storage Collision via Wrong Inheritance Order</div>
  <div class="example-code"><code><span class="code-comment">// Version 1 — storage layout:</span>
<span class="code-comment">// slot 0: _status (ReentrancyGuard)</span>
<span class="code-comment">// slot 1: _owner  (Ownable)</span>
<span class="code-comment">// slot 2: _balances (ERC20 mapping)</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenV1</span> <span class="code-keyword">is</span> <span class="code-function">ReentrancyGuard</span>, <span class="code-function">Ownable</span>, <span class="code-function">ERC20</span> { }

<span class="code-comment">// Version 2 — WRONG UPGRADE: changed inheritance order!</span>
<span class="code-comment">// slot 0: _owner  (Ownable) ← was _status before — collision!</span>
<span class="code-comment">// slot 1: _status (ReentrancyGuard) ← was _owner before</span>
<span class="code-comment">// slot 2: _balances (ERC20 mapping) ← OK</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenV2_BROKEN</span> <span class="code-keyword">is</span> <span class="code-function">Ownable</span>, <span class="code-function">ReentrancyGuard</span>, <span class="code-function">ERC20</span> { }
<span class="code-comment">// Result: _owner slot now reads garbage, reentrancy guard reads wrong slot</span>

<span class="code-comment">// Safe practice: use OZ Upgradeable variants + storage gap pattern</span>
<span class="code-comment">// Each upgradeable contract reserves slots with:</span>
<span class="code-comment">// uint256[50] private __gap;  // reserve 50 slots for future variables</span>

<span class="code-comment">// Tool: compare storage layouts before upgrading</span>
<span class="code-comment">// forge inspect TokenV1 storage-layout</span>
<span class="code-comment">// forge inspect TokenV2 storage-layout</span></code></div>
</div>

<h2>Security Implications</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Constructors Don't Run in Proxy Patterns</div>
  <p>When a proxy delegates to an implementation, the implementation's constructor has already run — but it ran against the implementation's own storage, not the proxy's storage. If you inherit from <code>Ownable</code> and set <code>owner</code> in the constructor, the proxy's owner storage slot is never set. Always use initializer functions (not constructors) for upgradeable contracts, and use OZ's <code>Initializable</code> base with <code>initializer</code> modifier to prevent double-initialization.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Accidentally Deploying an Abstract Contract</div>
  <p>If a contract has unimplemented functions (i.e., it should be abstract) but is missing the <code>abstract</code> keyword, Solidity 0.8 will catch this as a compile error. However, in older versions (0.6, 0.7), you could deploy a contract with unimplemented functions — calling those functions would revert unexpectedly at runtime. Always verify all inherited virtual functions are either implemented or the contract is properly marked <code>abstract</code>.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; selfdestruct Inherited from a Parent</div>
  <p>If any contract in your inheritance chain contains a <code>selfdestruct</code> call — even in an internal function — any child contract inherits that capability. An attacker who can call the function containing <code>selfdestruct</code> can permanently destroy the contract and send all its ETH to an arbitrary address. Search for <code>selfdestruct</code> and opcode <code>0xff</code> across all inherited contracts during an audit.</p>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — ERC165 Interface Compliance Check</div>
  <div class="example-code"><code><span class="code-comment">// ERC165 lets contracts declare which interfaces they implement</span>
<span class="code-keyword">interface</span> <span class="code-function">IERC165</span> {
    <span class="code-keyword">function</span> <span class="code-function">supportsInterface</span>(<span class="code-keyword">bytes4</span> interfaceId) <span class="code-keyword">external view returns</span> (<span class="code-keyword">bool</span>);
}

<span class="code-comment">// OZ's ERC721 implements this — you can query on-chain:</span>
<span class="code-keyword">bytes4</span> ERC721_INTERFACE_ID = <span class="code-number">0x80ac58cd</span>;
<span class="code-keyword">bool</span> isNFT = IERC165(tokenAddress).<span class="code-function">supportsInterface</span>(ERC721_INTERFACE_ID);

<span class="code-comment">// Implement in your contract:</span>
<span class="code-keyword">function</span> <span class="code-function">supportsInterface</span>(<span class="code-keyword">bytes4</span> id) <span class="code-keyword">public view virtual override returns</span> (<span class="code-keyword">bool</span>) {
    <span class="code-keyword">return</span> id == type(IERC721).<span class="code-function">interfaceId</span>
        || id == type(IERC165).<span class="code-function">interfaceId</span>
        || <span class="code-keyword">super</span>.<span class="code-function">supportsInterface</span>(id);
}

<span class="code-comment">// Query with cast:</span>
<span class="code-comment">// cast call &lt;nftAddress&gt; "supportsInterface(bytes4)" 0x80ac58cd</span></code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Multiple inheritance is resolved using C3 linearization — the rightmost parent in the <code>is</code> list is the "most derived" and has priority in <code>super</code> calls.</li>
  <li>Functions must be marked <code>virtual</code> to allow overriding, and <code>override</code> is required in Solidity 0.8 when replacing a parent function — preventing silent shadowing bugs.</li>
  <li>Interfaces contain only external function declarations and events; abstract contracts can have state, implemented functions, and abstract functions that children must implement.</li>
  <li>Storage layout is determined by inheritance order — changing that order in a proxy upgrade corrupts all stored data. Use <code>forge inspect storage-layout</code> to compare layouts before deploying upgrades.</li>
  <li>Constructors in inherited contracts do not run in proxy deployments — use OZ's <code>Initializable</code> and write explicit <code>initialize()</code> functions instead.</li>
  <li>Audit all inherited contracts for <code>selfdestruct</code> — a single inherited kill switch can permanently destroy a protocol.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/contracts.html#inheritance" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Inheritance</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/upgrades-plugins/1.x/proxies" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">OpenZeppelin — Proxy Storage Collision Guide</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/OpenZeppelin/openzeppelin-contracts/tree/master/contracts" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Code</div>
      <div class="resource-title">OpenZeppelin Contracts — Source Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-165" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Standard</div>
      <div class="resource-title">EIP-165 — Standard Interface Detection</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/proxy-patterns" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Blog</div>
      <div class="resource-title">OpenZeppelin Blog — Proxy Patterns and Storage Layout</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
