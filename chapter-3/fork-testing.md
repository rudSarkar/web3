---
layout: lesson
title: "Fork Testing & Mainnet Simulation"
lesson_id: "l3-3"
lesson_slug: "fork-testing"
chapter_id: 3
lesson_order: 3
level: intermediate
time: "40 min"
---

<p>Fork testing lets you run your Foundry test suite against a live copy of the Ethereum mainnet — complete with real token balances, real Uniswap liquidity pools, real Chainlink price feeds, and real protocol deployments. This is the difference between testing with mocks that might not reflect reality and testing against the actual environment where an exploit would occur. For security research, fork tests are how you prove a vulnerability is real and exploitable in production conditions.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Fork Testing vs Unit Testing</div>
  <p>Unit tests deploy fresh contracts in a blank EVM state — fast, fully controlled, no external dependencies. Fork tests clone the state of mainnet at a specific block — slower (network calls required), but they test your code against the actual environment it will run in. Many vulnerabilities only manifest when interacting with specific protocol states (e.g., specific price ratios, liquidity levels, governance states) that are impossible to reproduce with mocks.</p>
</div>

<h2>Setting Up Fork Testing in Foundry</h2>

<div class="example">
  <div class="example-header">&#x2699;&#xFE0F; foundry.toml Fork Configuration</div>
  <div class="example-code"><code><span class="code-comment"># foundry.toml — project configuration</span>
[profile.default]
src = <span class="code-string">"src"</span>
out = <span class="code-string">"out"</span>
libs = [<span class="code-string">"lib"</span>]

<span class="code-comment"># Named RPC endpoints — use in tests as "mainnet", "arbitrum", etc.</span>
[rpc_endpoints]
mainnet  = <span class="code-string">"${MAINNET_RPC_URL}"</span>
arbitrum = <span class="code-string">"${ARBITRUM_RPC_URL}"</span>
polygon  = <span class="code-string">"${POLYGON_RPC_URL}"</span>
optimism = <span class="code-string">"${OPTIMISM_RPC_URL}"</span>

<span class="code-comment"># Cache RPC responses — critical for test speed</span>
[rpc_storage_caching]
chains = [<span class="code-string">"mainnet"</span>, <span class="code-string">"arbitrum"</span>]
endpoints = <span class="code-string">"all"</span>

<span class="code-comment"># .env file (never commit this!):</span>
<span class="code-comment"># MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY</span>
<span class="code-comment"># ARBITRUM_RPC_URL=https://arb-mainnet.g.alchemy.com/v2/YOUR_KEY</span></code></div>
</div>

<h2>createFork and selectFork Cheatcodes</h2>

<div class="example">
  <div class="example-header">&#x1F374; vm.createFork and vm.selectFork</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ForkTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">uint256</span> mainnetFork;
    <span class="code-keyword">uint256</span> arbitrumFork;

    <span class="code-comment">// Addresses on mainnet</span>
    <span class="code-keyword">address constant</span> USDC    = <span class="code-number">0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48</span>;
    <span class="code-keyword">address constant</span> WETH    = <span class="code-number">0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2</span>;
    <span class="code-keyword">address constant</span> UNISWAP = <span class="code-number">0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45</span>;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Create a fork at the latest block</span>
        mainnetFork = vm.<span class="code-function">createFork</span>(<span class="code-string">"mainnet"</span>);

        <span class="code-comment">// Create a fork at a SPECIFIC block (reproducible)</span>
        mainnetFork = vm.<span class="code-function">createFork</span>(<span class="code-string">"mainnet"</span>, <span class="code-number">19_500_000</span>);

        <span class="code-comment">// Create and immediately activate a fork:</span>
        mainnetFork = vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>, <span class="code-number">19_500_000</span>);

        <span class="code-comment">// Create multiple forks</span>
        arbitrumFork = vm.<span class="code-function">createFork</span>(<span class="code-string">"arbitrum"</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">test_MultiFork</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Switch between forks in a single test</span>
        vm.<span class="code-function">selectFork</span>(mainnetFork);
        <span class="code-keyword">uint256</span> mainnetBalance = IERC20(USDC).<span class="code-function">balanceOf</span>(whale);

        vm.<span class="code-function">selectFork</span>(arbitrumFork);
        <span class="code-keyword">uint256</span> arbBalance = IERC20(USDC).<span class="code-function">balanceOf</span>(whale);

        <span class="code-comment">// Each fork has independent state</span>
    }
}</code></div>
</div>

