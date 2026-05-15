---
layout: lesson
title: "Governance Attack Vectors"
lesson_id: "l5-5"
lesson_slug: "governance-attacks"
chapter_id: 5
lesson_order: 5
level: advanced
time: "40 min"
---

<p>On-chain governance is the mechanism by which token holders collectively make decisions about a protocol — upgrading contracts, setting parameters, managing treasuries. It sounds democratic and decentralized. But governance systems introduce their own attack surface: flash loan governance attacks, whale manipulation, malicious proposal execution, and quorum manipulation. In April 2022, the Beanstalk protocol was drained of $182M in a single transaction using flash-borrowed governance tokens. Understanding how governance fails is critical to designing and auditing safe protocols.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; How On-Chain Governance Works</div>
  <p>A standard governance lifecycle: (1) A token holder with enough tokens creates a proposal. (2) A voting period begins (typically 2-7 days). (3) If quorum is reached and the vote passes, the proposal enters a timelock queue. (4) After the timelock delay (typically 24-72 hours), anyone can execute the queued proposal. The timelock is designed to give users time to exit if they disagree with the outcome.</p>
</div>

<h2>Flash Loan Governance Attack: Beanstalk ($182M)</h2>

<p>Beanstalk used a governance system where votes were counted at the time of proposal execution — not at the time of proposal creation or at a historical snapshot. This meant an attacker could borrow governance tokens, vote, and execute — all within one transaction.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Beanstalk Flash Loan Governance Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// Beanstalk's BIP (Beanstalk Improvement Proposal) execution flaw</span>
<span class="code-comment">// Votes were read at execution time, not at snapshot time</span>

<span class="code-comment">// Attacker's single transaction (April 17, 2022):</span>

<span class="code-comment">// Step 1: Flash borrow $1B worth of stablecoins</span>
flashLoan.<span class="code-function">borrow</span>(<span class="code-number">350_000_000e6</span> USDC + more);

<span class="code-comment">// Step 2: Deposit into Beanstalk to get massive voting power</span>
beanstalk.<span class="code-function">depositLP</span>(allStablecoins);
<span class="code-comment">// Attacker now held 79% of all deposited Stalk (governance tokens)</span>

<span class="code-comment">// Step 3: Beanstalk had an "emergency governance" mechanism</span>
<span class="code-comment">// that allowed immediate execution of proposals with >2/3 majority</span>
<span class="code-comment">// — bypassing the timelock entirely</span>

<span class="code-comment">// Step 4: Vote on the attacker's pre-planted malicious proposal</span>
<span class="code-comment">// With 79% of votes: automatic supermajority → immediate execution</span>
beanstalk.<span class="code-function">vote</span>(maliciousBIP);       <span class="code-comment">// 79% support</span>
beanstalk.<span class="code-function">emergencyCommit</span>(maliciousBIP); <span class="code-comment">// executes immediately</span>

<span class="code-comment">// Step 5: Malicious proposal executes:</span>
<span class="code-comment">// - Transfers all Beanstalk assets to attacker's address</span>
<span class="code-comment">// - ~$182M in BEAN, ETH, USDC, USDT, DAI</span>

<span class="code-comment">// Step 6: Repay flash loan (profit ~$80M after loan fees)</span>

<span class="code-comment">// Root causes:</span>
<span class="code-comment">// 1. Votes counted at execution time → flash loan attack</span>
<span class="code-comment">// 2. Emergency mechanism bypassed timelock → no exit window</span>
<span class="code-comment">// 3. No veto mechanism → no circuit breaker</span>
  </code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; The Emergency Governance Trap</div>
  <p>Beanstalk's emergency governance mechanism was designed for good reasons — allowing fast response to bugs. But it became the kill switch for the entire protocol. Any feature that bypasses the timelock under certain conditions must be analyzed extremely carefully: who can trigger it, what vote threshold is required, and can it be abused with flash-borrowed voting power?</p>
</div>

<h2>Snapshot-Based Voting: The Correct Design</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Governor Bravo: Correct Snapshot Design</div>
  <div class="example-code"><code>
<span class="code-comment">// Compound's Governor Bravo (OpenZeppelin basis)</span>
<span class="code-comment">// Votes are snapshotted at proposal CREATION time</span>

