---
layout: lesson
title: "Oracle Manipulation"
lesson_id: "l4-7"
lesson_slug: "oracle-manipulation"
chapter_id: 4
lesson_order: 7
level: advanced
time: "55 min"
---

<p>An oracle is any mechanism that brings external data onto the blockchain. In DeFi, price oracles are the backbone of every lending protocol, derivatives platform, and automated market maker. They determine how much you can borrow, when you get liquidated, and how much your collateral is worth. When an attacker can manipulate the price an oracle reports — even for a single transaction — they can drain entire lending pools. Oracle manipulation is responsible for some of the largest single hacks in crypto history.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Mango Markets lost $115M to MNGO spot price manipulation. bZx lost $350k to a flash-loan-amplified Compound oracle manipulation. Synthetix lost $37M to an oracle front-running attack. Understanding oracle security is non-negotiable for DeFi protocol security.</p>
</div>

<h2>What an Oracle Is: External Data on-Chain</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Oracle Type</th><th>Data Source</th><th>Manipulation Risk</th><th>Common Use</th></tr>
  </thead>
  <tbody>
    <tr><td>DEX Spot Price</td><td>On-chain reserve ratio</td><td>Extremely High — one transaction</td><td>Not recommended for DeFi</td></tr>
    <tr><td>TWAP (Time-Weighted Average)</td><td>On-chain historical price</td><td>High — requires sustained pressure</td><td>Uniswap v2/v3 integrations</td></tr>
    <tr><td>Chainlink</td><td>Decentralized node network</td><td>Low — requires corrupting multiple nodes</td><td>Most DeFi protocols</td></tr>
    <tr><td>Centralized API</td><td>Single price feed operator</td><td>High — single point of failure</td><td>Deprecated/not recommended</td></tr>
    <tr><td>Multi-oracle median</td><td>Multiple independent sources</td><td>Very Low — majority must be corrupted</td><td>High-security protocols</td></tr>
  </tbody>
</table>

<h2>Spot Price Oracle Manipulation</h2>

<p>The most dangerous oracle pattern: reading the current price directly from a DEX pool's reserve ratio. This price can be moved in a single transaction using a flash loan — borrow millions, move the price to any level you want, exploit the protocol, repay the loan. All in one atomic transaction.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Spot Price Oracle — Manipulable in One Transaction</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">interface</span> <span class="code-function">IUniswapV2Pair</span> {
    <span class="code-keyword">function</span> <span class="code-function">getReserves</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint112</span> reserve0, <span class="code-keyword">uint112</span> reserve1, <span class="code-keyword">uint32</span> blockTimestampLast);
}

<span class="code-keyword">contract</span> <span class="code-function">VulnerableLendingProtocol</span> {
    <span class="code-function">IUniswapV2Pair</span> <span class="code-keyword">public</span> priceOracle;  <span class="code-comment">// ❌ Direct DEX pair as oracle</span>

    <span class="code-comment">// ❌ Reads SPOT price — manipulable with a single large swap</span>
    <span class="code-keyword">function</span> <span class="code-function">getPrice</span>() <span class="code-keyword">public view returns</span> (<span class="code-keyword">uint256</span>) {
        (<span class="code-keyword">uint112</span> reserve0, <span class="code-keyword">uint112</span> reserve1,) = priceOracle.<span class="code-function">getReserves</span>();
        <span class="code-comment">// reserve1/reserve0 = current spot price</span>
        <span class="code-comment">// If attacker buys huge amount of token0: reserve0 drops, reserve1 rises</span>
        <span class="code-comment">// Price appears much higher than real market price</span>
        <span class="code-keyword">return</span> (<span class="code-keyword">uint256</span>(reserve1) * <span class="code-number">1e18</span>) / <span class="code-keyword">uint256</span>(reserve0);
    }

    <span class="code-comment">// ❌ Uses spot price for collateral valuation</span>
    <span class="code-keyword">function</span> <span class="code-function">borrow</span>(<span class="code-keyword">uint256</span> collateralAmount, <span class="code-keyword">uint256</span> borrowAmount) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> price = <span class="code-function">getPrice</span>();  <span class="code-comment">// ← Returns manipulated price</span>
        <span class="code-keyword">uint256</span> collateralValue = (collateralAmount * price) / <span class="code-number">1e18</span>;
        <span class="code-keyword">require</span>(collateralValue >= borrowAmount * <span class="code-number">2</span>, <span class="code-string">"Undercollateralized"</span>);
        <span class="code-comment">// Protocol thinks collateral is worth 10x actual value — issues bad loan</span>
        <span class="code-function">_issueLoan</span>(msg.sender, borrowAmount);
    }
    
    <span class="code-keyword">function</span> <span class="code-function">_issueLoan</span>(<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span>) <span class="code-keyword">internal</span> {}
}</code></div>