<h2>Getting Tokens on a Fork</h2>

<p>The <code>vm.deal()</code> cheatcode works for ETH on any fork. For ERC20 tokens, you need different strategies depending on the token's storage layout:</p>

<div class="example">
  <div class="example-header">&#x1F4B0; Acquiring Tokens in Fork Tests</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">TokenAcquisitionTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">address constant</span> USDC = <span class="code-number">0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48</span>;
    <span class="code-keyword">address constant</span> DAI  = <span class="code-number">0x6B175474E89094C44Da98b954EedeAC495271d0F</span>;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>, <span class="code-number">19_500_000</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">test_AcquireTokens</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Method 1: deal() for most ERC20 tokens</span>
        deal(USDC, address(<span class="code-keyword">this</span>), <span class="code-number">1_000_000e6</span>);  <span class="code-comment">// 1M USDC</span>
        deal(DAI, address(<span class="code-keyword">this</span>), <span class="code-number">1_000_000e18</span>); <span class="code-comment">// 1M DAI</span>
        <span class="code-function">assertEq</span>(IERC20(USDC).<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>)), <span class="code-number">1_000_000e6</span>);

        <span class="code-comment">// Method 2: vm.store() for tokens with non-standard balance slots</span>
        <span class="code-comment">// Find the balance slot:</span>
        <span class="code-comment">// forge inspect IERC20 storage-layout</span>
        <span class="code-keyword">bytes32</span> slot = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(address(<span class="code-keyword">this</span>), <span class="code-keyword">uint256</span>(<span class="code-number">9</span>)));
        vm.<span class="code-function">store</span>(USDC, slot, <span class="code-keyword">bytes32</span>(<span class="code-keyword">uint256</span>(<span class="code-number">1_000_000e6</span>)));

        <span class="code-comment">// Method 3: impersonate a known whale and transfer</span>
        <span class="code-keyword">address</span> whale = <span class="code-number">0x47ac0Fb4F2D84898e4D9E7b4DaB3C24507a6D503</span>;
        vm.<span class="code-function">startPrank</span>(whale);
        IERC20(USDC).<span class="code-function">transfer</span>(address(<span class="code-keyword">this</span>), <span class="code-number">1_000_000e6</span>);
        vm.<span class="code-function">stopPrank</span>();
    }
}</code></div>
</div>

<h2>Reading Live Data on a Fork</h2>

<div class="example">
  <div class="example-header">&#x1F4CA; Interacting with Live Protocols on Fork</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> <span class="code-function">AggregatorV3Interface</span> {
    <span class="code-keyword">function</span> <span class="code-function">latestRoundData</span>() <span class="code-keyword">external view returns</span> (
        <span class="code-keyword">uint80</span> roundId, <span class="code-keyword">int256</span> answer, <span class="code-keyword">uint256</span> startedAt,
        <span class="code-keyword">uint256</span> updatedAt, <span class="code-keyword">uint80</span> answeredInRound
    );
}

<span class="code-keyword">contract</span> <span class="code-function">LiveDataTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">address constant</span> ETH_USD_FEED = <span class="code-number">0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419</span>;
    <span class="code-keyword">address constant</span> UNISWAP_V3_ROUTER = <span class="code-number">0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45</span>;

    <span class="code-keyword">function</span> <span class="code-function">test_ReadChainlinkPrice</span>() <span class="code-keyword">public</span> {
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>, <span class="code-number">19_500_000</span>);

        <span class="code-comment">// Read real Chainlink price at block 19,500,000</span>
        (, <span class="code-keyword">int256</span> price,,,) = <span class="code-function">AggregatorV3Interface</span>(ETH_USD_FEED).<span class="code-function">latestRoundData</span>();
        console.<span class="code-function">log</span>(<span class="code-string">"ETH/USD price at block 19.5M:"</span>, <span class="code-keyword">uint256</span>(price));
        <span class="code-comment">// Price is 8 decimals: price / 1e8 = $USD</span>

        <span class="code-comment">// Now you can test your price oracle logic against this real data</span>
        <span class="code-function">assertGt</span>(<span class="code-keyword">uint256</span>(price), <span class="code-number">1000e8</span>);  <span class="code-comment">// ETH > $1000 at that block</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">test_UniswapSwap</span>() <span class="code-keyword">public</span> {
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>);
        deal(address(<span class="code-keyword">this</span>), <span class="code-number">10</span> ether);

        <span class="code-comment">// Real Uniswap swap using actual mainnet liquidity</span>
        ISwapRouter.ExactInputSingleParams <span class="code-keyword">memory</span> params = ISwapRouter.ExactInputSingleParams({
            tokenIn: WETH, tokenOut: USDC, fee: <span class="code-number">3000</span>,
            recipient: address(<span class="code-keyword">this</span>), amountIn: <span class="code-number">1</span> ether,
            amountOutMinimum: <span class="code-number">0</span>, sqrtPriceLimitX96: <span class="code-number">0</span>
        });
        <span class="code-keyword">uint256</span> out = ISwapRouter(UNISWAP_V3_ROUTER).<span class="code-function">exactInputSingle</span>{value: <span class="code-number">1</span> ether}(params);
        <span class="code-function">assertGt</span>(out, <span class="code-number">0</span>);
    }
}</code></div>
</div>

