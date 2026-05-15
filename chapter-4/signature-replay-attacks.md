---
layout: lesson
title: "Signature Replay Attacks"
lesson_id: "l4-9"
lesson_slug: "signature-replay-attacks"
chapter_id: 4
lesson_order: 9
level: advanced
time: "40 min"
---

<p>Digital signatures allow off-chain authorization — a user signs a message with their private key, and a contract verifies that signature to grant access without requiring an on-chain transaction from the signer. This pattern is used in gasless transactions, permit-based approvals, and meta-transactions. When signature validation is incomplete, an attacker can reuse a valid signature repeatedly, across different chains, or against different contracts — draining funds without ever accessing the private key.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Poly Network's $611M hack involved signature validation failures. BadgerDAO lost $120M through a signature-based front-end attack. Signature security is subtle and must be implemented precisely — missing a single component of proper validation opens catastrophic vulnerabilities.</p>
</div>

<h2>How ECDSA Signatures Work in Solidity</h2>

<div class="example">
  <div class="example-header">&#x1F4BB; ecrecover — Recovering the Signer</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">SignatureExample</span> {
    <span class="code-comment">// ecrecover(hash, v, r, s) recovers the address that signed the hash</span>
    <span class="code-comment">// v, r, s are the three components of an ECDSA signature</span>

    <span class="code-keyword">function</span> <span class="code-function">recoverSigner</span>(
        <span class="code-keyword">bytes32</span> messageHash,
        <span class="code-keyword">uint8</span> v,
        <span class="code-keyword">bytes32</span> r,
        <span class="code-keyword">bytes32</span> s
    ) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">address</span>) {
        <span class="code-comment">// ecrecover returns address(0) on invalid signatures</span>
        <span class="code-keyword">address</span> signer = <span class="code-function">ecrecover</span>(messageHash, v, r, s);
        <span class="code-keyword">require</span>(signer != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Invalid signature"</span>);
        <span class="code-keyword">return</span> signer;
    }

    <span class="code-comment">// Typical message hash creation for Ethereum:</span>
    <span class="code-keyword">function</span> <span class="code-function">getMessageHash</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">bytes32</span>) {
        <span class="code-comment">// keccak256 of the ABI-encoded message</span>
        <span class="code-keyword">return</span> <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(to, amount));
    }

    <span class="code-comment">// Ethereum signed message format (adds prefix to prevent hash collisions)</span>
    <span class="code-keyword">function</span> <span class="code-function">getEthSignedHash</span>(<span class="code-keyword">bytes32</span> messageHash) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">bytes32</span>) {
        <span class="code-keyword">return</span> <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            <span class="code-string">"\x19Ethereum Signed Message:\n32"</span>, messageHash
        ));
    }
}</code></div>
</div>

<h2>Type 1: Simple Replay Attack</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Signature Replay — Same Signature Used Infinitely</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VulnerableWithdraw</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;
    <span class="code-keyword">address public</span> signer;  <span class="code-comment">// Trusted signer (admin key)</span>

    <span class="code-comment">// ❌ No nonce, no expiry, no chain ID</span>
    <span class="code-comment">// Signature for "withdraw 1 ETH" can be used INFINITE times</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawWithSignature</span>(
        <span class="code-keyword">address</span> user,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">bytes</span> calldata signature
    ) <span class="code-keyword">external</span> {
        <span class="code-keyword">bytes32</span> msgHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(user, amount));
        <span class="code-keyword">bytes32</span> ethHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            <span class="code-string">"\x19Ethereum Signed Message:\n32"</span>, msgHash
        ));

        (uint8 v, bytes32 r, bytes32 s) = abi.decode(signature, (uint8, bytes32, bytes32));
        <span class="code-keyword">address</span> recovered = <span class="code-function">ecrecover</span>(ethHash, v, r, s);
        <span class="code-keyword">require</span>(recovered == signer, <span class="code-string">"Invalid signature"</span>);

        <span class="code-comment">// ❌ Nothing tracks that this signature was already used</span>
        <span class="code-comment">// Attacker calls this with the same signature 1000 times</span>
        balances[user] -= amount;
        (bool ok,) = user.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}</code></div>