<span class="code-keyword">struct</span> <span class="code-function">Proposal</span> {
    <span class="code-keyword">uint256</span> id;
    <span class="code-keyword">address</span> proposer;
    <span class="code-keyword">uint256</span> startBlock;     <span class="code-comment">// When voting begins</span>
    <span class="code-keyword">uint256</span> endBlock;       <span class="code-comment">// When voting ends</span>
    <span class="code-keyword">uint256</span> snapshotBlock; <span class="code-comment">// ← Balances frozen at this block</span>
    ...
}

<span class="code-keyword">function</span> <span class="code-function">propose</span>(...) <span class="code-keyword">external</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// Snapshot is set to CURRENT block when proposal is created</span>
    <span class="code-comment">// Anyone who buys tokens AFTER this block cannot vote on this proposal</span>
    newProposal.snapshotBlock = block.number;
    ...
}

<span class="code-keyword">function</span> <span class="code-function">castVote</span>(<span class="code-keyword">uint256</span> proposalId, <span class="code-keyword">uint8</span> support) <span class="code-keyword">external</span> {
    Proposal <span class="code-keyword">storage</span> proposal = proposals[proposalId];

    <span class="code-comment">// ✅ Read balance at SNAPSHOT block, not current block</span>
    <span class="code-keyword">uint256</span> votes = token.<span class="code-function">getPriorVotes</span>(
        msg.sender,
        proposal.snapshotBlock  <span class="code-comment">// Historical balance — flash loans can't help</span>
    );

    <span class="code-keyword">require</span>(votes > <span class="code-number">0</span>, <span class="code-string">"No voting power at snapshot"</span>);
    ...
}

<span class="code-comment">// Why this prevents flash loan attacks:</span>
<span class="code-comment">// Flash loans exist within a SINGLE block</span>
<span class="code-comment">// The snapshot was taken at proposal creation (current block at that time)</span>
<span class="code-comment">// Flash-borrowed tokens are acquired in the SAME block as voting</span>
<span class="code-comment">// getPriorVotes() reads balance from BEFORE that block → returns 0 for attacker</span>
  </code></div>
</div>

<h2>Timelock: The Last Line of Defense</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Timelock Security Properties</div>
  <div class="example-code"><code>
<span class="code-keyword">contract</span> <span class="code-function">Timelock</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> <span class="code-keyword">constant</span> MINIMUM_DELAY = <span class="code-number">2</span> days;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> <span class="code-keyword">constant</span> MAXIMUM_DELAY = <span class="code-number">30</span> days;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> queuedTransactions;

    <span class="code-keyword">function</span> <span class="code-function">queueTransaction</span>(..., <span class="code-keyword">uint256</span> eta) <span class="code-keyword">external</span> <span class="code-keyword">onlyGovernance</span> {
        <span class="code-comment">// eta = estimated time of execution</span>
        <span class="code-keyword">require</span>(eta >= block.timestamp + delay, <span class="code-string">"ETA too early"</span>);
        <span class="code-keyword">bytes32</span> txHash = <span class="code-function">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(target, value, signature, data, eta));
        queuedTransactions[txHash] = <span class="code-keyword">true</span>;
        <span class="code-comment">// Now everyone can see what will execute in 48 hours</span>
        <span class="code-comment">// Users who disagree can withdraw funds before execution</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">executeTransaction</span>(..., <span class="code-keyword">uint256</span> eta) <span class="code-keyword">external</span> <span class="code-keyword">payable</span> {
        <span class="code-keyword">bytes32</span> txHash = <span class="code-function">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(target, value, signature, data, eta));
        <span class="code-keyword">require</span>(queuedTransactions[txHash], <span class="code-string">"Not queued"</span>);
        <span class="code-keyword">require</span>(block.timestamp >= eta, <span class="code-string">"Too early"</span>);
        <span class="code-keyword">require</span>(block.timestamp <= eta + GRACE_PERIOD, <span class="code-string">"Stale transaction"</span>);

        queuedTransactions[txHash] = <span class="code-keyword">false</span>;
        <span class="code-comment">// Execute the call</span>
        (bool success,) = target.<span class="code-function">call</span>{value: value}(callData);
        <span class="code-keyword">require</span>(success, <span class="code-string">"Execution failed"</span>);
    }
}

