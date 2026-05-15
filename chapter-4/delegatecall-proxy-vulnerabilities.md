---
layout: lesson
title: "Delegatecall & Proxy Vulnerabilities"
lesson_id: "l4-11"
lesson_slug: "delegatecall-proxy-vulnerabilities"
chapter_id: 4
lesson_order: 11
level: advanced
time: "55 min"
---

<p>Delegatecall is one of the most powerful — and dangerous — features in the EVM. It runs the code of another contract but in the storage context of the calling contract. This is the foundation of proxy-upgradeable contracts: the proxy stores all state, while the implementation holds all logic. This architecture enables upgradeable contracts, but it introduces an entire category of bugs unique to proxies: storage collisions, uninitialized implementations, selector clashes, and storage layout corruption during upgrades.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>The Parity Wallet bug froze $150M permanently because anyone could call the shared library's initialization function. Wormhole bridge lost $320M because of an unchecked delegatecall to an unverified address. Delegatecall vulnerabilities are among the most catastrophic possible bugs in smart contracts.</p>
</div>

<h2>Delegatecall: Storage Context Explained</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Delegatecall Storage Context — What Gets Modified?</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">Implementation</span> {
    <span class="code-keyword">address public</span> owner;         <span class="code-comment">// slot 0</span>
    <span class="code-keyword">uint256 public</span> value;          <span class="code-comment">// slot 1</span>

    <span class="code-keyword">function</span> <span class="code-function">setOwner</span>(<span class="code-keyword">address</span> newOwner) <span class="code-keyword">external</span> {
        owner = newOwner;  <span class="code-comment">// Writes to slot 0</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">setValue</span>(<span class="code-keyword">uint256</span> newValue) <span class="code-keyword">external</span> {
        value = newValue;  <span class="code-comment">// Writes to slot 1</span>
    }
}

<span class="code-keyword">contract</span> <span class="code-function">ProxyDemo</span> {
    <span class="code-keyword">address public</span> admin;          <span class="code-comment">// slot 0 — SAME as Implementation's owner!</span>
    <span class="code-keyword">address public</span> implementation; <span class="code-comment">// slot 1 — SAME as Implementation's value!</span>

    <span class="code-keyword">fallback</span>() <span class="code-keyword">external payable</span> {
        <span class="code-comment">// delegatecall: runs Implementation code in THIS contract's storage</span>
        (<span class="code-keyword">bool</span> ok,) = implementation.<span class="code-function">delegatecall</span>(msg.data);
        <span class="code-keyword">require</span>(ok);
    }
}

<span class="code-comment">// STORAGE COLLISION ATTACK:</span>
<span class="code-comment">// When attacker calls proxy.setOwner(attackerAddress):</span>
<span class="code-comment">// Implementation.setOwner runs but in Proxy's storage</span>
<span class="code-comment">// It writes to SLOT 0 → overwrites Proxy.admin (not Implementation.owner)</span>
<span class="code-comment">// Attacker becomes admin of the proxy!</span>

<span class="code-comment">// When attacker calls proxy.setValue(maliciousAddress):</span>
<span class="code-comment">// It writes to SLOT 1 → overwrites Proxy.implementation</span>
<span class="code-comment">// Now all future calls go to attacker's malicious implementation!</span></code></div>
</div>

<h2>EIP-1967: Standardized Proxy Storage Slots</h2>

<p>EIP-1967 solves storage collision between proxy admin variables and implementation variables by using predetermined "random" slots derived from a hash — far away from slot 0, 1, 2 that user variables occupy.</p>

<div class="example">
  <div class="example-header">&#x1F512; EIP-1967 Standardized Slots</div>
  <div class="example-code"><code><span class="code-comment">// EIP-1967 slots are derived from well-known strings, making them</span>
<span class="code-comment">// collision-resistant against normal storage layout (slots 0, 1, 2...)</span>

<span class="code-comment">// Implementation slot: bytes32(uint256(keccak256("eip1967.proxy.implementation")) - 1)</span>
<span class="code-keyword">bytes32 constant</span> IMPL_SLOT =
    <span class="code-number">0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc</span>;

