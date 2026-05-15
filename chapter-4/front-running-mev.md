---
layout: lesson
title: "Front-Running & MEV"
lesson_id: "l4-6"
lesson_slug: "front-running-mev"
chapter_id: 4
lesson_order: 6
level: advanced
time: "50 min"
---

<p>Every transaction you submit to Ethereum sits in a public waiting room called the mempool before it's included in a block. Anyone — including sophisticated bots — can see what you're about to do. Front-running exploits this transparency: an attacker copies your profitable transaction, submits it with higher gas, and their copy gets executed first. This is not a bug that can be patched — it's a fundamental property of transparent blockchains. But it can be mitigated at the application level.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>MEV (Maximal Extractable Value) extraction is estimated at over $1 billion per year on Ethereum alone. Every function whose output depends on timing or transaction ordering is a potential MEV target. Sandwich attacks on DEX swaps cost retail users hundreds of millions in additional slippage annually.</p>
</div>

<h2>The Mempool: Public Transaction Queue</h2>

<p>When you submit a transaction, it enters the mempool — a distributed database of pending transactions visible to all nodes. Validators pick transactions from the mempool when building blocks, typically ordering by gas price (highest first). This ordering can be manipulated.</p>

<div class="example">
  <div class="example-header">&#x1F4CB; Mempool Transaction Lifecycle</div>
  <div class="example-code"><code><span class="code-comment">// Transaction journey:
// 1. User signs and broadcasts tx → enters mempool (public!)
// 2. MEV bot detects profitable opportunity in mempool
// 3. Bot submits similar tx with higher gas price
// 4. Validator includes bot's tx FIRST (higher gas = higher priority)
// 5. Bot's tx executes, captures value
// 6. User's tx executes in modified state — receives worse outcome

// Mempool visibility:
// - All pending transactions are public before inclusion
// - Gas price determines ordering within a block
// - Validators can reorder, include, or exclude transactions freely
// - Private mempools (Flashbots) bypass this public exposure</span>

<span class="code-comment">// What bots can see in your pending transaction:</span>
{
  <span class="code-string">"to"</span>: <span class="code-string">"0xUniswapRouter"</span>,
  <span class="code-string">"data"</span>: <span class="code-string">"swapETHForTokens(1000 USDC, minOut=950, ...)"</span>,  <span class="code-comment">// ← visible!</span>
  <span class="code-string">"value"</span>: <span class="code-string">"1 ETH"</span>,          <span class="code-comment">// ← visible!</span>
  <span class="code-string">"gasPrice"</span>: <span class="code-string">"20 gwei"</span>       <span class="code-comment">// ← bot will use 21+ gwei</span>
}</code></div>

<h2>Sandwich Attack: Front-Run + Back-Run</h2>

<p>The sandwich attack is the most common MEV extraction on DEXes. The bot spots your swap, manipulates the price by front-running, then sells into the price impact you created. You end up buying at a worse price, and the bot extracts the difference.</p>

<div class="example">
  <div class="example-header">&#x1F969; Sandwich Attack Step-by-Step</div>
  <div class="example-code"><code><span class="code-comment">// Victim submits: swap 10 ETH for USDC, accepts up to 2% slippage
// Pool state: 1000 ETH + 2,000,000 USDC (price: 2000 USDC/ETH)

// STEP 1: Bot front-runs with larger buy (same token, higher gas)
// Bot buys 100 ETH worth of USDC first
// Pool after bot's buy: ~1100 ETH + ~1,818,182 USDC
// New price: ~1818 USDC/ETH  (price moved up — victim will pay more)

// STEP 2: Victim's tx executes at the new (worse) price
// Victim buys 10 ETH worth of USDC at ~1818 USDC/ETH
// Victim receives ~18,182 USDC instead of expected ~20,000 USDC
// Victim lost ~1818 USDC to slippage manipulation

// STEP 3: Bot immediately back-runs — sells USDC back for ETH
// Bot sells its USDC back at the price after victim's purchase
// Bot profits from the round-trip price manipulation

