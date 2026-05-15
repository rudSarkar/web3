---
layout: lesson
title: "Randomness Vulnerabilities"
lesson_id: "l4-10"
lesson_slug: "randomness-vulnerabilities"
chapter_id: 4
lesson_order: 10
level: advanced
time: "35 min"
---

<p>Randomness is fundamentally incompatible with blockchain's deterministic, public execution model. Every node running the EVM must reach the same result for the same transaction. This means any "random" value derived from block state — timestamp, difficulty, hash — is either predictable by miners/validators, or knowable by other nodes before your transaction is included. Games, lotteries, NFT trait assignment, and any protocol using on-chain randomness are vulnerable.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>There is no true randomness on a public blockchain. Every value derived from block state (block.timestamp, block.prevrandao, blockhash) can be influenced by validators or predicted by sophisticated attackers. The only secure source of on-chain randomness is Chainlink VRF — all other approaches are exploitable.</p>
</div>

<h2>Why Blockchain Randomness Is Broken</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Source</th><th>Who Can Predict/Manipulate?</th><th>Manipulation Window</th><th>Security</th></tr>
  </thead>
  <tbody>
    <tr><td>block.timestamp</td><td>Validators (within ~12 sec)</td><td>±12 seconds per block</td><td>None</td></tr>
    <tr><td>block.prevrandao</td><td>Validators (can choose to skip)</td><td>One block ahead</td><td>Low</td></tr>
    <tr><td>blockhash(n)</td><td>Miners (pre-Merge), predictable after 256 blocks</td><td>Up to 256 blocks</td><td>None</td></tr>
    <tr><td>keccak256(block vars)</td><td>Same as the variables used</td><td>Same as inputs</td><td>None</td></tr>
    <tr><td>Commit-reveal</td><td>Participants can grief (not reveal)</td><td>Between commit and reveal</td><td>Medium</td></tr>
    <tr><td>Chainlink VRF</td><td>Would require corrupting Chainlink oracle network</td><td>None practical</td><td>High</td></tr>
  </tbody>
</table>

<h2>Vulnerable Pattern 1: block.timestamp as Randomness</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; block.timestamp Manipulation</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">TimestampLottery</span> {
    <span class="code-keyword">uint256 public</span> ticketPrice = <span class="code-number">0.1</span> ether;

    <span class="code-comment">// ❌ block.timestamp is set by the validator who proposes the block</span>
    <span class="code-comment">// Validators can choose timestamps within ~12 seconds of the parent block</span>
    <span class="code-comment">// A validator can keep trying timestamps until block.timestamp % 2 == 0</span>
    <span class="code-keyword">function</span> <span class="code-function">buyTicket</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value == ticketPrice, <span class="code-string">"Wrong price"</span>);

        <span class="code-comment">// ❌ "Random" outcome based on manipulable block.timestamp</span>
        <span class="code-keyword">if</span> (block.timestamp % <span class="code-number">2</span> == <span class="code-number">0</span>) {
            <span class="code-comment">// Winner! Gets 2x back</span>
            (bool ok,) = msg.sender.<span class="code-function">call</span>{value: <span class="code-number">0.2</span> ether}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok);
        }
        <span class="code-comment">// Validator who wins the lottery: just propose a block with winning timestamp</span>
    }

    <span class="code-comment">// ❌ Also wrong: keccak256 of timestamp + sender — all inputs are known</span>
    <span class="code-keyword">function</span> <span class="code-function">badRandom</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(<span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(
            block.timestamp,  <span class="code-comment">// ← Manipulable</span>
            msg.sender,       <span class="code-comment">// ← Known</span>
            block.number      <span class="code-comment">// ← Known</span>
        )));
        <span class="code-comment">// An attacker can compute this before submitting their transaction</span>
        <span class="code-comment">// and only transact when the result is favorable</span>
    }
}</code></div>
</div>

