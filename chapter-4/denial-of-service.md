---
layout: lesson
title: "Denial of Service Attacks"
lesson_id: "l4-5"
lesson_slug: "denial-of-service"
chapter_id: 4
lesson_order: 5
level: advanced
time: "45 min"
---

<p>A Denial of Service (DoS) attack in smart contracts is any technique that makes a function permanently or temporarily uncallable, even if the attacker gains no direct financial profit. In traditional web security, DoS is temporary — restart the server and you're fine. On the blockchain, a permanently bricked function is catastrophic: no upgrades, no recovery, no rollback. Understanding the five DoS patterns is essential for every auditor.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Unlike financial exploits, DoS vulnerabilities may not produce immediate obvious losses. They can instead prevent a protocol from ever functioning correctly again — locking funds indefinitely, breaking governance permanently, or preventing emergency withdrawals that could save user deposits.</p>
</div>

<h2>Type 1: Unbounded Loop DoS</h2>

<p>Any loop that iterates over a dynamically-sized collection is a potential DoS vector. If an attacker can add entries to the collection (by depositing, registering, bidding, etc.), they can grow it until the function exceeds the block gas limit and becomes permanently uncallable.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Unbounded Loop — Distribution That Can Be Bricked</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">UnboundedLoopVulnerable</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> participants;
    <span class="code-keyword">uint256 public</span> totalPrize;

    <span class="code-keyword">function</span> <span class="code-function">enter</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value >= <span class="code-number">0.01</span> ether);
        participants.<span class="code-function">push</span>(msg.sender);
        totalPrize += msg.value;
    }

    <span class="code-comment">// ❌ Iterates ALL participants every call</span>
    <span class="code-comment">// 10,000 participants × ~5000 gas each = 50M gas → exceeds block limit (~30M)</span>
    <span class="code-comment">// Attacker registers thousands of addresses → distributePrize() is permanently bricked</span>
    <span class="code-keyword">function</span> <span class="code-function">distributePrize</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> share = totalPrize / participants.length;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < participants.length; i++) {
            <span class="code-comment">// Each iteration: SLOAD + external call + SSTORE</span>
            (bool ok,) = participants[i].<span class="code-function">call</span>{value: share}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok);
        }
    }
}

<span class="code-comment">// ✅ FIXED: Pagination — process N participants per call</span>
<span class="code-keyword">contract</span> <span class="code-function">PaginatedDistribution</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> participants;
    <span class="code-keyword">uint256 public</span> lastProcessedIndex;
    <span class="code-keyword">uint256 public constant</span> BATCH_SIZE = <span class="code-number">100</span>;

    <span class="code-keyword">function</span> <span class="code-function">distributeBatch</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> share = address(<span class="code-keyword">this</span>).balance / participants.length;
        <span class="code-keyword">uint256</span> end = lastProcessedIndex + BATCH_SIZE;
        <span class="code-keyword">if</span> (end > participants.length) end = participants.length;

        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = lastProcessedIndex; i < end; ) {
            (bool ok,) = participants[i].<span class="code-function">call</span>{value: share}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok);
            <span class="code-keyword">unchecked</span> { ++i; }
        }
        lastProcessedIndex = end;
    }
}</code></div>

<h2>Type 2: Push Payment DoS</h2>

<p>When a contract pushes ETH to multiple recipients in sequence, a single recipient that always reverts can block the entire distribution. This is different from unbounded loop DoS — even one malicious participant can permanently break the function.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Push Payment DoS — One Revert Blocks Everyone</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">PushPaymentVulnerable</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> winners;

    <span class="code-comment">// ❌ If ANY winner's receive() reverts, the whole function fails</span>
    <span class="code-comment">// Attacker enters with a contract that always reverts on receive()</span>
    <span class="code-comment">// No legitimate winner ever gets paid</span>
    <span class="code-keyword">function</span> <span class="code-function">payWinners</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> share = address(<span class="code-keyword">this</span>).balance / winners.length;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < winners.length; i++) {
            (bool ok,) = winners[i].<span class="code-function">call</span>{value: share}(<span class="code-string">""</span>);
            <span class="code-keyword">require</span>(ok, <span class="code-string">"Payment failed"</span>);  <span class="code-comment">// ❌ One failure blocks all</span>
        }
    }
}

