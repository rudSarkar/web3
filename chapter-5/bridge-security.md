---
layout: lesson
title: "Bridge & Cross-Chain Security"
lesson_id: "l5-4"
lesson_slug: "bridge-security"
chapter_id: 5
lesson_order: 4
level: advanced
time: "45 min"
---

<p>Cross-chain bridges have collectively lost more money to exploits than any other category of DeFi protocol. The three largest hacks in crypto history — Ronin ($625M), Wormhole ($320M), and Nomad ($190M) — all targeted bridges. The reason is simple: bridges are forced to operate across trust boundaries that blockchains are not designed to handle natively. Understanding why bridges fail is essential for any security researcher working in DeFi.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Why Bridges Are the Highest-Value Targets</div>
  <p>A bridge holding 100,000 ETH on Ethereum is a single smart contract with a single set of keys controlling all of it. Unlike a DEX where value is spread across hundreds of pools, or a lending protocol where risk is partially isolated by market, a bridge's TVL is often fully concentrated and immediately accessible to anyone who can forge a valid withdrawal message. This concentration makes bridges uniquely attractive targets — the attacker's effort-to-reward ratio is extraordinarily favorable.</p>
</div>

<h2>How Bridges Work: The Three Models</h2>

<p>All bridges solve the same fundamental problem: how do you move value from chain A to chain B without a shared state? The answer always involves some form of message passing between chains, and the security of that message channel is the core attack surface.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Lock-and-Mint Bridge Model</div>
  <div class="example-code"><code>
<span class="code-comment">// Lock-and-Mint: most common bridge design</span>
<span class="code-comment">// Step 1: User locks native ETH on Ethereum</span>
<span class="code-keyword">function</span> <span class="code-function">depositETH</span>(<span class="code-keyword">address</span> destinationRecipient) <span class="code-keyword">external</span> <span class="code-keyword">payable</span> {
    lockedETH[msg.sender] += msg.value;
    <span class="code-keyword">emit</span> <span class="code-function">Deposit</span>(msg.sender, destinationRecipient, msg.value, block.chainid);
    <span class="code-comment">// Event picked up by validators/relayers</span>
}

<span class="code-comment">// Step 2: Validators observe the deposit event on Ethereum</span>
<span class="code-comment">// Step 3: Validators sign a "mint message" for the destination chain</span>
<span class="code-comment">// Step 4: User (or relayer) submits the signed message on destination chain</span>
<span class="code-keyword">function</span> <span class="code-function">mintWrapped</span>(
    <span class="code-keyword">address</span> recipient,
    <span class="code-keyword">uint256</span> amount,
    <span class="code-keyword">bytes32</span> sourceChainTxHash,
    <span class="code-keyword">bytes</span>[] <span class="code-keyword">memory</span> validatorSignatures
) <span class="code-keyword">external</span> {
    <span class="code-comment">// Verify signatures from required number of validators</span>
    <span class="code-keyword">require</span>(
        <span class="code-function">countValidSignatures</span>(recipient, amount, sourceChainTxHash, validatorSignatures)
            >= REQUIRED_SIGS,
        <span class="code-string">"Insufficient validator signatures"</span>
    );
    <span class="code-comment">// Check the deposit has not already been processed</span>
    <span class="code-keyword">require</span>(!processedDeposits[sourceChainTxHash], <span class="code-string">"Already processed"</span>);
    processedDeposits[sourceChainTxHash] = <span class="code-keyword">true</span>;

    <span class="code-comment">// Mint wrapped tokens on the destination chain</span>
    wrappedToken.<span class="code-function">mint</span>(recipient, amount);
}

<span class="code-comment">// To return: burn wrapped tokens → validators observe → unlock native ETH</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Liquidity Pool Bridge Model</div>
  <div class="example-code"><code>
