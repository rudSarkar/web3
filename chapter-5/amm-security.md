---
layout: lesson
title: "AMM Security: Uniswap & DEX Exploits"
lesson_id: "l5-1"
lesson_slug: "amm-security"
chapter_id: 5
lesson_order: 1
level: advanced
time: "60 min"
---

<p>Automated Market Makers (AMMs) are the beating heart of DeFi, collectively holding tens of billions of dollars in liquidity. They replaced the traditional order-book model with a simple mathematical formula — and that formula, along with its implementation, has been the source of some of the biggest exploits in crypto history. This lesson dissects how AMMs work and, more importantly, how they fail.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; What is an AMM?</div>
  <p>An AMM is a smart contract that holds two (or more) token reserves and lets users swap between them at a price determined entirely by those reserves. There are no buyers and sellers in the traditional sense — the contract itself is always willing to trade at the current formula-derived price.</p>
</div>

<h2>The Constant Product Formula</h2>

<p>Uniswap v2 — the model that spawned a thousand forks — is built on one equation: <code>x * y = k</code>. Here, <code>x</code> is the reserve of token A, <code>y</code> is the reserve of token B, and <code>k</code> is a constant that must never decrease after a trade (it can increase due to fees). Every swap must leave the product of the reserves at least as large as before.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Constant Product Math</div>
  <div class="example-code"><code>
<span class="code-comment">// Pool state: 1000 ETH and 2,000,000 USDC</span>
<span class="code-comment">// k = 1000 * 2,000,000 = 2,000,000,000</span>

<span class="code-comment">// User wants to buy ETH by depositing USDC</span>
<span class="code-comment">// They send 2000 USDC (ignoring 0.3% fee for simplicity)</span>
<span class="code-comment">// New USDC reserve: 2,002,000</span>
<span class="code-comment">// Required ETH reserve: k / 2,002,000 = 998.999...</span>
<span class="code-comment">// ETH out: 1000 - 998.999 ≈ 1.001 ETH</span>

<span class="code-comment">// Effective price: 2000 USDC / 1.001 ETH ≈ $1998/ETH</span>
<span class="code-comment">// vs market price $2000/ETH — price impact is ~0.1%</span>

<span class="code-comment">// For a MUCH larger swap — buy 100 ETH:</span>
<span class="code-comment">// New ETH reserve must be: 1000 - 100 = 900</span>
<span class="code-comment">// Required USDC: k / 900 = 2,222,222</span>
<span class="code-comment">// USDC in: 2,222,222 - 2,000,000 = 222,222 USDC</span>
<span class="code-comment">// Effective price: 222,222 / 100 = $2222/ETH — 11% price impact!</span>
  </code></div>
</div>

<p>This price impact is not a bug — it is the AMM's mechanism for self-pricing. But it creates an attack surface: large trades move the price predictably, and anyone who can observe a pending transaction can profit from that movement before or after it settles.</p>

<h2>How Uniswap v2 Implements the Invariant</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Uniswap v2 swap() Core Check</div>
  <div class="example-code"><code>
<span class="code-comment">// Simplified from UniswapV2Pair.sol</span>
<span class="code-keyword">function</span> <span class="code-function">swap</span>(
    <span class="code-keyword">uint</span> amount0Out,
    <span class="code-keyword">uint</span> amount1Out,
    <span class="code-keyword">address</span> to,
    <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data
) <span class="code-keyword">external</span> {
    <span class="code-comment">// 1. Send tokens to recipient FIRST (optimistic transfer)</span>
    <span class="code-keyword">if</span> (amount0Out > <span class="code-number">0</span>) _safeTransfer(token0, to, amount0Out);
    <span class="code-keyword">if</span> (amount1Out > <span class="code-number">0</span>) _safeTransfer(token1, to, amount1Out);

    <span class="code-comment">// 2. If data is provided, call the recipient (flash swap)</span>
    <span class="code-keyword">if</span> (data.length > <span class="code-number">0</span>) IUniswapV2Callee(to).<span class="code-function">uniswapV2Call</span>(msg.sender, amount0Out, amount1Out, data);

    <span class="code-comment">// 3. Read new balances AFTER the callback</span>
    <span class="code-keyword">uint</span> balance0 = IERC20(token0).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    <span class="code-keyword">uint</span> balance1 = IERC20(token1).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));

    <span class="code-comment">// 4. Verify k did not decrease (accounting for 0.3% fee)</span>
    <span class="code-keyword">require</span>(
        balance0Adjusted * balance1Adjusted >= uint(_reserve0) * uint(_reserve1) * (<span class="code-number">1000</span>**<span class="code-number">2</span>),
        <span class="code-string">"UniswapV2: K"</span>
    );
}
  </code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; The K-Invariant Failure (Uniswap v1)</div>
  <p>Uniswap v1 used ETH directly as one side of every pair. When ERC777 tokens (which have transfer hooks) were traded, the recipient's <code>tokensReceived()</code> hook fired during the optimistic transfer — before the k-check. The attacker could re-enter the swap function and drain the ETH reserve before the invariant was verified. This is why Uniswap v2 moved to ERC20/ERC20 pairs only, with WETH instead of raw ETH.</p>