<span class="code-comment">// ❌ Common bypass: an admin function that can skip the timelock</span>
<span class="code-keyword">function</span> <span class="code-function">emergencyUpgrade</span>(<span class="code-keyword">address</span> newImpl) <span class="code-keyword">external</span> <span class="code-keyword">onlyOwner</span> {
    <span class="code-comment">// This completely bypasses governance and timelock</span>
    _upgradeTo(newImpl); <span class="code-comment">// ← HUGE centralization risk</span>
}
  </code></div>
</div>

<h2>Build Finance DAO Takeover</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Build Finance DAO: Governance Taken Over by a Whale</div>
  <p>In February 2022, a single address accumulated enough BUILD tokens to unilaterally pass a governance proposal that minted 1,000,000 BUILD tokens to themselves and drained the DAO treasury of ~$470K. The protocol had no quorum requirement and no timelock. Once one whale held majority voting power, they had complete control. This illustrates that governance security requires not just technical mechanisms but also token distribution analysis — a protocol where 51% of tokens can be bought cheaply has zero meaningful governance security.</p>
</div>

<h2>Governance Parameter Attacks</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Governance Parameter Manipulation</div>
  <div class="example-code"><code>
<span class="code-comment">// Governor Bravo has setable parameters — attackers target these</span>

<span class="code-comment">// ❌ DANGEROUS governance parameter values:</span>
governor.<span class="code-function">setVotingDelay</span>(<span class="code-number">1</span>);     <span class="code-comment">// 1 block voting delay — no time to react</span>
governor.<span class="code-function">setVotingPeriod</span>(<span class="code-number">10</span>);    <span class="code-comment">// 10 blocks = ~2 minutes to vote</span>
governor.<span class="code-function">setQuorum</span>(<span class="code-number">1</span>);           <span class="code-comment">// 1 token for quorum → anyone can pass proposals</span>

<span class="code-comment">// Attack sequence using parameter proposals:</span>
<span class="code-comment">// Proposal A (legitimate): "Upgrade the fee parameter"</span>
<span class="code-comment">// → Wait for it to pass normally (builds trust)</span>

<span class="code-comment">// Proposal B: "Set votingDelay=1, votingPeriod=10, quorum=1"</span>
<span class="code-comment">// → If passed, the attacker can now push any future proposal through</span>
<span class="code-comment">// → In 10 blocks (~2 min) with 1 token, before anyone reacts</span>

<span class="code-comment">// Proposal C: "Transfer treasury to attacker"</span>
<span class="code-comment">// → Created immediately after B executes</span>
<span class="code-comment">// → Passes in 10 blocks with the attacker's 1 token</span>

<span class="code-comment">// ✅ PROTECTION: Governance parameters should themselves require timelock</span>
<span class="code-comment">// and have hardcoded minimum values</span>
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> MIN_VOTING_DELAY = <span class="code-number">1 days</span>;
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> MIN_VOTING_PERIOD = <span class="code-number">3 days</span>;
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> MIN_QUORUM = <span class="code-number">1_000_000e18</span>; <span class="code-comment">// 1M tokens minimum</span>
  </code></div>
</div>

<h2>Safe Governance Design</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Unsafe Design</th><th>Safe Design</th></tr>
  </thead>
  <tbody>
    <tr><td>Vote Snapshot</td><td>Current balance at vote/execution time</td><td>Historical balance at proposal creation</td></tr>
    <tr><td>Timelock</td><td>None, or bypassable by admin</td><td>Mandatory, minimum 48 hours</td></tr>
    <tr><td>Quorum</td><td>Very low or fixed at launch</td><td>Meaningful % of circulating supply; not changeable to 0</td></tr>
    <tr><td>Emergency Power</td><td>One-key admin can do anything</td><td>Guardian can only pause, not act; requires own timelock</td></tr>
    <tr><td>Parameter Changes</td><td>Any parameter changeable via governance immediately</td><td>Governance parameters have hardcoded minimums</td></tr>
    <tr><td>Veto Power</td><td>None</td><td>Security council can veto within timelock window</td></tr>
    <tr><td>Proposal Threshold</td><td>Any token holder can propose</td><td>High threshold prevents spam; delegates allow participation</td></tr>
  </tbody>
</table>

<h2>Auditing Governance: What to Check</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Governance Audit Checklist</div>
  <div class="example-code"><code>
<span class="code-comment">// Questions to answer for every governance system:</span>