<h2>Vulnerable Pattern 2: blockhash</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; blockhash Manipulation and Staleness</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BlockhashLottery</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> commitBlock;

    <span class="code-keyword">function</span> <span class="code-function">commit</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value == <span class="code-number">0.1</span> ether);
        commitBlock[msg.sender] = block.number;
    }

    <span class="code-keyword">function</span> <span class="code-function">reveal</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> committed = commitBlock[msg.sender];
        <span class="code-keyword">require</span>(committed > <span class="code-number">0</span>, <span class="code-string">"Must commit first"</span>);
        <span class="code-keyword">require</span>(block.number > committed, <span class="code-string">"Wait one block"</span>);

        <span class="code-comment">// ❌ Bug 1: blockhash returns 0 for blocks older than 256</span>
        <span class="code-comment">// If user waits >256 blocks to reveal, blockhash = 0</span>
        <span class="code-comment">// keccak256(0) is predictable — always produces the same result</span>
        <span class="code-keyword">bytes32</span> randomHash = <span class="code-function">blockhash</span>(committed);

        <span class="code-comment">// ❌ Bug 2: Even within 256 blocks, miners (pre-Merge) could</span>
        <span class="code-comment">// choose to withhold a winning block and try again</span>
        <span class="code-comment">// (Less practical post-Merge but still a design flaw)</span>
        <span class="code-keyword">if</span>(<span class="code-keyword">uint256</span>(randomHash) % <span class="code-number">2</span> == <span class="code-number">0</span>) {
            (bool ok,) = msg.sender.<span class="code-function">call</span>{value: <span class="code-number">0.2</span> ether}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok);
        }
        commitBlock[msg.sender] = <span class="code-number">0</span>;
    }
}</code></div>
</div>

<h2>Commit-Reveal Scheme: How It Works and Its Limits</h2>

<div class="example">
  <div class="example-header">&#x1F512; Commit-Reveal — Two-Phase Randomness</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">CommitRevealRandom</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bytes32</span>) <span class="code-keyword">public</span> commits;
    <span class="code-keyword">uint256 public</span> combinedEntropy;
    <span class="code-keyword">bool public</span> revealed;

    <span class="code-comment">// PHASE 1: Each participant commits to a secret number</span>
    <span class="code-comment">// They submit: keccak256(secret) — the number is hidden</span>
    <span class="code-keyword">function</span> <span class="code-function">commit</span>(<span class="code-keyword">bytes32</span> commitment) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(commits[msg.sender] == <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>), <span class="code-string">"Already committed"</span>);
        commits[msg.sender] = commitment;
    }

    <span class="code-comment">// PHASE 2: Each participant reveals their secret</span>
    <span class="code-comment">// Contract verifies it matches the commitment, XORs into combined entropy</span>
    <span class="code-keyword">function</span> <span class="code-function">reveal</span>(<span class="code-keyword">uint256</span> secret) <span class="code-keyword">external</span> {
        <span class="code-keyword">bytes32</span> commitment = <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(secret));
        <span class="code-keyword">require</span>(commits[msg.sender] == commitment, <span class="code-string">"Wrong secret"</span>);

        combinedEntropy ^= secret;  <span class="code-comment">// XOR all secrets together</span>
        commits[msg.sender] = <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>);
    }

    <span class="code-comment">// ⚠️ LIMITATION 1: Last revealer controls the outcome</span>
    <span class="code-comment">// They can see everyone else's reveals and choose whether to reveal</span>
    <span class="code-comment">// Only reveal if combinedEntropy XOR theirSecret gives a winning number</span>
    <span class="code-comment">// If not favorable, don't reveal (forfeit deposit, grief the system)</span>

    <span class="code-comment">// ⚠️ LIMITATION 2: Participants can grief by never revealing</span>
    <span class="code-comment">// Forces a timeout and fallback mechanism</span>

    <span class="code-comment">// ⚠️ LIMITATION 3: Two-transaction UX friction — bad for games</span>
}</code></div>
</div>

<h2>Chainlink VRF: The Right Way</h2>