<h2>Flash Loan + Spot Oracle: Full Attack Flow</h2>

<div class="example">
  <div class="example-header">&#x1F4B8; Flash Loan Oracle Manipulation — Complete Attack</div>
  <div class="example-code"><code><span class="code-comment">// All steps happen in ONE atomic transaction — either all succeed or all revert</span>

<span class="code-comment">// SETUP: MNGO/USDC Uniswap pair, spot price = $0.03/MNGO</span>
<span class="code-comment">// VulnerableLending uses this pair as its MNGO price oracle</span>

<span class="code-comment">// STEP 1: Borrow $50M USDC via flash loan (zero collateral)</span>
aave.<span class="code-function">flashLoan</span>(<span class="code-number">50_000_000</span> USDC);

<span class="code-comment">// STEP 2: Buy enormous amount of MNGO with flash-loaned USDC</span>
<span class="code-comment">// Pool: was 1M USDC + 33.3M MNGO → now ~50M USDC + ~2M MNGO</span>
<span class="code-comment">// New spot price: 50M/2M = $25 per MNGO (was $0.03!)</span>
uniswap.<span class="code-function">swap</span>(<span class="code-number">50_000_000</span> USDC → MNGO);

<span class="code-comment">// STEP 3: Use over-valued MNGO as collateral to borrow everything</span>
<span class="code-comment">// Oracle reports MNGO at $25, but real price is $0.03</span>
<span class="code-comment">// 1M MNGO × $25 = $25M collateral value (real value: $30k)</span>
vulnLending.<span class="code-function">borrow</span>(collateral: <span class="code-number">1_000_000</span> MNGO, borrow: <span class="code-number">20_000_000</span> USDC);

<span class="code-comment">// STEP 4: Sell MNGO back — price crashes back to $0.03</span>
uniswap.<span class="code-function">swap</span>(MNGO → USDC);

<span class="code-comment">// STEP 5: Repay flash loan + 0.09% fee</span>
aave.<span class="code-function">repay</span>(<span class="code-number">50_000_000</span> USDC + fee);

<span class="code-comment">// PROFIT: Kept $20M USDC, had $0 real collateral → stole $20M in one tx</span></code></div>

<h2>TWAP Oracles: Time-Weighted Average Price</h2>

<p>TWAP (Time-Weighted Average Price) oracles are significantly harder to manipulate than spot oracles because they average the price over many blocks. To move a TWAP meaningfully, an attacker must maintain a manipulated price for multiple consecutive blocks — requiring enormous capital held at risk for minutes, which becomes cost-prohibitive and visible on-chain.</p>

<div class="example">
  <div class="example-header">&#x1F4CA; How Uniswap V2 TWAP Works</div>
  <div class="example-code"><code><span class="code-comment">// Uniswap V2 stores a running cumulative price updated each block:</span>
<span class="code-comment">// price0CumulativeLast += price0 * timeElapsed</span>

<span class="code-comment">// To compute TWAP over a period:</span>
<span class="code-comment">// TWAP = (price0CumulativeLast[now] - price0CumulativeLast[start]) / timeElapsed</span>

<span class="code-keyword">contract</span> <span class="code-function">TWAPOracle</span> {
    <span class="code-function">IUniswapV2Pair</span> <span class="code-keyword">public</span> pair;
    <span class="code-keyword">uint256 public</span> price0CumulativeStart;
    <span class="code-keyword">uint256 public</span> timestampStart;
    <span class="code-keyword">uint256 public constant</span> TWAP_PERIOD = <span class="code-number">30</span> minutes;

    <span class="code-keyword">function</span> <span class="code-function">updateStart</span>() <span class="code-keyword">external</span> {
        (<span class="code-comment">/* price0Cumulative */</span>, ,) = <span class="code-function">UniswapV2OracleLibrary.currentCumulativePrices</span>(address(pair));
        timestampStart = block.timestamp;
    }

    <span class="code-keyword">function</span> <span class="code-function">getTWAP</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        (<span class="code-keyword">uint256</span> price0CumulativeNow, ,) = <span class="code-function">UniswapV2OracleLibrary.currentCumulativePrices</span>(address(pair));
        <span class="code-keyword">uint256</span> timeElapsed = block.timestamp - timestampStart;
        <span class="code-keyword">require</span>(timeElapsed >= TWAP_PERIOD, <span class="code-string">"TWAP period not elapsed"</span>);
        <span class="code-comment">// Average price over the period</span>
        <span class="code-keyword">return</span> (price0CumulativeNow - price0CumulativeStart) / timeElapsed;
    }
}