<span class="code-comment">// Liquidity Pool Bridge (Stargate, Hop Protocol)</span>
<span class="code-comment">// Each chain holds a pool of the SAME token (e.g., native USDC)</span>
<span class="code-comment">// No wrapped tokens: user gets native USDC on the destination</span>

<span class="code-keyword">contract</span> <span class="code-function">LiquidityBridge</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">address</span>) <span class="code-keyword">public</span> remotePool; <span class="code-comment">// chainId => pool address</span>
    IERC20 <span class="code-keyword">public</span> token; <span class="code-comment">// Native USDC on this chain</span>

    <span class="code-keyword">function</span> <span class="code-function">swap</span>(
        <span class="code-keyword">uint256</span> dstChainId,
        <span class="code-keyword">address</span> recipient,
        <span class="code-keyword">uint256</span> amount
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// Pull USDC from user on this chain</span>
        token.<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);

        <span class="code-comment">// Send a message to the destination pool to release USDC there</span>
        ILayerZero(endpoint).<span class="code-function">send</span>(
            <span class="code-keyword">uint16</span>(dstChainId),
            remotePool[dstChainId],
            <span class="code-keyword">abi</span>.<span class="code-function">encode</span>(recipient, amount),
            payable(msg.sender),
            <span class="code-keyword">address</span>(<span class="code-number">0</span>),
            <span class="code-string">""</span>
        );
    }

    <span class="code-comment">// Called by LayerZero endpoint when a message arrives from another chain</span>
    <span class="code-keyword">function</span> <span class="code-function">lzReceive</span>(<span class="code-keyword">uint16</span> srcChainId, <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> payload) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == <span class="code-keyword">address</span>(endpoint), <span class="code-string">"Only endpoint"</span>);
        (address recipient, uint256 amount) = <span class="code-keyword">abi</span>.<span class="code-function">decode</span>(payload, (<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span>));
        token.<span class="code-function">transfer</span>(recipient, amount);
    }
}
  </code></div>
</div>

<h2>Bridge Architecture Trust Model Comparison</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Bridge Model</th><th>How It Works</th><th>Trust Assumption</th><th>Examples</th><th>Primary Attack Surface</th></tr>
  </thead>
  <tbody>
    <tr><td>Lock-and-Mint (Multisig)</td><td>Lock native, mint wrapped, validators sign</td><td>Majority of validators honest and keys secure</td><td>Ronin (5/9), Wormhole</td><td>Validator key compromise, signature bypass</td></tr>
    <tr><td>Burn-and-Release</td><td>Burn wrapped, validators confirm, release native</td><td>Same as lock-and-mint, applied to exit</td><td>Most lock-and-mint bridges (reverse)</td><td>Burn proof forgery</td></tr>
    <tr><td>Liquidity Pool</td><td>Pools of native tokens per chain, rebalancing messages</td><td>Message relay network honest</td><td>Stargate, Hop Protocol</td><td>Message forgery, pool rebalancing manipulation</td></tr>
    <tr><td>Optimistic</td><td>Messages accepted after 7-day fraud window</td><td>At least one honest fraud watcher online</td><td>Across, Connext (older)</td><td>Watcher DoS during fraud window</td></tr>
    <tr><td>ZK Proof</td><td>ZK proof of source chain state verified on destination</td><td>Soundness of ZK proof system + correct circuit</td><td>Succinct, zkBridge, Polyhedra</td><td>ZK circuit bugs, implementation errors</td></tr>
  </tbody>
</table>

<h2>Attack 1: Missing Message Validation — The Nomad Bridge ($190M)</h2>

<p>The Nomad bridge exploit is famous for being so simple that hundreds of copycat attackers drained it within hours of the first exploit being discovered. The root cause was a single line of code added in a routine upgrade that made any message valid by default.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Nomad Bridge: Trusted Root = bytes32(0)</div>
  <div class="example-code"><code>
<span class="code-comment">// Nomad's Replica.sol processes cross-chain messages</span>
<span class="code-comment">// Messages are proven against a Merkle root of valid messages</span>