<div class="example">
  <div class="example-header">&#x2705; Chainlink VRF v2 Implementation</div>
  <div class="example-code"><code><span class="code-keyword">import</span> <span class="code-string">"@chainlink/contracts/src/v0.8/interfaces/VRFCoordinatorV2Interface.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@chainlink/contracts/src/v0.8/VRFConsumerBaseV2.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SecureLottery</span> <span class="code-keyword">is</span> <span class="code-function">VRFConsumerBaseV2</span> {
    <span class="code-function">VRFCoordinatorV2Interface</span> <span class="code-keyword">immutable</span> coordinator;

    <span class="code-keyword">uint64</span> <span class="code-keyword">immutable</span> subscriptionId;
    <span class="code-keyword">bytes32</span> <span class="code-keyword">immutable</span> keyHash;
    <span class="code-keyword">uint32 constant</span> CALLBACK_GAS_LIMIT = <span class="code-number">100000</span>;
    <span class="code-keyword">uint16 constant</span> REQUEST_CONFIRMATIONS = <span class="code-number">3</span>;
    <span class="code-keyword">uint32 constant</span> NUM_WORDS = <span class="code-number">1</span>;

    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">address</span>) <span class="code-keyword">public</span> requestToPlayer;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> requestToResult;

    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> _coordinator, <span class="code-keyword">uint64</span> _subscriptionId, <span class="code-keyword">bytes32</span> _keyHash)
        <span class="code-function">VRFConsumerBaseV2</span>(_coordinator) {
        coordinator = <span class="code-function">VRFCoordinatorV2Interface</span>(_coordinator);
        subscriptionId = _subscriptionId;
        keyHash = _keyHash;
    }

    <span class="code-comment">// Step 1: Player enters, VRF request is sent to Chainlink</span>
    <span class="code-keyword">function</span> <span class="code-function">enter</span>() <span class="code-keyword">external payable returns</span> (<span class="code-keyword">uint256</span> requestId) {
        <span class="code-keyword">require</span>(msg.value == <span class="code-number">0.1</span> ether);

        <span class="code-comment">// Request random words from Chainlink VRF</span>
        requestId = coordinator.<span class="code-function">requestRandomWords</span>(
            keyHash,
            subscriptionId,
            REQUEST_CONFIRMATIONS,
            CALLBACK_GAS_LIMIT,
            NUM_WORDS
        );

        requestToPlayer[requestId] = msg.sender;
    }

    <span class="code-comment">// Step 2: Chainlink calls this with verified random number (1-3 blocks later)</span>
    <span class="code-comment">// This is called by the VRF Coordinator — cannot be front-run or manipulated</span>
    <span class="code-keyword">function</span> <span class="code-function">fulfillRandomWords</span>(
        <span class="code-keyword">uint256</span> requestId,
        <span class="code-keyword">uint256</span>[] memory randomWords
    ) <span class="code-keyword">internal override</span> {
        <span class="code-keyword">address</span> player = requestToPlayer[requestId];
        <span class="code-keyword">uint256</span> randomResult = randomWords[<span class="code-number">0</span>] % <span class="code-number">100</span>;  <span class="code-comment">// 0-99</span>
        requestToResult[requestId] = randomResult;

        <span class="code-comment">// ✅ Player wins if result < 50 (50% chance)</span>
        <span class="code-comment">// randomWords[0] is generated off-chain with verifiable proof</span>
        <span class="code-comment">// The Chainlink oracle network must be compromised to manipulate this</span>
        <span class="code-keyword">if</span> (randomResult < <span class="code-number">50</span>) {
            (bool ok,) = player.<span class="code-function">call</span>{value: <span class="code-number">0.2</span> ether}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok);
        }
    }
}</code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Common VRF Mistakes</div>
  <p>Using VRF doesn't automatically fix all randomness issues. Common mistakes: (1) Requesting VRF randomness and making a decision in the same transaction — the request and fulfillment are separate. (2) Not validating that requestId in fulfillRandomWords came from your contract. (3) Re-using the same randomness word for multiple independent decisions — derive separate values from the single random word by hashing it with different indices.</p>
</div>