<span class="code-comment">// Admin slot: bytes32(uint256(keccak256("eip1967.proxy.admin")) - 1)</span>
<span class="code-keyword">bytes32 constant</span> ADMIN_SLOT =
    <span class="code-number">0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103</span>;

<span class="code-keyword">contract</span> <span class="code-function">EIP1967Proxy</span> {
    <span class="code-keyword">function</span> <span class="code-function">_getImplementation</span>() <span class="code-keyword">internal view returns</span> (<span class="code-keyword">address</span> impl) {
        <span class="code-function">assembly</span> { impl := sload(IMPL_SLOT) }
    }

    <span class="code-keyword">function</span> <span class="code-function">_setImplementation</span>(<span class="code-keyword">address</span> newImpl) <span class="code-keyword">internal</span> {
        <span class="code-function">assembly</span> { sstore(IMPL_SLOT, newImpl) }
    }

    <span class="code-keyword">fallback</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">address</span> impl = <span class="code-function">_getImplementation</span>();
        <span class="code-function">assembly</span> {
            <span class="code-function">calldatacopy</span>(<span class="code-number">0</span>, <span class="code-number">0</span>, <span class="code-function">calldatasize</span>())
            <span class="code-keyword">let</span> result := <span class="code-function">delegatecall</span>(<span class="code-function">gas</span>(), impl, <span class="code-number">0</span>, <span class="code-function">calldatasize</span>(), <span class="code-number">0</span>, <span class="code-number">0</span>)
            <span class="code-function">returndatacopy</span>(<span class="code-number">0</span>, <span class="code-number">0</span>, <span class="code-function">returndatasize</span>())
            <span class="code-keyword">if</span> <span class="code-function">iszero</span>(result) { <span class="code-function">revert</span>(<span class="code-number">0</span>, <span class="code-function">returndatasize</span>()) }
            <span class="code-function">return</span>(<span class="code-number">0</span>, <span class="code-function">returndatasize</span>())
        }
    }
}</code></div>
</div>

<h2>Proxy Patterns Comparison</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Pattern</th><th>Upgrade Logic Location</th><th>Key Risks</th><th>Gas Cost</th></tr>
  </thead>
  <tbody>
    <tr><td>Transparent Proxy (OZ)</td><td>Proxy contract (admin-only)</td><td>Selector clash between admin and user calls</td><td>Higher (routing check per call)</td></tr>
    <tr><td>UUPS</td><td>Implementation contract</td><td>If implementation is destroyed, proxy is bricked</td><td>Lower (no admin check per call)</td></tr>
    <tr><td>Beacon Proxy</td><td>Beacon contract</td><td>Beacon compromise upgrades all proxies at once</td><td>Higher (extra SLOAD for beacon)</td></tr>
    <tr><td>Diamond (EIP-2535)</td><td>Facets via diamond cuts</td><td>Complex storage layout, selector management</td><td>Highest (multi-facet routing)</td></tr>
  </tbody>
</table>

<h2>Uninitialized Implementation Contract</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Parity Hack Pattern — Uninitialized Library</div>
  <div class="example-code"><code><span class="code-comment">// The Parity Wallet library was deployed separately from user wallets</span>
<span class="code-comment">// User wallets delegatecall into the library for wallet logic</span>
<span class="code-comment">// The library's initWallet() was callable by ANYONE</span>
<span class="code-comment">// An attacker called initWallet([attackerAddress]), became library owner</span>
<span class="code-comment">// Then called kill(attackerAddress) which called selfdestruct on the library</span>
<span class="code-comment">// All user wallets that relied on the library were permanently bricked</span>
<span class="code-comment">// ~514 wallets permanently frozen, holding $150M+</span>

<span class="code-keyword">contract</span> <span class="code-function">VulnerableLibrary</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">bool private</span> initialized;

    <span class="code-comment">// ❌ No protection — anyone can call this and become owner</span>
    <span class="code-keyword">function</span> <span class="code-function">initWallet</span>(<span class="code-keyword">address</span>[] calldata _owners) <span class="code-keyword">external</span> {
        owner = msg.sender;
        initialized = <span class="code-keyword">true</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">kill</span>(<span class="code-keyword">address payable</span> to) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner);
        <span class="code-function">selfdestruct</span>(to);  <span class="code-comment">// Destroys the library — all proxies die</span>
    }
}