</div>

<h2>The Fix: Nonces, Deadlines, Chain IDs</h2>

<div class="example">
  <div class="example-header">&#x2705; Proper Signature Validation with Nonce and Chain ID</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">SecureWithdraw</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> nonces;  <span class="code-comment">// Per-user nonce counter</span>
    <span class="code-keyword">address public</span> signer;

    <span class="code-comment">// ✅ Signature includes: user, amount, nonce, deadline, chainId, contractAddress</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawWithSignature</span>(
        <span class="code-keyword">address</span> user,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">uint256</span> nonce,
        <span class="code-keyword">uint256</span> deadline,
        <span class="code-keyword">uint8</span> v, <span class="code-keyword">bytes32</span> r, <span class="code-keyword">bytes32</span> s
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// ✅ Check 1: Signature must not be expired</span>
        <span class="code-keyword">require</span>(block.timestamp <= deadline, <span class="code-string">"Signature expired"</span>);

        <span class="code-comment">// ✅ Check 2: Nonce must match — prevents replay</span>
        <span class="code-keyword">require</span>(nonces[user] == nonce, <span class="code-string">"Invalid nonce"</span>);

        <span class="code-comment">// ✅ Check 3: Message includes chainId and this contract address</span>
        <span class="code-comment">// Prevents cross-chain and cross-contract replay</span>
        <span class="code-keyword">bytes32</span> msgHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            user,
            amount,
            nonce,
            deadline,
            block.chainid,         <span class="code-comment">// ← Chain-specific</span>
            address(<span class="code-keyword">this</span>)          <span class="code-comment">// ← Contract-specific</span>
        ));
        <span class="code-keyword">bytes32</span> ethHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            <span class="code-string">"\x19Ethereum Signed Message:\n32"</span>, msgHash
        ));

        <span class="code-keyword">address</span> recovered = <span class="code-function">ecrecover</span>(ethHash, v, r, s);
        <span class="code-keyword">require</span>(recovered != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Invalid signature"</span>);
        <span class="code-keyword">require</span>(recovered == signer, <span class="code-string">"Wrong signer"</span>);

        <span class="code-comment">// ✅ Increment nonce — this signature can never be used again</span>
        nonces[user]++;

        balances[user] -= amount;
        (bool ok,) = user.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}</code></div>
</div>

<h2>EIP-712: Structured Data Signing Standard</h2>

<p>EIP-712 standardizes how typed structured data is signed and verified. Instead of signing a raw hash, the signer signs a human-readable structured message. This prevents confusion attacks where a user is tricked into signing something that looks harmless but is actually a financial authorization. The domain separator binds the signature to a specific contract, chain, and version.</p>