<span class="code-comment">// TWAP Attack Cost Calculation:</span>
<span class="code-comment">// To manipulate a 30-min TWAP by 2×:</span>
<span class="code-comment">// Need to hold 2× the pool reserves for 30 minutes</span>
<span class="code-comment">// If pool has $10M → attacker needs $10M for 30 minutes</span>
<span class="code-comment">// Cost: $10M × opportunity cost + risk of price movement + detectable on-chain</span>
<span class="code-comment">// Much harder than manipulating spot price in one block</span></code></div>

<h2>Chainlink Oracles: Decentralized Price Feeds</h2>

<p>Chainlink aggregates prices from multiple independent node operators. For an attacker to manipulate a Chainlink feed, they would need to compromise the majority of node operators — orders of magnitude harder than a DEX spot price. However, Chainlink feeds can become stale, and they have hardcoded min/max answer boundaries that can cause issues during extreme market events.</p>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Chainlink Staleness and Min/Max Answer Bugs</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> <span class="code-function">AggregatorV3Interface</span> {
    <span class="code-keyword">function</span> <span class="code-function">latestRoundData</span>() <span class="code-keyword">external view returns</span> (
        <span class="code-keyword">uint80</span> roundId,
        <span class="code-keyword">int256</span> answer,
        <span class="code-keyword">uint256</span> startedAt,
        <span class="code-keyword">uint256</span> updatedAt,
        <span class="code-keyword">uint80</span> answeredInRound
    );
    <span class="code-keyword">function</span> <span class="code-function">minAnswer</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">int192</span>);
    <span class="code-keyword">function</span> <span class="code-function">maxAnswer</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">int192</span>);
}

<span class="code-keyword">contract</span> <span class="code-function">ChainlinkOracleVulnerable</span> {
    <span class="code-function">AggregatorV3Interface</span> <span class="code-keyword">public</span> priceFeed;

    <span class="code-comment">// ❌ No staleness check — uses stale price from 30 hours ago</span>
    <span class="code-keyword">function</span> <span class="code-function">getPriceVulnerable</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">int256</span>) {
        (, <span class="code-keyword">int256</span> price, , ,) = priceFeed.<span class="code-function">latestRoundData</span>();
        <span class="code-keyword">return</span> price;  <span class="code-comment">// ❌ Could be stale by hours or days</span>
    }

    <span class="code-comment">// ✅ Full validation: staleness + validity + min/max bounds</span>
    <span class="code-keyword">uint256 public constant</span> STALENESS_THRESHOLD = <span class="code-number">3600</span>;  <span class="code-comment">// 1 hour</span>

    <span class="code-keyword">function</span> <span class="code-function">getPriceSafe</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        (
            <span class="code-keyword">uint80</span> roundId,
            <span class="code-keyword">int256</span> answer,
            ,
            <span class="code-keyword">uint256</span> updatedAt,
            <span class="code-keyword">uint80</span> answeredInRound
        ) = priceFeed.<span class="code-function">latestRoundData</span>();

        <span class="code-comment">// ✅ Check 1: Price must be positive</span>
        <span class="code-keyword">require</span>(answer > <span class="code-number">0</span>, <span class="code-string">"Invalid price"</span>);

        <span class="code-comment">// ✅ Check 2: Staleness — feed must have updated recently</span>
        <span class="code-keyword">require</span>(
            block.timestamp - updatedAt <= STALENESS_THRESHOLD,
            <span class="code-string">"Price feed stale"</span>
        );

        <span class="code-comment">// ✅ Check 3: Round completeness — round must be complete</span>
        <span class="code-keyword">require</span>(answeredInRound >= roundId, <span class="code-string">"Stale round"</span>);

        <span class="code-comment">// ✅ Check 4: Min/Max answer bounds</span>
        <span class="code-comment">// Chainlink has hardcoded min/max — if asset crashes below min,</span>
        <span class="code-comment">// feed returns minAnswer (not the real price!)</span>
        <span class="code-comment">// This caused the LUNA crash oracle issue</span>
        <span class="code-keyword">int256</span> minAnswer = <span class="code-keyword">int256</span>(priceFeed.<span class="code-function">minAnswer</span>());
        <span class="code-keyword">int256</span> maxAnswer = <span class="code-keyword">int256</span>(priceFeed.<span class="code-function">maxAnswer</span>());
        <span class="code-keyword">require</span>(answer > minAnswer && answer < maxAnswer, <span class="code-string">"Price at circuit breaker bounds"</span>);

        <span class="code-keyword">return</span> <span class="code-keyword">uint256</span>(answer);
    }
}</code></div>

