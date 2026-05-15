---
layout: lesson
title: "Gas: The Cost of Computation"
lesson_id: "l1-3"
lesson_slug: "gas-cost-of-computation"
chapter_id: 1
lesson_order: 3
level: beginner
time: "20 min"
---

<p>Every operation on Ethereum costs <strong>gas</strong>. Understanding gas is not just about saving money — it is about understanding an entire class of security vulnerabilities. DoS attacks, gas griefing, reentrancy via <code>.call</code>, and block stuffing all exploit the gas system. This lesson covers how gas works from the ground up and how attackers weaponize it.</p>

<h2>Why Gas Exists</h2>

<p>Without a cost for computation, the Ethereum network would be trivially easy to spam. Consider what would happen:</p>

<div class="example">
  <div class="example-header">&#x1F914; Without Gas (Hypothetical Attack)</div>
  <div class="example-code"><code><span class="code-comment">// Attacker deploys this contract with no gas cost:
contract Spammer {
    function attack() external {
        while(true) {
            // Infinite loop!
            // Every Ethereum node must execute this forever
            // The network grinds to a halt
        }
    }
}

// With gas:
// The infinite loop costs gas per iteration
// Gas runs out → transaction reverts → attacker still paid
// This makes spam economically irrational</span></code></div>
</div>

<p>Gas serves three purposes:</p>
<ul>
  <li><strong>Spam prevention</strong>: Every computation costs real money — infinite loops cost infinite money and revert</li>
  <li><strong>Resource allocation</strong>: The gas limit ensures no single transaction can monopolize the network</li>
  <li><strong>Validator compensation</strong>: Gas fees pay the validators who process your transactions</li>
</ul>

<h2>Gas Units vs Gas Price vs Total Cost</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>What It Is</th><th>Who Sets It</th><th>Example Value</th></tr>
  </thead>
  <tbody>
    <tr><td>Gas Units</td><td>The amount of computational work</td><td>The EVM (fixed per opcode)</td><td>21,000 units (simple ETH transfer)</td></tr>
    <tr><td>Base Fee</td><td>Minimum price per gas unit (burned)</td><td>Protocol (automatically adjusted)</td><td>15 gwei per unit</td></tr>
    <tr><td>Priority Fee</td><td>Tip to validator (they keep this)</td><td>You (the sender)</td><td>2 gwei per unit</td></tr>
    <tr><td>Max Fee</td><td>Maximum you'll pay per gas unit</td><td>You (the sender)</td><td>30 gwei per unit</td></tr>
    <tr><td>Total Cost</td><td>Units x (baseFee + priorityFee)</td><td>Calculated at inclusion time</td><td>21,000 x 17 gwei = 0.000357 ETH</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F9EE; Gas Cost Calculation — Worked Example</div>
  <div class="example-code"><code><span class="code-comment">Scenario: You send 1 ETH to a friend during normal network activity

Transaction parameters:
  gasLimit    = 21,000    (ETH transfer always costs exactly 21,000)
  baseFee     = 15 gwei   (set by the protocol, you cannot control this)
  priorityFee = 2 gwei    (your tip to the validator)
  maxFee      = 30 gwei   (safety cap you set)

Actual gas price paid = baseFee + priorityFee = 15 + 2 = 17 gwei

Total gas cost:
  = gasUsed x (baseFee + priorityFee)
  = 21,000 x 17 gwei
  = 357,000 gwei
  = 0.000357 ETH (~$1.07 at $3,000/ETH)

What happens to the fee:
  baseFee portion (315,000 gwei) → BURNED forever (deflationary)
  priorityFee portion (42,000 gwei) → VALIDATOR keeps this</span></code></div>
</div>

<h2>EIP-1559: The Fee Market Reform</h2>

<p>Before EIP-1559 (August 2021), users blindly guessed gas prices, causing massive overpayments. EIP-1559 introduced the dynamic baseFee model:</p>

<div class="example">
  <div class="example-header">&#x1F504; EIP-1559 Base Fee Adjustment Algorithm</div>
  <div class="example-code"><code><span class="code-comment">Block gas limit: 30,000,000 gas maximum
Target usage:   15,000,000 gas (50% of limit)

Base fee adjustment rule:
  Block &gt; 50% full: baseFee INCREASES up to 12.5% next block
  Block &lt; 50% full: baseFee DECREASES up to 12.5% next block
  Block = 50% full: baseFee unchanged

Example:
  baseFee = 15 gwei, block is 100% full (30M gas)
  Next baseFee = 15 * 1.125 = 16.875 gwei