<span class="code-comment">// 1. When is voting power read?</span>
<span class="code-comment">// → Must be historical snapshot, never current block</span>
token.<span class="code-function">getPriorVotes</span>(account, proposal.snapshotBlock); <span class="code-comment">// ✅</span>
token.<span class="code-function">balanceOf</span>(account);                            <span class="code-comment">// ❌</span>

<span class="code-comment">// 2. Can a proposal drain the treasury?</span>
<span class="code-comment">// → What is the maximum value a single proposal can move?</span>
<span class="code-comment">// → Is there a per-proposal spending limit?</span>

<span class="code-comment">// 3. Can governance change the timelock delay to 0?</span>
<span class="code-comment">// → Check minimum delay enforcement</span>
<span class="code-keyword">require</span>(newDelay >= MINIMUM_DELAY); <span class="code-comment">// ✅ — must exist</span>

<span class="code-comment">// 4. Is there a guardian/security council with veto power?</span>
<span class="code-comment">// → Who are the members? Are keys hardware-secured?</span>

<span class="code-comment">// 5. What can the timelock's admin address do directly?</span>
<span class="code-comment">// → Admin should only be the Governor contract itself</span>

<span class="code-comment">// 6. Can the Governor be upgraded?</span>
<span class="code-comment">// → If proxy, what guards the upgrade?</span>

<span class="code-comment">// 7. What happens to queued proposals if governance is upgraded?</span>
<span class="code-comment">// → Old proposals should be cancelable by original proposer</span>

<span class="code-comment">// 8. Can vote delegation be used to concentrate power?</span>
<span class="code-comment">// → Is there a maximum delegation cap?</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; What a Malicious Passed Proposal Can Do</div>
  <p>A governance proposal executes as a call from the Timelock contract. The Timelock typically has admin rights over the entire protocol. This means a passed proposal can: transfer all treasury assets, upgrade smart contracts to malicious implementations, change all protocol parameters (interest rates, collateral factors, fees), add new admin addresses, and disable security mechanisms. Never underestimate what governance can do — treat it as equivalent to root access.</p>
</div>

<h2>Vote Delegation: Concentrated Power Risks</h2>

<p>Most governance systems (ERC20Votes, Compound, OpenZeppelin Governor) allow token holders to delegate their voting power to another address. This is useful — small holders can delegate to active community members. But it creates concentration risk: if a single delegate accumulates enough delegated power, they can unilaterally pass proposals.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Vote Delegation Attack Vector</div>
  <div class="example-code"><code>
<span class="code-comment">// OpenZeppelin ERC20Votes delegation</span>
<span class="code-comment">// Any holder can delegate their votes to any address</span>
token.<span class="code-function">delegate</span>(attackerAddress); <span class="code-comment">// attacker receives my voting power</span>

<span class="code-comment">// Attack scenario:</span>
<span class="code-comment">// 1. Attacker controls 10% of supply (below 40% quorum threshold)</span>
<span class="code-comment">// 2. Attacker convinces passive holders (40% of supply) to delegate</span>
<span class="code-comment">// 3. Attacker now has 50% voting power → can pass any proposal</span>
<span class="code-comment">// 4. Proposal: transfer treasury to attacker</span>

<span class="code-comment">// This is a social engineering attack, not a code exploit</span>
<span class="code-comment">// It is amplified by passive holders who delegate without reading proposals</span>

<span class="code-comment">// Mitigations:</span>
<span class="code-comment">// 1. Delegation cap: no single delegate can hold >20% of voting power</span>
<span class="code-keyword">function</span> <span class="code-function">delegate</span>(<span class="code-keyword">address</span> delegatee) <span class="code-keyword">public</span> <span class="code-keyword">override</span> {
    <span class="code-keyword">uint256</span> newPower = <span class="code-function">getVotes</span>(delegatee) + <span class="code-function">balanceOf</span>(msg.sender);
    <span class="code-keyword">require</span>(newPower <= totalSupply() * <span class="code-number">20</span> / <span class="code-number">100</span>, <span class="code-string">"Exceeds delegation cap"</span>);
    <span class="code-keyword">super</span>.<span class="code-function">delegate</span>(delegatee);
}

<span class="code-comment">// 2. Proposal guardian: security council can veto within timelock window</span>
<span class="code-comment">// 3. Spending limits: governance proposals can move max X per 30 days</span>
  </code></div>
</div>

<h2>The Governor Bravo Governance Vulnerability</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Compound's Real Governance Bug</div>
  <div class="example-code"><code>