<span class="code-comment">// ✅ FIX: Disable initializers on the implementation contract</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SecureImplementation</span> <span class="code-keyword">is</span> <span class="code-function">Initializable</span> {
    <span class="code-keyword">address public</span> owner;

    <span class="code-comment">// ✅ Locks the implementation so initialize() can never be called on it</span>
    <span class="code-keyword">constructor</span>() {
        <span class="code-function">_disableInitializers</span>();
    }

    <span class="code-comment">// ✅ Can only be called once, via the proxy, using the initializer modifier</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> _owner) <span class="code-keyword">external</span> <span class="code-function">initializer</span> {
        owner = _owner;
    }
}</code></div>
</div>

<h2>Storage Layout Changes During Upgrades</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Storage Corruption on Upgrade — Slot Shift Bug</div>
  <div class="example-code"><code><span class="code-comment">// VersionA — original implementation</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenV1</span> {
    <span class="code-keyword">address public</span> owner;           <span class="code-comment">// slot 0</span>
    <span class="code-keyword">uint256 public</span> totalSupply;     <span class="code-comment">// slot 1</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) balances;  <span class="code-comment">// slot 2</span>
}

<span class="code-comment">// VersionB — upgrade INSERTS a new variable in the middle</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenV2_BROKEN</span> {
    <span class="code-keyword">address public</span> owner;           <span class="code-comment">// slot 0 ✅</span>
    <span class="code-keyword">bool public</span> paused;             <span class="code-comment">// slot 1 ← ❌ NEW! Shifts everything below</span>
    <span class="code-keyword">uint256 public</span> totalSupply;     <span class="code-comment">// slot 2 ← Was slot 1! totalSupply is now corrupted</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) balances;  <span class="code-comment">// slot 3 ← Was slot 2! All balances are corrupted</span>
}

<span class="code-comment">// ✅ FIXED: Only APPEND new variables at the end</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenV2_FIXED</span> {
    <span class="code-keyword">address public</span> owner;           <span class="code-comment">// slot 0 ✅</span>
    <span class="code-keyword">uint256 public</span> totalSupply;     <span class="code-comment">// slot 1 ✅</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) balances;  <span class="code-comment">// slot 2 ✅</span>
    <span class="code-keyword">bool public</span> paused;             <span class="code-comment">// slot 3 ← APPENDED at end ✅</span>
}

<span class="code-comment">// ✅ BEST PRACTICE: Gap pattern reserves space for future variables</span>
<span class="code-keyword">contract</span> <span class="code-function">TokenWithGap</span> {
    <span class="code-keyword">address public</span> owner;           <span class="code-comment">// slot 0</span>
    <span class="code-keyword">uint256 public</span> totalSupply;     <span class="code-comment">// slot 1</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) balances;  <span class="code-comment">// slot 2</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">47</span>] <span class="code-keyword">private</span> __gap;     <span class="code-comment">// slots 3-49 reserved for future variables</span>
    <span class="code-comment">// New variables can be added in V2/V3 by replacing gap entries</span>
}</code></div>
</div>

<h2>Delegatecall to User-Supplied Address: Arbitrary Execution</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Unchecked delegatecall — Arbitrary Code Execution</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">DelegatecallVulnerable</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// ❌ CRITICAL: Allows delegatecall to ANY address</span>
    <span class="code-comment">// Attacker passes their malicious contract as target</span>
    <span class="code-comment">// Malicious contract calls selfdestruct(attacker) in THIS contract's context</span>
    <span class="code-comment">// Result: this contract is destroyed forever</span>
    <span class="code-keyword">function</span> <span class="code-function">execute</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> calldata data) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        <span class="code-comment">// ❌ target is caller-controlled — arbitrary code execution</span>
        target.<span class="code-function">delegatecall</span>(data);
    }
}

<span class="code-comment">// Attacker's payload contract</span>
<span class="code-keyword">contract</span> <span class="code-function">MaliciousPayload</span> {
    <span class="code-keyword">function</span> <span class="code-function">destroy</span>(<span class="code-keyword">address payable</span> recipient) <span class="code-keyword">external</span> {
        <span class="code-comment">// Called via delegatecall — runs in victim's context</span>
        <span class="code-comment">// selfdestruct destroys the victim proxy permanently</span>
        <span class="code-function">selfdestruct</span>(recipient);
    }
}

