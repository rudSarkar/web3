---
layout: lesson
title: "Price Oracle Security"
lesson_id: "l5-3"
lesson_slug: "price-oracle-security"
chapter_id: 5
lesson_order: 3
level: advanced
time: "50 min"
---

<p>Oracles are the bridge between the blockchain and the real world — and they are the single most common root cause of DeFi exploits. When a protocol asks "what is the price of ETH?", the answer it receives determines how much users can borrow, whether positions get liquidated, and how much reward tokens are minted. Getting this wrong — or letting an attacker influence the answer — can drain every dollar from a protocol in one transaction.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; The Oracle Problem</div>
  <p>Smart contracts cannot natively access external data. Everything that happens on-chain must be deterministic and verifiable by every node in the network. "The current ETH price" changes every second and is measured differently by different exchanges — it cannot be computed on-chain. Oracles solve this by having trusted parties (or decentralized networks) post price data on-chain, creating a new attack surface: whoever controls the oracle controls the protocol's view of reality.</p>
</div>

<h2>Oracle Types and Their Manipulation Cost</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Oracle Type</th><th>How It Works</th><th>Manipulation Cost</th><th>Staleness Risk</th><th>Best Used For</th></tr>
  </thead>
  <tbody>
    <tr><td>Spot Price (AMM)</td><td>Read current reserve ratio from DEX</td><td>Very Low (flash loan)</td><td>None (always current)</td><td>Never as a price oracle</td></tr>
    <tr><td>Uniswap v2 TWAP</td><td>Cumulative price / time window</td><td>High (sustained capital)</td><td>Medium (delay = window length)</td><td>Low-value, low-liquidity assets</td></tr>
    <tr><td>Uniswap v3 TWAP</td><td>Geometric mean TWAP from observations</td><td>High (more capital efficient than v2)</td><td>Medium</td><td>Moderate-value assets with deep liquidity</td></tr>
    <tr><td>Chainlink</td><td>Aggregated from many data providers</td><td>Extremely High (requires compromising multiple nodes)</td><td>Low (30-minute heartbeat)</td><td>High-value, standard assets (ETH, BTC, major tokens)</td></tr>
    <tr><td>Protocol-Owned</td><td>Admin-controlled price feed</td><td>Zero (admin key compromise)</td><td>Variable</td><td>Avoid — extreme centralization risk</td></tr>
    <tr><td>Multi-Oracle Median</td><td>Median of 3+ independent sources</td><td>Highest</td><td>Low</td><td>Maximum security applications</td></tr>
  </tbody>
</table>

<h2>Chainlink Deep Dive: Correct Implementation</h2>

<p>Chainlink is the gold standard for price feeds, but using it incorrectly is extremely common. There are five distinct checks that must be performed on every <code>latestRoundData()</code> call.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Common Buggy Chainlink Usage</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ DANGEROUS: Multiple missing checks</span>
<span class="code-keyword">function</span> <span class="code-function">getPrice_BUGGY</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    (, <span class="code-keyword">int256</span> price,,,) = priceFeed.<span class="code-function">latestRoundData</span>();
    <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(price);
    <span class="code-comment">// Missing: staleness check (price could be hours old)</span>
    <span class="code-comment">// Missing: price > 0 check (negative/zero price)</span>
    <span class="code-comment">// Missing: answeredInRound check (incomplete round)</span>
    <span class="code-comment">// Missing: min/max circuit breaker check</span>
}
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Complete Correct Chainlink Implementation</div>
  <div class="example-code"><code>