Security implication: If an attacker fills every block to 100%:
  → baseFee doubles roughly every 8 blocks
  → After 50 blocks (~10 min): baseFee is astronomical
  → Normal users priced out
  → This is a "block stuffing" DoS attack
  → But attacker pays too — it's a very expensive attack</span></code></div>
</div>

<h2>Common EVM Opcodes and Their Gas Costs</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Opcode</th><th>Operation</th><th>Gas Cost</th><th>Notes</th></tr>
  </thead>
  <tbody>
    <tr><td>ADD, SUB</td><td>Integer arithmetic</td><td>3</td><td>Very cheap</td></tr>
    <tr><td>MUL, DIV</td><td>Multiplication/division</td><td>5</td><td>Very cheap</td></tr>
    <tr><td>MLOAD, MSTORE</td><td>Read/write memory</td><td>3 base + expansion</td><td>Memory expands quadratically</td></tr>
    <tr><td>SLOAD</td><td>Read from storage</td><td>100 warm / 2,100 cold</td><td>Very expensive vs memory</td></tr>
    <tr><td>SSTORE (new slot)</td><td>Write non-zero to zero slot</td><td>20,000</td><td>Most expensive common op</td></tr>
    <tr><td>SSTORE (update)</td><td>Change existing non-zero value</td><td>2,900</td><td>Much cheaper than new slot</td></tr>
    <tr><td>SSTORE (zero out)</td><td>Set slot to zero</td><td>2,900 + 4,800 refund</td><td>Gives gas refund</td></tr>
    <tr><td>CALL</td><td>External call to contract</td><td>100 base + forwarded gas</td><td>Extra 9,000 for value transfer</td></tr>
    <tr><td>CREATE</td><td>Deploy new contract</td><td>32,000 + bytecode cost</td><td>Very expensive</td></tr>
    <tr><td>LOG (event)</td><td>Emit an event</td><td>375 + 8 per byte</td><td>Cheaper than storage</td></tr>
    <tr><td>KECCAK256</td><td>Hash 32 bytes</td><td>30 + 6 per word</td><td>Common in mapping lookups</td></tr>
    <tr><td>Base tx cost</td><td>Simple ETH transfer</td><td>21,000 flat</td><td>Minimum transaction cost</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Key Insight: Storage Is Brutally Expensive</div>
  <p>Writing to a new storage slot (SSTORE) costs 20,000 gas — roughly 6,667 times more than an ADD operation. This is why gas-optimized code minimizes storage writes, caches values in memory variables, and avoids patterns that touch storage inside loops.</p>
</div>

<h2>Out-of-Gas: What Happens When You Run Out</h2>

<div class="example">
  <div class="example-header">&#x26FD; Out-of-Gas Execution Flow</div>
  <div class="example-code"><code><span class="code-comment">Transaction starts with gasLimit = 50,000

EVM begins executing:
  ADD    →  3 gas used  (running total: 3)
  SLOAD  →  2,100 gas   (running total: 2,103)
  SSTORE →  20,000 gas  (running total: 22,103)
  CALL   →  2,300 gas   (running total: 24,403)
  SSTORE →  20,000 gas  (running total: 44,403)
  SLOAD  →  2,100 gas   (running total: 46,503)
  SSTORE →  20,000 gas  → EXCEEDS LIMIT OF 50,000!

At this point:
  ALL state changes are REVERTED (atomic rollback)
  Storage writes, ETH transfers — all undone
  BUT: the gas consumed (50,000 units) is STILL CHARGED
  You pay for failed transactions — no exceptions

Refund:
  Any gas NOT consumed is returned
  In this case: 0 refunded (ran out completely)</span></code></div>
</div>

<h2>Security Vulnerabilities That Exploit Gas</h2>

<h3>1. DoS via Unbounded Loops</h3>

<div class="note important">
  <div class="note-title">&#x1F6A8; Vulnerability: Unbounded Loop DoS</div>
  <p>If a function loops over a dynamically-sized array and that array can be grown by attackers, the function can eventually exceed the block gas limit and become permanently uncallable.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Unbounded Loop DoS — Exploit + Fix</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: Anyone can add to the array, making distribute() uncallable</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableDistributor</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> recipients;

    <span class="code-keyword">function</span> <span class="code-function">addRecipient</span>(<span class="code-keyword">address</span> addr) <span class="code-keyword">external</span> {
        recipients.<span class="code-function">push</span>(addr);  <span class="code-comment">// Attacker can call this 10,000 times</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">distribute</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint</span> i = <span class="code-number">0</span>; i &lt; recipients.length; i++) {
            <span class="code-comment">// With 10,000 recipients: 10,000 * ~5,000 gas = 50M gas</span>
            <span class="code-comment">// Block gas limit is 30M → this function NEVER executes!</span>
            <span class="code-keyword">payable</span>(recipients[i]).<span class="code-function">transfer</span>(<span class="code-number">1</span> ether);
        }
    }
}