<span class="code-comment">// ✅ FIX: Only delegatecall to a verified implementation address</span>
<span class="code-keyword">contract</span> <span class="code-function">SafeDelegatecall</span> {
    <span class="code-keyword">address public</span> owner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> approvedImplementations;

    <span class="code-keyword">function</span> <span class="code-function">addImplementation</span>(<span class="code-keyword">address</span> impl) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner);
        approvedImplementations[impl] = <span class="code-keyword">true</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">execute</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> calldata data) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner);
        <span class="code-keyword">require</span>(approvedImplementations[target], <span class="code-string">"Unapproved implementation"</span>);
        target.<span class="code-function">delegatecall</span>(data);
    }
}</code></div>
</div>

<h2>Foundry Test: Storage Slot Collision Detection</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — Storage Collision and Proxy Slot Check</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">ProxyStorageTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">bytes32 constant</span> IMPL_SLOT =
        <span class="code-number">0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc</span>;

    <span class="code-function">EIP1967Proxy</span> <span class="code-keyword">public</span> proxy;
    <span class="code-function">Implementation</span> <span class="code-keyword">public</span> impl;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        impl = <span class="code-keyword">new</span> <span class="code-function">Implementation</span>();
        proxy = <span class="code-keyword">new</span> <span class="code-function">EIP1967Proxy</span>(address(impl));
    }

    <span class="code-comment">/// @notice Verify implementation is stored at EIP-1967 slot, not slot 0</span>
    <span class="code-keyword">function</span> <span class="code-function">test_proxyStorageAtCorrectSlot</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">bytes32</span> slotValue = <span class="code-function">vm.load</span>(address(proxy), IMPL_SLOT);
        <span class="code-keyword">address</span> storedImpl = <span class="code-keyword">address</span>(<span class="code-keyword">uint160</span>(<span class="code-keyword">uint256</span>(slotValue)));
        <span class="code-function">assertEq</span>(storedImpl, address(impl), <span class="code-string">"Implementation at wrong slot"</span>);
    }

    <span class="code-comment">/// @notice Verify no storage collision at slot 0</span>
    <span class="code-keyword">function</span> <span class="code-function">test_noCollisionAtSlotZero</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">bytes32</span> slot0 = <span class="code-function">vm.load</span>(address(proxy), <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>));
        <span class="code-comment">// Slot 0 should NOT contain the implementation address</span>
        <span class="code-function">assertNotEq</span>(
            <span class="code-keyword">address</span>(<span class="code-keyword">uint160</span>(<span class="code-keyword">uint256</span>(slot0))),
            address(impl),
            <span class="code-string">"Implementation should NOT be at slot 0"</span>
        );
    }

    <span class="code-comment">/// @notice Storage upgrade safety check — layout must match</span>
    <span class="code-keyword">function</span> <span class="code-function">test_upgradeLayoutCompatibility</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Write some state through proxy</span>
        <span class="code-function">Implementation</span>(address(proxy)).<span class="code-function">setValue</span>(<span class="code-number">42</span>);

        <span class="code-comment">// Upgrade to V2 (compatible layout — appended variables only)</span>
        <span class="code-function">ImplementationV2</span> newImpl = <span class="code-keyword">new</span> <span class="code-function">ImplementationV2</span>();
        proxy.<span class="code-function">upgradeTo</span>(address(newImpl));

        <span class="code-comment">// Original value must be preserved after upgrade</span>
        <span class="code-function">assertEq</span>(<span class="code-function">ImplementationV2</span>(address(proxy)).value(), <span class="code-number">42</span>, <span class="code-string">"Value must persist after upgrade"</span>);
    }
}</code></div>
</div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Proxy Bug</th></tr>
  </thead>
  <tbody>
    <tr><td>Parity Wallet</td><td>2017</td><td>$150M frozen</td><td>Unprotected initWallet() on shared library; attacker self-destructed it</td></tr>
    <tr><td>Wormhole Bridge</td><td>2022</td><td>$320M</td><td>Unverified delegatecall target; attacker bypassed signature verification</td></tr>
    <tr><td>Audius</td><td>2022</td><td>$6M</td><td>Storage collision between proxy admin slot and governance storage variable</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Delegatecall runs code in the caller's storage.</strong> Every state write in the called contract modifies the calling proxy's storage — not the implementation's. Storage layout must be identical between proxy and implementation.</li>
  <li><strong>Always call _disableInitializers() in implementation constructors.</strong> An unprotected implementation can be initialized by anyone. In the Parity case, the attacker then called selfdestruct on it, bricking all proxies.</li>
  <li><strong>Use EIP-1967 standard storage slots.</strong> These prevent collisions between proxy admin variables and user-facing implementation variables. Never put admin variables at slots 0, 1, 2 in a proxy.</li>
  <li><strong>Only append new variables in upgrades — never insert.</strong> Adding a variable in the middle shifts all subsequent variables to different slots, corrupting all stored data. The gap pattern reserves space to prevent this.</li>
  <li><strong>Never delegatecall to a user-supplied address.</strong> This is arbitrary code execution in your contract's context. An attacker can call selfdestruct and permanently destroy the proxy.</li>
  <li><strong>Verify storage layout compatibility before every upgrade.</strong> Use Hardhat's proxy upgrade validation or OpenZeppelin's upgrades plugin, which automatically checks for incompatible storage changes.</li>