<div class="example">
  <div class="example-header">&#x1F4DD; EIP-712 Implementation</div>
  <div class="example-code"><code><span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">EIP712Example</span> {
    <span class="code-comment">// Domain separator: binds signatures to THIS contract, THIS chain, THIS version</span>
    <span class="code-keyword">bytes32 public immutable</span> DOMAIN_SEPARATOR;

    <span class="code-comment">// Type hash: defines the structure of the signed data</span>
    <span class="code-keyword">bytes32 public constant</span> WITHDRAW_TYPEHASH = <span class="code-function">keccak256</span>(
        <span class="code-string">"Withdraw(address user,uint256 amount,uint256 nonce,uint256 deadline)"</span>
    );

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> nonces;

    <span class="code-keyword">constructor</span>() {
        <span class="code-comment">// Domain separator includes: contract name, version, chainId, verifyingContract</span>
        DOMAIN_SEPARATOR = <span class="code-function">keccak256</span>(<span class="code-function">abi.encode</span>(
            <span class="code-function">keccak256</span>(<span class="code-string">"EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"</span>),
            <span class="code-function">keccak256</span>(bytes(<span class="code-string">"SecureWithdraw"</span>)),  <span class="code-comment">// contract name</span>
            <span class="code-function">keccak256</span>(bytes(<span class="code-string">"1"</span>)),                  <span class="code-comment">// version</span>
            block.chainid,                             <span class="code-comment">// chain ID — prevents cross-chain replay</span>
            address(<span class="code-keyword">this</span>)                            <span class="code-comment">// verifying contract address</span>
        ));
    }

    <span class="code-keyword">function</span> <span class="code-function">_hashWithdraw</span>(<span class="code-keyword">address</span> user, <span class="code-keyword">uint256</span> amount, <span class="code-keyword">uint256</span> nonce, <span class="code-keyword">uint256</span> deadline)
        <span class="code-keyword">internal view returns</span> (<span class="code-keyword">bytes32</span>) {
        <span class="code-comment">// EIP-712 hash: domain separator + typed data hash</span>
        <span class="code-keyword">return</span> <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            <span class="code-string">"\x19\x01"</span>,  <span class="code-comment">// EIP-712 prefix</span>
            DOMAIN_SEPARATOR,
            <span class="code-function">keccak256</span>(<span class="code-function">abi.encode</span>(
                WITHDRAW_TYPEHASH,
                user,
                amount,
                nonce,
                deadline
            ))
        ));
    }

    <span class="code-keyword">function</span> <span class="code-function">withdrawEIP712</span>(
        <span class="code-keyword">address</span> user, <span class="code-keyword">uint256</span> amount, <span class="code-keyword">uint256</span> deadline,
        <span class="code-keyword">uint8</span> v, <span class="code-keyword">bytes32</span> r, <span class="code-keyword">bytes32</span> s
    ) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(block.timestamp <= deadline, <span class="code-string">"Expired"</span>);
        <span class="code-keyword">uint256</span> nonce = nonces[user]++;

        <span class="code-keyword">bytes32</span> digest = <span class="code-function">_hashWithdraw</span>(user, amount, nonce, deadline);
        <span class="code-keyword">address</span> recovered = <span class="code-function">ecrecover</span>(digest, v, r, s);
        <span class="code-keyword">require</span>(recovered == user, <span class="code-string">"Invalid signature"</span>);

        <span class="code-comment">// Execute withdrawal...</span>
    }
}</code></div>
</div>

<h2>Signature Malleability</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Signature Malleability — Same Message, Different Bytes</div>
  <div class="example-code"><code><span class="code-comment">// ECDSA signatures have malleability: for any signature (v, r, s),</span>
<span class="code-comment">// there exists another valid signature (v', r, s') for the same message</span>
<span class="code-comment">// Both signatures recover to the same address</span>
<span class="code-comment">// But the bytes are different — so signature.bytes != used[signature.bytes]</span>

<span class="code-comment">// If your contract stores used signatures by bytes, malleable sigs bypass this!</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">bytes</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> usedSignatures;

<span class="code-keyword">function</span> <span class="code-function">vulnerableSignatureCheck</span>(<span class="code-keyword">bytes32</span> hash, <span class="code-keyword">bytes</span> calldata sig) <span class="code-keyword">external</span> {
    <span class="code-comment">// ❌ Malleable: attacker creates a different sig bytes for same hash</span>
    <span class="code-keyword">require</span>(!usedSignatures[sig], <span class="code-string">"Signature used"</span>);
    usedSignatures[sig] = <span class="code-keyword">true</span>;
    <span class="code-comment">// sig.bytes != malleable_sig.bytes → malleable sig passes the check</span>
}

<span class="code-comment">// ✅ FIX: Use nonces (not signature bytes) to track used authorizations</span>
<span class="code-comment">// Or enforce low-s values to make signatures non-malleable:</span>
<span class="code-keyword">uint256 constant</span> SECP256K1_HALF_ORDER =
    <span class="code-number">0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0</span>;

<span class="code-keyword">function</span> <span class="code-function">checkLowS</span>(<span class="code-keyword">bytes32</span> s) <span class="code-keyword">internal pure</span> {
    <span class="code-comment">// If s > half_order, use (order - s) instead — forces canonical form</span>
    <span class="code-keyword">require</span>(<span class="code-keyword">uint256</span>(s) <= SECP256K1_HALF_ORDER, <span class="code-string">"Malleable signature"</span>);
}</code></div>
</div>