<span class="code-comment">// SECURE design (before the bug):</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> => MessageStatus) <span class="code-keyword">public</span> messages;
<span class="code-comment">// messages[hash] = MessageStatus.None (0) by default</span>
<span class="code-comment">// Messages are only set to Proven via prove() after Merkle verification</span>

<span class="code-keyword">function</span> <span class="code-function">process</span>(<span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> _message) <span class="code-keyword">public</span> <span class="code-keyword">returns</span> (<span class="code-keyword">bool</span>) {
    <span class="code-keyword">bytes32</span> _messageHash = <span class="code-keyword">keccak256</span>(_message);
    <span class="code-comment">// Only process messages that have been proven via Merkle proof</span>
    <span class="code-keyword">require</span>(
        messages[_messageHash] == MessageStatus.Proven,
        <span class="code-string">"not a proven message"</span>
    );
    ...
}

<span class="code-comment">// BUGGY design (after the upgrade introduced the vulnerability):</span>
<span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">uint32</span> _remoteDomain, <span class="code-keyword">address</span> _updater, <span class="code-keyword">bytes32</span> _committedRoot, <span class="code-keyword">uint256</span> _optimisticSeconds) <span class="code-keyword">public</span> <span class="code-keyword">initializer</span> {
    ...
    <span class="code-comment">// THIS LINE was added: marks bytes32(0) as PROVEN</span>
    messages[<span class="code-keyword">bytes32</span>(<span class="code-number">0</span>)] = MessageStatus.Proven;
    <span class="code-comment">// Fatal consequence: any message whose hash is NOT in the mapping</span>
    <span class="code-comment">// returns the default value: 0 = MessageStatus.None</span>
    <span class="code-comment">// Wait — but bytes32(0) IS the zero value, and the default is None (0)...</span>
    <span class="code-comment">// The ACTUAL bug: prove() was changed to accept bytes32(0) as a valid root</span>
    <span class="code-comment">// So prove() succeeded for ANY message without verifying the Merkle path</span>
    <span class="code-comment">// → Any arbitrary message could be marked Proven</span>
    <span class="code-comment">// → process() then executed it without resistance</span>
}

<span class="code-comment">// Attack: any attacker copies a legitimate past transaction,</span>
<span class="code-comment">// changes only the recipient to their own address,</span>
<span class="code-comment">// calls prove() (succeeds due to bug), then calls process()</span>
<span class="code-comment">// Bridge releases funds to attacker</span>
  </code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; The Nomad Copycat Phenomenon</div>
  <p>Within hours of the first exploit transaction being visible on-chain, over 300 unique addresses drained Nomad. Many were opportunistic copycats who simply copied the calldata from the first exploit transaction and changed only the recipient address to their own wallet. No technical knowledge was required beyond knowing how to submit a transaction. The total loss was $190M across 300+ attackers. This illustrates a unique DeFi property: once an exploit is visible on-chain, it becomes freely available to anyone monitoring the mempool.</p>
</div>

<h2>Attack 2: Validator Key Compromise — Ronin Bridge ($625M)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Ronin Bridge: Multisig Threshold Bypassed</div>
  <div class="example-code"><code>
<span class="code-comment">// Ronin Bridge (Axie Infinity sidechain) architecture</span>
<span class="code-comment">// Required: 5-of-9 validator signatures for any withdrawal</span>

