---
layout: lesson
title: "Events & Logs"
lesson_id: "l2-7"
lesson_slug: "events-logs"
chapter_id: 2
lesson_order: 7
level: intermediate
time: "25 min"
---

<p>Events are Ethereum's notification system. When a contract changes state, it should announce that change through events so that off-chain systems — frontends, indexers, monitoring tools, and security alert services — know what happened. A contract that silently changes state without emitting events is both a transparency failure and a security red flag. This lesson covers event mechanics, emission best practices, and how events power security monitoring in production protocols.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Events vs Storage — The Key Distinction</div>
  <p>Events are stored in the transaction receipt's log bloom filter — not in contract storage. This means contracts cannot read their own events. The EVM's <code>LOG0</code>–<code>LOG4</code> opcodes write to logs, not to state. This makes events far cheaper than storage (375 gas for a basic log vs 22,100 for a cold SSTORE) but completely inaccessible to on-chain logic. Events are for off-chain consumers only.</p>
</div>

<h2>Event Declaration and Emission</h2>

<div class="example">
  <div class="example-header">&#x1F4E1; Declaring and Emitting Events</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">TokenWithEvents</span> {
    <span class="code-comment">// Event declaration — outside functions, at contract level</span>
    <span class="code-keyword">event</span> <span class="code-function">Transfer</span>(
        <span class="code-keyword">address indexed</span> from,    <span class="code-comment">// indexed = stored as topic (searchable)</span>
        <span class="code-keyword">address indexed</span> to,      <span class="code-comment">// max 3 indexed params</span>
        <span class="code-keyword">uint256</span> value             <span class="code-comment">// non-indexed = stored in data</span>
    );

    <span class="code-keyword">event</span> <span class="code-function">Approval</span>(
        <span class="code-keyword">address indexed</span> owner,
        <span class="code-keyword">address indexed</span> spender,
        <span class="code-keyword">uint256</span> value
    );

    <span class="code-keyword">event</span> <span class="code-function">OwnershipTransferred</span>(
        <span class="code-keyword">address indexed</span> previousOwner,
        <span class="code-keyword">address indexed</span> newOwner
    );

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// Emitting an event with the 'emit' keyword</span>
    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        balances[msg.sender] -= amount;
        balances[to] += amount;
        <span class="code-keyword">emit</span> <span class="code-function">Transfer</span>(msg.sender, to, amount);  <span class="code-comment">// emit AFTER state changes</span>
    }
}</code></div>
</div>

<h2>Indexed Parameters: Topics vs Data</h2>

<p>When a contract emits an event, the EVM writes a log entry with up to four topics and a data field. Topics are hashed and stored in the bloom filter — making them searchable. Data is cheaper but requires full decoding to filter:</p>

<div class="example">
  <div class="example-header">&#x1F4CA; How Event Logs Are Structured On-Chain</div>
  <div class="example-code"><code><span class="code-comment">// emit Transfer(0xAlice, 0xBob, 1000e18);</span>
<span class="code-comment">// Creates a log entry with:</span>

<span class="code-comment">// topics[0] = keccak256("Transfer(address,address,uint256)")</span>
<span class="code-comment">//           = 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef</span>

<span class="code-comment">// topics[1] = 0x000000000000000000000000Alice...  (from — padded address)</span>
<span class="code-comment">// topics[2] = 0x000000000000000000000000Bob....   (to — padded address)</span>

<span class="code-comment">// data = abi.encode(1000e18)</span>
<span class="code-comment">//      = 0x0000000000000000000000000000000000000000000000056BC75E2D630FFFFF</span>

<span class="code-comment">// Gas cost breakdown:</span>
<span class="code-comment">// LOG1 (1 topic): 375 + 375 = 750 gas</span>
<span class="code-comment">// LOG3 (3 topics): 375 + 375*3 = 1500 gas</span>
<span class="code-comment">// + 8 gas per byte of data</span>
<span class="code-comment">// Total Transfer event: ~1,500 + (32 * 8) = ~1,756 gas</span>
<span class="code-comment">// Compare: SSTORE cold = 22,100 gas — events are ~12x cheaper</span></code></div>
</div>

<h2>Reading Events Off-Chain</h2>

<div class="example">
  <div class="example-header">&#x1F4BB; Querying Events with ethers.js</div>
  <div class="example-code"><code><span class="code-comment">// Using ethers.js v6 to query events:</span>
<span class="code-keyword">const</span> filter = token.<span class="code-function">filters</span>.<span class="code-function">Transfer</span>(
    fromAddress,   <span class="code-comment">// filter by 'from' topic (null = any)</span>
    <span class="code-keyword">null</span>,          <span class="code-comment">// any 'to' address</span>
);

<span class="code-keyword">const</span> events = <span class="code-keyword">await</span> token.<span class="code-function">queryFilter</span>(filter, startBlock, endBlock);
<span class="code-keyword">for</span> (<span class="code-keyword">const</span> event <span class="code-keyword">of</span> events) {
    console.<span class="code-function">log</span>(
        event.args.from,    <span class="code-comment">// decoded from topic</span>
        event.args.to,      <span class="code-comment">// decoded from topic</span>
        event.args.value    <span class="code-comment">// decoded from data</span>
    );
}