<h2>Foundry Test: Randomness Vulnerability Detection</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — Predict and Exploit blockhash Randomness</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">RandomnessExploitTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">BlockhashLottery</span> <span class="code-keyword">public</span> lottery;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        lottery = <span class="code-keyword">new</span> <span class="code-function">BlockhashLottery</span>();
        <span class="code-function">vm.deal</span>(address(lottery), <span class="code-number">10</span> ether);
    }

    <span class="code-comment">/// @notice Demonstrates that blockhash can be computed by an attacker contract</span>
    <span class="code-keyword">function</span> <span class="code-function">test_blockhashExploit</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> attacker = <span class="code-function">makeAddr</span>(<span class="code-string">"attacker"</span>);
        <span class="code-function">vm.deal</span>(attacker, <span class="code-number">1</span> ether);

        <span class="code-function">vm.prank</span>(attacker);
        lottery.<span class="code-function">commit</span>{value: <span class="code-number">0.1</span> ether}();

        <span class="code-keyword">uint256</span> committedBlock = block.number;

        <span class="code-comment">// Roll forward one block so the block hash is available</span>
        <span class="code-function">vm.roll</span>(block.number + <span class="code-number">1</span>);

        <span class="code-comment">// In same tx, the attacker contract can read blockhash(committedBlock)</span>
        <span class="code-comment">// and only call reveal() if the result is favorable</span>
        <span class="code-keyword">bytes32</span> knownHash = <span class="code-function">blockhash</span>(committedBlock);
        <span class="code-keyword">bool</span> wouldWin = <span class="code-keyword">uint256</span>(knownHash) % <span class="code-number">2</span> == <span class="code-number">0</span>;

        <span class="code-keyword">if</span> (wouldWin) {
            <span class="code-keyword">uint256</span> balanceBefore = attacker.balance;
            <span class="code-function">vm.prank</span>(attacker);
            lottery.<span class="code-function">reveal</span>();
            <span class="code-function">assertGt</span>(attacker.balance, balanceBefore, <span class="code-string">"Attacker should win"</span>);
        } <span class="code-keyword">else</span> {
            <span class="code-comment">// Don't reveal — forfeit 0.1 ETH to avoid losing</span>
            <span class="code-comment">// In practice, only reveal when you know you'll win</span>
        }
    }
}</code></div>
</div>

<h2>How Auditors Identify Randomness Bugs</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip</div>
  <p>When auditing a contract, search for: any use of <code>block.timestamp</code>, <code>block.prevrandao</code>, <code>blockhash</code>, or <code>block.number</code> in a <code>keccak256</code>, a modulo operation, or a conditional. If the output affects which address wins money, which NFT gets a rare trait, or any other valuable outcome — it's a vulnerability. The fix is always Chainlink VRF for genuine randomness needs.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Detection Patterns to Grep For</div>
  <div class="example-code"><code><span class="code-comment">// Slither command to find timestamp dependence:</span>
slither . --detect timestamp

<span class="code-comment">// Manual grep for suspicious randomness patterns:</span>
grep -rn <span class="code-string">"block.timestamp %"</span> src/
grep -rn <span class="code-string">"blockhash"</span> src/
grep -rn <span class="code-string">"block.prevrandao"</span> src/
grep -rn <span class="code-string">"keccak256.*block\."</span> src/

<span class="code-comment">// Patterns that are ALWAYS wrong for security-critical randomness:</span>
<span class="code-comment">// uint256(keccak256(abi.encodePacked(block.timestamp, msg.sender)))  ← predictable</span>
<span class="code-comment">// block.timestamp % n  ← manipulable by validator</span>
<span class="code-comment">// blockhash(block.number - 1)  ← miner withholding attack</span>
<span class="code-comment">// block.prevrandao % n  ← validator grinding attack</span></code></div>
</div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Bug</th><th>Impact</th></tr>
  </thead>
  <tbody>
    <tr><td>Meebits NFT</td><td>2021</td><td>blockhash for trait assignment</td><td>Attacker minted rare traits by predicting/controlling blockhash before reveal</td></tr>
    <tr><td>Fomo3D</td><td>2018</td><td>block.timestamp lottery</td><td>Key round outcomes could be influenced by timestamp manipulation</td></tr>
    <tr><td>SmartBillions</td><td>2017</td><td>blockhash predictability</td><td>Contract offered jackpot; attacker predicted blockhash to always win</td></tr>
    <tr><td>Roast Football</td><td>2018</td><td>block.number randomness</td><td>Outcome predictable from block data; lottery repeatedly exploited</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>There is no secure on-chain randomness without an external oracle.</strong> block.timestamp, blockhash, block.prevrandao — all are manipulable or predictable by validators.</li>
  <li><strong>Chainlink VRF is the correct solution.</strong> It generates randomness off-chain with a cryptographic proof that can be verified on-chain. Validators cannot manipulate it because the random number is committed before the transaction.</li>
  <li><strong>Commit-reveal provides partial protection but has griefing vectors.</strong> The last revealer can withhold their reveal to change the outcome. Use it only for non-high-stakes randomness where griefing is tolerable.</li>
  <li><strong>keccak256 of block variables is not randomness — it is obscured predictability.</strong> The inputs are all known to sophisticated attackers. Hashing known values does not create unknown values.</li>
  <li><strong>When auditing, treat all block-state modulo arithmetic as critical vulnerabilities.</strong> Any code pattern of the form <code>(block.timestamp % n)</code>, <code>(blockhash(x) % n)</code>, or <code>keccak256(block.*) % n</code> controlling financial outcomes is exploitable.</li>