<span class="code-comment">// SECURE: Use pull payments instead of push</span>
<span class="code-keyword">contract</span> <span class="code-function">SecureDistributor</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> pendingWithdrawals;

    <span class="code-keyword">function</span> <span class="code-function">allocate</span>(<span class="code-keyword">address</span> recipient, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        pendingWithdrawals[recipient] += amount;  <span class="code-comment">// O(1) — no loop</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = pendingWithdrawals[msg.sender];
        pendingWithdrawals[msg.sender] = <span class="code-number">0</span>;
        <span class="code-keyword">payable</span>(msg.sender).<span class="code-function">transfer</span>(amount);  <span class="code-comment">// Each user withdraws themselves</span>
    }
}</code></div>
</div>

<h3>2. Gas Griefing in Relay Contracts</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Gas Griefing Attack</div>
  <div class="example-code"><code><span class="code-comment">// Relay contract that lets users submit transactions on behalf of others</span>
<span class="code-keyword">contract</span> <span class="code-function">Relayer</span> {
    <span class="code-keyword">function</span> <span class="code-function">relay</span>(
        <span class="code-keyword">address</span> target,
        <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data,
        <span class="code-keyword">uint256</span> gasLimit
    ) <span class="code-keyword">external</span> {
        <span class="code-comment">// VULNERABLE: Relayer (msg.sender) can provide insufficient gas
        // The inner call fails with OOG, but the outer tx succeeds
        // The original user's transaction is permanently "failed"
        // but the relayer still got paid for submitting it!</span>
        target.<span class="code-function">call</span>{gas: gasLimit}(data);
    }

    <span class="code-comment">// FIX: Verify enough gas is being forwarded</span>
    <span class="code-keyword">function</span> <span class="code-function">relaySecure</span>(
        <span class="code-keyword">address</span> target,
        <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data,
        <span class="code-keyword">uint256</span> requiredGas
    ) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(gasleft() &gt;= requiredGas * <span class="code-number">64</span> / <span class="code-number">63</span> + <span class="code-number">1000</span>);
        target.<span class="code-function">call</span>{gas: requiredGas}(data);
    }
}</code></div>
</div>

<h3>3. Reentrancy via .call Forwarding All Gas</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Gas Forwarding Enables Reentrancy</div>
  <div class="example-code"><code><span class="code-comment">// Old pattern: transfer() and send() forward only 2,300 gas
// 2,300 gas is NOT enough for state-changing operations
// This was thought to prevent reentrancy

address.transfer(amount);  // 2,300 gas stipend — reentrancy mostly prevented
address.send(amount);      // 2,300 gas stipend — reentrancy mostly prevented

// New pattern: call() forwards ALL remaining gas by default
// This ENABLES reentrancy attacks!
(bool success, ) = address.call{value: amount}("");  // Forwards ALL gas!

// The Checks-Effects-Interactions pattern protects against this:
function withdraw(uint256 amount) external {
    // 1. CHECKS first
    require(balances[msg.sender] >= amount);
    // 2. EFFECTS (update state BEFORE external call)
    balances[msg.sender] -= amount;
    // 3. INTERACTIONS last (external call after state is updated)
    (bool ok, ) = msg.sender.call{value: amount}("");
    require(ok);
    // Even if msg.sender reenters withdraw(), their balance is already 0
}</span></code></div>
</div>

<h3>4. Block Gas Limit DoS</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Block Gas Limit Permanent DoS</div>
  <div class="example-code"><code><span class="code-comment">// Pattern: Function that cannot fit in a single block
contract AuctionManager {
    Auction[] public auctions;   // Grows unboundedly

    // When there are 1000+ auctions, this will always revert
    // because it exceeds the 30M block gas limit
    function endAllAuctions() external {
        for (uint i = 0; i < auctions.length; i++) {
            auctions[i].finalize();  // Each finalize() costs ~50,000 gas
            // 1000 auctions * 50,000 = 50,000,000 gas > 30,000,000 limit
        }
    }
}

// FIX: Process in batches
function endAuctions(uint256 startIndex, uint256 count) external {
    uint256 end = startIndex + count;
    if (end > auctions.length) end = auctions.length;
    for (uint i = startIndex; i < end; i++) {
        auctions[i].finalize();
    }
}</span></code></div>
</div>