<span class="code-comment">// In 2021, Compound's Governor Bravo had a real bug (not exploited):</span>
<span class="code-comment">// The _castVoteInternal() function had an integer overflow in vote counting</span>
<span class="code-comment">// under specific conditions with very large vote amounts</span>

<span class="code-comment">// More relevant for auditors: the proposal.eta timing bug</span>
<span class="code-comment">// Governor Bravo queues proposals with an ETA (Estimated Time of Arrival)</span>
<span class="code-comment">// The timelock checks: block.timestamp >= proposal.eta</span>

<span class="code-comment">// Bug pattern: what if proposal.eta can be set to 0?</span>
<span class="code-keyword">function</span> <span class="code-function">queue</span>(<span class="code-keyword">uint256</span> proposalId) <span class="code-keyword">external</span> {
    Proposal <span class="code-keyword">storage</span> proposal = proposals[proposalId];
    <span class="code-keyword">require</span>(<span class="code-function">state</span>(proposalId) == ProposalState.Succeeded);

    <span class="code-keyword">uint256</span> eta = block.timestamp + timelock.<span class="code-function">delay</span>();
    <span class="code-comment">// eta is correctly computed here</span>
    <span class="code-comment">// But: what if timelock.delay() can return 0?</span>
    <span class="code-comment">// If delay() is user-controlled or can be set to 0 via another proposal...</span>
    <span class="code-comment">// eta = block.timestamp + 0 = block.timestamp</span>
    <span class="code-comment">// Proposal can be executed immediately after queuing — no waiting period</span>

    proposal.eta = eta;
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < proposal.targets.length; i++) {
        timelock.<span class="code-function">queueTransaction</span>(
            proposal.targets[i], proposal.values[i],
            proposal.signatures[i], proposal.calldatas[i], eta
        );
    }
}

<span class="code-comment">// Security audit check: can the timelock delay be set to 0?</span>
<span class="code-comment">// Is there a minimum delay enforced in the Timelock contract itself?</span>
<span class="code-keyword">uint256</span> <span class="code-keyword">public</span> <span class="code-keyword">constant</span> MINIMUM_DELAY = <span class="code-number">2 days</span>; <span class="code-comment">// ✅ Must exist and be enforced</span>
<span class="code-keyword">require</span>(delay_ >= MINIMUM_DELAY && delay_ <= MAXIMUM_DELAY); <span class="code-comment">// ✅</span>
  </code></div>
</div>

<h2>Emergency Multisig: Circuit Breaker Design</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; The Guardian Pattern</div>
  <p>Many protocols implement a "guardian" or "security council" — a multisig that can pause the protocol or veto governance proposals within the timelock window. The critical constraint: the guardian should only have NEGATIVE powers (block/pause), never POSITIVE powers (execute actions). A guardian that can pause but not act preserves decentralization while adding a human circuit breaker for emergencies. Compound, Aave, and Uniswap all implement some version of this pattern.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Guardian Veto Implementation</div>
  <div class="example-code"><code>
<span class="code-comment">// Guardian: can cancel queued proposals but CANNOT execute them</span>
<span class="code-keyword">contract</span> <span class="code-function">GovernorWithGuardian</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> guardian; <span class="code-comment">// 5/9 security council multisig</span>

    <span class="code-comment">// ✅ Guardian CAN DO: cancel a queued proposal before it executes</span>
    <span class="code-keyword">function</span> <span class="code-function">guardianCancel</span>(<span class="code-keyword">uint256</span> proposalId) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == guardian, <span class="code-string">"Only guardian"</span>);
        <span class="code-keyword">require</span>(<span class="code-function">state</span>(proposalId) == ProposalState.Queued, <span class="code-string">"Not queued"</span>);
        _cancel(proposalId);
        <span class="code-keyword">emit</span> <span class="code-function">ProposalCanceled</span>(proposalId);
    }

    <span class="code-comment">// ✅ Guardian CAN DO: pause protocol functions in emergency</span>
    <span class="code-keyword">function</span> <span class="code-function">guardianPause</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == guardian, <span class="code-string">"Only guardian"</span>);
        _pause();
    }

    <span class="code-comment">// ❌ Guardian CANNOT DO: execute actions directly</span>
    <span class="code-comment">// ❌ Guardian CANNOT DO: transfer treasury funds</span>
    <span class="code-comment">// ❌ Guardian CANNOT DO: upgrade contracts</span>
    <span class="code-comment">// ❌ Guardian CANNOT DO: change governance parameters</span>
    <span class="code-comment">// These actions require full governance process + timelock</span>

    <span class="code-comment">// Guardian itself should have a timelock for parameter changes</span>
    <span class="code-comment">// Multisig composition: known public figures OR security firms</span>
    <span class="code-comment">// Guardian keys should be geographically distributed + hardware wallets</span>
}
  </code></div>