// The vulnerability: no minimum output protection
function swapVulnerable(uint256 amountIn) external {
    // ❌ No minAmountOut parameter — attacker can reduce output to near zero
    uniswap.swapExactTokensForTokens(amountIn, 0, path, msg.sender, deadline);
    //                                           ↑ 0 = accept any amount
}</code></div>

<h2>Specific Front-Running Vulnerability Patterns</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Pattern 1: ERC20 Approval Race Condition</div>
  <div class="example-code"><code><span class="code-comment">// Classic ERC20 approval vulnerability:</span>
<span class="code-comment">// Alice approves Bob for 100 tokens. Later she wants to change to 50.</span>

<span class="code-comment">// State: Alice has approved Bob for 100 tokens</span>
<span class="code-comment">// Alice submits: approve(Bob, 50)  ← reduces allowance</span>

<span class="code-comment">// Bob sees this in the mempool and front-runs:</span>
<span class="code-comment">// Bob calls: transferFrom(Alice, Bob, 100)  ← uses full old approval</span>
<span class="code-comment">// Then Alice's tx: approve(Bob, 50)  ← sets new allowance</span>
<span class="code-comment">// Bob calls: transferFrom(Alice, Bob, 50)  ← uses new approval too!</span>
<span class="code-comment">// Result: Bob stole 150 tokens instead of the intended 50 allowance</span>

<span class="code-comment">// ✅ FIX: Use increaseAllowance/decreaseAllowance pattern</span>
<span class="code-comment">// Or set to 0 first, then set to new value</span>

<span class="code-comment">// Step 1: Set approval to 0</span>
token.<span class="code-function">approve</span>(bob, <span class="code-number">0</span>);
<span class="code-comment">// Step 2: Then set to desired amount</span>
token.<span class="code-function">approve</span>(bob, <span class="code-number">50</span>);

<span class="code-comment">// EIP-2612 permit() is also vulnerable to front-running!</span>
<span class="code-comment">// Anyone can front-run a permit() call to execute it first,</span>
<span class="code-comment">// making the original caller's use fail (but funds not stolen)</span></code></div>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Pattern 2: NFT Mint Sniping</div>
  <div class="example-code"><code><span class="code-comment">// Vulnerable NFT mint with predictable rare trait assignment</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableNFT</span> {
    <span class="code-keyword">uint256 public</span> nextTokenId;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> traits;

    <span class="code-comment">// ❌ Anyone can calculate which tokenId will have rare trait</span>
    <span class="code-comment">// Bots watch the pending tx, front-run with same mint call</span>
    <span class="code-keyword">function</span> <span class="code-function">mint</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(msg.value >= <span class="code-number">0.1</span> ether);
        <span class="code-keyword">uint256</span> tokenId = nextTokenId++;
        <span class="code-comment">// Trait determined by block data — predictable before inclusion</span>
        traits[tokenId] = <span class="code-keyword">uint256</span>(<span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(block.timestamp, tokenId))) % <span class="code-number">100</span>;
    }
}

<span class="code-comment">// ✅ Mitigation: Commit-reveal or VRF-based trait assignment</span>
<span class="code-comment">// Assign traits after mint using Chainlink VRF — bot can't know traits before minting</span></code></div>

<div class="example">
  <div class="example-header">&#x1F512; Defense 1: Minimum Output Protection</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ProtectedDEX</span> {
    <span class="code-comment">// ✅ Always require a minimum output amount</span>
    <span class="code-comment">// Sandwich attacks become unprofitable if slippage tolerance is tight</span>
    <span class="code-keyword">function</span> <span class="code-function">swapWithProtection</span>(
        <span class="code-keyword">uint256</span> amountIn,
        <span class="code-keyword">uint256</span> minAmountOut,   <span class="code-comment">// ← User-specified minimum</span>
        <span class="code-keyword">uint256</span> deadline        <span class="code-comment">// ← Transaction must include by this timestamp</span>
    ) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(block.timestamp <= deadline, <span class="code-string">"Transaction expired"</span>);

        <span class="code-keyword">uint256</span> amountOut = <span class="code-function">_executeSwap</span>(amountIn);

        <span class="code-comment">// ✅ Revert if output is below user's acceptable minimum</span>
        <span class="code-comment">// Sandwich bot can't profitably move price enough without triggering this</span>
        <span class="code-keyword">require</span>(amountOut >= minAmountOut, <span class="code-string">"Insufficient output amount"</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">_executeSwap</span>(<span class="code-keyword">uint256</span> amountIn) <span class="code-keyword">internal returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">/* swap implementation */</span>
        <span class="code-keyword">return</span> <span class="code-number">0</span>;
    }
}</code></div>