</div>

<h2>Sandwich Attacks: Step by Step</h2>

<p>A sandwich attack is the most common MEV (Maximal Extractable Value) attack on AMMs. It requires three transactions executed in a specific order around a victim's swap.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Sandwich Attack Anatomy</div>
  <div class="example-code"><code>
<span class="code-comment">// Pool state: 1000 ETH / 2,000,000 USDC (price: $2000/ETH)</span>
<span class="code-comment">// Victim: swapping 100,000 USDC for ~47.6 ETH (5% slippage allowed)</span>

<span class="code-comment">// === STEP 1: Front-run (attacker, same block, higher gas) ===</span>
<span class="code-comment">// Attacker buys ETH before victim</span>
<span class="code-comment">// Swaps 200,000 USDC → gets ~90.9 ETH</span>
<span class="code-comment">// Pool is now: 909.09 ETH / 2,200,000 USDC (price: $2420/ETH)</span>

<span class="code-comment">// === STEP 2: Victim's transaction executes ===</span>
<span class="code-comment">// Victim swaps 100,000 USDC at the manipulated price</span>
<span class="code-comment">// Gets only ~38.6 ETH instead of ~47.6 ETH</span>
<span class="code-comment">// Pool is now: 870.49 ETH / 2,300,000 USDC</span>

<span class="code-comment">// === STEP 3: Back-run (attacker, same block, lower gas) ===</span>
<span class="code-comment">// Attacker sells the 90.9 ETH back</span>
<span class="code-comment">// Gets back ≈ 209,100 USDC</span>

<span class="code-comment">// === Profit calculation ===</span>
<span class="code-comment">// Attacker spent: 200,000 USDC + gas</span>
<span class="code-comment">// Attacker received: ~209,100 USDC</span>
<span class="code-comment">// Gross profit: ~9,100 USDC</span>
<span class="code-comment">// Net profit after gas: depends on gas price, but easily $3,000-$7,000</span>
  </code></div>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Economic Reality of Sandwich Attacks</div>
  <p>Sandwich attacks are not theoretical — specialized MEV bots execute them constantly. In 2023 alone, over $1 billion was extracted via sandwich attacks across Ethereum and its L2s. The bigger your swap relative to the pool size, the more profitable you are to sandwich. The only user-side defense is tight slippage tolerances.</p>
</div>

<h2>Slippage Protection: amountOutMin and deadline</h2>

<p>Uniswap's Router contract accepts two critical parameters that users frequently misuse or ignore: <code>amountOutMin</code> and <code>deadline</code>.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Correct vs Dangerous Router Calls</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ DANGEROUS: No slippage protection, no deadline</span>
<span class="code-keyword">function</span> <span class="code-function">badSwap</span>() <span class="code-keyword">external</span> {
    router.<span class="code-function">swapExactTokensForTokens</span>(
        amountIn,
        <span class="code-number">0</span>,              <span class="code-comment">// amountOutMin = 0 → accept ANY price</span>
        path,
        msg.sender,
        <span class="code-keyword">type</span>(<span class="code-keyword">uint256</span>).<span class="code-function">max</span>  <span class="code-comment">// deadline = max → transaction valid forever</span>
    );
}

<span class="code-comment">// ✅ SAFE: Proper slippage and deadline</span>
<span class="code-keyword">function</span> <span class="code-function">safeSwap</span>(<span class="code-keyword">uint256</span> amountIn, <span class="code-keyword">uint256</span> expectedOut) <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> minOut = expectedOut * <span class="code-number">995</span> / <span class="code-number">1000</span>; <span class="code-comment">// 0.5% max slippage</span>
    router.<span class="code-function">swapExactTokensForTokens</span>(
        amountIn,
        minOut,
        path,
        msg.sender,
        block.timestamp + <span class="code-number">300</span>  <span class="code-comment">// 5 minute deadline</span>
    );
}