<span class="code-comment">// The griefing contract — always reverts ETH reception</span>
<span class="code-keyword">contract</span> <span class="code-function">GrieferContract</span> {
    <span class="code-keyword">receive</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">revert</span>(<span class="code-string">"I refuse ETH"</span>);  <span class="code-comment">// Permanently blocks payWinners()</span>
    }
}

<span class="code-comment">// ✅ FIXED: Pull payment pattern</span>
<span class="code-keyword">contract</span> <span class="code-function">PullPaymentFixed</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> pendingWithdrawals;

    <span class="code-keyword">function</span> <span class="code-function">allocateWinnings</span>(<span class="code-keyword">address</span>[] calldata winners) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> share = address(<span class="code-keyword">this</span>).balance / winners.length;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < winners.length; ) {
            pendingWithdrawals[winners[i]] += share;  <span class="code-comment">// ✅ Record, don't push</span>
            <span class="code-keyword">unchecked</span> { ++i; }
        }
    }

    <span class="code-comment">// ✅ Each winner pulls their own funds — one failure doesn't affect others</span>
    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = pendingWithdrawals[msg.sender];
        <span class="code-keyword">require</span>(amount > <span class="code-number">0</span>, <span class="code-string">"Nothing to withdraw"</span>);
        pendingWithdrawals[msg.sender] = <span class="code-number">0</span>;
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"Withdrawal failed"</span>);
    }
}</code></div>

<h2>Type 3: Block Gas Limit DoS</h2>

<p>The Ethereum block gas limit is approximately 30 million gas. Any single function call that approaches this limit is vulnerable. An attacker can craft inputs that make the function use exactly that much gas — enough to fail, not enough to succeed.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Block Gas Limit Attack</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">GasLimitVulnerable</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>[]) <span class="code-keyword">public</span> userOrders;

    <span class="code-comment">// ❌ No limit on orders per user — attacker submits millions of orders</span>
    <span class="code-keyword">function</span> <span class="code-function">submitOrder</span>(<span class="code-keyword">uint256</span> orderId) <span class="code-keyword">external</span> {
        userOrders[msg.sender].<span class="code-function">push</span>(orderId);
    }

    <span class="code-comment">// ❌ Iterates ALL orders — attacker causes gas exhaustion</span>
    <span class="code-keyword">function</span> <span class="code-function">cancelAllOrders</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span>[] storage orders = userOrders[msg.sender];
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < orders.length; i++) {
            <span class="code-function">_cancelOrder</span>(orders[i]);  <span class="code-comment">// Each cancel is ~50k gas</span>
        }
        <span class="code-keyword">delete</span> userOrders[msg.sender];
    }

    <span class="code-comment">// ✅ FIX: Cap the number of orders per user</span>
    <span class="code-keyword">uint256 public constant</span> MAX_ORDERS = <span class="code-number">100</span>;

    <span class="code-keyword">function</span> <span class="code-function">submitOrderSafe</span>(<span class="code-keyword">uint256</span> orderId) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(userOrders[msg.sender].length < MAX_ORDERS, <span class="code-string">"Max orders reached"</span>);
        userOrders[msg.sender].<span class="code-function">push</span>(orderId);
    }
    
    <span class="code-keyword">function</span> <span class="code-function">_cancelOrder</span>(<span class="code-keyword">uint256</span>) <span class="code-keyword">internal</span> { <span class="code-comment">/* implementation */</span> }
}</code></div>

<h2>Type 4: External Call Revert DoS</h2>