<span class="code-comment">// ✅ CORRECT: All five safety checks present</span>
<span class="code-keyword">function</span> <span class="code-function">getPrice_SAFE</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    (
        <span class="code-keyword">uint80</span> roundId,
        <span class="code-keyword">int256</span> answer,
        <span class="code-keyword">uint256</span> startedAt,
        <span class="code-keyword">uint256</span> updatedAt,
        <span class="code-keyword">uint80</span> answeredInRound
    ) = priceFeed.<span class="code-function">latestRoundData</span>();

    <span class="code-comment">// Check 1: Price must be positive</span>
    <span class="code-keyword">require</span>(answer > <span class="code-number">0</span>, <span class="code-string">"Invalid price: zero or negative"</span>);

    <span class="code-comment">// Check 2: Round must be complete (answeredInRound >= roundId)</span>
    <span class="code-keyword">require</span>(answeredInRound >= roundId, <span class="code-string">"Incomplete round"</span>);

    <span class="code-comment">// Check 3: Price must not be stale (updatedAt within heartbeat)</span>
    <span class="code-keyword">require</span>(
        block.timestamp - updatedAt <= STALENESS_THRESHOLD, <span class="code-comment">// e.g. 3600 seconds</span>
        <span class="code-string">"Stale price feed"</span>
    );

    <span class="code-comment">// Check 4: updatedAt must not be zero (uninitialized feed)</span>
    <span class="code-keyword">require</span>(updatedAt != <span class="code-number">0</span>, <span class="code-string">"Uninitialized feed"</span>);

    <span class="code-comment">// Check 5: Price within circuit breaker bounds (min/max answer)</span>
    <span class="code-comment">// Chainlink stops updating when price hits circuit breaker</span>
    <span class="code-comment">// This means the returned price is NOT the actual price</span>
    <span class="code-keyword">require</span>(<span class="code-keyword">uint256</span>(answer) > minAnswer, <span class="code-string">"Price at circuit breaker min"</span>);
    <span class="code-keyword">require</span>(<span class="code-keyword">uint256</span>(answer) < maxAnswer, <span class="code-string">"Price at circuit breaker max"</span>);

    <span class="code-comment">// Safe to use the price</span>
    <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(answer);
}

<span class="code-comment">// How to find minAnswer/maxAnswer for a specific feed:</span>
<span class="code-comment">// IOffchainAggregator(priceFeed.aggregator()).minAnswer()</span>
<span class="code-comment">// IOffchainAggregator(priceFeed.aggregator()).maxAnswer()</span>
  </code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Chainlink Circuit Breakers — The Silent Killer</div>
  <p>Chainlink feeds have hardcoded min and max prices. During the LUNA collapse (May 2022), LUNA's price fell below Chainlink's minimum circuit breaker. The feed stopped reporting the actual price and returned the minimum value instead. Protocols using Venus and Blizz Finance that did not check for circuit breaker violations continued accepting LUNA as collateral at the minimum circuit breaker price (far above zero) — allowing attackers to borrow millions against worthless tokens.</p>
</div>

<h2>TWAP Oracle: How It Works and When It Fails</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Uniswap v2 TWAP Implementation</div>
  <div class="example-code"><code>
<span class="code-comment">// Uniswap v2 stores cumulative price in the pair contract</span>
<span class="code-comment">// Every block: price0CumulativeLast += currentPrice0 * timeElapsed</span>

<span class="code-comment">// To get TWAP over 30 minutes:</span>
<span class="code-keyword">function</span> <span class="code-function">getTWAP</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> price) {
    <span class="code-keyword">uint256</span> timeElapsed = block.timestamp - timestampLast;
    <span class="code-keyword">require</span>(timeElapsed >= <span class="code-number">1800</span>, <span class="code-string">"TWAP window too short"</span>); <span class="code-comment">// 30 min minimum</span>

    <span class="code-keyword">uint256</span> cumulativeNow = pair.<span class="code-function">price0CumulativeLast</span>();
    <span class="code-comment">// Also sync current reserves to get latest cumulative</span>

    <span class="code-comment">// TWAP = (cumulativeNow - cumulativeLast) / timeElapsed</span>
    price = (cumulativeNow - cumulativeLast) / timeElapsed;
}

<span class="code-comment">// Cost to manipulate 30-minute TWAP on a $1M pool:</span>
<span class="code-comment">// Attacker must hold price at 2x for 30 full minutes</span>
<span class="code-comment">// Capital required: ~$500K locked, opportunity cost = 30 min × interest</span>
<span class="code-comment">// Plus: arbitrageurs will immediately trade against the manipulation</span>
<span class="code-comment">// → Makes economic sense only if target protocol holds > $1M+</span>
  </code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; When TWAP is Insufficient</div>
  <p>A TWAP oracle is only as secure as the underlying pool's depth and age. A TWAP on a pool with $50K TVL can be manipulated for a fraction of a percent per block. Newly deployed token pairs (less than 24 hours old) have no meaningful TWAP history. Never use TWAP from a low-liquidity pool as an oracle for a high-value protocol.</p>
</div>

<h2>Multi-Oracle Patterns</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Median Multi-Oracle Implementation</div>
  <div class="example-code"><code>