<span class="code-keyword">contract</span> <span class="code-function">RoninBridge</span> {
    <span class="code-keyword">address</span>[<span class="code-number">9</span>] <span class="code-keyword">public</span> validators;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> requiredSignatures = <span class="code-number">5</span>;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> processedWithdrawals;

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(
        <span class="code-keyword">address</span> recipient,
        <span class="code-keyword">uint256</span> ethAmount,
        <span class="code-keyword">uint256</span> usdcAmount,
        <span class="code-keyword">bytes32</span> withdrawalId,
        <span class="code-keyword">bytes</span>[] <span class="code-keyword">memory</span> signatures
    ) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(!processedWithdrawals[withdrawalId], <span class="code-string">"Already processed"</span>);
        <span class="code-keyword">require</span>(
            <span class="code-function">_countValidSigs</span>(recipient, ethAmount, usdcAmount, withdrawalId, signatures)
                >= requiredSignatures,
            <span class="code-string">"Insufficient signatures"</span>
        );
        processedWithdrawals[withdrawalId] = <span class="code-keyword">true</span>;
        payable(recipient).<span class="code-function">transfer</span>(ethAmount);
        USDC.<span class="code-function">transfer</span>(recipient, usdcAmount);
    }
}

<span class="code-comment">// The cryptography was sound. The key management was not.</span>

<span class="code-comment">// Sky Mavis controlled validator keys for nodes 1-4 (4 of 9)</span>
<span class="code-comment">// A temporary arrangement gave Axie DAO's key (node 5) to Sky Mavis</span>
<span class="code-comment">// to help with a gas-free transaction program — and was NEVER REVOKED</span>
<span class="code-comment">// Effective threshold: 5 of 9 controlled by one organization</span>

<span class="code-comment">// Lazarus Group (North Korea) attack:</span>
<span class="code-comment">// 1. Spear-phishing attack on Sky Mavis employees</span>
<span class="code-comment">// 2. Fake job offer PDF containing remote access trojan</span>
<span class="code-comment">// 3. Lateral movement through Sky Mavis infrastructure</span>
<span class="code-comment">// 4. Exfiltrated all 5 private keys</span>
<span class="code-comment">// 5. Forged 2 withdrawal transactions totaling 625,000,000 USD</span>

<span class="code-comment">// March 23: exploit occurred</span>
<span class="code-comment">// March 29: discovered (6 days later!) when a user couldn't withdraw</span>
<span class="code-comment">// Recovery: Axie raised $150M; Sky Mavis covered remainder over 3 years</span>
  </code></div>
</div>

<h2>Attack 3: Signature Verification Bug — Wormhole ($320M)</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Wormhole: Solana Signature Validation Bypass</div>
  <div class="example-code"><code>
<span class="code-comment">// Wormhole uses Guardian nodes to sign cross-chain messages</span>
<span class="code-comment">// On Solana, signature verification uses a system program instruction</span>

<span class="code-comment">// The vulnerable function (pseudocode — actual is Rust/Solana program):</span>
<span class="code-comment">// fn verify_signatures(ctx: Context, data: SignatureSet) -> Result<()> {</span>
<span class="code-comment">//</span>
<span class="code-comment">//   // Load the "sysvar instructions" to check what instruction ran before</span>
<span class="code-comment">//   let instruction_accounts = ctx.accounts.instruction_sysvar;</span>
<span class="code-comment">//</span>
<span class="code-comment">//   // ❌ BUG: Does NOT verify that instruction_sysvar is the REAL sysvar</span>
<span class="code-comment">//   // The account key is never checked against sysvar::instructions::id()</span>
<span class="code-comment">//   // Attacker can pass ANY account as "instruction_sysvar"</span>
<span class="code-comment">//</span>
<span class="code-comment">//   // Read "secp256k1 verification result" from attacker-controlled account</span>
<span class="code-comment">//   // Attacker's fake account says: "yes, all 13 guardian signatures valid"</span>
<span class="code-comment">//   // verify_signatures() returns Ok(()) — signatures "verified"</span>
<span class="code-comment">// }</span>