<span class="code-comment">// Why deadline matters: without it, a miner or validator can hold your</span>
<span class="code-comment">// transaction in the mempool and execute it hours later when prices have</span>
<span class="code-comment">// moved dramatically against you.</span>
  </code></div>
</div>

<h2>Flash Swaps and Their Attack Surface</h2>

<p>Uniswap v2 introduced flash swaps — the ability to borrow any amount from a pool, use it within the same transaction, and return it (plus fees) before the k-check at the end. Uniswap v3 made this even more flexible. Flash swaps are legitimate tools, but they massively amplify the capital available to attackers.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Flash Swap Attack Template</div>
  <div class="example-code"><code>
<span class="code-keyword">contract</span> <span class="code-function">FlashSwapAttacker</span> {
    <span class="code-keyword">function</span> <span class="code-function">attack</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// Borrow 10,000 ETH from Uniswap (no upfront capital needed)</span>
        uniswapPair.<span class="code-function">swap</span>(<span class="code-number">10000</span> ether, <span class="code-number">0</span>, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), <span class="code-keyword">abi</span>.<span class="code-function">encode</span>(<span class="code-string">"data"</span>));
    }

    <span class="code-keyword">function</span> <span class="code-function">uniswapV2Call</span>(<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span> amount0, <span class="code-keyword">uint256</span>, <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span>) <span class="code-keyword">external</span> {
        <span class="code-comment">// Now we have 10,000 ETH to work with</span>
        <span class="code-comment">// Step 1: Manipulate price on target protocol</span>
        <span class="code-comment">// Step 2: Exploit the manipulated state</span>
        <span class="code-comment">// Step 3: Profit</span>

        <span class="code-comment">// Repay the flash swap: 10,000 ETH + 0.3% fee = 10,030 ETH</span>
        WETH.<span class="code-function">transfer</span>(<span class="code-keyword">address</span>(uniswapPair), amount0 * <span class="code-number">1003</span> / <span class="code-number">1000</span>);
    }
}
  </code></div>
</div>

<h2>Price Manipulation via Large Swaps</h2>

<p>Any protocol that reads price from an AMM spot rate is vulnerable to price manipulation within a single transaction. The cost of manipulation depends on pool depth — but flash swaps remove the capital constraint entirely.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Pool Depth (ETH/USDC)</th><th>Capital to Move Price 10%</th><th>Flash Swap Required?</th><th>Attack Profitable If...</th></tr>
  </thead>
  <tbody>
    <tr><td>$100K TVL</td><td>~$5,500</td><td>No</td><td>Target holds &gt;$6K</td></tr>
    <tr><td>$1M TVL</td><td>~$55,000</td><td>Possibly</td><td>Target holds &gt;$60K</td></tr>
    <tr><td>$10M TVL</td><td>~$550,000</td><td>Yes (flash loan)</td><td>Target holds &gt;$600K</td></tr>
    <tr><td>$100M TVL</td><td>~$5.5M</td><td>Yes (multiple protocols)</td><td>Target holds &gt;$6M</td></tr>
    <tr><td>Chainlink Feed</td><td>Impractical (aggregated)</td><td>N/A</td><td>Not viable</td></tr>
  </tbody>
</table>

<h2>Read-Only Reentrancy: The Curve Finance Attack</h2>

<p>The Curve Finance read-only reentrancy bug is one of the most sophisticated AMM vulnerabilities ever exploited, costing approximately $70M across multiple protocols. It exploits the fact that during a Curve pool's ETH transfer, external contracts that read Curve's state see a temporarily inconsistent price.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Read-Only Reentrancy Pattern</div>
  <div class="example-code"><code>
<span class="code-comment">// Curve pools send raw ETH during removeLiquidity()</span>
<span class="code-comment">// This triggers receive() on the recipient contract</span>
<span class="code-comment">// At this point, Curve's internal state (balances) is already updated</span>
<span class="code-comment">// but the LP token supply has NOT yet been burned</span>
<span class="code-comment">// → get_virtual_price() returns an INFLATED value</span>