</ul>

<div class="resources">
  <a href="https://docs.chain.link/vrf" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F517;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Chainlink VRF Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-120" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-120: Weak Sources of Randomness</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/development-recommendations/general/randomness/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Guide</div><div class="resource-title">Consensys: Secure Randomness Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Commit-Reveal Improvements and Best Practices</h2>

<div class="example">
  <div class="example-header">&#x2705; Improved Commit-Reveal with Griefing Penalty</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">ImprovedCommitReveal</span> {
    <span class="code-keyword">struct</span> <span class="code-function">Commitment</span> {
        <span class="code-keyword">bytes32</span> hash;
        <span class="code-keyword">uint256</span> blockNumber;
        <span class="code-keyword">bool</span> revealed;
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-function">Commitment</span>) <span class="code-keyword">public</span> commitments;
    <span class="code-keyword">uint256 public constant</span> REVEAL_WINDOW = <span class="code-number">100</span>;  <span class="code-comment">// blocks to reveal</span>
    <span class="code-keyword">uint256 public constant</span> DEPOSIT = <span class="code-number">0.1</span> ether;    <span class="code-comment">// griefing penalty</span>

    <span class="code-keyword">function</span> <span class="code-function">commit</span>(<span class="code-keyword">bytes32</span> secretHash) <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value == DEPOSIT, <span class="code-string">"Wrong deposit"</span>);
        <span class="code-keyword">require</span>(commitments[msg.sender].hash == <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>), <span class="code-string">"Already committed"</span>);
        commitments[msg.sender] = <span class="code-function">Commitment</span>({
            hash: secretHash,
            blockNumber: block.number,
            revealed: <span class="code-keyword">false</span>
        });
    }

    <span class="code-keyword">function</span> <span class="code-function">reveal</span>(<span class="code-keyword">uint256</span> secret) <span class="code-keyword">external</span> {
        <span class="code-function">Commitment</span> storage c = commitments[msg.sender];
        <span class="code-keyword">require</span>(c.hash != <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>), <span class="code-string">"No commitment"</span>);
        <span class="code-keyword">require</span>(!c.revealed, <span class="code-string">"Already revealed"</span>);
        <span class="code-keyword">require</span>(block.number > c.blockNumber, <span class="code-string">"Too early"</span>);
        <span class="code-keyword">require</span>(block.number <= c.blockNumber + REVEAL_WINDOW, <span class="code-string">"Window expired"</span>);
        <span class="code-keyword">require</span>(
            c.hash == <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(secret, msg.sender)),
            <span class="code-string">"Wrong secret"</span>
        );
        c.revealed = <span class="code-keyword">true</span>;
        <span class="code-comment">// Return deposit to honest revealer</span>
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: DEPOSIT}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
        <span class="code-comment">// Use secret as entropy source</span>
        <span class="code-function">_processOutcome</span>(secret);
    }

    <span class="code-comment">// If participant doesn't reveal in REVEAL_WINDOW blocks:</span>
    <span class="code-comment">// Anyone can slash them — they lose their deposit</span>
    <span class="code-comment">// This penalizes griefing (selective reveal)</span>
    <span class="code-keyword">function</span> <span class="code-function">slashExpired</span>(<span class="code-keyword">address</span> participant) <span class="code-keyword">external</span> {
        <span class="code-function">Commitment</span> storage c = commitments[participant];
        <span class="code-keyword">require</span>(c.hash != <span class="code-keyword">bytes32</span>(<span class="code-number">0</span>));
        <span class="code-keyword">require</span>(!c.revealed);
        <span class="code-keyword">require</span>(block.number > c.blockNumber + REVEAL_WINDOW, <span class="code-string">"Window not expired"</span>);
        <span class="code-keyword">delete</span> commitments[participant];
        <span class="code-comment">// Slash deposit — goes to contract treasury or slasher</span>
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: DEPOSIT / <span class="code-number">2</span>}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-keyword">function</span> <span class="code-function">_processOutcome</span>(<span class="code-keyword">uint256</span> secret) <span class="code-keyword">internal</span> { <span class="code-comment">/* use secret as entropy */</span> }
}</code></div>
</div>