<span class="code-comment">// Attack sequence (February 2, 2022):</span>
<span class="code-comment">// 1. Attacker creates a fake "instruction sysvar" account</span>
<span class="code-comment">// 2. Populates it with data claiming 13/19 guardians signed a message</span>
<span class="code-comment">// 3. Calls verify_signatures() with the fake account</span>
<span class="code-comment">// 4. Wormhole accepts the fake verification → creates a VAA</span>
<span class="code-comment">//    (Verified Action Approval = the signed message authorizing a bridge action)</span>
<span class="code-comment">// 5. Uses the fraudulent VAA to mint 120,000 wETH on Solana</span>
<span class="code-comment">// 6. Bridges 93,750 wETH back to Ethereum → receives real ETH</span>
<span class="code-comment">// 7. Total: ~$320M drained</span>

<span class="code-comment">// Fix: verify that the account passed as instruction_sysvar is ACTUALLY</span>
<span class="code-comment">// the system sysvar: require account.key == &sysvar::instructions::id()</span>
  </code></div>
</div>

<h2>Attack 4: Signature Replay Across Chains</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Cross-Chain Replay Attack Prevention</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ VULNERABLE: Message signed without chain ID or contract address</span>
<span class="code-keyword">function</span> <span class="code-function">verifyMessage_BUGGY</span>(
    <span class="code-keyword">address</span> recipient,
    <span class="code-keyword">uint256</span> amount,
    <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> signature
) <span class="code-keyword">internal</span> <span class="code-keyword">view</span> {
    <span class="code-comment">// Hash does NOT include chainId or bridge contract address</span>
    <span class="code-keyword">bytes32</span> hash = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encodePacked</span>(recipient, amount));
    <span class="code-keyword">address</span> signer = ECDSA.<span class="code-function">recover</span>(hash, signature);
    <span class="code-keyword">require</span>(isValidator[signer], <span class="code-string">"Invalid signer"</span>);

    <span class="code-comment">// Problem: The SAME signature is valid on Ethereum AND Polygon</span>
    <span class="code-comment">// (both chains use the same validator set and same message format)</span>
    <span class="code-comment">// Attacker takes a signature from Polygon, replays it on Ethereum</span>
    <span class="code-comment">// Double spend: funds released on both chains for one deposit</span>
}

<span class="code-comment">// ✅ SECURE: EIP-712 with domain separator</span>
<span class="code-keyword">bytes32</span> <span class="code-keyword">public</span> <span class="code-keyword">immutable</span> DOMAIN_SEPARATOR;

<span class="code-keyword">constructor</span>() {
    DOMAIN_SEPARATOR = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(
        <span class="code-keyword">keccak256</span>(<span class="code-string">"EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"</span>),
        <span class="code-keyword">keccak256</span>(<span class="code-keyword">bytes</span>(<span class="code-string">"BridgeV1"</span>)),
        <span class="code-keyword">keccak256</span>(<span class="code-keyword">bytes</span>(<span class="code-string">"1"</span>)),
        block.chainid,           <span class="code-comment">// ← Ethereum: 1, Polygon: 137, etc.</span>
        <span class="code-keyword">address</span>(<span class="code-keyword">this</span>)            <span class="code-comment">// ← This specific bridge contract</span>
    ));
}

<span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> processedMessages;

<span class="code-keyword">function</span> <span class="code-function">verifyMessage_SAFE</span>(
    <span class="code-keyword">address</span> recipient,
    <span class="code-keyword">uint256</span> amount,
    <span class="code-keyword">bytes32</span> messageId,  <span class="code-comment">// Unique per message</span>
    <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> signature
) <span class="code-keyword">internal</span> {
    <span class="code-keyword">require</span>(!processedMessages[messageId], <span class="code-string">"Already processed"</span>);
    processedMessages[messageId] = <span class="code-keyword">true</span>;

    <span class="code-keyword">bytes32</span> structHash = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(
        WITHDRAWAL_TYPEHASH,
        recipient,
        amount,
        messageId
    ));
    <span class="code-keyword">bytes32</span> digest = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encodePacked</span>(<span class="code-string">"\x19\x01"</span>, DOMAIN_SEPARATOR, structHash));
    <span class="code-keyword">address</span> signer = ECDSA.<span class="code-function">recover</span>(digest, signature);

    <span class="code-keyword">require</span>(signer != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Invalid signature"</span>); <span class="code-comment">// ← CRITICAL check</span>
    <span class="code-keyword">require</span>(isValidator[signer], <span class="code-string">"Not a validator"</span>);
}
  </code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; The ecrecover(address(0)) Trap</div>
  <p>Solidity's <code>ecrecover()</code> built-in returns <code>address(0)</code> for any malformed or invalid signature rather than reverting. If you check <code>isValidator[signer]</code> and <code>isValidator[address(0)]</code> is <code>true</code> (which could happen if the zero address was ever accidentally granted the validator role), then any invalid signature passes validation. Always add <code>require(signer != address(0), "Invalid signature")</code> as the very first check after calling <code>ecrecover()</code> or OpenZeppelin's <code>ECDSA.recover()</code>.</p>