<h2>Multi-Oracle Pattern: Defense in Depth</h2>

<div class="example">
  <div class="example-header">&#x1F512; Multi-Oracle Median Price</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">MultiOracleMedian</span> {
    <span class="code-function">AggregatorV3Interface</span> <span class="code-keyword">public</span> chainlinkFeed;
    <span class="code-function">IUniswapV3Pool</span> <span class="code-keyword">public</span> uniswapPool;

    <span class="code-comment">// Get price from multiple sources and validate they agree</span>
    <span class="code-keyword">function</span> <span class="code-function">getValidatedPrice</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">uint256</span> chainlinkPrice = <span class="code-function">_getChainlinkPrice</span>();
        <span class="code-keyword">uint256</span> twapPrice = <span class="code-function">_getTWAPPrice</span>();

        <span class="code-comment">// ✅ Require prices to be within 5% of each other</span>
        <span class="code-comment">// If they diverge, one is likely being manipulated</span>
        <span class="code-keyword">uint256</span> diff = chainlinkPrice > twapPrice
            ? chainlinkPrice - twapPrice
            : twapPrice - chainlinkPrice;

        <span class="code-keyword">require</span>(
            diff * <span class="code-number">100</span> / chainlinkPrice <= <span class="code-number">5</span>,
            <span class="code-string">"Oracle price discrepancy too large"</span>
        );

        <span class="code-comment">// Use the lower (more conservative) price for collateral</span>
        <span class="code-keyword">return</span> chainlinkPrice < twapPrice ? chainlinkPrice : twapPrice;
    }

    <span class="code-keyword">function</span> <span class="code-function">_getChainlinkPrice</span>() <span class="code-keyword">internal view returns</span> (<span class="code-keyword">uint256</span>) { <span class="code-keyword">return</span> <span class="code-number">0</span>; }
    <span class="code-keyword">function</span> <span class="code-function">_getTWAPPrice</span>() <span class="code-keyword">internal view returns</span> (<span class="code-keyword">uint256</span>) { <span class="code-keyword">return</span> <span class="code-number">0</span>; }
}</code></div>

<h2>Real-World Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Oracle Type</th><th>Attack Method</th></tr>
  </thead>
  <tbody>
    <tr><td>Mango Markets</td><td>2022</td><td>$115M</td><td>Spot price</td><td>Flash loan pumped MNGO spot price 10×; borrowed against inflated collateral</td></tr>
    <tr><td>bZx (Fulcrum)</td><td>2020</td><td>$350k</td><td>Compound spot</td><td>Flash loan moved Compound's ETH/USDC spot; borrowed on bZx at wrong rate</td></tr>
    <tr><td>Synthetix</td><td>2019</td><td>$37M (recovered)</td><td>Centralized API</td><td>Erroneous price update; attacker traded against incorrect price</td></tr>
    <tr><td>Venus Protocol</td><td>2021</td><td>$100M+</td><td>Spot price</td><td>XVS token price manipulated; borrowed enormous USDC against pumped collateral</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Never use DEX spot price as an oracle.</strong> A spot price can be moved to any value in a single flash loan transaction. It costs nothing to manipulate and is recovered atomically.</li>
  <li><strong>TWAP requires meaningful duration.</strong> A 30-second TWAP is barely better than spot. Use at least 10-30 minutes for meaningful manipulation resistance.</li>
  <li><strong>Always validate Chainlink data with staleness and bounds checks.</strong> A stale Chainlink price during a crash can return a floor value that is orders of magnitude above the real price.</li>
  <li><strong>Use multiple oracle sources and require them to agree.</strong> A divergence between Chainlink and a TWAP signals a potential manipulation attempt.</li>
  <li><strong>Oracle freshness checks are critical during market events.</strong> High volatility periods are when protocols are most at risk — exactly when oracles are most likely to be stale or manipulated.</li>
</ul>