<h2>Cross-Chain and Cross-Contract Replay</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Cross-Chain Replay Attack</div>
  <div class="example-code"><code><span class="code-comment">// SCENARIO: Contract deployed at SAME address on Ethereum and Polygon</span>
<span class="code-comment">// (Factory deployments often produce same addresses cross-chain)</span>

<span class="code-comment">// Without chain ID in signature:</span>
<span class="code-comment">// Alice signs: "withdraw 1000 USDC" on Ethereum</span>
<span class="code-comment">// Attacker uses same signature on Polygon — same contract, same sig → passes!</span>
<span class="code-comment">// Alice's Polygon wallet is drained</span>

<span class="code-comment">// ✅ FIX: Always include block.chainid in the signed message</span>
<span class="code-keyword">bytes32</span> msgHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
    user, amount, nonce, deadline,
    block.chainid,   <span class="code-comment">// ← ETHEREUM: 1, POLYGON: 137, ARBITRUM: 42161</span>
    address(<span class="code-keyword">this</span>)   <span class="code-comment">// ← Prevents cross-contract replay too</span>
));

<span class="code-comment">// CROSS-CONTRACT REPLAY: Without contract address in signed data,</span>
<span class="code-comment">// a signature for Contract A can be used on Contract B</span>
<span class="code-comment">// if both contracts have the same validation logic and accept the same signer</span></code></div>
</div>