<div class="example">
  <div class="example-header">&#x1F512; Defense 2: Commit-Reveal Scheme</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">CommitReveal</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bytes32</span>) <span class="code-keyword">public</span> commitments;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> commitBlock;

    <span class="code-comment">// Phase 1: User commits to an action without revealing details</span>
    <span class="code-comment">// What you commit: keccak256(action + secret)</span>
    <span class="code-comment">// The action (e.g., "buy 100 tokens") is hidden inside the hash</span>
    <span class="code-keyword">function</span> <span class="code-function">commit</span>(<span class="code-keyword">bytes32</span> commitment) <span class="code-keyword">external</span> {
        commitments[msg.sender] = commitment;
        commitBlock[msg.sender] = block.number;
    }

    <span class="code-comment">// Phase 2: After at least 1 block, reveal the action</span>
    <span class="code-comment">// Front-running the reveal is too late — the commit already locked the intent</span>
    <span class="code-keyword">function</span> <span class="code-function">reveal</span>(<span class="code-keyword">uint256</span> action, <span class="code-keyword">bytes32</span> secret) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(block.number > commitBlock[msg.sender], <span class="code-string">"Too early"</span>);
        <span class="code-keyword">require</span>(
            commitments[msg.sender] == <span class="code-function">keccak256</span>(<span class="code-function">abi.encodePacked</span>(action, secret)),
            <span class="code-string">"Commitment mismatch"</span>
        );
        <span class="code-function">_executeAction</span>(action);
    }

    <span class="code-keyword">function</span> <span class="code-function">_executeAction</span>(<span class="code-keyword">uint256</span> action) <span class="code-keyword">internal</span> { <span class="code-comment">/* ... */</span> }

    <span class="code-comment">// ⚠️ LIMITATION: If reveal is front-run (transaction copied),</span>
    <span class="code-comment">// original user's reveal fails. Attacker can grief but not profit.</span>
    <span class="code-comment">// Commit-reveal does not prevent denial-of-service griefing.</span>
}</code></div>

<h2>MEV Infrastructure: Flashbots and Private Mempools</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; How Flashbots Works</div>
  <p>Flashbots allows users and searchers to send transaction bundles directly to validators, bypassing the public mempool. This protects users from front-running because their transactions are never publicly visible before inclusion. MEV Blocker is a free RPC endpoint that routes transactions through private mempool infrastructure by default.</p>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Defense</th><th>Protects Against</th><th>Trade-offs</th><th>Implementation</th></tr>
  </thead>
  <tbody>
    <tr><td>minAmountOut parameter</td><td>Sandwich attacks</td><td>User must set reasonable slippage</td><td>Require check in swap function</td></tr>
    <tr><td>Deadline parameter</td><td>Stale transaction reuse</td><td>Expired txs must be resubmitted</td><td>require(block.timestamp &lt;= deadline)</td></tr>
    <tr><td>Commit-reveal</td><td>Front-running of specific actions</td><td>Two-transaction UX friction</td><td>Hash commitment stored on-chain</td></tr>
    <tr><td>Private mempool (Flashbots)</td><td>All mempool-based front-running</td><td>Depends on infrastructure</td><td>Use Flashbots Protect RPC endpoint</td></tr>
    <tr><td>TWAP oracle</td><td>Oracle manipulation front-running</td><td>Delayed price response</td><td>Uniswap V3 oracle or Chainlink</td></tr>
  </tbody>