<p>When Contract A's core functionality requires calling Contract B, and Contract B can be set to always revert, Contract B holds Contract A hostage. This is especially dangerous in governance and auction patterns.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; External Call Revert — Auction Hostage Pattern</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BadAuction</span> {
    <span class="code-keyword">address public</span> currentLeader;
    <span class="code-keyword">uint256 public</span> currentBid;

    <span class="code-comment">// ❌ Must refund the old leader before accepting new bid</span>
    <span class="code-comment">// Old leader can be a contract that reverts on receive()</span>
    <span class="code-comment">// Nobody can outbid them — they win by default</span>
    <span class="code-keyword">function</span> <span class="code-function">bid</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value > currentBid, <span class="code-string">"Bid too low"</span>);

        <span class="code-comment">// ❌ Refund to old leader — can be blocked by a malicious contract</span>
        (bool ok,) = currentLeader.<span class="code-function">call</span>{value: currentBid}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok, <span class="code-string">"Refund failed"</span>);  <span class="code-comment">// ← This is the DoS vector</span>

        currentLeader = msg.sender;
        currentBid = msg.value;
    }
}

<span class="code-comment">// ✅ FIXED: Use pull pattern — refunds are stored, not sent immediately</span>
<span class="code-keyword">contract</span> <span class="code-function">SafeAuction</span> {
    <span class="code-keyword">address public</span> currentLeader;
    <span class="code-keyword">uint256 public</span> currentBid;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> refunds;

    <span class="code-keyword">function</span> <span class="code-function">bid</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value > currentBid, <span class="code-string">"Bid too low"</span>);
        refunds[currentLeader] += currentBid;  <span class="code-comment">// ✅ Queue the refund</span>
        currentLeader = msg.sender;
        currentBid = msg.value;
    }

    <span class="code-keyword">function</span> <span class="code-function">claimRefund</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = refunds[msg.sender];
        <span class="code-keyword">require</span>(amount > <span class="code-number">0</span>, <span class="code-string">"No refund"</span>);
        refunds[msg.sender] = <span class="code-number">0</span>;
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}</code></div>

<h2>Type 5: Griefing with ETH — Balance Invariant Attacks</h2>

<p>Some contracts use <code>address(this).balance</code> in conditional logic or require statements. Since ETH can be force-sent via <code>selfdestruct</code>, an attacker can grief a contract by pushing it into a state where its own balance invariant is violated.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Balance Invariant Griefing</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BalanceInvariantVulnerable</span> {
    <span class="code-keyword">uint256 public</span> trackedBalance;

    <span class="code-comment">// ❌ Checks that actual balance == tracked balance</span>
    <span class="code-comment">// Force-sending ETH breaks this forever</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(
            address(<span class="code-keyword">this</span>).balance == trackedBalance + msg.value,
            <span class="code-string">"Balance mismatch"</span>
        );
        trackedBalance += msg.value;
    }
    <span class="code-comment">// After force-send: balance > trackedBalance → deposit() reverts forever</span>

    <span class="code-comment">// ✅ FIX: Use >= instead of == for balance checks</span>
    <span class="code-keyword">function</span> <span class="code-function">depositFixed</span>() <span class="code-keyword">external payable</span> {
        trackedBalance += msg.value;  <span class="code-comment">// Track internally, don't check actual balance</span>
    }
}</code></div>

<h2>Circuit Breakers: Emergency Stop Pattern</h2>

<div class="example">
  <div class="example-header">&#x1F6D1; Circuit Breaker Pattern</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">CircuitBreaker</span> {
    <span class="code-keyword">bool public</span> paused;
    <span class="code-keyword">address public</span> admin;

    <span class="code-keyword">modifier</span> <span class="code-function">whenNotPaused</span>() {
        <span class="code-keyword">require</span>(!paused, <span class="code-string">"Contract is paused"</span>);
        _;
    }

    <span class="code-comment">// Admin can pause to halt an ongoing DoS attack</span>
    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Not admin"</span>);
        paused = <span class="code-keyword">true</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">unpause</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Not admin"</span>);
        paused = <span class="code-keyword">false</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">criticalFunction</span>() <span class="code-keyword">external</span> <span class="code-function">whenNotPaused</span> {
        <span class="code-comment">// Protected by circuit breaker</span>
    }
}</code></div>