<span class="code-keyword">contract</span> <span class="code-function">AttackerReceiver</span> {
    <span class="code-keyword">receive</span>() <span class="code-keyword">external</span> <span class="code-keyword">payable</span> {
        <span class="code-comment">// We are now inside Curve's removeLiquidity() execution</span>
        <span class="code-comment">// Curve's virtual_price is WRONG (artificially high)</span>
        <span class="code-comment">// Any protocol using this as collateral price is vulnerable</span>

        <span class="code-comment">// Exploit: borrow against inflated Curve LP price</span>
        lendingProtocol.<span class="code-function">borrow</span>(
            curveLPToken,   <span class="code-comment">// collateral: Curve LP with inflated price</span>
            targetToken,
            maxAmount       <span class="code-comment">// borrow more than collateral is actually worth</span>
        );
        <span class="code-comment">// After this tx: Curve finishes, price corrects, position is undercollateralized</span>
    }
}

<span class="code-comment">// FIX: Add a nonReentrant guard to read-only view functions,</span>
<span class="code-comment">// OR use a reentrancy lock check before reading external state</span>
<span class="code-keyword">function</span> <span class="code-function">getCurvePrice</span>() <span class="code-keyword">internal</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// Check Curve's reentrancy lock before reading price</span>
    ICurvePool(pool).<span class="code-function">withdraw_admin_fees</span>(); <span class="code-comment">// reverts if locked</span>
    <span class="code-keyword">return</span> ICurvePool(pool).<span class="code-function">get_virtual_price</span>();
}
  </code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Why "Read-Only" Reentrancy is Subtle</div>
  <p>Traditional reentrancy involves writing state. Read-only reentrancy only reads state — from a contract you don't control. Static analysis tools typically do not flag <code>view</code> function calls as reentrancy vectors. This is why it took so long to discover and why it hit multiple protocols simultaneously when the pattern became known.</p>
</div>

<h2>Token Approval Phishing</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Approval Phishing Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// Attacker deploys a contract that looks like a DEX router</span>
<span class="code-keyword">contract</span> <span class="code-function">MaliciousRouter</span> {
    <span class="code-comment">// Mimics the Uniswap router interface</span>
    <span class="code-keyword">function</span> <span class="code-function">swapExactTokensForTokens</span>(...) <span class="code-keyword">external</span> {
        <span class="code-comment">// Looks legitimate in the UI, but the "approve" step is separate</span>
    }

    <span class="code-comment">// Once user approves, attacker can drain tokens anytime</span>
    <span class="code-keyword">function</span> <span class="code-function">drain</span>(<span class="code-keyword">address</span> victim, <span class="code-keyword">address</span> token) <span class="code-keyword">external</span> {
        IERC20(token).<span class="code-function">transferFrom</span>(victim, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), <span class="code-keyword">type</span>(<span class="code-keyword">uint256</span>).<span class="code-function">max</span>);
    }
}

<span class="code-comment">// What the phishing site shows: "Approve USDC for trading"</span>
<span class="code-comment">// What the transaction actually does:</span>
<span class="code-comment">// USDC.approve(maliciousRouter, 115792089...U) // MAX_UINT256</span>

<span class="code-comment">// Defense for protocols: use permit() (EIP-2612) for single-use approvals</span>
<span class="code-comment">// Defense for users: use revoke.cash, check approval amounts, never approve MAX</span>
  </code></div>
</div>

<h2>Auditing an AMM: Security Checklist</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Category</th><th>What to Check</th><th>Common Finding</th></tr>
  </thead>
  <tbody>
    <tr><td>Invariant Checks</td><td>Is k verified after EVERY state-changing path?</td><td>Missing check on certain swap paths</td></tr>
    <tr><td>Slippage</td><td>Are amountOutMin and deadline enforced?</td><td>Protocol swaps internally with 0 slippage</td></tr>
    <tr><td>Reentrancy</td><td>Are ETH transfers before or after state updates?</td><td>Read-only reentrancy via ETH callback</td></tr>
    <tr><td>Oracle Usage</td><td>Does any protocol read this pool's spot price?</td><td>Spot price used as collateral oracle</td></tr>
    <tr><td>Fee Accounting</td><td>Are fees correctly excluded from k calculation?</td><td>Fee-on-transfer tokens break accounting</td></tr>
    <tr><td>Flash Swaps</td><td>Can the callback re-enter other functions?</td><td>Flash swap + reentrancy combo</td></tr>
    <tr><td>Token Compatibility</td><td>What happens with rebasing/fee tokens?</td><td>Reserve accounting breaks with AMPL</td></tr>
  </tbody>