</div>

<h2>Attack 5: Fake Deposits and Incorrect Amount Encoding</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Fake Deposit and Amount Encoding Attacks</div>
  <div class="example-code"><code>
<span class="code-comment">// Fake deposit: minting on destination without locking on source</span>
<span class="code-comment">// If the bridge relies ONLY on events and does not track deposits on-chain:</span>

<span class="code-comment">// ❌ VULNERABLE: No on-chain record of deposit</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableBridge</span> {
    <span class="code-keyword">event</span> <span class="code-function">Deposit</span>(<span class="code-keyword">address</span> sender, <span class="code-keyword">address</span> recipient, <span class="code-keyword">uint256</span> amount);

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">address</span> recipient, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        IERC20(token).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
        <span class="code-keyword">emit</span> <span class="code-function">Deposit</span>(msg.sender, recipient, amount); <span class="code-comment">// Validators only read events</span>
    }

    <span class="code-comment">// If validator code has a bug processing the event,</span>
    <span class="code-comment">// or if a malicious validator submits a fake event log,</span>
    <span class="code-comment">// tokens can be minted on destination without a real deposit</span>
}

<span class="code-comment">// AMOUNT ENCODING BUG: decimal mismatch between chains</span>
<span class="code-comment">// USDC on Ethereum: 6 decimals (1 USDC = 1,000,000)</span>
<span class="code-comment">// Some chain's wrapped USDC: 18 decimals (1 USDC = 1,000,000,000,000,000,000)</span>

<span class="code-comment">// ❌ BUG: Raw amount passed without normalization</span>
<span class="code-keyword">function</span> <span class="code-function">bridgeUSDC</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    USDC.<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    <span class="code-comment">// Sends amount=1,000,000 (1 USDC) in the message</span>
    <span class="code-comment">// Destination mints 1,000,000 wUSDC with 18 decimals</span>
    <span class="code-comment">// 1,000,000 wUSDC (18 decimals) = $0.000000000001 ← WRONG</span>
    <span class="code-comment">// Or: 1,000,000 wUSDC is treated as 1,000,000 * 1e18 units = $1 trillion</span>
}

<span class="code-comment">// ✅ CORRECT: Normalize to a standard unit (e.g., 8 decimals) before encoding</span>
<span class="code-keyword">uint256</span> normalizedAmount = amount * <span class="code-number">10</span> ** (<span class="code-number">8</span> - USDC.decimals()); <span class="code-comment">// → 8 decimal standard</span>
  </code></div>
</div>

<h2>ZK Bridges: Superior Security Model</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; How ZK Bridges Work</div>
  <p>ZK bridges replace trusted validators with cryptographic proofs. Instead of "5 people signed off on this deposit," the system produces a zero-knowledge proof that says: "here is a mathematical proof that this specific deposit transaction is included in a finalized Ethereum block." The destination chain verifies this proof on-chain — no trust in human validators required. The trust model reduces to: (1) soundness of the ZK proof system (e.g., Groth16, PLONK), and (2) correctness of the circuit implementation. Current limitations: very high proving costs ($5-50 per proof) and extreme complexity of circuit auditing.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; ZK Bridge Verification Pattern</div>
  <div class="example-code"><code>