<span class="code-comment">// Indexed parameters enable efficient server-side filtering:</span>
<span class="code-comment">// Ethereum nodes use bloom filters to skip blocks with no matching logs</span>
<span class="code-comment">// Non-indexed params require full data decoding — cannot be filtered by node</span>

<span class="code-comment">// Using The Graph for production indexing:</span>
<span class="code-comment">// Define event handlers in a subgraph schema</span>
<span class="code-comment">// The Graph indexes events into a GraphQL API</span></code></div>
</div>

<h2>Events in Security: Audit Trails and Monitoring</h2>

<div class="example">
  <div class="example-header">&#x1F6A8; Security Event Patterns — What to Always Emit</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">SecurityAwareContract</span> {
    <span class="code-comment">// ALWAYS emit events for access control changes</span>
    <span class="code-keyword">event</span> <span class="code-function">OwnershipTransferred</span>(<span class="code-keyword">address indexed</span> from, <span class="code-keyword">address indexed</span> to);
    <span class="code-keyword">event</span> <span class="code-function">RoleGranted</span>(<span class="code-keyword">bytes32 indexed</span> role, <span class="code-keyword">address indexed</span> account);
    <span class="code-keyword">event</span> <span class="code-function">RoleRevoked</span>(<span class="code-keyword">bytes32 indexed</span> role, <span class="code-keyword">address indexed</span> account);

    <span class="code-comment">// ALWAYS emit for parameter changes (governance-critical)</span>
    <span class="code-keyword">event</span> <span class="code-function">FeeUpdated</span>(<span class="code-keyword">uint256</span> oldFee, <span class="code-keyword">uint256</span> newFee);
    <span class="code-keyword">event</span> <span class="code-function">PriceFeedUpdated</span>(<span class="code-keyword">address indexed</span> oldFeed, <span class="code-keyword">address indexed</span> newFeed);
    <span class="code-keyword">event</span> <span class="code-function">Paused</span>(<span class="code-keyword">address indexed</span> account);
    <span class="code-keyword">event</span> <span class="code-function">Unpaused</span>(<span class="code-keyword">address indexed</span> account);

    <span class="code-comment">// ALWAYS emit for large fund movements</span>
    <span class="code-keyword">event</span> <span class="code-function">EmergencyWithdraw</span>(<span class="code-keyword">address indexed</span> to, <span class="code-keyword">uint256</span> amount);

    <span class="code-keyword">function</span> <span class="code-function">setFee</span>(<span class="code-keyword">uint256</span> newFee) <span class="code-keyword">external onlyOwner</span> {
        <span class="code-keyword">uint256</span> oldFee = fee;
        fee = newFee;
        <span class="code-keyword">emit</span> <span class="code-function">FeeUpdated</span>(oldFee, newFee);  <span class="code-comment">// log both old and new values</span>
    }
}</code></div>
</div>

<h2>Common Event Emission Bugs</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Bug 1: Missing emit After State Change</div>
  <p>A contract that modifies balances, roles, or configuration without emitting an event is invisible to off-chain indexers. The frontend will show stale data. Security monitoring services like OpenZeppelin Defender and Forta will miss the event entirely. This is an audit finding in every ERC20 token — always emit events for every state change that matters to external parties.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Bug 2: Emitting Wrong Values (Old vs New)</div>
  <p>A common mistake when logging a value change is emitting the variable's value before the update rather than after — or vice versa. For example, emitting <code>FeeUpdated(fee, newFee)</code> before executing <code>fee = newFee</code> is correct. But if the line order is reversed, the "old" value in the event is actually the new one. Always double-check that event arguments match what was actually written to storage.</p>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Bug 3: Events That Don't Match Actual State Changes</div>
  <p>Emitting a misleading event is arguably worse than emitting no event, because it actively deceives monitoring systems. A classic pattern: a function emits <code>Transfer(from, to, amount)</code> but only transfers a fraction of that amount, or the transfer conditionally fails. Security monitoring tools trigger on events, not on raw state diffs — a false event can cover up an exploit or make a rug pull look like normal activity.</p>
</div>

<h2>Reentrancy and Event Emission Order</h2>

<div class="example">
  <div class="example-header">&#x1F4A1; Emit AFTER State Changes — The Correct Pattern</div>
  <div class="example-code"><code><span class="code-comment">// CEI (Checks-Effects-Interactions) applies to events too</span>
<span class="code-comment">// Emit AFTER state changes — not before</span>

<span class="code-comment">// WRONG: emitting before state change</span>
<span class="code-keyword">function</span> <span class="code-function">badWithdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">emit</span> <span class="code-function">Withdrawal</span>(msg.sender, amount);   <span class="code-comment">// emits BEFORE transfer</span>
    balances[msg.sender] -= amount;          <span class="code-comment">// state change</span>
    payable(msg.sender).<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
    <span class="code-comment">// If call reenters and reverts state, event is already emitted!</span>
    <span class="code-comment">// Off-chain shows a withdrawal that may be reversed</span>
}