<span class="code-keyword">contract</span> <span class="code-function">MultiOracleMedian</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> oracles; <span class="code-comment">// Chainlink, TWAP, Band Protocol</span>

    <span class="code-keyword">function</span> <span class="code-function">getPrice</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> prices = <span class="code-keyword">new</span> <span class="code-keyword">uint256</span>[](oracles.length);
        <span class="code-keyword">uint256</span> validCount = <span class="code-number">0</span>;

        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < oracles.length; i++) {
            <span class="code-keyword">try</span> IOracle(oracles[i]).<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> p) {
                <span class="code-keyword">if</span> (p > <span class="code-number">0</span>) prices[validCount++] = p;
            } <span class="code-keyword">catch</span> {
                <span class="code-comment">// This oracle failed — skip it, don't revert</span>
            }
        }

        <span class="code-keyword">require</span>(validCount >= <span class="code-number">2</span>, <span class="code-string">"Need at least 2 valid oracles"</span>);

        <span class="code-comment">// Sort and return median</span>
        <span class="code-keyword">return</span> <span class="code-function">_median</span>(prices, validCount);
    }

    <span class="code-comment">// Optional: revert if any two oracles diverge by more than 5%</span>
    <span class="code-keyword">function</span> <span class="code-function">_checkDeviation</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> prices, <span class="code-keyword">uint256</span> count) <span class="code-keyword">internal</span> <span class="code-keyword">pure</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < count - <span class="code-number">1</span>; i++) {
            <span class="code-keyword">uint256</span> diff = prices[i] > prices[i+<span class="code-number">1</span>]
                ? prices[i] - prices[i+<span class="code-number">1</span>]
                : prices[i+<span class="code-number">1</span>] - prices[i];
            <span class="code-keyword">require</span>(diff * <span class="code-number">100</span> / prices[i] < <span class="code-number">5</span>, <span class="code-string">"Oracle deviation too high"</span>);
        }
    }
}
  </code></div>
</div>

<h2>Dead Oracles and Protocol-Owned Feeds</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Dead Oracle Risk</div>
  <p>Chainlink node operators must be paid to keep updating a feed. If a feed becomes unprofitable or the asset loses volume, nodes may stop updating it. The feed continues to return the last price — which may be days or weeks stale. Protocols using niche asset feeds (small-cap DeFi tokens, exotic stablecoins) are particularly at risk. Always check when a feed was last updated, and implement a circuit breaker that pauses operations if the feed goes stale.</p>
</div>

<h2>Real Exploits: Oracle Attacks Hall of Fame</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Mango Markets Attack ($115M, October 2022)</div>
  <div class="example-code"><code>
<span class="code-comment">// Mango Markets used an on-chain TWAP from a low-liquidity MNGO/USDC pool</span>
<span class="code-comment">// as the price oracle for MNGO collateral in its lending market</span>

<span class="code-comment">// Avraham Eisenberg's attack (he publicly claimed credit):</span>

<span class="code-comment">// Step 1: Open large MNGO perp long position on Mango</span>
<span class="code-comment">// Step 2: Buy massive amounts of MNGO on the spot market</span>
<span class="code-comment">// → MNGO price 5x'd from ~$0.03 to ~$0.15</span>
<span class="code-comment">// → Mango's oracle (reading that same pool) reported 5x price</span>

<span class="code-comment">// Step 3: Use the inflated MNGO as collateral</span>
<span class="code-comment">// → Borrow ALL available assets from Mango: USDC, SOL, BTC, ETH</span>
<span class="code-comment">// → Withdraw $115M in various tokens</span>

<span class="code-comment">// Step 4: MNGO price returns to normal</span>
<span class="code-comment">// → Mango's treasury is empty, $115M in bad debt</span>
<span class="code-comment">// → Eisenberg voted with stolen governance tokens to keep $47M as "bug bounty"</span>

<span class="code-comment">// Root cause: low-liquidity pool as oracle for high-value collateral</span>
<span class="code-comment">// Fix: use Pyth Network (external oracle) for MNGO price</span>
  </code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; bZx Compound Oracle Attack ($350K, February 2020)</div>
  <div class="example-code"><code>
<span class="code-comment">// bZx used Kyber Network as its oracle for sETH/ETH</span>
<span class="code-comment">// Kyber's price was based on a very thin liquidity pool</span>