<span class="code-comment">// ZK Bridge destination contract</span>
<span class="code-comment">// Instead of validating signatures, it verifies a ZK proof</span>
<span class="code-keyword">interface</span> <span class="code-function">IGroth16Verifier</span> {
    <span class="code-keyword">function</span> <span class="code-function">verifyProof</span>(
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>] <span class="code-keyword">memory</span> a,
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>][<span class="code-number">2</span>] <span class="code-keyword">memory</span> b,
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>] <span class="code-keyword">memory</span> c,
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> pubInputs
    ) <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">bool</span>);
}

<span class="code-keyword">contract</span> <span class="code-function">ZKBridgeReceiver</span> {
    IGroth16Verifier <span class="code-keyword">public</span> verifier;

    <span class="code-keyword">function</span> <span class="code-function">claimDeposit</span>(
        <span class="code-keyword">address</span> recipient,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">bytes32</span> sourceBlockHash, <span class="code-comment">// Ethereum block containing the deposit</span>
        <span class="code-comment">// ZK proof that the deposit tx is in that block:</span>
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>] <span class="code-keyword">memory</span> proofA,
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>][<span class="code-number">2</span>] <span class="code-keyword">memory</span> proofB,
        <span class="code-keyword">uint256</span>[<span class="code-number">2</span>] <span class="code-keyword">memory</span> proofC
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// Public inputs to the ZK circuit</span>
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> pubInputs = <span class="code-keyword">new</span> <span class="code-keyword">uint256</span>[](<span class="code-number">4</span>);
        pubInputs[<span class="code-number">0</span>] = <span class="code-keyword">uint256</span>(sourceBlockHash);
        pubInputs[<span class="code-number">1</span>] = <span class="code-keyword">uint256</span>(<span class="code-keyword">uint160</span>(recipient));
        pubInputs[<span class="code-number">2</span>] = amount;
        pubInputs[<span class="code-number">3</span>] = <span class="code-keyword">uint256</span>(depositId); <span class="code-comment">// Prevents replay</span>

        <span class="code-comment">// Verify the ZK proof on-chain — no trust in humans required</span>
        <span class="code-keyword">require</span>(
            verifier.<span class="code-function">verifyProof</span>(proofA, proofB, proofC, pubInputs),
            <span class="code-string">"Invalid ZK proof"</span>
        );
        wrappedToken.<span class="code-function">mint</span>(recipient, amount);
    }
}
  </code></div>
</div>

<h2>Bridge Security Audit Checklist</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Category</th><th>What to Verify</th><th>Severity if Missing</th><th>Notes</th></tr>
  </thead>
  <tbody>
    <tr><td>Message Validation</td><td>Every withdrawal is verified against proven root or valid threshold signatures</td><td>Critical</td><td>Nomad bug: default state bypassed this</td></tr>
    <tr><td>Replay Protection</td><td>Nonces/messageIds tracked; domain separator includes chainId and contract address</td><td>Critical</td><td>Without chainId: replay across chains</td></tr>
    <tr><td>ecrecover Safety</td><td>signer != address(0) checked immediately after ecrecover</td><td>Critical</td><td>Invalid sigs return address(0)</td></tr>
    <tr><td>Validator Concentration</td><td>No single entity controls enough keys to reach signing threshold</td><td>Critical</td><td>Ronin: one org held 5/9</td></tr>
    <tr><td>Token Accounting</td><td>Minted amount on destination equals locked amount on source (decimal normalized)</td><td>Critical</td><td>Decimal mismatch = free money or loss</td></tr>
    <tr><td>Deposit Tracking</td><td>Deposits tracked on-chain, not just in events</td><td>High</td><td>Event-only tracking vulnerable to fake events</td></tr>
    <tr><td>Admin Keys</td><td>Bridge admin in hardware wallet, multi-sig, with timelock</td><td>High</td><td>Operational security, not just code</td></tr>
    <tr><td>Fraud Window (Optimistic)</td><td>Watchers are active and funded; fraud window is sufficient length</td><td>High</td><td>Watcher DoS during fraud window = loss</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Bridge Audit Heuristic</div>
  <p>When auditing a bridge, always ask: "What is the minimal set of conditions an attacker needs to forge a valid withdrawal?" In the Nomad exploit, the answer was: literally nothing — any transaction worked. In the Ronin exploit, it was: 5 private keys. In the Wormhole exploit, it was: one Solana transaction with a crafted account. The shorter and more achievable that list of conditions, the higher the severity. If forging a withdrawal requires compromising nothing, that is an instant Critical.</p>