<h2>Foundry Test: Loop DoS and Pull Payment Fix</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — DoS Patterns</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">DoSTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">PushPaymentVulnerable</span> <span class="code-keyword">public</span> vuln;
    <span class="code-function">PullPaymentFixed</span> <span class="code-keyword">public</span> fixed_contract;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        vuln = <span class="code-keyword">new</span> <span class="code-function">PushPaymentVulnerable</span>();
        fixed_contract = <span class="code-keyword">new</span> <span class="code-function">PullPaymentFixed</span>();
    }

    <span class="code-comment">/// @notice Push payment is bricked by a single reverting recipient</span>
    <span class="code-keyword">function</span> <span class="code-function">test_pushPaymentDoS</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> alice = <span class="code-function">makeAddr</span>(<span class="code-string">"alice"</span>);
        <span class="code-function">GrieferContract</span> griefer = <span class="code-keyword">new</span> <span class="code-function">GrieferContract</span>();

        <span class="code-keyword">address</span>[] memory winners = <span class="code-keyword">new</span> <span class="code-keyword">address</span>[](<span class="code-number">2</span>);
        winners[<span class="code-number">0</span>] = alice;
        winners[<span class="code-number">1</span>] = address(griefer);  <span class="code-comment">// Griefer is in the winner list</span>

        <span class="code-function">vm.deal</span>(address(vuln), <span class="code-number">2</span> ether);

        <span class="code-comment">// payWinners() reverts because griefer refuses ETH</span>
        <span class="code-function">vm.expectRevert</span>();
        vuln.<span class="code-function">payWinners</span>();

        <span class="code-comment">// Alice never gets paid — DoS is complete</span>
        <span class="code-function">assertEq</span>(alice.balance, <span class="code-number">0</span>);
    }

    <span class="code-comment">/// @notice Pull payment is unaffected by reverting recipients</span>
    <span class="code-keyword">function</span> <span class="code-function">test_pullPayment_notAffectedByGriefer</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> alice = <span class="code-function">makeAddr</span>(<span class="code-string">"alice"</span>);
        <span class="code-function">GrieferContract</span> griefer = <span class="code-keyword">new</span> <span class="code-function">GrieferContract</span>();

        <span class="code-keyword">address</span>[] memory winners = <span class="code-keyword">new</span> <span class="code-keyword">address</span>[](<span class="code-number">2</span>);
        winners[<span class="code-number">0</span>] = alice;
        winners[<span class="code-number">1</span>] = address(griefer);

        <span class="code-function">vm.deal</span>(address(fixed_contract), <span class="code-number">2</span> ether);
        fixed_contract.<span class="code-function">allocateWinnings</span>(winners);

        <span class="code-comment">// Alice withdraws successfully even though griefer exists</span>
        <span class="code-function">vm.prank</span>(alice);
        fixed_contract.<span class="code-function">withdraw</span>();
        <span class="code-function">assertEq</span>(alice.balance, <span class="code-number">1</span> ether);  <span class="code-comment">// Alice gets her share</span>
    }
}</code></div>