</div>

<h2>Governance Auditing: Full Parameter Check</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Governance Parameter</th><th>Dangerous Value</th><th>Safe Value</th><th>Can Governance Change It?</th></tr>
  </thead>
  <tbody>
    <tr><td>Voting Delay</td><td>0 blocks (proposal = instant vote)</td><td>&gt;= 1 day in blocks</td><td>Yes, but with minimum enforced in code</td></tr>
    <tr><td>Voting Period</td><td>&lt; 1 day (no time for community)</td><td>3-7 days minimum</td><td>Yes, but with minimum enforced in code</td></tr>
    <tr><td>Proposal Threshold</td><td>0 tokens (anyone can spam proposals)</td><td>0.1-1% of supply</td><td>Yes, but cannot be set to 0</td></tr>
    <tr><td>Quorum</td><td>0 (one vote passes anything)</td><td>4-10% of total supply</td><td>Yes, but cannot be set to 0</td></tr>
    <tr><td>Timelock Delay</td><td>0 seconds (no exit window)</td><td>48-72 hours minimum</td><td>Yes, but minimum is hardcoded constant</td></tr>
    <tr><td>Guardian Threshold</td><td>1/1 (single key can veto)</td><td>3/5 or 5/9 multisig</td><td>Only via governance + timelock</td></tr>
  </tbody>
</table>

<h2>Griefing Attacks Against Active Proposals</h2>

<p>Even a well-designed governance system can be disrupted by griefing attacks that target the mechanics of the voting and execution cycle. These attacks do not steal funds directly — they prevent legitimate governance from functioning, creating protocol paralysis.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Proposal Spam and Queue Griefing</div>
  <div class="example-code"><code>
<span class="code-comment">// Attack 1: Proposal spam — fill up the proposal queue</span>
<span class="code-comment">// If any user can create proposals (threshold = 0):</span>
<span class="code-comment">// Attacker creates 100 proposals that all fail → queue is full</span>
<span class="code-comment">// Legitimate proposals cannot be created until queue clears</span>
<span class="code-comment">// Fix: proposal threshold (e.g., must hold 1% of supply)</span>

<span class="code-comment">// Attack 2: Block-based timing manipulation</span>
<span class="code-comment">// Some governance uses block.number for voting windows</span>
<span class="code-comment">// On L2 chains (Optimism, Arbitrum), block.number != Ethereum block.number</span>
<span class="code-comment">// Optimism has 1-second blocks → "1 day delay" = 86,400 L2 blocks</span>
<span class="code-comment">// Attacker who knows this can time proposals to coincide with low voter activity</span>
<span class="code-comment">// Fix: use block.timestamp instead of block.number for voting windows on L2</span>

<span class="code-comment">// Attack 3: Last-minute voting (governance 51% attack without flash loan)</span>
<span class="code-comment">// If quorum is low and a large holder waits until the last block to vote:</span>
<span class="code-comment">// Other voters see "proposal is failing" and do not vote</span>
<span class="code-comment">// At last moment, whale votes YES and passes quorum</span>
<span class="code-comment">// Defense: "optimistic quorum" — if late votes change outcome, extend voting period</span>

<span class="code-comment">// Attack 4: Governance griefing via token locking</span>
<span class="code-comment">// Some protocols: voting requires tokens to be locked during proposal lifecycle</span>
<span class="code-comment">// Attacker votes on every new proposal (even bad ones) to lock competitor tokens</span>
<span class="code-comment">// Their tokens are also locked but they don't need liquidity</span>
<span class="code-comment">// Result: circulating supply of governance tokens collapses → quorum impossible</span>