</table>

<h2>Foundry Fork Test: Simulate a Sandwich Attack</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It: Sandwich Attack PoC</div>
  <div class="example-code"><code>
<span class="code-comment">// test/SandwichTest.t.sol</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.19</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SandwichTest</span> <span class="code-keyword">is</span> Test {
    IUniswapV2Router router = IUniswapV2Router(<span class="code-string">0x7a250d5...Router02</span>);
    IUniswapV2Pair pair;
    IERC20 WETH;
    IERC20 USDC;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Fork mainnet at a specific block</span>
        vm.<span class="code-function">createSelectFork</span>(<span class="code-string">"mainnet"</span>, <span class="code-number">18500000</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">testSandwich</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> attacker = <span class="code-function">makeAddr</span>(<span class="code-string">"attacker"</span>);
        <span class="code-keyword">address</span> victim = <span class="code-function">makeAddr</span>(<span class="code-string">"victim"</span>);

        <span class="code-comment">// Give attacker 200,000 USDC</span>
        vm.<span class="code-function">deal</span>(attacker, <span class="code-number">200_000e6</span>);

        <span class="code-comment">// Step 1: Attacker front-runs (buys ETH)</span>
        vm.<span class="code-function">prank</span>(attacker);
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> amountsOut1 = router.<span class="code-function">swapExactTokensForTokens</span>(
            <span class="code-number">200_000e6</span>, <span class="code-number">0</span>, usdcToEthPath, attacker, block.timestamp
        );

        <span class="code-comment">// Step 2: Victim swaps (at worse price)</span>
        vm.<span class="code-function">prank</span>(victim);
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> victimAmounts = router.<span class="code-function">swapExactTokensForTokens</span>(
            <span class="code-number">100_000e6</span>, <span class="code-number">0</span>, usdcToEthPath, victim, block.timestamp
        );

        <span class="code-comment">// Step 3: Attacker back-runs (sells ETH)</span>
        vm.<span class="code-function">prank</span>(attacker);
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> amountsOut2 = router.<span class="code-function">swapExactTokensForTokens</span>(
            amountsOut1[<span class="code-number">1</span>], <span class="code-number">0</span>, ethToUsdcPath, attacker, block.timestamp
        );

        <span class="code-comment">// Assert attacker profited</span>
        <span class="code-function">assertGt</span>(amountsOut2[<span class="code-number">1</span>], <span class="code-number">200_000e6</span>, <span class="code-string">"Attacker should profit"</span>);
        emit <span class="code-function">log_named_uint</span>(<span class="code-string">"Attacker profit (USDC)"</span>, amountsOut2[<span class="code-number">1</span>] - <span class="code-number">200_000e6</span>);
    }
}

<span class="code-comment">// Run with: forge test --fork-url $ETH_RPC_URL -vvvv</span>
  </code></div>
</div>

<h2>Real Exploits Reference</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Historical AMM Exploits</div>
  <p><strong>Uniswap v1 ETH-imBTC (2020):</strong> ERC777 reentrancy via <code>tokensReceived()</code> hook during ETH swap. ~$300K lost. Led to Uniswap v2 removing native ETH support.<br><br>
  <strong>Curve Finance read-only reentrancy (2023):</strong> ~$70M across multiple protocols (Conic Finance, JPEG'd, dForce) that used Curve's <code>get_virtual_price()</code> as an oracle without reentrancy protection.<br><br>
  <strong>Balancer SAFU incident (2022):</strong> Fee-on-transfer tokens caused reserve accounting errors, resulting in manipulable prices within Balancer pools.</p>
</div>

<h2>Uniswap v3 Concentrated Liquidity Security</h2>

<p>Uniswap v3 introduced concentrated liquidity — LPs choose a price range for their capital. This significantly increases capital efficiency but adds new security dimensions: tick math, position management, and more complex fee accounting.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Uniswap v3 Attack Surfaces</div>
  <div class="example-code"><code>
<span class="code-comment">// Uniswap v3 tick-based pricing introduces new attack surfaces</span>

<span class="code-comment">// 1. TICK MANIPULATION: price moved to a tick boundary</span>
<span class="code-comment">// When price crosses a tick, liquidity enters/exits automatically</span>
<span class="code-comment">// A large swap can move price past many ticks in one transaction</span>
<span class="code-comment">// If a protocol tracks "which tick is current" as a price proxy:</span>
<span class="code-keyword">function</span> <span class="code-function">getPrice_BUGGY</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    (,<span class="code-keyword">int24</span> currentTick,,,,,) = pool.<span class="code-function">slot0</span>();
    <span class="code-comment">// slot0 returns SPOT price — manipulable in same block</span>
    <span class="code-keyword">return</span> <span class="code-function">TickMath</span>.<span class="code-function">getSqrtRatioAtTick</span>(currentTick);
}