<h2>Writing a Flash Loan Exploit Test</h2>

<div class="example">
  <div class="example-header">&#x1F4A5; Flash Loan Attack PoC on Forked Mainnet</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> <span class="code-function">IFlashLender</span> {
    <span class="code-keyword">function</span> <span class="code-function">flashLoan</span>(<span class="code-keyword">address</span> receiver, <span class="code-keyword">address</span> token,
        <span class="code-keyword">uint256</span> amount, <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>);
}

<span class="code-keyword">contract</span> <span class="code-function">FlashLoanAttack</span> {
    <span class="code-keyword">address immutable</span> AAVE_POOL = <span class="code-number">0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2</span>;
    <span class="code-function">VulnerableTarget</span> <span class="code-keyword">immutable</span> target;

    <span class="code-keyword">constructor</span>(<span class="code-function">VulnerableTarget</span> _target) { target = _target; }

    <span class="code-keyword">function</span> <span class="code-function">attack</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// Borrow 10M USDC with zero cost (only premium to repay)</span>
        IFlashLender(AAVE_POOL).<span class="code-function">flashLoan</span>(
            address(<span class="code-keyword">this</span>), USDC, <span class="code-number">10_000_000e6</span>, <span class="code-string">""</span>
        );
    }

    <span class="code-comment">// Aave calls this during flash loan</span>
    <span class="code-keyword">function</span> <span class="code-function">executeOperation</span>(<span class="code-keyword">address</span> asset, <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">uint256</span> premium, <span class="code-keyword">address</span>, <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span>) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-comment">// 1. Use 10M USDC to manipulate price in vulnerable protocol</span>
        target.<span class="code-function">manipulatePrice</span>(amount);
        <span class="code-comment">// 2. Exploit the mispriced collateral</span>
        target.<span class="code-function">drainCollateral</span>();
        <span class="code-comment">// 3. Repay flash loan + premium</span>
        IERC20(asset).<span class="code-function">approve</span>(AAVE_POOL, amount + premium);
        <span class="code-keyword">return true</span>;
    }
}

<span class="code-keyword">contract</span> <span class="code-function">FlashLoanExploitTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">function</span> <span class="code-function">test_FlashLoanExploit</span>() <span class="code-keyword">public</span> {
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>);  <span class="code-comment">// real Aave on mainnet</span>
        <span class="code-function">FlashLoanAttack</span> attacker = <span class="code-keyword">new</span> <span class="code-function">FlashLoanAttack</span>(target);
        <span class="code-keyword">uint256</span> before = IERC20(USDC).<span class="code-function">balanceOf</span>(address(attacker));
        attacker.<span class="code-function">attack</span>();
        <span class="code-keyword">uint256</span> after = IERC20(USDC).<span class="code-function">balanceOf</span>(address(attacker));
        <span class="code-function">assertGt</span>(after, before, <span class="code-string">"exploit did not profit"</span>);
    }
}</code></div>
</div>

<div class="note info">
  <div class="note-title">&#x1F4D6; RPC Caching Makes Fork Tests Fast After the First Run</div>
  <p>The first time you run a fork test against a given block, Foundry fetches all required state from the RPC endpoint — slow, with many network requests. Foundry caches these responses in <code>~/.foundry/cache/rpc/</code>. On subsequent runs with the same pinned block, the cache is used and tests run nearly as fast as unit tests. This is another strong reason to always pin to a specific block: the cache can only work when the block number is constant.</p>
</div>