<h2>Real-World Exploits and Examples</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>DoS Type</th><th>Impact</th></tr>
  </thead>
  <tbody>
    <tr><td>King of Ether</td><td>2016</td><td>Push Payment DoS</td><td>New bids permanently blocked when king was a contract</td></tr>
    <tr><td>GovernorBravo</td><td>2021</td><td>Quorum manipulation</td><td>Attacker could prevent proposals from passing quorum by borrowing/voting/returning tokens</td></tr>
    <tr><td>Fomo3D</td><td>2018</td><td>Block stuffing</td><td>Attacker filled blocks with high-gas-price transactions to prevent others from calling end()</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Never iterate over unbounded arrays in a single transaction.</strong> Any collection that users can add to is a DoS target. Always cap the size or use pagination with an index pointer.</li>
  <li><strong>Prefer pull payment over push payment for ETH distributions.</strong> If you push ETH to users in a loop, one reverting recipient blocks everyone. Let users withdraw their own funds.</li>
  <li><strong>Never rely on address(this).balance for critical logic.</strong> ETH can be force-sent via selfdestruct. Use explicit accounting variables instead.</li>
  <li><strong>Account for gas costs when designing loops.</strong> Calculate the maximum possible iterations multiplied by the gas cost per iteration. If it can approach 30M, redesign the function.</li>
  <li><strong>Add circuit breakers to high-value contracts.</strong> Even if you cannot prevent a DoS, being able to pause the contract gives you time to fix the underlying issue.</li>
</ul>

<div class="resources">
  <a href="https://swcregistry.io/docs/SWC-113" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Reference</div><div class="resource-title">SWC-113: DoS with Failed Call</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/attacks/denial-of-service/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Guide</div><div class="resource-title">Consensys: DoS Attack Patterns</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>DoS Detection: Slither and Manual Patterns</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Detecting DoS Vulnerabilities</div>
  <div class="example-code"><code><span class="code-comment">// Slither detectors for DoS patterns:</span>
slither . --detect calls-loop              <span class="code-comment"># External calls inside loops</span>
slither . --detect costly-loop             <span class="code-comment"># Loops that could be gas-expensive</span>
slither . --detect msg-value-loop          <span class="code-comment"># msg.value used in loops</span>

<span class="code-comment">// Manual patterns to look for in code review:</span>
<span class="code-comment">// 1. Any for/while loop over a dynamic array that users can append to</span>
<span class="code-comment">// 2. External calls inside loops without try/catch</span>
<span class="code-comment">// 3. require(address(this).balance == X) — force-sendable</span>
<span class="code-comment">// 4. Direct push payments in batch operations</span>
<span class="code-comment">// 5. Whitelisted addresses that must be iterable for payouts</span>

<span class="code-comment">// Gas calculation for loop safety:</span>
<span class="code-comment">// Max safe iterations = blockGasLimit / gasPerIteration</span>
<span class="code-comment">// blockGasLimit ≈ 30_000_000 gas</span>
<span class="code-comment">// Typical iteration (SLOAD + SSTORE + external call) ≈ 15,000 gas</span>
<span class="code-comment">// Max safe iterations ≈ 30_000_000 / 15_000 = 2,000 iterations</span>
<span class="code-comment">// If your loop can ever have more than ~1000 iterations, redesign it</span></code></div>
</div>

<h2>Whitelisting and Rate Limiting as DoS Defenses</h2>