</table>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Attack Type</th></tr>
  </thead>
  <tbody>
    <tr><td>Uniswap (ongoing)</td><td>2020–present</td><td>$100M+/year</td><td>Sandwich attacks on swaps with loose slippage</td></tr>
    <tr><td>OpenSea</td><td>2022</td><td>$8M+</td><td>NFT bid sniping — bots front-run low-price listings</td></tr>
    <tr><td>Synthetix</td><td>2019</td><td>$37M (recovered)</td><td>Oracle front-running — bots traded ahead of price updates</td></tr>
    <tr><td>Various DEXes</td><td>2021</td><td>Ongoing</td><td>JIT liquidity provision — bots provide and remove LP in same block</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>The mempool is public.</strong> Any transaction visible in the mempool can be front-run. Design protocols assuming all pending transactions are observable by adversaries.</li>
  <li><strong>Minimum output amounts are mandatory on DEX integrations.</strong> Any swap with a zero or very loose minAmountOut is a sandwich target. The slippage tolerance should be the tightest the user can accept.</li>
  <li><strong>Deadline parameters prevent stale transaction reuse.</strong> Without a deadline, a transaction submitted during normal gas conditions can be held and executed during favorable price conditions.</li>
  <li><strong>TWAP oracles resist price manipulation better than spot prices.</strong> A flash loan cannot move a TWAP significantly — it requires sustained capital over many blocks.</li>
  <li><strong>Any function whose output depends on ordering is an MEV target.</strong> Liquidations, auctions, governance votes — all require careful design to prevent ordering exploitation.</li>
</ul>

<div class="resources">
  <a href="https://www.flashbots.net/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x26A1;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Flashbots — MEV Infrastructure</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eigenphi.io/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content"><div class="resource-type">Analytics</div><div class="resource-title">EigenPhi — MEV Analytics Dashboard</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/mev/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D6;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Ethereum.org MEV Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Foundry Test: Front-Running Protection</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Test — Slippage Protection and Deadline Enforcement</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">FrontRunningTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">ProtectedDEX</span> <span class="code-keyword">public</span> dex;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        dex = <span class="code-keyword">new</span> <span class="code-function">ProtectedDEX</span>();
    }

    <span class="code-comment">/// @notice Expired transactions revert</span>
    <span class="code-keyword">function</span> <span class="code-function">test_expiredDeadlineReverts</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Warp time past deadline</span>
        <span class="code-keyword">uint256</span> deadline = block.timestamp + <span class="code-number">60</span>;
        <span class="code-function">vm.warp</span>(block.timestamp + <span class="code-number">120</span>);  <span class="code-comment">// Move 2 minutes forward</span>

        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Transaction expired"</span>);
        dex.<span class="code-function">swapWithProtection</span>(<span class="code-number">1</span> ether, <span class="code-number">900</span>, deadline);
    }

    <span class="code-comment">/// @notice Insufficient output reverts (slippage protection)</span>
    <span class="code-keyword">function</span> <span class="code-function">test_slippageProtectionReverts</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">uint256</span> minOutput = <span class="code-number">2000</span>;  <span class="code-comment">// Expects 2000 tokens minimum</span>
        <span class="code-keyword">uint256</span> deadline = block.timestamp + <span class="code-number">1</span> days;

        <span class="code-comment">// DEX returns only 1500 (simulated sandwich attack impact)</span>
        <span class="code-function">vm.mockCall</span>(
            address(dex),
            <span class="code-function">abi.encodeWithSelector</span>(<span class="code-function">ProtectedDEX._executeSwap.selector</span>),
            <span class="code-function">abi.encode</span>(<span class="code-keyword">uint256</span>(<span class="code-number">1500</span>))
        );

        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Insufficient output amount"</span>);
        dex.<span class="code-function">swapWithProtection</span>(<span class="code-number">1</span> ether, minOutput, deadline);
    }

    <span class="code-comment">/// @notice Fuzz: deadline in the past always reverts</span>
    <span class="code-keyword">function</span> <span class="code-function">testFuzz_pastDeadlineAlwaysReverts</span>(<span class="code-keyword">uint256</span> secondsPast) <span class="code-keyword">public</span> {
        <span class="code-function">vm.assume</span>(secondsPast > <span class="code-number">0</span> && secondsPast < <span class="code-number">365</span> days);
        <span class="code-keyword">uint256</span> deadline = block.timestamp;
        <span class="code-function">vm.warp</span>(block.timestamp + secondsPast);

        <span class="code-function">vm.expectRevert</span>(<span class="code-string">"Transaction expired"</span>);
        dex.<span class="code-function">swapWithProtection</span>(<span class="code-number">1</span> ether, <span class="code-number">0</span>, deadline);
    }
}</code></div>
</div>