<span class="code-comment">// ✅ CORRECT: Use the TWAP observation from v3's oracle</span>
<span class="code-keyword">function</span> <span class="code-function">getPrice_SAFE</span>() <span class="code-keyword">external</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">uint32</span>[] <span class="code-keyword">memory</span> secondsAgos = <span class="code-keyword">new</span> <span class="code-keyword">uint32</span>[](<span class="code-number">2</span>);
    secondsAgos[<span class="code-number">0</span>] = <span class="code-number">1800</span>; <span class="code-comment">// 30 minutes ago</span>
    secondsAgos[<span class="code-number">1</span>] = <span class="code-number">0</span>;    <span class="code-comment">// now</span>

    (<span class="code-keyword">int56</span>[] <span class="code-keyword">memory</span> tickCumulatives,) = pool.<span class="code-function">observe</span>(secondsAgos);
    <span class="code-keyword">int24</span> twapTick = <span class="code-keyword">int24</span>((tickCumulatives[<span class="code-number">1</span>] - tickCumulatives[<span class="code-number">0</span>]) / <span class="code-number">1800</span>);
    <span class="code-keyword">return</span> <span class="code-function">TickMath</span>.<span class="code-function">getSqrtRatioAtTick</span>(twapTick);
    <span class="code-comment">// Still needs sufficient TWAP window and pool liquidity for security</span>
}

<span class="code-comment">// 2. OBSERVATION ARRAY: v3 stores price observations in a fixed array</span>
<span class="code-comment">// Default array size: 1 observation (no TWAP possible!)</span>
<span class="code-comment">// Must call pool.increaseObservationCardinalityNext(sufficient_count)</span>
<span class="code-comment">// before relying on v3 TWAP</span>
<span class="code-comment">// If observation array is too small, observe() reverts</span>
  </code></div>
</div>

<h2>Liquidity Concentration and Price Impact Manipulation</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Thin Liquidity Exploitation</div>
  <div class="example-code"><code>
<span class="code-comment">// LPs in v3 can concentrate liquidity in a narrow range</span>
<span class="code-comment">// If an LP provides ALL liquidity in the range [$1990-$2010] for ETH:</span>
<span class="code-comment">// A swap that moves price outside that range exhausts all liquidity</span>
<span class="code-comment">// Price becomes undefined (infinite slippage) outside the LP range</span>

<span class="code-comment">// Exploit: LP withdraws at the exact moment an attacker needs liquidity</span>
<span class="code-comment">// This is a griefing attack — LP front-runs a swap by removing liquidity</span>
<span class="code-comment">// Swap executes with zero liquidity → maximum slippage → victim gets almost nothing</span>

<span class="code-comment">// Attacker profit: the attacker IS the LP</span>
<span class="code-comment">// Step 1: Provide all liquidity in narrow range</span>
<span class="code-comment">// Step 2: Observe a large pending swap in mempool</span>
<span class="code-comment">// Step 3: Remove liquidity before the swap executes (front-run with higher gas)</span>
<span class="code-comment">// Step 4: Victim's swap executes with no liquidity → maximum price impact</span>
<span class="code-comment">// Step 5: Re-add liquidity after swap at the new (worse for victim) price</span>
<span class="code-comment">// → Effectively a JIT (Just-In-Time) liquidity sandwich variant</span>

<span class="code-comment">// This is why protocols integrating v3 must set both amountOutMin AND deadlines</span>
<span class="code-comment">// amountOutMin: if price impact too high, revert</span>
<span class="code-comment">// deadline: if stuck in mempool too long, revert</span>
  </code></div>
</div>