<span class="code-comment">// Attack in one transaction using flash loan:</span>
<span class="code-comment">// 1. Flash borrow 10,000 ETH from dYdX</span>
<span class="code-comment">// 2. Deposit 5,500 ETH into Compound as collateral</span>
<span class="code-comment">// 3. Borrow 112 WBTC from Compound</span>
<span class="code-comment">// 4. Short ETH on bZx (using flash loan ETH)</span>
<span class="code-comment">// 5. Dump sETH on Kyber → crashes sETH/ETH price</span>
<span class="code-comment">// 6. bZx reads manipulated Kyber price → short position is profitable</span>
<span class="code-comment">// 7. Collect profit from bZx, repay flash loan</span>
<span class="code-comment">// Net profit: ~1,300 ETH (~$350K)</span>

<span class="code-comment">// This was the exploit that popularized flash loan attacks</span>
  </code></div>
</div>

<h2>Synthetix Oracle Front-Running ($1B Potential, 2019)</h2>

<p>Before Synthetix introduced on-chain price delays, their oracle system posted prices on-chain in public transactions. Any trade submitted in the same block as an oracle update could be front-run: a trader who saw the oracle update in the mempool (price is about to rise 5%) could submit a buy transaction with a higher gas price, trade at the old price, and immediately profit from the update.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Oracle Front-Running Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// Synthetix (2019) front-running scenario</span>
<span class="code-comment">// Attacker watches mempool for oracle update transactions</span>

<span class="code-comment">// Block N mempool:</span>
<span class="code-comment">// [Synthetix oracle tx]: Update ETH price from $200 → $210 (+5%)</span>
<span class="code-comment">// [Attacker tx, higher gas]: Buy 1,000,000 sUSD of sETH at $200</span>

<span class="code-comment">// Block N executes in gas priority order:</span>
<span class="code-comment">// 1. Attacker buys sETH at $200 (old price) → gets 5000 sETH</span>
<span class="code-comment">// 2. Oracle updates ETH price to $210</span>

<span class="code-comment">// Block N+1:</span>
<span class="code-comment">// 3. Attacker sells 5000 sETH at $210 → gets $1,050,000</span>
<span class="code-comment">// 4. Risk-free profit: $50,000 in two blocks</span>

<span class="code-comment">// At $1B in TVL with frequent oracle updates: up to $1B/day could be extracted</span>

<span class="code-comment">// Synthetix's fix: "price delay" — new prices take effect after a waiting period</span>
<span class="code-comment">// This makes front-running unprofitable because the price the attacker bought at</span>
<span class="code-comment">// is now in the past — the sell also faces the delayed price constraint</span>

<span class="code-comment">// Modern fix: Commit-reveal oracle updates</span>
<span class="code-comment">// 1. Oracle posts a COMMITMENT (hash of future price) — price unknown to attackers</span>
<span class="code-comment">// 2. After N blocks, oracle REVEALS the price — already committed</span>
<span class="code-comment">// 3. Trades execute at the now-revealed price</span>
<span class="code-comment">// Front-running is impossible because the committed price was hidden</span>
  </code></div>
</div>

<h2>Protocol-Owned Oracles: The Centralization Risk</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Admin-Controlled Price Feed</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ DANGEROUS: Admin can set any price they want</span>
<span class="code-keyword">contract</span> <span class="code-function">AdminOracle</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> prices;
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> admin;

    <span class="code-keyword">function</span> <span class="code-function">setPrice</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> price) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == admin, <span class="code-string">"Only admin"</span>);
        prices[token] = price; <span class="code-comment">// Admin can set ETH price to $1,000,000</span>
        <span class="code-comment">// Then borrow $999M against $1M of ETH collateral</span>
    }
}

<span class="code-comment">// When this is a finding:</span>
<span class="code-comment">// If the admin is a single EOA (no timelock, no multisig) → Critical</span>
<span class="code-comment">// If the admin is a 3/5 multisig with no timelock → High</span>
<span class="code-comment">// If the admin is a 5/9 multisig + 48h timelock → Medium (acknowledged risk)</span>

<span class="code-comment">// Best practice: oracle updates should go through governance with timelock</span>
<span class="code-comment">// This gives the community 48+ hours to react to malicious price changes</span>
  </code></div>
</div>