<h2>block.prevrandao: Post-Merge Randomness Source</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; block.prevrandao — Better But Still Manipulable</div>
  <div class="example-code"><code><span class="code-comment">// After Ethereum's Merge (Sept 2022), block.difficulty was renamed block.prevrandao</span>
<span class="code-comment">// It now contains the RANDAO reveal value from the beacon chain</span>
<span class="code-comment">// RANDAO: validators XOR their secrets together to produce randomness</span>

<span class="code-comment">// Is block.prevrandao secure?</span>
<span class="code-comment">// BETTER than block.timestamp: not directly manipulable by timing</span>
<span class="code-comment">// WORSE than Chainlink VRF: validators can still manipulate it</span>

<span class="code-comment">// Validator manipulation of RANDAO:</span>
<span class="code-comment">// In the last slot of each epoch, the proposing validator knows the RANDAO value</span>
<span class="code-comment">// They can choose to reveal or not reveal their contribution</span>
<span class="code-comment">// "Last revealer" has ~1 bit of influence over the RANDAO value</span>
<span class="code-comment">// For a 50/50 lottery: this 1 bit is sufficient to guarantee winning</span>
<span class="code-comment">// Cost: validator loses one epoch's rewards (~2 ETH) to guarantee winning</span>
<span class="code-comment">// If jackpot > 2 ETH: attack is profitable</span>

<span class="code-comment">// Use for: non-critical randomness, tie-breaking, UI shuffling</span>
<span class="code-comment">// Avoid for: lotteries, NFT trait rarity, any high-value random selection</span>
<span class="code-keyword">uint256</span> rand = block.prevrandao;  <span class="code-comment">// ← Fine for low stakes, bad for high stakes</span></code></div>
</div>

<h2>Chainlink VRF Common Implementation Mistakes</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Mistake</th><th>What Happens</th><th>Correct Approach</th></tr>
  </thead>
  <tbody>
    <tr><td>Making game decision in requestRandomWords()</td><td>Random words not available yet — callback hasn't fired</td><td>Make decisions only in fulfillRandomWords()</td></tr>
    <tr><td>Not validating requestId in callback</td><td>Malicious contract can call fulfillRandomWords() directly</td><td>Check msg.sender == VRF coordinator</td></tr>
    <tr><td>Using one word for multiple independent decisions</td><td>Correlated randomness — not truly independent</td><td>Derive separate values: keccak(word, index)</td></tr>
    <tr><td>No fallback if VRF request fails</td><td>Game or lottery is permanently stuck</td><td>Add timeout + manual resolution mechanism</td></tr>
    <tr><td>Insufficient LINK balance</td><td>VRF request silently fails or reverts</td><td>Monitor LINK balance and top up automatically</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Block variables (<code>block.timestamp</code>, <code>block.prevrandao</code>, <code>blockhash</code>) are not random — miners/validators have varying degrees of influence over them and all values are known or computable before transaction inclusion.</li>
  <li>Any on-chain computation of "randomness" is deterministic and can be predicted or manipulated by a contract executing in the same block.</li>
  <li>Chainlink VRF v2+ is the industry standard for on-chain randomness — use it for any application where unpredictability matters for fairness or security.</li>
  <li>Commit-reveal schemes are a viable VRF alternative for applications that can tolerate two-transaction flows and can handle griefing (the revealer refusing to reveal).</li>
  <li>The <code>blockhash</code> function only returns non-zero values for the last 256 blocks — using it for older blocks silently returns zero, which can be predicted and exploited.</li>
  <li>Post-Merge <code>block.prevrandao</code> is generated from the RANDAO mix, which has 1-bit manipulation potential per validator — not suitable for high-value applications.</li>
</ul>

<div class="resources">
  <a href="https://docs.chain.link/vrf" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Chainlink VRF v2+ Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/consensus-mechanisms/pos/faqs/#is-randao-a-good-source-of-randomness" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Ethereum.org — RANDAO and Randomness Security</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/random-number-generation-in-solidity" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">OpenZeppelin — Random Number Generation in Solidity</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Entropy Accumulation Anti-Patterns</h2>