</div>

<h2>TVL Concentration and Bridge Risk</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Why Bridge TVL Is Uniquely Dangerous</div>
  <div class="example-code"><code>
<span class="code-comment">// Compare attack complexity vs reward for different DeFi protocol types:</span>

<span class="code-comment">// AMM ($100M TVL):  </span>
<span class="code-comment">// - Value split across potentially 1000+ pools</span>
<span class="code-comment">// - Each attack targets one pool at a time</span>
<span class="code-comment">// - Max single attack: ~$1-5M (largest single pool)</span>
<span class="code-comment">// - Attack requires: specific vulnerability in pool contract</span>

<span class="code-comment">// Lending Protocol ($100M TVL):</span>
<span class="code-comment">// - Value partially protected by collateral ratios</span>
<span class="code-comment">// - Oracle manipulation requires capital + timing</span>
<span class="code-comment">// - Max attack: $50-80M (above-collateral bad debt)</span>

<span class="code-comment">// Bridge ($100M TVL):</span>
<span class="code-comment">// - ALL value in ONE contract</span>
<span class="code-comment">// - ONE valid signed message = ALL funds released</span>
<span class="code-comment">// - Max attack: $100M (the entire TVL)</span>
<span class="code-comment">// - Attack requires: only break the signing/validation mechanism</span>

<span class="code-comment">// This concentration is WHY bridges are the most hacked category</span>
<span class="code-comment">// The reward-to-effort ratio is simply higher than any other target</span>
  </code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Bridges are uniquely high-value targets because their TVL is concentrated in a single contract accessible via one mechanism — forging a valid message.</li>
  <li>The Nomad exploit shows how a single default value (bytes32(0) treated as proven) can make every message valid without any technical sophistication.</li>
  <li>Validator key security is an operational problem, not just a cryptographic one — social engineering and insufficient key distribution are the root causes of the largest bridge hacks.</li>
  <li>Signature validation must include chain ID and contract address in the signed domain to prevent replay attacks across chains or between contract versions.</li>
  <li><code>ecrecover()</code> returns <code>address(0)</code> for invalid signatures — always check for this before consulting the validator mapping.</li>
  <li>Token amounts must be normalized for decimal differences between source and destination chains — a naive raw amount transfer causes either a massive minting exploit or a loss of precision.</li>
  <li>ZK bridges offer the strongest cryptographic security model, but circuit implementation bugs are a newly emerging attack surface that requires specialized expertise to audit.</li>
</ul>

<div class="resources">
  <a href="https://rekt.news/ronin-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Ronin Bridge $625M Hack — Rekt News</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://medium.com/nomad-xyz-blog/nomad-bridge-hack-root-cause-analysis-875ad2e5aacd" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Nomad Bridge $190M — Official Root Cause Analysis</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://jumpcrypto.com/writing/jumping-into-wormhole/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Wormhole $320M Exploit — Jump Crypto Analysis</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://l2beat.com/bridges/summary" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CA;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">L2Beat Bridge Risk Dashboard — Live TVL and Risk Ratings</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