<h2>Building Oracle-Resilient Protocols</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Design Choice</th><th>Recommended</th><th>Why</th></tr>
  </thead>
  <tbody>
    <tr><td>Primary oracle</td><td>Chainlink with all 5 checks</td><td>Most manipulation-resistant for major assets</td></tr>
    <tr><td>Fallback oracle</td><td>TWAP from deep liquidity pool</td><td>Continues operating if Chainlink is down</td></tr>
    <tr><td>Staleness threshold</td><td>1.5× the feed's heartbeat</td><td>Allows for minor delays without false positives</td></tr>
    <tr><td>Price deviation check</td><td>Revert if primary and fallback differ &gt;5%</td><td>Catches manipulation attempts</td></tr>
    <tr><td>Oracle updater</td><td>External keeper network</td><td>Do not rely on admin to push prices</td></tr>
    <tr><td>Emergency pause</td><td>Auto-pause if oracle returns 0 or is stale</td><td>Stops damage automatically</td></tr>
    <tr><td>Price admin</td><td>Governance + timelock, not single admin</td><td>Prevents admin-controlled oracle rug</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Auditor's Oracle Checklist</div>
  <p>For every oracle usage in a protocol: (1) Can the price be manipulated in a single block? (2) Is there a staleness check? (3) Is there a positive price check? (4) Is there a circuit breaker check? (5) What happens if the oracle reverts — does it propagate and brick the protocol? (6) Is the same oracle used for both the collateral price and a debt token price — could manipulating one affect both? (7) Can the oracle admin set any price without a timelock?</p>
</div>

<h2>Pyth Network: Push vs Pull Oracle Architecture</h2>

<p>Most protocols assume a push-based oracle model — node operators update the price feed on-chain, and the protocol reads it. Pyth Network uses a pull-based model where the price data is published off-chain (on Pythnet) and users must submit a signed price update when they want to interact with the protocol. This changes the security surface significantly.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Pyth Network Integration (Pull-Based Oracle)</div>
  <div class="example-code"><code>
<span class="code-comment">// Pyth: price data is off-chain; user must supply updateData bytes</span>
<span class="code-comment">// This shifts the cost of oracle updates to the user, not the protocol</span>
<span class="code-keyword">import</span> { IPyth } <span class="code-keyword">from</span> <span class="code-string">"@pythnetwork/pyth-sdk-solidity/IPyth.sol"</span>;
<span class="code-keyword">import</span> { PythStructs } <span class="code-keyword">from</span> <span class="code-string">"@pythnetwork/pyth-sdk-solidity/PythStructs.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">PythOracleConsumer</span> {
    IPyth <span class="code-keyword">public</span> <span class="code-keyword">immutable</span> pyth;
    <span class="code-keyword">bytes32</span> <span class="code-keyword">public</span> <span class="code-keyword">immutable</span> priceId; <span class="code-comment">// e.g. ETH/USD feed ID</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> <span class="code-keyword">constant</span> MAX_AGE = <span class="code-number">60</span>; <span class="code-comment">// 60 seconds max age</span>

    <span class="code-comment">// ✅ User provides fresh price update; protocol validates it on-chain</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount, <span class="code-keyword">bytes</span>[] <span class="code-keyword">calldata</span> priceUpdateData)
        <span class="code-keyword">external</span> <span class="code-keyword">payable</span>
    {
        <span class="code-comment">// Pay the Pyth update fee (usually very small, &lt;1 gwei)</span>
        <span class="code-keyword">uint256</span> fee = pyth.<span class="code-function">getUpdateFee</span>(priceUpdateData);
        pyth.<span class="code-function">updatePriceFeeds</span>{<span class="code-keyword">value</span>: fee}(priceUpdateData);

        <span class="code-comment">// Get price; Pyth checks freshness and confidence interval</span>
        PythStructs.Price <span class="code-keyword">memory</span> price = pyth.<span class="code-function">getPriceNoOlderThan</span>(priceId, MAX_AGE);

        <span class="code-comment">// price.price: int64, price.expo: int32, price.conf: uint64</span>
        <span class="code-comment">// confidence interval must be tight (e.g., < 1% of price)</span>
        <span class="code-keyword">require</span>(
            price.conf * <span class="code-number">100</span> < <span class="code-keyword">uint64</span>(price.price) * <span class="code-number">1</span>,
            <span class="code-string">"Price confidence too wide"</span>
        );

        <span class="code-comment">// price.expo is negative (e.g., -8 for 8 decimal USD price)</span>
        <span class="code-keyword">uint256</span> normalizedPrice = <span class="code-keyword">uint256</span>(<span class="code-keyword">int256</span>(price.price))
            * <span class="code-number">1e18</span> / <span class="code-number">10</span> ** <span class="code-keyword">uint256</span>(-price.expo);

        <span class="code-comment">// Continue with deposit logic using normalizedPrice...</span>
        <span class="code-comment">// ⚠️ Audit: Is msg.value >= fee enforced? Can user pass empty priceUpdateData?</span>
    }
}
  </code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Pyth-Specific Audit Issues</div>
  <p>When auditing Pyth integrations, check: (1) Is <code>getPriceNoOlderThan()</code> used instead of <code>getPrice()</code>? The bare <code>getPrice()</code> does not enforce freshness. (2) Is the confidence interval (<code>price.conf</code>) validated? Wide confidence intervals signal market uncertainty. (3) Can an attacker call functions that skip the price update step, using a stale cached price? (4) Is the exponent (<code>price.expo</code>) handled correctly? Treating a negative exponent as positive causes catastrophic price miscalculation. (5) Is the Pyth contract address hardcoded or upgradeable by an admin?</p>