<h2>Gas Refund Mechanism</h2>

<div class="example">
  <div class="example-header">&#x1F4B0; Gas Refund from Storage Zeroing</div>
  <div class="example-code"><code><span class="code-comment">When you SET a storage slot to ZERO (clearing it):
  → You receive a gas refund of 4,800 gas
  
Example:
  myMapping[user] = 0;  // If it was non-zero before → 4,800 gas refund

This refund is applied at the END of the transaction:
  Max refund = 1/5 of total gas used (EIP-3529 change in London fork)
  
Before London fork (EIP-3529):
  Max refund was 1/2 of gas used → "gas tokens" were profitable
  Gas tokens (like GST2) stored gas when cheap, refunded when expensive
  EIP-3529 made this unprofitable — gas tokens are now obsolete

Practical impact for auditors:
  Clearing storage slots at end of transaction saves gas
  DELETE mappingEntry is equivalent to setting to zero type default</span></code></div>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Calculate Gas Cost for a Function</div>
  <div class="example-code"><code><span class="code-comment">Exercise: Estimate gas for this function call

function updateUser(address user, uint256 newBalance) external {
    require(msg.sender == admin);     // SLOAD (admin) = 2,100 cold
    emit BalanceUpdated(user, newBalance); // LOG2 = 1,125 + data
    balances[user] = newBalance;      // SSTORE: if new = 20,000
}

Rough calculation:
  SLOAD (admin check)      = 2,100 gas
  Function overhead         = ~200 gas (jumps, etc.)
  LOG2 (event with 2 topics) = 1,125 + 32 bytes * 8 = 1,381 gas
  SSTORE (new balance slot) = 20,000 gas
  Base transaction cost    = 21,000 gas
  ---
  Total estimate: ~44,700 gas

Verify in Foundry:
  forge test --gas-report

Or use Remix IDE's gas estimator after compiling.</span></code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Looping Over Unbounded Arrays</div>
  <p>Any loop that iterates over an array whose length is controlled by external parties (or grows over time) is a DoS risk. Always use pagination or pull patterns instead of pushing to all recipients.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Using transfer() or send() in Modern Code</div>
  <p><code>transfer()</code> and <code>send()</code> hard-code a 2,300 gas stipend. After EIP-1884, some operations cost more than 2,300 gas (e.g., SLOAD went from 200 to 2,100). This has caused legitimate ETH sends to fail when the recipient is a contract. Use <code>.call{value: amount}("")</code> with proper reentrancy protection instead.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Reading Storage Variables Multiple Times in a Loop</div>
  <p>Each SLOAD costs 100-2,100 gas. Reading the same storage variable 100 times in a loop = 10,000-210,000 gas wasted. Cache storage reads in memory variables: <code>uint256 len = myArray.length;</code> before the loop.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Fact</th><th>Security Relevance</th></tr>
  </thead>
  <tbody>
    <tr><td>Gas Units</td><td>Fixed cost per EVM opcode</td><td>SSTORE 20K makes loops dangerous</td></tr>
    <tr><td>Base Fee</td><td>Dynamic, burned, protocol-set</td><td>Block stuffing attacks inflate this</td></tr>
    <tr><td>Gas Limit</td><td>Max gas per tx / per block</td><td>Exceeded limit = permanent DoS</td></tr>
    <tr><td>Out of Gas</td><td>All state reverted, gas still charged</td><td>Attackers can cause expensive failures</td></tr>
    <tr><td>.call forwarding</td><td>Forwards all remaining gas</td><td>Enables reentrancy attacks</td></tr>
    <tr><td>Unbounded loops</td><td>Can exceed block gas limit</td><td>Functions become permanently broken</td></tr>
    <tr><td>Storage vs Memory</td><td>SSTORE 20K vs MSTORE 3 gas</td><td>Cache storage in memory in loops</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://ethereum.org/en/developers/docs/gas/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Ethereum.org — Gas and Fees</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-1559" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">EIP</div>
      <div class="resource-title">EIP-1559 — Fee Market Change</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.evm.codes/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">Interactive Reference</div>
      <div class="resource-title">EVM.codes — Opcode Gas Costs Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-128" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6A8;</div>
    <div class="resource-content">
      <div class="resource-type">Vulnerability DB</div>
      <div class="resource-title">SWC-128: DoS with Block Gas Limit</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://consensys.github.io/smart-contract-best-practices/attacks/denial-of-service/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Best Practices</div>
      <div class="resource-title">Consensys — DoS Vulnerabilities Guide</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