<h2>MEV as a Protocol Design Consideration</h2>

<p>Modern protocol design must account for MEV from the beginning — not as an afterthought. Here is a framework for evaluating MEV risk in any protocol function:</p>

<table class="comparison-table">
  <thead>
    <tr><th>Function Type</th><th>MEV Risk</th><th>Attack Vector</th><th>Recommended Defense</th></tr>
  </thead>
  <tbody>
    <tr><td>DEX swap</td><td>Critical</td><td>Sandwich attack</td><td>minAmountOut + deadline + private mempool</td></tr>
    <tr><td>Liquidation</td><td>High</td><td>Competing bots race</td><td>Partial liquidation auctions, Dutch auction pricing</td></tr>
    <tr><td>NFT mint</td><td>High</td><td>Sniping rare items</td><td>Chainlink VRF for post-mint trait assignment</td></tr>
    <tr><td>Governance vote</td><td>Medium</td><td>Flash loan governance</td><td>Snapshot at proposal creation, timelock delay</td></tr>
    <tr><td>Oracle update</td><td>High</td><td>Front-run price update</td><td>TWAP, commit-reveal, Chainlink</td></tr>
    <tr><td>Limit order execution</td><td>Medium</td><td>Competing executors</td><td>First-come-first-served or randomized selection</td></tr>
  </tbody>
</table>

<div class="note info">
  <div class="note-title">&#x1F4D6; MEV and Proposer-Builder Separation (PBS)</div>
  <p>After Ethereum's Merge to Proof-of-Stake, MEV extraction became more structured through Proposer-Builder Separation (PBS). Block builders specialize in constructing maximally profitable blocks, while validators (proposers) simply choose the highest-paying block. Flashbots' MEV-Boost relayer infrastructure now processes over 90% of Ethereum blocks, meaning most MEV is extracted through organized builder competition rather than individual validator manipulation.</p>
</div>

<h2>Liquidation Frontrunning: Multiple Bots Competing</h2>

<p>Liquidations in lending protocols are open to anyone — a position below the health factor can be liquidated by any address that calls the liquidate function. This creates a competitive race among bots. The winning bot earns the liquidation bonus (typically 5-15%). When a large position becomes liquidatable, dozens of bots may submit the same liquidation simultaneously.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Liquidation Race — All Bots Compete Simultaneously</div>
  <div class="example-code"><code><span class="code-comment">// When a $5M position becomes liquidatable with a 10% bonus:</span>
<span class="code-comment">// Potential reward = $500,000</span>
<span class="code-comment">// Hundreds of MEV bots see it instantly</span>
<span class="code-comment">// Each submits the same liquidation transaction</span>
<span class="code-comment">// Winner: whoever has the fastest latency + highest gas price</span>
<span class="code-comment">// Losers: gas cost but no reward — reverted transactions</span>
<span class="code-comment">// Total gas wasted by losing bots: potentially millions of gas units</span>