</div>

<h2>Oracle Sandwich Attacks and Price Anchoring</h2>

<p>Beyond simple spot price manipulation, sophisticated attackers combine oracle manipulation with other protocol mechanics. The oracle sandwich is a pattern where an attacker manipulates the oracle before a transaction, allows victim transactions to execute at the wrong price, then restores the oracle.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Oracle Sandwich vs TWAP Comparison</div>
  <div class="example-code"><code>
<span class="code-comment">// Oracle sandwich attack anatomy</span>
<span class="code-comment">// Requires: spot price oracle (manipulable in one block)</span>
<span class="code-comment">// Does NOT work against: TWAP, Chainlink (economic infeasibility)</span>

<span class="code-comment">// tx1: Attacker manipulates oracle (buy token, spike price 3x)</span>
<span class="code-comment">// tx2: Victim deposits token at inflated valuation → gets 3x shares</span>
<span class="code-comment">// tx3: Attacker restores oracle (sells token, price returns)</span>
<span class="code-comment">// Result: Victim's shares are backed by 1/3 the assets they should be</span>

<span class="code-comment">// Liquidation oracle sandwich:</span>
<span class="code-comment">// tx1: Attacker manipulates oracle DOWN (sells collateral, price crashes)</span>
<span class="code-comment">// tx2: Victim's position is now "undercollateralized" — liquidatable</span>
<span class="code-comment">// tx3: Attacker liquidates victim at a discount</span>
<span class="code-comment">// tx4: Attacker buys back the collateral at restored price</span>
<span class="code-comment">// Net: Attacker profits from liquidation bonus</span>

<span class="code-comment">// Defense: Require oracle price to be stable for N blocks before liquidation</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) lastOracleUpdateBlock;

<span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external</span> {
    <span class="code-comment">// Oracle must have been stable for at least 2 blocks</span>
    <span class="code-keyword">require</span>(
        block.number - lastOracleUpdateBlock[collateral] >= <span class="code-number">2</span>,
        <span class="code-string">"Oracle too fresh for liquidation"</span>
    );
    <span class="code-comment">// Prevents same-block manipulation → liquidation attacks</span>
}
  </code></div>
</div>

<h2>Oracle Correlation Risk in Multi-Asset Protocols</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Correlated Oracle Vulnerability</div>
  <div class="example-code"><code>
<span class="code-comment">// Problem: Using the same oracle for both collateral AND debt token</span>
<span class="code-comment">// If you can manipulate the oracle, you can affect both sides of the equation</span>

<span class="code-comment">// Example: Protocol uses UniswapV2 pool as oracle for TOKENX/ETH</span>
<span class="code-comment">// User deposits TOKENX as collateral, borrows ETH</span>
<span class="code-comment">// Health Factor = (TOKENX price in ETH × amount) / (ETH borrowed)</span>

<span class="code-comment">// If attacker manipulates TOKENX/ETH price UP:</span>
<span class="code-comment">// → Collateral appears more valuable → can borrow MORE ETH</span>
<span class="code-comment">// → Health factor remains "healthy" despite over-borrowing</span>