<div class="example">
  <div class="example-header">&#x1F512; Whitelisting — Prevent Unbounded Participant Sets</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">WhitelistedDistribution</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> whitelisted;
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> participants;
    <span class="code-keyword">address public</span> admin;
    <span class="code-keyword">uint256 public constant</span> MAX_PARTICIPANTS = <span class="code-number">500</span>;

    <span class="code-comment">// ✅ Only admin can add participants — prevents unbounded growth</span>
    <span class="code-keyword">function</span> <span class="code-function">addParticipant</span>(<span class="code-keyword">address</span> participant) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Not admin"</span>);
        <span class="code-keyword">require</span>(!whitelisted[participant], <span class="code-string">"Already whitelisted"</span>);
        <span class="code-keyword">require</span>(participants.length < MAX_PARTICIPANTS, <span class="code-string">"Max participants reached"</span>);
        whitelisted[participant] = <span class="code-keyword">true</span>;
        participants.<span class="code-function">push</span>(participant);
    }

    <span class="code-comment">// Safe to iterate: admin controls size, capped at MAX_PARTICIPANTS</span>
    <span class="code-comment">// MAX_PARTICIPANTS (500) × ~5000 gas = 2.5M gas — well within block limit</span>
    <span class="code-keyword">function</span> <span class="code-function">distribute</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> share = address(<span class="code-keyword">this</span>).balance / participants.length;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < participants.length; ) {
            (bool ok,) = participants[i].<span class="code-function">call</span>{value: share}(<span class="code-string">""</span>);
            <span class="code-keyword">if</span> (!ok) {
                <span class="code-comment">// Failed payments go to a rescue account — don't block others</span>
                pendingRescue[participants[i]] += share;
            }
            <span class="code-keyword">unchecked</span> { ++i; }
        }
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> pendingRescue;
}

<span class="code-comment">// Rate limiting: prevent DoS by limiting how often a function can be called</span>
<span class="code-keyword">contract</span> <span class="code-function">RateLimitedOperation</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> lastActionTime;
    <span class="code-keyword">uint256 public constant</span> COOLDOWN = <span class="code-number">1</span> hours;

    <span class="code-keyword">function</span> <span class="code-function">expensiveOperation</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// ✅ Rate limit prevents a single address from spamming</span>
        <span class="code-keyword">require</span>(
            block.timestamp >= lastActionTime[msg.sender] + COOLDOWN,
            <span class="code-string">"Rate limited — wait before next action"</span>
        );
        lastActionTime[msg.sender] = block.timestamp;
        <span class="code-comment">// Expensive operation...</span>
    }
}</code></div>
</div>

<h2>DoS Risk Classification Table</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Pattern</th><th>DoS Type</th><th>Exploitability</th><th>Fix</th></tr>
  </thead>
  <tbody>
    <tr><td>for loop over users[]</td><td>Unbounded loop</td><td>Anyone who enters</td><td>Paginate or cap array size</td></tr>
    <tr><td>push ETH to recipients[]</td><td>Push payment DoS</td><td>One reverting recipient</td><td>Pull payment pattern</td></tr>
    <tr><td>require(address(this).balance == x)</td><td>Balance invariant griefing</td><td>Selfdestruct attack</td><td>Use tracked variable, not raw balance</td></tr>
    <tr><td>External call that must succeed</td><td>External revert DoS</td><td>Controlled recipient</td><td>Try/catch or pull pattern</td></tr>
    <tr><td>No function caps</td><td>Block stuffing</td><td>High gas price</td><td>Gas efficient design + circuit breaker</td></tr>
  </tbody>
</table>

<h2>Resource Exhaustion via Storage Writes</h2>

<p>Writing to storage is one of the most gas-expensive operations in the EVM (20,000 gas for a cold write). An attacker who can trigger many storage writes at the protocol's expense can exhaust the block gas limit and cause DoS. This is different from the unbounded loop pattern — even a loop with one iteration can be expensive if each iteration writes many slots.</p>

<div class="example">
  <div class="example-header">Storage Write Exhaustion via Approval Spam</div>
  <div class="example-code"><code><span class="code-comment">// ❌ VULNERABLE: Protocol writes to storage for every depositor interaction
// Attacker creates 1000 accounts, each calling register() once</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableRegistry</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => UserInfo) <span class="code-keyword">public</span> users;
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> allUsers;   <span class="code-comment">// Protocol iterates this on every reward distribution</span>

    <span class="code-keyword">function</span> <span class="code-function">register</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(!users[msg.sender].registered, <span class="code-string">"Already registered"</span>);
        users[msg.sender] = UserInfo({registered: <span class="code-keyword">true</span>, balance: <span class="code-number">0</span>});
        allUsers.<span class="code-function">push</span>(msg.sender);   <span class="code-comment">// Grows array unboundedly</span>
    }

    <span class="code-comment">// Iterates ALL users — DoSed once allUsers is large enough</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>(<span class="code-keyword">uint256</span> total) <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < allUsers.length; ++i) {
            users[allUsers[i]].balance += total / allUsers.length;
        }
    }
}