<div class="resources">
  <a href="https://docs.chain.link/data-feeds/using-data-feeds" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F517;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Chainlink: Using Price Feeds</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/secure-smart-contract-guidelines-the-dangers-of-price-oracles" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">OZ: The Dangers of Price Oracles</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/mango-markets-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Mango Markets $115M Oracle Attack</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Foundry Fork Test: Uniswap Spot Price Manipulation</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Fork Test — Spot Oracle Manipulation via Flash Swap</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">interface</span> <span class="code-function">IUniswapV2Pair</span> {
    <span class="code-keyword">function</span> <span class="code-function">getReserves</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint112</span>, <span class="code-keyword">uint112</span>, <span class="code-keyword">uint32</span>);
    <span class="code-keyword">function</span> <span class="code-function">swap</span>(<span class="code-keyword">uint256</span>, <span class="code-keyword">uint256</span>, <span class="code-keyword">address</span>, <span class="code-keyword">bytes</span> calldata) <span class="code-keyword">external</span>;
}

<span class="code-keyword">contract</span> <span class="code-function">OracleManipulationTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-comment">// Mainnet Uniswap V2 DAI/WETH pair</span>
    <span class="code-keyword">address constant</span> DAI_WETH_PAIR = <span class="code-string">0xA478c2975Ab1Ea89e8196811F51A7B7Ade33eB11</span>;
    <span class="code-keyword">address constant</span> DAI = <span class="code-string">0x6B175474E89094C44Da98b954EedeAC495271d0F</span>;
    <span class="code-keyword">address constant</span> WETH = <span class="code-string">0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2</span>;

    <span class="code-function">VulnerableLendingProtocol</span> <span class="code-keyword">public</span> victim;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-function">vm.createSelectFork</span>(<span class="code-function">vm.envString</span>(<span class="code-string">"MAINNET_RPC_URL"</span>), <span class="code-number">15000000</span>);
        victim = <span class="code-keyword">new</span> <span class="code-function">VulnerableLendingProtocol</span>(DAI_WETH_PAIR);
    }

    <span class="code-comment">/// @notice Shows that spot price can be moved significantly with a large swap</span>
    <span class="code-keyword">function</span> <span class="code-function">test_spotPriceManipulation</span>() <span class="code-keyword">public</span> {
        <span class="code-function">IUniswapV2Pair</span> pair = <span class="code-function">IUniswapV2Pair</span>(DAI_WETH_PAIR);

        (uint112 r0Before, uint112 r1Before,) = pair.<span class="code-function">getReserves</span>();
        <span class="code-keyword">uint256</span> priceBefore = (<span class="code-keyword">uint256</span>(r1Before) * <span class="code-number">1e18</span>) / <span class="code-keyword">uint256</span>(r0Before);

        <span class="code-comment">// Simulate a large WETH deposit to move the price</span>
        <span class="code-function">deal</span>(WETH, address(<span class="code-keyword">this</span>), <span class="code-number">10_000</span> ether);
        <span class="code-function">IERC20</span>(WETH).<span class="code-function">transfer</span>(DAI_WETH_PAIR, <span class="code-number">10_000</span> ether);
        pair.<span class="code-function">swap</span>(r0Before / <span class="code-number">2</span>, <span class="code-number">0</span>, address(<span class="code-keyword">this</span>), <span class="code-string">""</span>);

        (uint112 r0After, uint112 r1After,) = pair.<span class="code-function">getReserves</span>();
        <span class="code-keyword">uint256</span> priceAfter = (<span class="code-keyword">uint256</span>(r1After) * <span class="code-number">1e18</span>) / <span class="code-keyword">uint256</span>(r0After);

        <span class="code-comment">// Price moved significantly in one transaction</span>
        <span class="code-function">assertGt</span>(priceAfter, priceBefore * <span class="code-number">2</span>, <span class="code-string">"Price should be manipulated"</span>);

        <span class="code-comment">// Lending protocol using spot price now sees inflated collateral value</span>
        <span class="code-keyword">uint256</span> manipulatedValue = victim.<span class="code-function">getPrice</span>();
        <span class="code-function">assertGt</span>(manipulatedValue, priceBefore * <span class="code-number">2</span>, <span class="code-string">"Victim sees manipulated price"</span>);
    }
}</code></div>
</div>