<h2>Performance and When to Use Fork Tests</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Test Type</th><th>Speed</th><th>Realism</th><th>When to Use</th></tr>
  </thead>
  <tbody>
    <tr><td>Unit test (no fork)</td><td>Fastest (~1ms)</td><td>Low — uses mocks</td><td>Core logic, happy paths, error conditions</td></tr>
    <tr><td>Fork test (latest block)</td><td>Slow (network calls)</td><td>High — real state</td><td>Integration with DeFi protocols</td></tr>
    <tr><td>Fork test (pinned block)</td><td>Slow then cached</td><td>Highest — reproducible</td><td>Exploit PoC, protocol audits</td></tr>
    <tr><td>Fuzz test</td><td>Medium</td><td>Medium</td><td>Finding edge cases in logic</td></tr>
    <tr><td>Invariant test</td><td>Slow</td><td>Low-medium</td><td>Protocol-level invariant verification</td></tr>
  </tbody>
</table>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Archival Nodes Required for Historical Blocks</div>
  <p>Standard (non-archive) Ethereum nodes only store recent state — typically the last 128 blocks. To fork at historical blocks (e.g., block 15,000,000 from 2022), you need an archival node. Alchemy and Infura provide archive access on paid plans. Ankr offers free archive access with rate limits. If you try to fork an old block with a non-archive endpoint, Foundry will return "missing trie node" errors.</p>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Pin Block Numbers for Reproducibility</div>
  <p>Always pin fork tests to a specific block number using <code>vm.createSelectFork("mainnet", BLOCK_NUMBER)</code>. Tests that fork at "latest" are non-deterministic — they will behave differently tomorrow than they do today because the blockchain state changes with every block. A PoC that worked yesterday might fail today if prices or liquidity moved. Pinned forks are reproducible across machines and CI runs.</p>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Run a Fork Test from the CLI</div>
  <div class="example-code"><code><span class="code-comment"># Run all fork tests</span>
forge test --fork-url $MAINNET_RPC_URL

<span class="code-comment"># Run a specific test with fork and verbose traces</span>
forge test --match-test test_FlashLoanExploit --fork-url $MAINNET_RPC_URL -vvvv

<span class="code-comment"># Fork at specific block</span>
forge test --fork-url $MAINNET_RPC_URL --fork-block-number 19500000

<span class="code-comment"># Run in CI without exposing keys — use .env or GH Actions secrets</span>
<span class="code-comment"># MAINNET_RPC_URL is read from environment automatically if set</span>

<span class="code-comment"># Cache is stored at ~/.foundry/cache/rpc/</span>
<span class="code-comment"># Clear cache if you get stale data:</span>
forge clean

<span class="code-comment"># Get current block number for a network:</span>
cast block-number --rpc-url $MAINNET_RPC_URL</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Fork tests clone real blockchain state into the Foundry EVM — enabling tests against live protocol contracts, real token balances, and real price feeds without spending actual ETH.</li>
  <li>Always pin fork tests to a specific block number for reproducibility — tests forking "latest" produce non-deterministic results that break CI and make PoCs unreliable.</li>
  <li>Use <code>deal(tokenAddress, user, amount)</code> to mint test tokens to any address. For tokens with unusual storage patterns, use <code>vm.store()</code> to write directly to the balance slot.</li>
  <li>Archive nodes are required for forking historical blocks — standard nodes only store the last ~128 blocks. Budget for an Alchemy or Infura archive plan for serious security research.</li>
  <li>Fork tests are slower than unit tests but catch entire classes of integration bugs that mocked environments miss — reserve them for protocol integration points and exploit PoC validation.</li>
  <li>Flash loan exploit tests on forked mainnet prove a vulnerability is practical and quantify the potential profit, which is essential for a convincing audit report or bug bounty submission.</li>
</ul>

<div class="resources">
  <a href="https://book.getfoundry.sh/forge/fork-testing" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Foundry Book — Fork Testing Guide</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.alchemy.com/overviews/what-is-an-archive-node" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Guide</div>
      <div class="resource-title">Alchemy — What Is an Archive Node?</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/SunWeb3Sec/DeFiHackLabs" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Repository</div>
      <div class="resource-title">DeFiHackLabs — 200+ Real Hack PoC Tests on Forked Mainnet</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.aave.com/developers/guides/flash-loans" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4B8;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Aave Docs — Flash Loan Interface (for exploit testing)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ankr.com/rpc/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x26A1;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Ankr RPC — Free Archive Node Access</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