<span class="code-comment">// LST (Liquid Staking Token) correlation risk:</span>
<span class="code-comment">// stETH oracle: reports stETH/ETH ratio from Curve pool</span>
<span class="code-comment">// ETH price oracle: Chainlink ETH/USD</span>
<span class="code-comment">// If stETH depegs from ETH (like June 2022 Celsius crisis):</span>
<span class="code-comment">// → stETH/ETH oracle crashes to 0.97</span>
<span class="code-comment">// → Mass stETH collateral liquidations triggered</span>
<span class="code-comment">// → Liquidations cause stETH selling → further depeg → cascade</span>

<span class="code-comment">// ✅ Safer: use stETH/USD oracle path = stETH/ETH × ETH/USD</span>
<span class="code-comment">// Both components should be validated independently</span>
<span class="code-keyword">function</span> <span class="code-function">getLSTPrice</span>() <span class="code-keyword">internal</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">uint256</span> ethUsd = <span class="code-function">getChainlinkPrice</span>(ETH_USD_FEED);
    <span class="code-keyword">uint256</span> lstEthRatio = <span class="code-function">getChainlinkPrice</span>(STETH_ETH_FEED); <span class="code-comment">// Not a DEX pool</span>
    <span class="code-keyword">return</span> (ethUsd * lstEthRatio) / <span class="code-number">1e18</span>;
}
  </code></div>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Oracle Audit Finding</th><th>Severity</th><th>Why</th></tr>
  </thead>
  <tbody>
    <tr><td>Spot price from DEX pool used as oracle</td><td>Critical</td><td>Flash loan manipulation in single tx, no capital cost</td></tr>
    <tr><td>Missing <code>answeredInRound &gt;= roundId</code> check</td><td>High</td><td>Stale data from unfinished rounds accepted as valid</td></tr>
    <tr><td>Missing circuit breaker bounds check</td><td>High</td><td>Extreme market events return wrong min/max price</td></tr>
    <tr><td>Missing staleness check on Chainlink feed</td><td>High</td><td>Dead oracle accepted indefinitely</td></tr>
    <tr><td>Admin can update price without timelock</td><td>High</td><td>Single point of failure, rug vector</td></tr>
    <tr><td>TWAP window &lt; 30 minutes</td><td>Medium</td><td>Short windows are cheaper to manipulate sustainably</td></tr>
    <tr><td>Same oracle for correlated asset pairs</td><td>Medium</td><td>Manipulation on one side affects both sides</td></tr>
    <tr><td>Oracle reverts propagate to core functions</td><td>Medium</td><td>DoS: oracle failure bricks deposits/borrows</td></tr>
    <tr><td>Pyth <code>getPrice()</code> instead of <code>getPriceNoOlderThan()</code></td><td>Medium</td><td>No freshness guarantee on the price</td></tr>
    <tr><td>TWAP on pool with &lt;$500K liquidity</td><td>Medium</td><td>Economically viable to manipulate with moderate capital</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li>Spot prices from DEX pools can be manipulated within a single transaction using flash loans — never use them as oracles.</li>
  <li>Chainlink's <code>latestRoundData()</code> requires five distinct safety checks: price &gt; 0, answeredInRound &gt;= roundId, updatedAt freshness, updatedAt != 0, and circuit breaker bounds.</li>
  <li>Chainlink circuit breakers cause the feed to report an incorrect minimum/maximum price during extreme market events — protocols that don't check for this will accept manipulated prices as valid.</li>
  <li>TWAP security is proportional to pool liquidity and window length — a 30-minute TWAP on a $50K pool offers minimal protection.</li>
  <li>Multi-oracle median patterns with deviation checks offer the strongest protection for high-value protocols.</li>
  <li>Dead oracles continue returning stale prices — implement automatic pausing when oracle data is older than 2× the expected heartbeat.</li>
</ul>

<div class="resources">
  <a href="https://docs.chain.link/data-feeds/api-reference" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Chainlink Data Feeds API Reference</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/mango-markets-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Mango Markets $115M Oracle Attack — Rekt News</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/euler-xyz/euler-price-oracle" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">Euler Finance Price Oracle — Production Example</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://solodit.xyz/checklist" target="_blank" class="resource-card">
    <div class="resource-icon">&#x2705;</div>
    <div class="resource-content"><div class="resource-type">Checklist</div><div class="resource-title">Solodit Oracle Security Checklist</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