<span class="code-keyword">contract</span> <span class="code-function">LiquidationRace</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> collateral;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> debt;
    <span class="code-keyword">uint256 public constant</span> LIQUIDATION_BONUS = <span class="code-number">1100</span>;  <span class="code-comment">// 10% bonus</span>

    <span class="code-comment">// ❌ First-come-first-served liquidations create maximum MEV extraction</span>
    <span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(<span class="code-function">_isUnderwater</span>(borrower), <span class="code-string">"Position is healthy"</span>);
        <span class="code-keyword">uint256</span> seized = (debt[borrower] * LIQUIDATION_BONUS) / <span class="code-number">1000</span>;
        collateral[borrower] -= seized;
        debt[borrower] = <span class="code-number">0</span>;
        <span class="code-comment">// Transfer seized collateral to liquidator</span>
        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: seized}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-comment">// ✅ Alternative: Dutch auction liquidation</span>
    <span class="code-comment">// Bonus starts high and decreases over time</span>
    <span class="code-comment">// First legitimate liquidator wins at current bonus level</span>
    <span class="code-comment">// Less MEV extraction — no need to outgas everyone else</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> liquidationStart;

    <span class="code-keyword">function</span> <span class="code-function">liquidateDutchAuction</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(<span class="code-function">_isUnderwater</span>(borrower), <span class="code-string">"Position is healthy"</span>);
        <span class="code-keyword">uint256</span> startTime = liquidationStart[borrower];
        <span class="code-keyword">if</span> (startTime == <span class="code-number">0</span>) liquidationStart[borrower] = block.timestamp;

        <span class="code-comment">// Bonus decreases from 15% to 5% over 30 minutes</span>
        <span class="code-keyword">uint256</span> elapsed = block.timestamp - liquidationStart[borrower];
        <span class="code-keyword">uint256</span> bonus = elapsed > <span class="code-number">30</span> minutes ? <span class="code-number">1050</span> : <span class="code-number">1150</span> - (elapsed * <span class="code-number">100</span> / (<span class="code-number">30</span> minutes));
        <span class="code-keyword">uint256</span> seized = (debt[borrower] * bonus) / <span class="code-number">1000</span>;
        <span class="code-comment">// First liquidator at current bonus wins — no gas war needed</span>
        collateral[borrower] -= seized;
        debt[borrower] = <span class="code-number">0</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">_isUnderwater</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">internal view returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-keyword">return</span> collateral[borrower] < debt[borrower];
    }
}</code></div>
</div>

<h2>EIP-2612 permit() and Front-Running</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; permit() Front-Running — Griefing Pattern</div>
  <div class="example-code"><code><span class="code-comment">// EIP-2612 permit() allows gasless approvals via a signed message</span>
<span class="code-comment">// The signed permit can be submitted by ANYONE — not just the token owner</span>

<span class="code-comment">// GRIEFING ATTACK on permit-based deposits:</span>
<span class="code-comment">// 1. User submits permit + deposit in one transaction</span>
<span class="code-comment">// 2. Bot sees the permit signature in the mempool</span>
<span class="code-comment">// 3. Bot front-runs and calls token.permit(user, spender, amount, v, r, s)</span>
<span class="code-comment">// 4. Permit is now used — nonce incremented</span>
<span class="code-comment">// 5. User's combined permit+deposit transaction arrives and fails</span>
<span class="code-comment">// 6. User is griefed — no funds moved but they have to retry</span>

<span class="code-comment">// NOTE: This is usually griefing, not theft — no funds stolen</span>
<span class="code-comment">// But it can cause denial-of-service for permit-based interactions</span>

<span class="code-comment">// ✅ FIX: Wrap permit in try/catch so deposit still works if permit already used</span>
<span class="code-keyword">function</span> <span class="code-function">depositWithPermit</span>(
    <span class="code-keyword">uint256</span> amount,
    <span class="code-keyword">uint256</span> deadline,
    <span class="code-keyword">uint8</span> v, <span class="code-keyword">bytes32</span> r, <span class="code-keyword">bytes32</span> s
) <span class="code-keyword">external</span> {
    <span class="code-comment">// ✅ Try permit — if already used (front-run), we continue anyway</span>
    <span class="code-keyword">try</span> token.<span class="code-function">permit</span>(msg.sender, address(<span class="code-keyword">this</span>), amount, deadline, v, r, s) {}
    <span class="code-keyword">catch</span> {}  <span class="code-comment">// Silently ignore permit failure — allowance may already be set</span>

    <span class="code-comment">// Proceed with transfer — works whether permit just ran or was pre-set</span>
    token.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), amount);
}</code></div>
</div>



<h2>JIT Liquidity MEV</h2>