</ul>

<div class="resources">
  <a href="https://eips.ethereum.org/EIPS/eip-1967" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DC;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-1967: Standard Proxy Storage Slots</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/proxy" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D6;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin Proxy Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://proxies.yacademy.dev/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F393;</div>
    <div class="resource-content"><div class="resource-type">Guide</div><div class="resource-title">YAcademy Proxy Security Deep Dive</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/the-parity-wallet-hack-reloaded" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Parity Wallet $150M Freeze Analysis</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Proxy Upgrade Audit Checklist</h2>

<p>When auditing any upgradeable contract system, work through these checks systematically before completing the review:</p>

<div class="example">
  <div class="example-header">&#x1F50D; Proxy Security Audit Steps</div>
  <div class="example-code"><code><span class="code-comment">// PROXY AUDIT CHECKLIST — run through for EVERY upgradeable contract</span>

<span class="code-comment">// 1. INITIALIZATION</span>
<span class="code-comment">// □ Does the implementation constructor call _disableInitializers()?</span>
<span class="code-comment">// □ Is initialize() protected by the initializer modifier?</span>
<span class="code-comment">// □ Does initialize() set all critical state (owner, roles, addresses)?</span>
<span class="code-comment">// □ Is there a reinitializer for each major version upgrade?</span>

<span class="code-comment">// 2. STORAGE LAYOUT</span>
<span class="code-comment">// □ Does the proxy use EIP-1967 standardized slots?</span>
<span class="code-comment">// □ Are there any user variables in the proxy contract itself?</span>
<span class="code-comment">// □ Does the implementation use gap variables for future additions?</span>
<span class="code-comment">// □ If upgrading: are all new variables appended, never inserted?</span>

<span class="code-comment">// 3. ACCESS CONTROL</span>
<span class="code-comment">// □ Is the upgrade function protected by onlyOwner or similar?</span>
<span class="code-comment">// □ Is the owner a multisig wallet (not an EOA)?</span>
<span class="code-comment">// □ Is there a timelock between proposal and execution of upgrades?</span>

<span class="code-comment">// 4. DELEGATECALL SAFETY</span>
<span class="code-comment">// □ Are there any delegatecall calls to user-supplied addresses?</span>
<span class="code-comment">// □ Is the implementation address validated before upgrading?</span>
<span class="code-comment">// □ Can the implementation call selfdestruct in the proxy context?</span>

<span class="code-comment">// 5. FUNCTION SELECTOR CLASHES</span>
<span class="code-comment">// □ For Transparent Proxy: does admin routing work correctly?</span>
<span class="code-comment">// □ Are there any 4-byte selector collisions between proxy and impl?</span>
<span class="code-comment">// □ For UUPS: does the implementation have an upgradeTo() function?</span></code></div>
</div>