<span class="code-comment">// Attack 5: ETA manipulation in Timelock queue</span>
<span class="code-comment">// executeTransaction() checks: block.timestamp >= eta</span>
<span class="code-comment">// If eta is calculated as block.timestamp + delay at queue time,</span>
<span class="code-comment">// a miner/validator can subtly adjust timestamps</span>
<span class="code-comment">// Not practically exploitable on PoS Ethereum, but worth noting for L1 forks</span>
  </code></div>
</div>

<h2>Real-World Governance Takeovers</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Build Finance DAO Takeover ($470K, February 2022)</div>
  <p>Build Finance DAO used a governance system where the founding team held a majority of tokens. A governance attacker simply accumulated enough voting power over time (no flash loan needed) and submitted a proposal to mint themselves additional governance tokens, which passed because the founding team did not vote. This gave them permanent super-majority control. The attacker then transferred the treasury to themselves. The attack took weeks of token accumulation and succeeded because the existing holders were not actively monitoring governance. The lesson: governance apathy is a vulnerability, and large inactive token holders are a liability.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Auditing Governance Systems: Key Checks</div>
  <div class="example-code"><code>
<span class="code-comment">// Governance audit checklist (run for every governance system)</span>

<span class="code-comment">// GOV-1: Voting power source</span>
<span class="code-comment">// grep: balanceOf( in castVote() → CRITICAL: live balance, flash loan exploitable</span>
<span class="code-comment">// grep: getPriorVotes( or getVotes( → OK: historical snapshot</span>

<span class="code-comment">// GOV-2: Snapshot block for new proposals</span>
<span class="code-comment">// Must be: snapshotBlock = block.number - 1</span>
<span class="code-comment">// NOT: snapshotBlock = block.number (same block allows flash loan snapshot)</span>

<span class="code-comment">// GOV-3: Timelock minimum delay</span>
<span class="code-comment">// Read: minimumDelay constant — should be >= 48 hours</span>
<span class="code-comment">// Check: can governance vote to reduce minimumDelay to 0?</span>
<span class="code-comment">// If yes: attacker can first reduce delay, then execute arbitrary proposals instantly</span>

<span class="code-comment">// GOV-4: Emergency mechanisms</span>
<span class="code-comment">// Any function that bypasses timelock is a backdoor</span>
<span class="code-comment">// grep: execute( WITHOUT queueTransaction — check if this bypasses timelock</span>
<span class="code-comment">// Acceptable: guardian veto (blocks execution, does not bypass timelock)</span>
<span class="code-comment">// Not acceptable: emergency execute that skips timelock delay</span>

<span class="code-comment">// GOV-5: Proposal creation threshold</span>
<span class="code-comment">// proposalThreshold should be 0.01%-1% of supply, not 0</span>
<span class="code-comment">// Read: proposalThreshold() or PROPOSAL_THRESHOLD constant</span>

<span class="code-comment">// GOV-6: Token delegation concentration</span>
<span class="code-comment">// Check top delegate addresses: can any single delegate pass quorum alone?</span>
<span class="code-comment">// This is a systemic risk finding (usually Medium/High, not Critical)</span>
  </code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Governance voting power must be snapshotted at proposal creation, not at vote or execution time — the Beanstalk exploit ($182M) exploited the latter design.</li>
  <li>The timelock is the fundamental security guarantee of on-chain governance — any bypass mechanism (emergency execution, admin override) is a critical centralization risk.</li>
  <li>Governance parameters (quorum, voting delay, period) must have hardcoded minimums that cannot be set to zero through governance itself.</li>
  <li>Any protocol where governance tokens have low market cap can be attacked by a well-funded actor who simply buys enough tokens to pass proposals.</li>
  <li>A security council or guardian with veto-only power (not acting power) provides meaningful protection without re-centralizing the protocol.</li>
  <li>Vote delegation creates concentration risk — auditors should check whether a single delegate can accumulate enough power to unilaterally pass proposals.</li>
  <li>A passed governance proposal has the full power of the Timelock admin — which is typically root access to the entire protocol.</li>
</ul>

<div class="resources">
  <a href="https://rekt.news/beanstalk-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Beanstalk $182M Flash Loan Governance Attack — Rekt News</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/compound-finance/compound-protocol/blob/master/contracts/Governance/GovernorBravoDelegate.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">Governor Bravo — Compound Reference Implementation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/4.x/governance" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">OpenZeppelin Governor Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/smart-contract-security-guidelines-4-strategies-for-safer-governance-systems" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F512;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">OZ: Strategies for Safer Governance Systems</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