<p>Just-in-Time (JIT) liquidity is an MEV strategy unique to Uniswap V3's concentrated liquidity model. A searcher observes a large pending swap in the mempool, adds a massive concentrated liquidity position in the exact price range of the swap just before it executes, collects the fee from the swap, then removes the liquidity in the next block. The original LP earns almost nothing from that trade despite having capital deployed. JIT is not directly harmful to traders but it creates an unequal playing field for LPs.</p>

<div class="example">
  <div class="example-header">JIT Liquidity Attack Sequence</div>
  <div class="example-code"><code><span class="code-comment">// Block N (pending):
//   User tx: Swap 1,000 ETH → USDC at ~$3,000/ETH price range
//
// Searcher sees mempool, builds bundle:
//   Tx 1 (first in block): Add 50,000,000 USDC + 50,000 ETH liquidity
//                          in narrow tick range [$2,999–$3,001]
//   Tx 2 (original user): Swap 1,000 ETH → USDC
//                          → Searcher LP position captures ~99% of the fee
//   Tx 3 (last in block): Remove all liquidity + collect fees
//
// Result:
//   User: Got USDC at fair price (no harm to trader)
//   Regular LPs: Lost most of the fee income from this large trade
//   Searcher: Earned LP fees with zero price exposure (in/out same block)</span>

<span class="code-comment">// Defense for protocols: minimum liquidity hold duration</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> positionAddedAt;

<span class="code-keyword">modifier</span> <span class="code-function">holdRequired</span>(<span class="code-keyword">uint256</span> tokenId) {
    <span class="code-keyword">require</span>(
        block.number > positionAddedAt[tokenId] + MIN_HOLD_BLOCKS,
        <span class="code-string">"Must hold position for minimum blocks"</span>
    );
    _;
}

<span class="code-keyword">function</span> <span class="code-function">removeLiquidity</span>(<span class="code-keyword">uint256</span> tokenId, ...)
    <span class="code-keyword">external</span>
    <span class="code-function">holdRequired</span>(tokenId)
{
    <span class="code-comment">// Remove liquidity only after hold period</span>
}</code></div>
</div>

<h2>Proposer-Builder Separation and MEV Infrastructure</h2>

<p>Ethereum's PBS (Proposer-Builder Separation) post-Merge fundamentally changed MEV dynamics. Block builders compete to construct the most profitable block; the winning builder's block is proposed by the validator who wins the PBS auction. Flashbots MEV-Boost enables validators to outsource block building to specialized builders, resulting in a market where MEV extraction is highly professionalized.</p>

<div class="note info">
  <div class="note-title">&#x1F3D7; The MEV Supply Chain</div>
  <p><strong>Searchers</strong> detect profitable opportunities (arbitrage, liquidations, sandwich attacks) and submit bundles to <strong>block builders</strong> via MEV-Share or private RPC endpoints. Builders assemble the most profitable block ordering and bid for inclusion by <strong>proposers</strong> (validators) via <strong>relays</strong> (MEV-Boost). Validators accept the highest-paying block header without seeing the full block content until after they sign. This separation means validators earn more (higher tips) but have less direct MEV control.</p>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>MEV Actor</th><th>Role</th><th>Tool / Interface</th><th>Revenue Source</th></tr>
  </thead>
  <tbody>
    <tr><td>Searcher</td><td>Find profitable tx sequences</td><td>Flashbots Protect, MEV-Share</td><td>Arbitrage/liquidation profits</td></tr>
    <tr><td>Builder</td><td>Assemble optimal block</td><td>MEV-Boost builder API</td><td>Fee from searcher bundles</td></tr>
    <tr><td>Relay</td><td>Escrow block bids, deliver to proposer</td><td>MEV-Boost relay (Flashbots, Ultra Sound)</td><td>Trust intermediary</td></tr>
    <tr><td>Proposer</td><td>Select highest-paying block</td><td>MEV-Boost consensus client plugin</td><td>Block bid payment from builder</td></tr>
    <tr><td>User</td><td>Submit tx, often MEV victim</td><td>Flashbots Protect RPC to hide from searchers</td><td>N/A — pays MEV cost</td></tr>
  </tbody>