<h2>Oracle Security Audit Checklist</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip</div>
  <p>When auditing any DeFi protocol that reads price data, run through this checklist for every oracle interaction: (1) Is the price source a DEX spot price? If yes — critical risk. (2) Is there a staleness check on the Chainlink updatedAt field? (3) Is there a min/max answer check to detect circuit breaker values? (4) Could a flash loan move this price in a single transaction? (5) Does the protocol use the oracle price for collateral valuation, liquidation triggers, or interest rate calculation? Higher stakes = higher priority to fix oracle issues.</p>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Audit Check</th><th>What to Look For</th><th>Red Flag</th></tr>
  </thead>
  <tbody>
    <tr><td>Price source type</td><td>DEX spot vs TWAP vs Chainlink</td><td>getReserves() ratio used directly</td></tr>
    <tr><td>Chainlink staleness</td><td>updatedAt compared to block.timestamp</td><td>No timestamp check on latestRoundData()</td></tr>
    <tr><td>Chainlink min/max</td><td>answer compared to min/maxAnswer()</td><td>answer used without bounds check</td></tr>
    <tr><td>Flash loan resistance</td><td>Time-weighted average used</td><td>Single block price reading</td></tr>
    <tr><td>Price deviation check</td><td>Multiple oracle sources compared</td><td>Single oracle source with no sanity check</td></tr>
    <tr><td>Oracle access control</td><td>Who can update oracle price</td><td>Single EOA can update price feed</td></tr>
  </tbody>
</table>

<h2>Oracle Freshness Implementation Patterns</h2>

<p>A robust oracle integration must check not just the price value but also when it was last updated. Stale price feeds are a silent vulnerability — the feed continues to return a value but it no longer reflects reality. This is especially dangerous during network congestion or Chainlink node outages.</p>

<div class="example">
  <div class="example-header">Production-Grade Chainlink Oracle Wrapper</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">RobustOracleConsumer</span> {
    <span class="code-keyword">using</span> SafeCast <span class="code-keyword">for</span> int256;

    <span class="code-keyword">struct</span> OracleConfig {
        AggregatorV3Interface feed;
        <span class="code-keyword">uint256</span> maxStaleness;   <span class="code-comment">// seconds — e.g. 3600 for 1h feed</span>
        <span class="code-keyword">uint256</span> maxDeviation;  <span class="code-comment">// bps — e.g. 500 for 5% sanity band</span>
        <span class="code-keyword">uint256</span> minAnswer;
        <span class="code-keyword">uint256</span> maxAnswer;
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => OracleConfig) <span class="code-keyword">public</span> oracleConfigs;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> lastKnownPrice;

    <span class="code-keyword">error</span> <span class="code-function">StalePrice</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> updatedAt, <span class="code-keyword">uint256</span> maxAge);
    <span class="code-keyword">error</span> <span class="code-function">PriceOutOfBounds</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> price, <span class="code-keyword">uint256</span> min, <span class="code-keyword">uint256</span> max);
    <span class="code-keyword">error</span> <span class="code-function">PriceDeviationTooLarge</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> current, <span class="code-keyword">uint256</span> previous);

    <span class="code-keyword">function</span> <span class="code-function">getPrice</span>(<span class="code-keyword">address</span> token) <span class="code-keyword">external</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> price) {
        OracleConfig <span class="code-keyword">storage</span> cfg = oracleConfigs[token];
        <span class="code-keyword">require</span>(address(cfg.feed) != address(<span class="code-number">0</span>), <span class="code-string">"No oracle configured"</span>);

        (
            <span class="code-comment">/* roundId */</span>,
            int256 answer,
            <span class="code-comment">/* startedAt */</span>,
            <span class="code-keyword">uint256</span> updatedAt,
            <span class="code-comment">/* answeredInRound */</span>
        ) = cfg.feed.<span class="code-function">latestRoundData</span>();

        <span class="code-comment">// ✅ Freshness check</span>
        <span class="code-keyword">if</span> (block.timestamp - updatedAt > cfg.maxStaleness) {
            <span class="code-keyword">revert</span> <span class="code-function">StalePrice</span>(token, updatedAt, cfg.maxStaleness);
        }

        <span class="code-comment">// ✅ Sanity bounds check</span>
        price = answer.<span class="code-function">toUint256</span>();
        <span class="code-keyword">if</span> (price < cfg.minAnswer || price > cfg.maxAnswer) {
            <span class="code-keyword">revert</span> <span class="code-function">PriceOutOfBounds</span>(token, price, cfg.minAnswer, cfg.maxAnswer);
        }

        <span class="code-comment">// ✅ Circuit breaker: large deviation from last known price</span>
        <span class="code-keyword">uint256</span> last = lastKnownPrice[token];
        <span class="code-keyword">if</span> (last > <span class="code-number">0</span> && cfg.maxDeviation > <span class="code-number">0</span>) {
            <span class="code-keyword">uint256</span> diff = price > last ? price - last : last - price;
            <span class="code-keyword">uint256</span> deviation = (diff * <span class="code-number">10000</span>) / last;
            <span class="code-keyword">if</span> (deviation > cfg.maxDeviation) {
                <span class="code-keyword">revert</span> <span class="code-function">PriceDeviationTooLarge</span>(token, price, last);
            }
        }

        lastKnownPrice[token] = price;
    }
}</code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Staleness Thresholds by Feed Type</div>
  <p>Different Chainlink feeds have different heartbeat intervals. ETH/USD updates every 27 seconds or on 0.5% deviation. Less liquid assets may only update every hour or even 24 hours. Always check the specific feed's documentation and set your <code>maxStaleness</code> to 2-3x the heartbeat to account for normal delays — but not so large that a genuinely stale price slips through.</p>