<p>Some developers attempt to increase apparent randomness by combining multiple block variables or hashing user-provided data together. These approaches still fail because the entire set of inputs is available to a contract in the same block, allowing on-chain exploitation.</p>

<div class="example">
  <div class="example-header">Why "Combined" On-Chain Entropy Still Fails</div>
  <div class="example-code"><code><span class="code-comment">// ❌ STILL VULNERABLE: Combining block variables doesn't add entropy</span>
<span class="code-keyword">function</span> <span class="code-function">badRandom</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(keccak256(abi.<span class="code-function">encodePacked</span>(
        block.timestamp,
        block.prevrandao,          <span class="code-comment">// Validator can manipulate (1 bit)</span>
        block.coinbase,            <span class="code-comment">// Known — the block proposer</span>
        block.gaslimit,            <span class="code-comment">// Predictable</span>
        msg.sender,                <span class="code-comment">// Attacker controls this</span>
        tx.gasprice                <span class="code-comment">// Attacker controls this</span>
    )));
}
<span class="code-comment">// An attacker contract can compute this EXACT value before calling
// and simulate different inputs (try different gasprice values) until
// the result gives a winning lottery ticket</span>

<span class="code-comment">// ❌ Also broken: keccak256 of user-supplied "salt"</span>
<span class="code-keyword">function</span> <span class="code-function">userSaltRandom</span>(bytes32 salt) <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// Attacker can brute-force salt values until they get desired output</span>
    <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(keccak256(abi.<span class="code-function">encodePacked</span>(block.timestamp, salt)));
}</code></div>
</div>

<h2>Foundry Test for VRF Dependency Verification</h2>

<div class="example">
  <div class="example-header">Verifying VRF Integration Cannot Be Bypassed</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VRFSecurityTest</span> <span class="code-keyword">is</span> Test {
    VRFConsumer consumer;
    VRFCoordinatorV2_5Mock coordinator;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        coordinator = <span class="code-keyword">new</span> VRFCoordinatorV2_5Mock(<span class="code-number">0.1</span> ether, <span class="code-number">1e9</span>);
        <span class="code-keyword">uint256</span> subId = coordinator.<span class="code-function">createSubscription</span>();
        coordinator.<span class="code-function">fundSubscription</span>(subId, <span class="code-number">10</span> ether);
        consumer = <span class="code-keyword">new</span> VRFConsumer(subId, address(coordinator));
        coordinator.<span class="code-function">addConsumer</span>(subId, address(consumer));
    }

    <span class="code-comment">// ✅ Verify: result not set until VRF callback fires</span>
    <span class="code-keyword">function</span> <span class="code-function">test_ResultPendingUntilFulfillment</span>() <span class="code-keyword">public</span> {
        consumer.<span class="code-function">requestRandom</span>();
        <span class="code-comment">// Before fulfillment, result should be 0 or "pending"</span>
        <span class="code-keyword">assertEq</span>(consumer.<span class="code-function">lastResult</span>(), <span class="code-number">0</span>);

        <span class="code-comment">// Simulate VRF fulfillment from coordinator</span>
        coordinator.<span class="code-function">fulfillRandomWords</span>(<span class="code-number">1</span>, address(consumer));

        <span class="code-comment">// After fulfillment, result is non-zero</span>
        <span class="code-keyword">assertGt</span>(consumer.<span class="code-function">lastResult</span>(), <span class="code-number">0</span>);
    }

    <span class="code-comment">// ✅ Verify: only coordinator can call rawFulfillRandomWords</span>
    <span class="code-keyword">function</span> <span class="code-function">test_OnlyCoordinatorCanFulfill</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">uint256</span>[] memory words = <span class="code-keyword">new</span> <span class="code-keyword">uint256</span>[](<span class="code-number">1</span>);
        words[<span class="code-number">0</span>] = <span class="code-number">12345</span>;
        vm.<span class="code-function">expectRevert</span>();
        <span class="code-comment">// Attacker tries to inject their own "random" value</span>
        consumer.<span class="code-function">rawFulfillRandomWords</span>(<span class="code-number">1</span>, words);
    }
}</code></div>
</div>