</table>

<h2>Anti-MEV Protocol Design Principles</h2>

<p>Protocols can reduce MEV exposure through architecture choices rather than hoping users take defensive measures. The following design patterns significantly reduce profitable MEV opportunities against your users:</p>

<div class="example">
  <div class="example-header">Dutch Auction Order Matching — Reducing Sandwich Attack Surface</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">DutchAuctionSwap</span> {
    <span class="code-keyword">struct</span> Order {
        address token;
        <span class="code-keyword">uint256</span> amountIn;
        <span class="code-keyword">uint256</span> startPrice;   <span class="code-comment">// High starting price (unfavorable to filler)</span>
        <span class="code-keyword">uint256</span> endPrice;     <span class="code-comment">// Low ending price (limit price for user)</span>
        <span class="code-keyword">uint256</span> startTime;
        <span class="code-keyword">uint256</span> duration;     <span class="code-comment">// Price decays over this window</span>
        address user;
        bytes32 orderHash;
    }

    <span class="code-comment">/// @notice Current price decays from startPrice to endPrice over duration
    /// Fillers compete to fill at best price — naturally finds market price
    /// No slippage tolerance needed — price is deterministic at fill time</span>
    <span class="code-keyword">function</span> <span class="code-function">getCurrentPrice</span>(Order calldata order)
        <span class="code-keyword">public</span> <span class="code-keyword">view</span>
        <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>)
    {
        <span class="code-keyword">uint256</span> elapsed = block.timestamp - order.startTime;
        <span class="code-keyword">if</span> (elapsed >= order.duration) <span class="code-keyword">return</span> order.endPrice;

        <span class="code-keyword">uint256</span> priceDrop = order.startPrice - order.endPrice;
        <span class="code-keyword">uint256</span> dropSoFar = (priceDrop * elapsed) / order.duration;
        <span class="code-keyword">return</span> order.startPrice - dropSoFar;
    }

    <span class="code-comment">/// Filler fills order at current decay price — MEV from sandwich is eliminated
    /// because the price is deterministic regardless of block position</span>
    <span class="code-keyword">function</span> <span class="code-function">fillOrder</span>(Order calldata order, <span class="code-keyword">uint256</span> amountOut) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> currentPrice = <span class="code-function">getCurrentPrice</span>(order);
        <span class="code-keyword">uint256</span> minOut = (order.amountIn * currentPrice) / <span class="code-number">1e18</span>;
        <span class="code-keyword">require</span>(amountOut >= minOut, <span class="code-string">"Insufficient output"</span>);
        <span class="code-comment">// Transfer tokens and settle</span>
    }
}</code></div>
</div>

<h2>Key Takeaways</h2>
<ul>
  <li>Front-running exploits the mempool's transparency — any transaction visible before inclusion can be copied, displaced, or sandwiched by well-resourced searchers.</li>
  <li>Slippage tolerance (<code>minAmountOut</code>) and deadline parameters are essential for every swap — they are the primary user-level defense against sandwich attacks.</li>
  <li>Commit-reveal schemes prevent front-running of sensitive operations (NFT minting, auctions, randomness) but introduce a two-transaction UX cost.</li>
  <li>Private mempools (Flashbots Protect, MEV Blocker) hide transactions from searchers but add latency and centralization risk.</li>
  <li>Protocol-level defenses (Dutch auctions, batch auctions, TWAP pricing, permit() griefing resistance) provide stronger guarantees than user-level defenses.</li>
  <li>MEV is unavoidable on transparent blockchains — the goal is to minimize harmful MEV (sandwiching) while tolerating or capturing beneficial MEV (arbitrage, liquidations).</li>
</ul>

<div class="resources">
  <a href="https://docs.flashbots.net" target="_blank" class="resource-card">
    <div class="resource-icon">&#x26A1;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Flashbots Documentation — MEV Infrastructure</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.paradigm.xyz/2021/07/mev-and-me" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Paradigm — MEV and Me</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-2612" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-2612 — Permit Extension for ERC-20</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