</div>

<h2>Uniswap V3 TWAP Implementation</h2>

<p>Uniswap V3 introduced native TWAP support via the <code>observe()</code> function on every pool. Unlike V2 where you had to track cumulative prices yourself, V3 stores an oracle array of up to 65535 observations, making TWAP queries easy and gas-efficient. However, TWAP on low-liquidity pools can still be manipulated — the cost just scales with the observation window and pool depth.</p>

<div class="example">
  <div class="example-header">Uniswap V3 TWAP Consumer</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> IUniswapV3Pool {
    <span class="code-keyword">function</span> <span class="code-function">observe</span>(<span class="code-keyword">uint32</span>[] calldata secondsAgos)
        <span class="code-keyword">external</span> <span class="code-keyword">view</span>
        <span class="code-keyword">returns</span> (int56[] memory tickCumulatives, <span class="code-keyword">uint160</span>[] memory);
    <span class="code-keyword">function</span> <span class="code-function">slot0</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span>
        <span class="code-keyword">returns</span> (<span class="code-keyword">uint160</span> sqrtPriceX96, int24 tick, <span class="code-keyword">uint16</span>, <span class="code-keyword">uint16</span>, <span class="code-keyword">uint16</span>, <span class="code-keyword">uint8</span>, bool);
}

<span class="code-keyword">contract</span> <span class="code-function">UniswapV3TWAPOracle</span> {
    IUniswapV3Pool <span class="code-keyword">public immutable</span> pool;
    <span class="code-keyword">uint32</span> <span class="code-keyword">public immutable</span> twapWindow; <span class="code-comment">// seconds, e.g. 1800 for 30 min</span>

    <span class="code-keyword">constructor</span>(address _pool, <span class="code-keyword">uint32</span> _window) {
        pool = IUniswapV3Pool(_pool);
        twapWindow = _window;
    }

    <span class="code-comment">/// @notice Returns time-weighted average tick over twapWindow seconds</span>
    <span class="code-keyword">function</span> <span class="code-function">getTWAPTick</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (int24 twapTick) {
        <span class="code-keyword">uint32</span>[] memory secondsAgos = <span class="code-keyword">new</span> <span class="code-keyword">uint32</span>[](<span class="code-number">2</span>);
        secondsAgos[<span class="code-number">0</span>] = twapWindow;
        secondsAgos[<span class="code-number">1</span>] = <span class="code-number">0</span>;

        (int56[] memory tickCumulatives,) = pool.<span class="code-function">observe</span>(secondsAgos);

        <span class="code-comment">// Average tick over the window</span>
        int56 tickDiff = tickCumulatives[<span class="code-number">1</span>] - tickCumulatives[<span class="code-number">0</span>];
        twapTick = int24(tickDiff / int56(<span class="code-keyword">uint56</span>(twapWindow)));
    }

    <span class="code-comment">/// @notice Returns price in token1 per token0 (18 decimals)</span>
    <span class="code-keyword">function</span> <span class="code-function">getPrice</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
        int24 tick = <span class="code-function">getTWAPTick</span>();
        <span class="code-comment">// Convert tick to sqrtPrice then to price</span>
        <span class="code-comment">// 1.0001^tick = price ratio</span>
        <span class="code-comment">// Use OracleLibrary.getQuoteAtTick() from v3-periphery</span>
        <span class="code-keyword">return</span> OracleLibrary.<span class="code-function">getQuoteAtTick</span>(
            tick,
            <span class="code-number">1e18</span>,    <span class="code-comment">// baseAmount — 1 token0</span>
            token0,
            token1
        );
    }
}</code></div>
</div>

<h2>Multi-Oracle Median Pattern</h2>

<p>The most resilient oracle configuration combines multiple independent sources and takes the median. With three oracles, an attacker must manipulate at least two simultaneously to move the median price — typically prohibitively expensive. The median is preferred over average because a single extreme outlier cannot skew it.</p>