<span class="code-comment">// CORRECT: state change first, then event</span>
<span class="code-keyword">function</span> <span class="code-function">goodWithdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    balances[msg.sender] -= amount;          <span class="code-comment">// 1. state change</span>
    <span class="code-keyword">emit</span> <span class="code-function">Withdrawal</span>(msg.sender, amount);   <span class="code-comment">// 2. event</span>
    payable(msg.sender).<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>); <span class="code-comment">// 3. external</span>
    <span class="code-comment">// If reentrancy occurs here, state is already updated</span>
}</code></div>
</div>

<h2>Testing Events with Foundry</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — vm.expectEmit() in Foundry Tests</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">TokenTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">MyToken</span> token;
    <span class="code-keyword">address</span> alice = address(<span class="code-number">0xA1</span>);
    <span class="code-keyword">address</span> bob   = address(<span class="code-number">0xB0</span>);

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        token = <span class="code-keyword">new</span> <span class="code-function">MyToken</span>();
        token.<span class="code-function">mint</span>(alice, <span class="code-number">1000e18</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">test_TransferEmitsEvent</span>() <span class="code-keyword">public</span> {
        vm.<span class="code-function">startPrank</span>(alice);

        <span class="code-comment">// vm.expectEmit(checkTopic1, checkTopic2, checkTopic3, checkData)</span>
        <span class="code-comment">// true = check this parameter matches</span>
        vm.<span class="code-function">expectEmit</span>(<span class="code-keyword">true</span>, <span class="code-keyword">true</span>, <span class="code-keyword">false</span>, <span class="code-keyword">true</span>);
        <span class="code-keyword">emit</span> <span class="code-function">MyToken</span>.Transfer(alice, bob, <span class="code-number">100e18</span>);  <span class="code-comment">// expected event</span>

        token.<span class="code-function">transfer</span>(bob, <span class="code-number">100e18</span>);               <span class="code-comment">// actual call</span>
        <span class="code-comment">// Test fails if Transfer(alice, bob, 100e18) is not emitted</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">test_NoEventMeansNoTransfer</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Verify missing event = bug detector</span>
        vm.<span class="code-function">recordLogs</span>();
        token.<span class="code-function">transfer</span>(bob, <span class="code-number">100e18</span>);
        Vm.Log[] <span class="code-keyword">memory</span> logs = vm.<span class="code-function">getRecordedLogs</span>();
        <span class="code-function">assertEq</span>(logs.length, <span class="code-number">1</span>);   <span class="code-comment">// exactly 1 event expected</span>
    }
}</code></div>
</div>

<h2>Security Monitoring with Events</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Event Type</th><th>Security Value</th><th>Tool to Monitor</th><th>Alert Priority</th></tr>
  </thead>
  <tbody>
    <tr><td>OwnershipTransferred</td><td>Access control change</td><td>OpenZeppelin Defender, Forta</td><td>Critical</td></tr>
    <tr><td>Paused / Unpaused</td><td>Circuit breaker triggered</td><td>Defender Sentinel</td><td>High</td></tr>
    <tr><td>Upgraded (proxy)</td><td>Logic replaced</td><td>Defender, custom bot</td><td>Critical</td></tr>
    <tr><td>Large Transfer</td><td>Unusual fund movement</td><td>Forta detection bot</td><td>High</td></tr>
    <tr><td>RoleGranted</td><td>Permission escalation</td><td>Defender Sentinel</td><td>Critical</td></tr>
    <tr><td>EmergencyWithdraw</td><td>Funds leaving in emergency mode</td><td>Custom webhook</td><td>Critical</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li>Events are stored in transaction receipts (not contract storage) via LOG opcodes — they are about 12x cheaper than SSTORE and completely inaccessible to on-chain code.</li>
  <li>Indexed parameters are stored as topics in a bloom filter, making them searchable by node infrastructure. Non-indexed parameters go into the data field — cheaper but not filterable by nodes.</li>
  <li>A maximum of 3 parameters can be indexed per event (topics[1], [2], [3]) — topics[0] is always the event signature hash.</li>
  <li>Always emit events after state changes, not before — following the CEI pattern prevents stale or misleading event data if a subsequent revert rolls back state.</li>
  <li>Security monitoring services (Defender, Forta) operate on events, not storage diffs — missing events means missing security alerts.</li>
  <li>Test event emission with Foundry's <code>vm.expectEmit()</code> — verify not just that events fire but that they carry the correct values.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/contracts.html#events" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Events</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/cheatcodes/expect-emit" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Foundry Book — vm.expectEmit Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://defender.openzeppelin.com/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">OpenZeppelin Defender — Event-Based Security Monitoring</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://forta.org/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Platform</div>
      <div class="resource-title">Forta — Decentralized Security Monitoring via Events</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://thegraph.com/docs/en/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CA;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">The Graph — Indexing Events into GraphQL</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