<h2>Function Selector Clashes in Transparent Proxies</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Selector Clash — Admin Calls the Wrong Function</div>
  <div class="example-code"><code><span class="code-comment">// Function selectors are the first 4 bytes of keccak256(function signature)</span>
<span class="code-comment">// Two different functions can have the same 4-byte selector (collision)</span>

<span class="code-comment">// Example: "clash()" and some implementation function share the same 4 bytes</span>
<span class="code-comment">// When admin calls proxy.clash() expecting proxy behavior,</span>
<span class="code-comment">// the implementation function runs instead (or vice versa)</span>

<span class="code-comment">// Transparent Proxy solution: route based on caller identity</span>
<span class="code-comment">// If msg.sender == admin: execute proxy function directly</span>
<span class="code-comment">// If msg.sender != admin: delegatecall to implementation</span>
<span class="code-comment">// Admin can never accidentally call implementation functions</span>

<span class="code-keyword">contract</span> <span class="code-function">TransparentProxy</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public immutable</span> admin;
    <span class="code-keyword">address public</span> implementation;

    <span class="code-keyword">modifier</span> <span class="code-function">ifAdmin</span>() {
        <span class="code-keyword">if</span> (msg.sender == admin) {
            _;  <span class="code-comment">// Admin: execute proxy-level function</span>
        } <span class="code-keyword">else</span> {
            <span class="code-function">_fallback</span>();  <span class="code-comment">// Non-admin: delegatecall to implementation</span>
        }
    }

    <span class="code-comment">// This function is ONLY callable by admin</span>
    <span class="code-comment">// Non-admins never reach it — they always go through delegatecall</span>
    <span class="code-keyword">function</span> <span class="code-function">upgradeTo</span>(<span class="code-keyword">address</span> newImpl) <span class="code-keyword">external</span> <span class="code-function">ifAdmin</span> {
        implementation = newImpl;
    }

    <span class="code-keyword">function</span> <span class="code-function">_fallback</span>() <span class="code-keyword">internal</span> {
        <span class="code-keyword">address</span> impl = implementation;
        <span class="code-function">assembly</span> {
            <span class="code-function">calldatacopy</span>(<span class="code-number">0</span>, <span class="code-number">0</span>, <span class="code-function">calldatasize</span>())
            <span class="code-keyword">let</span> result := <span class="code-function">delegatecall</span>(<span class="code-function">gas</span>(), impl, <span class="code-number">0</span>, <span class="code-function">calldatasize</span>(), <span class="code-number">0</span>, <span class="code-number">0</span>)
            <span class="code-function">returndatacopy</span>(<span class="code-number">0</span>, <span class="code-number">0</span>, <span class="code-function">returndatasize</span>())
            <span class="code-keyword">switch</span> result
            <span class="code-keyword">case</span> <span class="code-number">0</span> { <span class="code-function">revert</span>(<span class="code-number">0</span>, <span class="code-function">returndatasize</span>()) }
            <span class="code-keyword">default</span> { <span class="code-function">return</span>(<span class="code-number">0</span>, <span class="code-function">returndatasize</span>()) }
        }
    }
}</code></div>
</div>

<h2>UUPS: Upgrade Logic in the Implementation</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; UUPS Risk — Bricked Proxy if Implementation Is Destroyed</div>
  <div class="example-code"><code><span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">UUPSImpl</span> <span class="code-keyword">is</span> <span class="code-function">UUPSUpgradeable</span>, <span class="code-function">OwnableUpgradeable</span> {
    <span class="code-keyword">constructor</span>() {
        <span class="code-function">_disableInitializers</span>();
    }

    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> owner) <span class="code-keyword">external</span> <span class="code-function">initializer</span> {
        <span class="code-function">__Ownable_init</span>(owner);
        <span class="code-function">__UUPSUpgradeable_init</span>();
    }

    <span class="code-comment">// ✅ Only owner can authorize upgrades</span>
    <span class="code-keyword">function</span> <span class="code-function">_authorizeUpgrade</span>(<span class="code-keyword">address</span> newImplementation) <span class="code-keyword">internal override</span> <span class="code-function">onlyOwner</span> {}

    <span class="code-comment">// ❌ RISK: If there is no _authorizeUpgrade or it is empty,</span>
    <span class="code-comment">// ANYONE can upgrade the proxy to a malicious implementation</span>

    <span class="code-comment">// ❌ RISK: If implementation calls selfdestruct (even indirectly),</span>
    <span class="code-comment">// the implementation contract is destroyed. The proxy still exists</span>
    <span class="code-comment">// but delegatecall to the destroyed address always returns (false, "")</span>
    <span class="code-comment">// Proxy is permanently bricked — no upgrade possible, no calls work</span>
}</code></div>
</div>