<div class="example">
  <div class="example-header">Three-Oracle Median with Fallback</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">MedianOracleAggregator</span> {
    <span class="code-keyword">address</span>[<span class="code-number">3</span>] <span class="code-keyword">public</span> oracles;      <span class="code-comment">// Chainlink, TWAP, backup</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> maxDeviation;   <span class="code-comment">// bps between sources</span>

    <span class="code-keyword">function</span> <span class="code-function">getMedianPrice</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">uint256</span>[<span class="code-number">3</span>] memory prices;
        <span class="code-keyword">uint256</span> validCount;

        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < <span class="code-number">3</span>; ++i) {
            <span class="code-keyword">try</span> IOracle(oracles[i]).<span class="code-function">getPrice</span>() <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> p) {
                <span class="code-keyword">if</span> (p > <span class="code-number">0</span>) prices[validCount++] = p;
            } <span class="code-keyword">catch</span> {}  <span class="code-comment">// Skip failed oracle</span>
        }

        <span class="code-keyword">require</span>(validCount >= <span class="code-number">2</span>, <span class="code-string">"Insufficient oracle responses"</span>);

        <span class="code-comment">// Sort ascending (insertion sort for 3 elements)</span>
        <span class="code-keyword">if</span> (prices[<span class="code-number">0</span>] > prices[<span class="code-number">1</span>]) (prices[<span class="code-number">0</span>], prices[<span class="code-number">1</span>]) = (prices[<span class="code-number">1</span>], prices[<span class="code-number">0</span>]);
        <span class="code-keyword">if</span> (prices[<span class="code-number">1</span>] > prices[<span class="code-number">2</span>]) (prices[<span class="code-number">1</span>], prices[<span class="code-number">2</span>]) = (prices[<span class="code-number">2</span>], prices[<span class="code-number">1</span>]);
        <span class="code-keyword">if</span> (prices[<span class="code-number">0</span>] > prices[<span class="code-number">1</span>]) (prices[<span class="code-number">0</span>], prices[<span class="code-number">1</span>]) = (prices[<span class="code-number">1</span>], prices[<span class="code-number">0</span>]);

        <span class="code-keyword">uint256</span> median = validCount == <span class="code-number">3</span> ? prices[<span class="code-number">1</span>] : (prices[<span class="code-number">0</span>] + prices[<span class="code-number">1</span>]) / <span class="code-number">2</span>;

        <span class="code-comment">// ✅ Sanity check: sources should agree within maxDeviation</span>
        <span class="code-keyword">uint256</span> hi = prices[validCount - <span class="code-number">1</span>];
        <span class="code-keyword">uint256</span> lo = prices[<span class="code-number">0</span>];
        <span class="code-keyword">uint256</span> spread = ((hi - lo) * <span class="code-number">10000</span>) / lo;
        <span class="code-keyword">require</span>(spread <= maxDeviation, <span class="code-string">"Oracle sources disagree"</span>);

        <span class="code-keyword">return</span> median;
    }
}</code></div>
</div>

<h2>Key Takeaways</h2>
<ul>
  <li>Spot prices from DEX reserves are manipulatable within a single transaction using flash loans — never use them for lending, liquidations, or minting.</li>
  <li>TWAP oracles are resistant to single-block manipulation but can be attacked on low-liquidity pools over multiple blocks — the cost must exceed the profit.</li>
  <li>Chainlink feeds require freshness checks (<code>updatedAt</code>), bounds checks (<code>minAnswer</code>/<code>maxAnswer</code>), and positive answer validation — never use raw <code>latestRoundData()</code> without all three.</li>
  <li>Combining multiple independent oracles (median aggregation) is the most robust pattern, raising the cost of manipulation to attack multiple systems simultaneously.</li>
  <li>Oracle failures should trigger circuit breakers, not just reverts — a paused protocol recovers; a drained protocol does not.</li>
  <li>The Mango Markets ($115M) and Euler Finance ($197M) exploits both hinged on oracle manipulation — this class of vulnerability moves more money than almost any other.</li>
</ul>

<div class="resources">
  <a href="https://docs.chain.link/data-feeds/price-feeds" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Chainlink Data Feeds — Using Price Feeds</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://uniswap.org/whitepaper-v3.pdf" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Whitepaper</div><div class="resource-title">Uniswap V3 — TWAP Oracle Architecture</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/mango-markets-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Mango Markets Rekt — Oracle Manipulation $115M</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.openzeppelin.com/secure-smart-contract-guidelines-the-dos-and-donts-of-oracle-security" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F512;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">OpenZeppelin — Oracle Security Guidelines</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