<h2>Foundry Test: Replay Attack and Fix</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — Signature Replay</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SignatureReplayTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">VulnerableWithdraw</span> <span class="code-keyword">public</span> vulnContract;
    <span class="code-function">SecureWithdraw</span> <span class="code-keyword">public</span> secureContract;

    <span class="code-keyword">uint256</span> signerKey = <span class="code-number">0xA11CE</span>;
    <span class="code-keyword">address</span> signerAddr;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        signerAddr = <span class="code-function">vm.addr</span>(signerKey);
        vulnContract = <span class="code-keyword">new</span> <span class="code-function">VulnerableWithdraw</span>(signerAddr);
        secureContract = <span class="code-keyword">new</span> <span class="code-function">SecureWithdraw</span>(signerAddr);
        <span class="code-function">vm.deal</span>(address(vulnContract), <span class="code-number">10</span> ether);
        <span class="code-function">vm.deal</span>(address(secureContract), <span class="code-number">10</span> ether);
    }

    <span class="code-comment">/// @notice Same signature can be replayed on vulnerable contract</span>
    <span class="code-keyword">function</span> <span class="code-function">test_signatureReplay_succeedsOnVuln</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> user = <span class="code-function">makeAddr</span>(<span class="code-string">"user"</span>);
        vulnContract.balances[user] = <span class="code-number">5</span> ether;

        <span class="code-comment">// Create and sign a withdrawal message</span>
        <span class="code-keyword">bytes32</span> msgHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(user, <span class="code-keyword">uint256</span>(<span class="code-number">1</span> ether)));
        <span class="code-keyword">bytes32</span> ethHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(<span class="code-string">"\x19Ethereum Signed Message:\n32"</span>, msgHash));
        (uint8 v, bytes32 r, bytes32 s) = <span class="code-function">vm.sign</span>(signerKey, ethHash);

        <span class="code-comment">// First withdrawal: legitimate</span>
        vulnContract.<span class="code-function">withdrawWithSignature</span>(user, <span class="code-number">1</span> ether, v, r, s);

        <span class="code-comment">// REPLAY: Same signature works again! Attacker gets another ETH</span>
        vulnContract.<span class="code-function">withdrawWithSignature</span>(user, <span class="code-number">1</span> ether, v, r, s);

        <span class="code-comment">// User intended to authorize one withdrawal, got two</span>
        <span class="code-function">assertEq</span>(vulnContract.balances[user], <span class="code-number">3</span> ether);  <span class="code-comment">// 5-1-1 = 3</span>
    }

    <span class="code-comment">/// @notice Replay fails on secure contract (nonce already incremented)</span>
    <span class="code-keyword">function</span> <span class="code-function">test_signatureReplay_failsOnSecure</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> user = <span class="code-function">makeAddr</span>(<span class="code-string">"user"</span>);
        secureContract.balances[user] = <span class="code-number">5</span> ether;

        <span class="code-comment">// Sign with nonce=0, deadline=far future, chainId, contract address</span>
        <span class="code-keyword">bytes32</span> msgHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            user, <span class="code-keyword">uint256</span>(<span class="code-number">1</span> ether), <span class="code-keyword">uint256</span>(<span class="code-number">0</span>), block.timestamp + <span class="code-number">1</span> days,
            block.chainid, address(secureContract)
        ));
        <span class="code-keyword">bytes32</span> ethHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(<span class="code-string">"\x19Ethereum Signed Message:\n32"</span>, msgHash));
        (uint8 v, bytes32 r, bytes32 s) = <span class="code-function">vm.sign</span>(signerKey, ethHash);

        <span class="code-comment">// First withdrawal: succeeds, nonce advances to 1</span>
        secureContract.<span class="code-function">withdrawWithSignature</span>(user, <span class="code-number">1</span> ether, <span class="code-number">0</span>, block.timestamp + <span class="code-number">1</span> days, v, r, s);

        <span class="code-comment">// REPLAY: nonce=0 signature fails — nonce is now 1</span>
        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Invalid nonce"</span>);
        secureContract.<span class="code-function">withdrawWithSignature</span>(user, <span class="code-number">1</span> ether, <span class="code-number">0</span>, block.timestamp + <span class="code-number">1</span> days, v, r, s);
    }
}</code></div>
</div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Bug</th></tr>
  </thead>
  <tbody>
    <tr><td>Poly Network</td><td>2021</td><td>$611M</td><td>Attacker could forge valid guardian signatures by exploiting keeper role assignment</td></tr>
    <tr><td>BadgerDAO</td><td>2021</td><td>$120M</td><td>Attacker injected malicious approvals via compromised Cloudflare API — front-end signature attack</td></tr>
    <tr><td>Ronin Bridge</td><td>2022</td><td>$625M</td><td>Attacker stole validator private keys, forged withdrawal signatures</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Every signature must include a nonce, deadline, chain ID, and contract address.</strong> Missing any one of these enables a specific replay attack. Nonces prevent repeat use, deadlines prevent indefinite validity, chain ID prevents cross-chain replay, contract address prevents cross-contract replay.</li>
  <li><strong>Use EIP-712 structured data signing.</strong> It is the standard for on-chain signature verification and includes the domain separator (which encodes chain ID and contract address) automatically.</li>
  <li><strong>Never check signature uniqueness by storing signature bytes.</strong> Signature malleability means two different byte sequences can be valid signatures for the same message. Use nonces to track consumed authorizations instead.</li>
  <li><strong>Always verify ecrecover did not return address(0).</strong> An invalid signature returns address(0) from ecrecover. If address(0) happens to match your stored signer (e.g., default uninitialized), the check passes falsely.</li>
  <li><strong>Use OpenZeppelin's ECDSA library.</strong> It handles low-s enforcement and the address(0) check correctly. Don't reimplement signature verification from scratch.</li>
</ul>

<div class="resources">
  <a href="https://eips.ethereum.org/EIPS/eip-712" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DC;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-712: Typed Structured Data Hashing</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/utils/cryptography/ECDSA.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">OpenZeppelin ECDSA Library</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-121" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-121: Missing Protection Against Signature Replay</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>OpenZeppelin ECDSA Library Usage</h2>