<h2>Storage Layout Migration Safety</h2>

<p>When upgrading a proxy, the new implementation's storage layout must be perfectly compatible with the previous version. Any change that shifts existing slot assignments — adding a variable in the middle, changing a variable's type to a different size, removing a variable — causes storage collisions that silently corrupt data or expose attack vectors.</p>

<div class="example">
  <div class="example-header">Safe vs Unsafe Storage Layout Changes</div>
  <div class="example-code"><code><span class="code-comment">// ✅ SAFE: Only append new storage at the end</span>
<span class="code-keyword">contract</span> <span class="code-function">ImplementationV1</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;   <span class="code-comment">// Slot 0</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value;   <span class="code-comment">// Slot 1</span>
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;    <span class="code-comment">// Slot 2</span>
}

<span class="code-keyword">contract</span> <span class="code-function">ImplementationV2Safe</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;    <span class="code-comment">// Slot 0 — SAME ✅</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value;    <span class="code-comment">// Slot 1 — SAME ✅</span>
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;     <span class="code-comment">// Slot 2 — SAME ✅</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> newFee;  <span class="code-comment">// Slot 3 — NEW, appended ✅</span>
}

<span class="code-comment">// ❌ UNSAFE: Inserting variable shifts all subsequent slots</span>
<span class="code-keyword">contract</span> <span class="code-function">ImplementationV2Broken</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;    <span class="code-comment">// Slot 0 — SAME ✅</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> newFee;  <span class="code-comment">// Slot 1 — ⚠️  WAS: value (now corrupted!)</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value;    <span class="code-comment">// Slot 2 — ⚠️  WAS: paused (type mismatch!)</span>
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;     <span class="code-comment">// Slot 3 — ⚠️  Was at slot 2, now orphaned</span>
}

<span class="code-comment">// ✅ BEST PRACTICE: Use storage gaps to reserve upgrade space</span>
<span class="code-keyword">contract</span> <span class="code-function">ImplementationWithGap</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> value;
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;
    <span class="code-comment">// 47 slots reserved for future variables in this base contract</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">47</span>] <span class="code-keyword">private</span> __gap;
}</code></div>
</div>

<h2>Key Takeaways</h2>
<ul>
  <li>Delegatecall executes code in the caller's storage context — the called contract reads and writes to the calling contract's storage slots, not its own.</li>
  <li>Storage layout compatibility is a hard constraint for proxy upgrades — never insert variables in the middle; only append at the end or use storage gaps.</li>
  <li>EIP-1967 standardizes proxy implementation and admin slots to avoid collisions with implementation storage — always use EIP-1967 compliant proxy patterns.</li>
  <li>Uninitializated implementation contracts are exploitable — the Parity hack froze $150M by calling <code>initWallet()</code> on the uninitialized library contract.</li>
  <li>UUPS proxies risk being permanently bricked if the implementation contract loses its upgrade function (via selfdestruct or by deploying an implementation without <code>_authorizeUpgrade</code>).</li>
  <li>Use OpenZeppelin's upgrade plugin (<code>@openzeppelin/hardhat-upgrades</code> or <code>forge-upgrades</code>) to automatically validate storage compatibility before any upgrade.</li>
</ul>

<div class="resources">
  <a href="https://docs.openzeppelin.com/upgrades-plugins/1.x/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin Upgrades Plugins — Storage Safety Checks</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-1967" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-1967 — Standard Proxy Storage Slots</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/the-state-of-smart-contract-upgrades" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">OpenZeppelin — The State of Smart Contract Upgrades</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