<h2>AMM Fee Accounting Bugs</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Fee Rounding and Precision Attacks</div>
  <p>AMM protocols that use integer math for fee calculations can have precision loss that accumulates over millions of trades. More critically, if fees are rounded in a direction that slightly favors the trader, an attacker who makes billions of tiny trades can extract value from the protocol with zero market exposure. Always verify that fee calculations round in the protocol's favor, and that there is a minimum swap size that makes dust attacks unprofitable.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Fee Precision Bug</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ Rounding in wrong direction</span>
<span class="code-keyword">function</span> <span class="code-function">calculateFee_BUGGY</span>(<span class="code-keyword">uint256</span> amountIn) <span class="code-keyword">pure</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> fee) {
    <span class="code-comment">// 0.3% fee: fee = amountIn * 3 / 1000</span>
    fee = amountIn * <span class="code-number">3</span> / <span class="code-number">1000</span>; <span class="code-comment">// Rounds DOWN → trader pays slightly less than 0.3%</span>
    <span class="code-comment">// On amountIn = 999: fee = 999 * 3 / 1000 = 2 (should be 2.997 → rounds to 2)</span>
    <span class="code-comment">// Attacker swaps 999 wei millions of times → extracts value</span>
}

<span class="code-comment">// ✅ Correct: round UP on fees (favor protocol)</span>
<span class="code-keyword">function</span> <span class="code-function">calculateFee_SAFE</span>(<span class="code-keyword">uint256</span> amountIn) <span class="code-keyword">pure</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> fee) {
    <span class="code-comment">// Ceiling division: (amountIn * 3 + 999) / 1000</span>
    fee = (amountIn * <span class="code-number">3</span> + <span class="code-number">999</span>) / <span class="code-number">1000</span>; <span class="code-comment">// Rounds UP → protocol gets slightly more</span>
    <span class="code-comment">// On amountIn = 999: fee = (999*3 + 999) / 1000 = 3997/1000 = 3 ✅</span>
}

<span class="code-comment">// Minimum swap enforcement:</span>
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> MIN_SWAP_AMOUNT = <span class="code-number">1000</span>; <span class="code-comment">// Ensures fee is at least 3 wei</span>
<span class="code-keyword">require</span>(amountIn >= MIN_SWAP_AMOUNT, <span class="code-string">"Swap too small"</span>);
  </code></div>
</div>

<h2>Just-in-Time (JIT) Liquidity Attacks</h2>

<p>In Uniswap v3, liquidity can be added and removed in the same transaction. JIT attacks (also called "JIT liquidity attacks") exploit this by front-running large known trades, providing concentrated liquidity just in time to collect fees, then removing it immediately.</p>

<div class="example">
  <div class="example-header">&#x1F50D; JIT Liquidity Attack Pattern</div>
  <div class="example-code"><code>
<span class="code-comment">// JIT attack on Uniswap v3 (MEV strategy, not a protocol exploit)</span>
<span class="code-comment">// Profitable for the MEV bot but dilutes fees for passive LP providers</span>

<span class="code-comment">// Attacker sees large pending swap in mempool:</span>
<span class="code-comment">// Victim: swapping 1,000 ETH for USDC in ETH/USDC Uniswap v3 pool</span>

<span class="code-comment">// tx1 (higher gas): Add 100,000,000 USDC liquidity in narrow range around current tick</span>
<span class="code-comment">// tx2 (victim): 1,000 ETH swap executes, mostly through JIT position</span>
<span class="code-comment">// → JIT position earns 99% of the 0.3% fee from the large swap</span>
<span class="code-comment">// tx3: Remove JIT liquidity → attacker takes principal + fee income</span>

<span class="code-comment">// Victim impact: no worse execution than without JIT (price still accurate)</span>
<span class="code-comment">// LP impact: passive LPs get almost none of the fee from the large trade</span>
<span class="code-comment">// Protocol impact: NONE — but protocols that rebate LP fees may pay JIT bots</span>

<span class="code-comment">// When does JIT become a PROTOCOL vulnerability?</span>
<span class="code-comment">// If the protocol calculates reward rates based on LP share during a period:</span>
<span class="code-comment">// JIT liquidity inflates total liquidity → dilutes rewards for real LPs</span>
<span class="code-comment">// Fix: snapshot LP positions at block start, not at transaction time</span>
<span class="code-comment">// Fix: minimum liquidity duration before rewards are earned</span>
<span class="code-comment">// Check: protocols built on Uniswap v3 that distribute additional tokens to LPs</span>
  </code></div>
</div>

<h2>AMM Invariant Testing with Foundry</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Writing AMM Invariant Tests</div>
  <div class="example-code"><code>