<div class="example">
  <div class="example-header">&#x2705; Using OZ ECDSA for Safe Signature Verification</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/utils/cryptography/ECDSA.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/utils/cryptography/EIP712.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SafeSignatureVerifier</span> <span class="code-keyword">is</span> <span class="code-function">EIP712</span> {
    <span class="code-keyword">using</span> <span class="code-function">ECDSA</span> <span class="code-keyword">for</span> <span class="code-keyword">bytes32</span>;

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> nonces;

    <span class="code-keyword">bytes32 private constant</span> ACTION_TYPEHASH = <span class="code-function">keccak256</span>(
        <span class="code-string">"Action(address user,uint256 amount,uint256 nonce,uint256 deadline)"</span>
    );

    <span class="code-keyword">constructor</span>() <span class="code-function">EIP712</span>(<span class="code-string">"MyProtocol"</span>, <span class="code-string">"1"</span>) {}

    <span class="code-keyword">function</span> <span class="code-function">executeAction</span>(
        <span class="code-keyword">address</span> user,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">uint256</span> deadline,
        <span class="code-keyword">bytes</span> calldata signature
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// ✅ Check deadline before anything else</span>
        <span class="code-keyword">require</span>(block.timestamp <= deadline, <span class="code-string">"Signature expired"</span>);

        <span class="code-comment">// ✅ Consume nonce atomically</span>
        <span class="code-keyword">uint256</span> nonce = nonces[user]++;

        <span class="code-comment">// ✅ EIP-712 structured hash — includes domain separator (chainId + contract)</span>
        <span class="code-keyword">bytes32</span> structHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encode</span>(
            ACTION_TYPEHASH, user, amount, nonce, deadline
        ));
        <span class="code-keyword">bytes32</span> digest = <span class="code-function">_hashTypedDataV4</span>(structHash);

        <span class="code-comment">// ✅ OZ ECDSA.recover handles low-s enforcement and zero-address check</span>
        <span class="code-keyword">address</span> recovered = digest.<span class="code-function">recover</span>(signature);
        <span class="code-keyword">require</span>(recovered == user, <span class="code-string">"Invalid signature"</span>);

        <span class="code-comment">// Execute the action...</span>
        <span class="code-function">_doAction</span>(user, amount);
    }

    <span class="code-keyword">function</span> <span class="code-function">_doAction</span>(<span class="code-keyword">address</span> user, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">internal</span> { <span class="code-comment">/* ... */</span> }
}</code></div>
</div>

<h2>EIP-2612 permit() — Correct vs Incorrect Implementation</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Common permit() Implementation Mistakes</div>
  <div class="example-code"><code><span class="code-comment">// EIP-2612 adds permit() to ERC20 — allows gasless approvals via signatures</span>
<span class="code-comment">// Correct implementation must include ALL these components:</span>

<span class="code-keyword">contract</span> <span class="code-function">ERC20WithPermit</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> nonces;  <span class="code-comment">// Per-owner nonce</span>
    <span class="code-keyword">bytes32 public immutable</span> DOMAIN_SEPARATOR;
    <span class="code-keyword">bytes32 public constant</span> PERMIT_TYPEHASH = <span class="code-function">keccak256</span>(
        <span class="code-string">"Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"</span>
    );

    <span class="code-keyword">function</span> <span class="code-function">permit</span>(
        <span class="code-keyword">address</span> owner,
        <span class="code-keyword">address</span> spender,
        <span class="code-keyword">uint256</span> value,
        <span class="code-keyword">uint256</span> deadline,
        <span class="code-keyword">uint8</span> v, <span class="code-keyword">bytes32</span> r, <span class="code-keyword">bytes32</span> s
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// ✅ Check 1: Deadline</span>
        <span class="code-keyword">require</span>(block.timestamp <= deadline, <span class="code-string">"Permit expired"</span>);

        <span class="code-comment">// ✅ Check 2: Owner must not be zero address</span>
        <span class="code-keyword">require</span>(owner != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Zero owner"</span>);

        <span class="code-comment">// ✅ Check 3: Verify signature includes owner nonce</span>
        <span class="code-keyword">bytes32</span> structHash = <span class="code-function">keccak256</span>(<span class="code-function">abi.encode</span>(
            PERMIT_TYPEHASH, owner, spender, value, nonces[owner]++, deadline
        ));
        <span class="code-keyword">bytes32</span> digest = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(<span class="code-string">"\x19\x01"</span>, DOMAIN_SEPARATOR, structHash));
        <span class="code-keyword">address</span> recovered = <span class="code-function">ecrecover</span>(digest, v, r, s);

        <span class="code-comment">// ✅ Check 4: Recovered signer must be owner AND not zero</span>
        <span class="code-keyword">require</span>(recovered != <span class="code-keyword">address</span>(<span class="code-number">0</span>) && recovered == owner, <span class="code-string">"Invalid signature"</span>);

        <span class="code-comment">// Set allowance</span>
        allowance[owner][spender] = value;

        <span class="code-comment">// ❌ COMMON MISTAKE 1: Not checking recovered != address(0)</span>
        <span class="code-comment">// If ecrecover fails, it returns address(0)</span>
        <span class="code-comment">// If owner is address(0) (bug in caller), check passes falsely</span>

        <span class="code-comment">// ❌ COMMON MISTAKE 2: Not including nonce in signed data</span>
        <span class="code-comment">// Without nonce, same permit can be used forever (replay attack)</span>

        <span class="code-comment">// ❌ COMMON MISTAKE 3: Not including deadline in signed data</span>
        <span class="code-comment">// Without deadline, permit is valid forever even after owner wants to revoke</span>
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>)) <span class="code-keyword">public</span> allowance;
}</code></div>
</div>