<span class="code-comment">// ✅ FIXED: Use claimable rewards pattern — distribute is off-chain/lazy</span>
<span class="code-keyword">contract</span> <span class="code-function">LazyRewards</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> rewardPerShare;      <span class="code-comment">// Cumulative, increases over time</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> rewardDebt;

    <span class="code-comment">// Claim is O(1) — no loop, no per-user write during distribution</span>
    <span class="code-keyword">function</span> <span class="code-function">claimReward</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> pending = (userShares[msg.sender] * rewardPerShare) / <span class="code-number">1e18</span>
                        - rewardDebt[msg.sender];
        rewardDebt[msg.sender] = (userShares[msg.sender] * rewardPerShare) / <span class="code-number">1e18</span>;
        <span class="code-keyword">if</span> (pending > <span class="code-number">0</span>) _transfer(msg.sender, pending);
    }
}</code></div>
</invoke></div>

<h2>Griefing via Minimum Deposit/Dust Attacks</h2>

<p>Some protocols implement per-position accounting that becomes expensive when there are many tiny positions. An attacker creates thousands of dust positions (below dust thresholds) to inflate protocol storage and increase the cost of normal operations.</p>

<div class="example">
  <div class="example-header">Dust Position Griefing Defense</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">DustResistantLending</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MIN_POSITION_SIZE = <span class="code-number">0.01</span> ether; <span class="code-comment">// Minimum viable position</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MAX_POSITIONS_PER_BLOCK = <span class="code-number">50</span>;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> positionsOpenedInBlock;

    <span class="code-keyword">modifier</span> <span class="code-function">antiDust</span>(<span class="code-keyword">uint256</span> amount) {
        <span class="code-keyword">require</span>(amount >= MIN_POSITION_SIZE, <span class="code-string">"Position below minimum"</span>);
        <span class="code-keyword">require</span>(
            positionsOpenedInBlock[block.number] < MAX_POSITIONS_PER_BLOCK,
            <span class="code-string">"Too many positions this block"</span>
        );
        positionsOpenedInBlock[block.number]++;
        _;
    }

    <span class="code-keyword">function</span> <span class="code-function">openPosition</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> <span class="code-function">antiDust</span>(amount) {
        <span class="code-comment">// Open lending position</span>
    }
}</code></div>
</div>

<h2>Key Takeaways</h2>
<ul>
  <li>Unbounded loops are the most common DoS vector — any loop that iterates over a user-controlled or growing collection is a ticking time bomb.</li>
  <li>Replace push payment distributions with pull claim patterns — instead of iterating all recipients, let each user claim their own share on demand.</li>
  <li>External calls that can revert (including ETH transfers to contracts) should never gate critical protocol functions — use try/catch or track failures separately.</li>
  <li>Griefing via ETH force-send (selfdestruct) or dust position spam can break protocols that rely on exact balance accounting or per-position iteration.</li>
  <li>Rate limiting at the contract level (max operations per block, minimum sizes) is a valid defense against systematic griefing attacks.</li>
  <li>The MasterChef/SushiSwap reward-per-share pattern (O(1) claiming) is the standard replacement for O(n) reward distribution across DeFi.</li>
</ul>

<div class="resources">
  <a href="https://consensys.github.io/smart-contract-best-practices/attacks/denial-of-service/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Consensys — Denial of Service Attack Patterns</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/utils#PullPayment" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">OpenZeppelin PullPayment Pattern</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/nickmudge/ethereum-security-resources" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Repository</div><div class="resource-title">Ethereum Security Resources — DoS Patterns</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