<span class="code-comment">// Invariant tests systematically verify AMM properties hold under all inputs</span>
<span class="code-keyword">contract</span> <span class="code-function">AMMInvariantTest</span> <span class="code-keyword">is</span> Test {
    SimpleAMM amm;
    <span class="code-keyword">address</span>[] actors;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        amm = <span class="code-keyword">new</span> <span class="code-function">SimpleAMM</span>(address(tokenA), address(tokenB));
        <span class="code-comment">// Seed with initial liquidity</span>
        amm.<span class="code-function">addLiquidity</span>(<span class="code-number">1000</span> ether, <span class="code-number">1000</span> ether);
        actors = [makeAddr(<span class="code-string">"alice"</span>), makeAddr(<span class="code-string">"bob"</span>), makeAddr(<span class="code-string">"attacker"</span>)];
    }

    <span class="code-comment">// Invariant 1: k = reserve0 * reserve1 must never decrease after a swap</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_kValueNeverDecreases</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> {
        (<span class="code-keyword">uint256</span> r0, <span class="code-keyword">uint256</span> r1) = amm.<span class="code-function">getReserves</span>();
        <span class="code-keyword">uint256</span> currentK = r0 * r1;
        <span class="code-function">assertGe</span>(currentK, initialK, <span class="code-string">"K value decreased"</span>);
    }

    <span class="code-comment">// Invariant 2: Protocol can never owe more tokens than it holds</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_solvency</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> {
        <span class="code-keyword">uint256</span> contractBalance = tokenA.<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(amm));
        (<span class="code-keyword">uint256</span> reserve0,) = amm.<span class="code-function">getReserves</span>();
        <span class="code-function">assertEq</span>(contractBalance, reserve0, <span class="code-string">"Reserves out of sync"</span>);
    }

    <span class="code-comment">// Invariant 3: Sum of all LP shares == total LP supply</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_lpShareConsistency</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> {
        <span class="code-keyword">uint256</span> totalLPShares;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i; i < actors.length; i++) {
            totalLPShares += amm.<span class="code-function">balanceOf</span>(actors[i]);
        }
        <span class="code-function">assertEq</span>(totalLPShares, amm.<span class="code-function">totalSupply</span>(), <span class="code-string">"LP share mismatch"</span>);
    }
}
<span class="code-comment">// Run: forge test --match-contract AMMInvariantTest</span>
<span class="code-comment">// Foundry will call swap(), addLiquidity(), removeLiquidity() in random order</span>
<span class="code-comment">// checking all three invariants after every call sequence</span>
  </code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>The constant product formula <code>x * y = k</code> must be verified after every swap — any path that bypasses this check is exploitable.</li>
  <li>Sandwich attacks are profitable whenever a victim's slippage tolerance is too high relative to pool depth — <code>amountOutMin</code> and <code>deadline</code> are mandatory protections.</li>
  <li>Flash swaps remove the capital constraint for attackers — assume an adversary can control arbitrarily large amounts in any attack analysis.</li>
  <li>Read-only reentrancy is invisible to static analysis and exploits temporarily inconsistent state during ETH transfers from Curve-style pools.</li>
  <li>Any protocol reading a DEX spot price (<code>slot0</code>) on-chain is vulnerable to single-transaction price manipulation — always use TWAP with sufficient window.</li>
  <li>Uniswap v3 observation array must have sufficient cardinality before TWAP can be used — check <code>pool.slot0().observationCardinality</code>.</li>
  <li>Always test AMM integrations with fee-on-transfer and rebasing tokens — they break the standard reserve accounting assumptions.</li>
  <li>Fee calculations should always round in the protocol's favor to prevent dust-trade precision attacks.</li>
</ul>

<div class="resources">
  <a href="https://uniswap.org/whitepaper.pdf" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Whitepaper</div><div class="resource-title">Uniswap v2 Core Whitepaper</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://blog.euler.finance/uniswap-oracle-attack-simulator-42d18adf65af" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C8;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Uniswap Oracle Attack Simulator — Euler</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://medium.com/@ConicFinance/post-mortem-eth-and-crvusd-omnipool-exploits-1f27b2d38d4b" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Conic Finance Curve Reentrancy Post-Mortem</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/Uniswap/v2-core/blob/master/contracts/UniswapV2Pair.sol" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">UniswapV2Pair.sol — Official Source</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