<h2>Signature Verification: Security Decision Matrix</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Component</th><th>Why It Matters</th><th>Attack Without It</th><th>Implementation</th></tr>
  </thead>
  <tbody>
    <tr><td>Nonce</td><td>Prevents replay of same signature</td><td>Same signature used 1000 times</td><td>mapping(address => uint256) nonces</td></tr>
    <tr><td>Deadline</td><td>Signature expires after set time</td><td>Signature valid forever, used years later</td><td>require(block.timestamp &lt;= deadline)</td></tr>
    <tr><td>Chain ID</td><td>Signature only works on this chain</td><td>Ethereum sig used on Polygon</td><td>Include block.chainid in hash</td></tr>
    <tr><td>Contract address</td><td>Signature only works on this contract</td><td>Sig for Contract A used on Contract B</td><td>Include address(this) in hash</td></tr>
    <tr><td>Non-zero check</td><td>ecrecover returns 0 on invalid sig</td><td>Invalid sig passes if signer == 0</td><td>require(recovered != address(0))</td></tr>
    <tr><td>Low-s enforcement</td><td>Prevents signature malleability</td><td>Malleable sig bypasses bytes-based tracking</td><td>Use OZ ECDSA library</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Every signed message must include: a nonce (prevents replay), a deadline (prevents stale signatures), the chain ID (prevents cross-chain replay), and the contract address (prevents cross-contract replay).</li>
  <li>EIP-712 structured data hashing is the standard for typed signed messages — it provides human-readable signing prompts in wallets and prevents accidental signature reuse.</li>
  <li>The <code>ecrecover</code> precompile returns <code>address(0)</code> on invalid inputs — always check the recovered address is non-zero and equals the expected signer.</li>
  <li>Signature malleability allows an attacker to produce a second valid signature from one — use OpenZeppelin's ECDSA library which enforces low-s normalization.</li>
  <li>EIP-2612 <code>permit()</code> griefing (attacker front-runs permit to invalidate it) is avoided by implementing <code>try/catch</code> around permit calls in routers.</li>
  <li>Permit2 (Uniswap's canonical permit contract) provides a unified, battle-tested signature-based approval system — prefer it over rolling your own permit logic.</li>
</ul>

<div class="resources">
  <a href="https://eips.ethereum.org/EIPS/eip-712" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-712 — Typed Structured Data Hashing and Signing</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/utils#ECDSA" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin ECDSA Library Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/Uniswap/permit2" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Repository</div><div class="resource-title">Uniswap Permit2 — Universal Token Approval</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://medium.com/coinmonks/missing-return-value-bug-at-least-130-tokens-affected-d67bf08521ca" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Signature Replay Attack Post-Mortems — Poly Network Analysis</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
