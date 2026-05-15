---
layout: lesson
title: "Lending Protocol Security"
lesson_id: "l5-2"
lesson_slug: "lending-protocol-security"
chapter_id: 5
lesson_order: 2
level: advanced
time: "55 min"
---

<p>Lending protocols — Compound, Aave, MakerDAO — are the backbone of DeFi's credit system. They hold more value than almost any other smart contract category, and attackers know it. The mechanics are deceptively simple: deposit collateral, borrow against it, repay with interest. But the security implications of getting any step wrong are catastrophic. CREAM Finance lost $130M in a single transaction. Venus Protocol accumulated $200M in bad debt from one large position. This lesson explains exactly how these attacks work and how to prevent them.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Lending Protocol Architecture</div>
  <p>A lending protocol at its core is a smart contract that tracks: (1) how much collateral each user has deposited, (2) how much they have borrowed, (3) the current interest owed. The protocol stays solvent by ensuring collateral value always exceeds debt value by a required margin. When that margin is breached, anyone can liquidate the position for a profit.</p>
</div>

<h2>Core Mechanics: Health Factor and Liquidation</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Health Factor Calculation</div>
  <div class="example-code"><code>
<span class="code-comment">// Example: Aave-style health factor</span>
<span class="code-comment">// User deposits 1 ETH ($2000) as collateral</span>
<span class="code-comment">// Collateral factor (LTV) = 80% → max borrow = $1600</span>
<span class="code-comment">// Liquidation threshold = 85% → liquidation if debt > $1700</span>
<span class="code-comment">// User borrows $1500 USDC</span>

<span class="code-keyword">function</span> <span class="code-function">getHealthFactor</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">uint256</span> collateralValueUSD = <span class="code-function">getCollateralValue</span>(user);  <span class="code-comment">// $2000</span>
    <span class="code-keyword">uint256</span> debtValueUSD = <span class="code-function">getDebtValue</span>(user);            <span class="code-comment">// $1500</span>
    <span class="code-keyword">uint256</span> liquidationThreshold = <span class="code-number">8500</span>;                   <span class="code-comment">// 85%</span>

    <span class="code-comment">// Health factor = (collateral * liquidationThreshold) / debt</span>
    <span class="code-comment">// = (2000 * 8500) / (1500 * 10000) = 17000000 / 15000000 = 1.133</span>
    <span class="code-comment">// Health factor > 1.0 → safe</span>
    <span class="code-comment">// Health factor < 1.0 → can be liquidated</span>

    <span class="code-keyword">return</span> (collateralValueUSD * liquidationThreshold) / (debtValueUSD * <span class="code-number">10000</span>);
}

<span class="code-comment">// ETH drops to $1700:</span>
<span class="code-comment">// Health factor = (1700 * 8500) / (1500 * 10000) = 0.9633 → LIQUIDATABLE</span>
  </code></div>
</div>

<h2>Interest Rate Models and Accrual Bugs</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Jump Rate Interest Model</div>
  <div class="example-code"><code>
<span class="code-comment">// Compound-style jump rate model</span>
<span class="code-comment">// Utilization = totalBorrows / totalSupply</span>
<span class="code-comment">// Below kink (80%): low interest rate</span>
<span class="code-comment">// Above kink (80%): rate jumps dramatically</span>

<span class="code-keyword">function</span> <span class="code-function">getBorrowRate</span>(<span class="code-keyword">uint256</span> cash, <span class="code-keyword">uint256</span> borrows, <span class="code-keyword">uint256</span> reserves)
    <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>)
{
    <span class="code-keyword">uint256</span> util = <span class="code-function">utilizationRate</span>(cash, borrows, reserves);

    <span class="code-keyword">if</span> (util <= kink) {
        <span class="code-comment">// Linear: base + util * multiplier</span>
        <span class="code-keyword">return</span> baseRate + (util * multiplierPerBlock / <span class="code-number">1e18</span>);
    } <span class="code-keyword">else</span> {
        <span class="code-comment">// Jump: rate at kink + excess * jumpMultiplier</span>
        <span class="code-keyword">uint256</span> normalRate = baseRate + (kink * multiplierPerBlock / <span class="code-number">1e18</span>);
        <span class="code-keyword">uint256</span> excessUtil = util - kink;
        <span class="code-keyword">return</span> normalRate + (excessUtil * jumpMultiplierPerBlock / <span class="code-number">1e18</span>);
    }
}

<span class="code-comment">// ❌ INTEREST ACCRUAL BUG: not calling accrueInterest() before operations</span>
<span class="code-keyword">function</span> <span class="code-function">buggyBorrow</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// Missing: accrueInterest()</span>
    <span class="code-comment">// Health factor calculated on stale debt value</span>
    <span class="code-keyword">require</span>(<span class="code-function">getHealthFactor</span>(msg.sender) > <span class="code-number">1e18</span>);
    <span class="code-comment">// User borrows more than they should be able to</span>
}

<span class="code-comment">// ✅ CORRECT: Always accrue interest before any state-dependent operation</span>
<span class="code-keyword">function</span> <span class="code-function">safeBorrow</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-function">accrueInterest</span>(); <span class="code-comment">// Update borrowIndex and totalBorrows first</span>
    <span class="code-keyword">require</span>(<span class="code-function">getHealthFactor</span>(msg.sender) > <span class="code-number">1e18</span>);
    <span class="code-function">_doBorrow</span>(msg.sender, amount);
}
  </code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Rounding Errors in Interest Accrual</div>
  <p>Interest is accrued per block and stored as an index. When borrowers' debt is calculated as <code>principal * currentIndex / initialIndex</code>, rounding down consistently can lead to the protocol losing small amounts over time. More critically, rounding in the wrong direction can allow borrowers to repay slightly less than owed, creating bad debt at scale.</p>
</div>

<h2>Flash Loan + Oracle Manipulation Attack</h2>

<p>The CREAM Finance $130M exploit used a flash loan to manipulate the price of yUSD (a Yearn vault token) on the oracle CREAM was using. The attacker borrowed enough yUSD tokens to inflate the oracle price, then used that inflated collateral to borrow far more than was actually backed.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Flash Loan + Oracle Attack Pattern</div>
  <div class="example-code"><code>
<span class="code-comment">// Simplified version of the CREAM Finance attack pattern</span>
<span class="code-keyword">function</span> <span class="code-function">attack</span>() <span class="code-keyword">external</span> {
    <span class="code-comment">// Step 1: Flash borrow 500M USDC</span>
    flashLender.<span class="code-function">flashLoan</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>), address(USDC), <span class="code-number">500_000_000e6</span>, <span class="code-string">""</span>);
}

<span class="code-keyword">function</span> <span class="code-function">onFlashLoan</span>(...) <span class="code-keyword">external</span> {
    <span class="code-comment">// Step 2: Deposit 500M USDC into yUSD vault → receive yUSD tokens</span>
    <span class="code-keyword">uint256</span> yUSDAmount = yUSDVault.<span class="code-function">deposit</span>(<span class="code-number">500_000_000e6</span>);

    <span class="code-comment">// Step 3: yUSD tokens are now the attacker's "collateral" in CREAM</span>
    <span class="code-comment">// CREAM reads yUSD price from the yUSD vault's pricePerShare()</span>
    <span class="code-comment">// Which is temporarily inflated because of the huge deposit</span>
    CREAM.<span class="code-function">supply</span>(yUSDAddress, yUSDAmount);

    <span class="code-comment">// Step 4: Borrow maximum against inflated yUSD collateral</span>
    <span class="code-comment">// Borrow ETH, WBTC, and other assets worth $130M</span>
    CREAM.<span class="code-function">borrow</span>(ETH, maxBorrowable);
    CREAM.<span class="code-function">borrow</span>(WBTC, maxBorrowable);

    <span class="code-comment">// Step 5: Repay flash loan with small portion of stolen funds</span>
    USDC.<span class="code-function">approve</span>(flashLender, <span class="code-number">500_000_000e6</span> + fee);
    <span class="code-comment">// Keep the $130M profit</span>
}
<span class="code-comment">// Root cause: Using a manipulable internal rate as a price oracle</span>
  </code></div>
</div>

<h2>Reentrancy in Deposit/Withdraw Flow</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Lending Protocol Reentrancy</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ VULNERABLE: State updated after external call</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">require</span>(balances[msg.sender] >= amount, <span class="code-string">"Insufficient balance"</span>);

    <span class="code-comment">// External call BEFORE state update</span>
    (bool success,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
    <span class="code-keyword">require</span>(success);

    balances[msg.sender] -= amount; <span class="code-comment">// Updated AFTER — too late!</span>
}

<span class="code-comment">// ✅ SAFE: Checks-Effects-Interactions pattern</span>
<span class="code-keyword">function</span> <span class="code-function">safeWithdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> <span class="code-keyword">nonReentrant</span> {
    <span class="code-comment">// 1. Checks</span>
    <span class="code-keyword">require</span>(balances[msg.sender] >= amount, <span class="code-string">"Insufficient balance"</span>);
    <span class="code-keyword">require</span>(<span class="code-function">getHealthFactor</span>(msg.sender) > MIN_HEALTH, <span class="code-string">"Unhealthy"</span>);

    <span class="code-comment">// 2. Effects (update state BEFORE external call)</span>
    balances[msg.sender] -= amount;

    <span class="code-comment">// 3. Interactions (external call last)</span>
    (bool success,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
    <span class="code-keyword">require</span>(success, <span class="code-string">"ETH transfer failed"</span>);
}
  </code></div>
</div>

<h2>Liquidation Mechanics and Vulnerabilities</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Liquidation Issue</th><th>Description</th><th>Impact</th><th>Mitigation</th></tr>
  </thead>
  <tbody>
    <tr><td>Bot Racing</td><td>Multiple bots compete to liquidate same position, wasting gas</td><td>High gas costs, some liquidations fail</td><td>Partial liquidations, incentive design</td></tr>
    <tr><td>Bad Debt Accumulation</td><td>Position goes underwater faster than liquidation can occur</td><td>Protocol becomes insolvent</td><td>Conservative LTV ratios, price circuit breakers</td></tr>
    <tr><td>Collateral with Transfer Fees</td><td>Fee-on-transfer token reduces received collateral below recorded amount</td><td>Accounting break, inflated collateral value</td><td>Measure balance delta, not input amount</td></tr>
    <tr><td>Paused Markets</td><td>Borrower cannot repay while interest accrues</td><td>Forced into liquidation unfairly</td><td>Pause repayment and liquidation together</td></tr>
    <tr><td>Liquidation Incentive Too Low</td><td>Bots unprofitable to run → no liquidations happen</td><td>Bad debt builds up</td><td>Dynamic incentive based on collateral ratio</td></tr>
    <tr><td>Liquidation Discount Too High</td><td>Borrowers lose more than necessary</td><td>User experience and fairness issue</td><td>Soft liquidation (Curve/LLAMMA model)</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F50D; Fee-on-Transfer Collateral Bug</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ WRONG: Records amount before transfer fee deduction</span>
<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    IERC20(token).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    collateral[msg.sender][token] += amount; <span class="code-comment">// Records 1000 USDT</span>
    <span class="code-comment">// But only 995 USDT actually arrived (0.5% fee)!</span>
    <span class="code-comment">// Attacker's collateral is overstated by 5 USDT</span>
}

<span class="code-comment">// ✅ CORRECT: Measure the balance delta</span>
<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> balanceBefore = IERC20(token).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    IERC20(token).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    <span class="code-keyword">uint256</span> balanceAfter = IERC20(token).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));

    <span class="code-keyword">uint256</span> actualReceived = balanceAfter - balanceBefore; <span class="code-comment">// 995 USDT</span>
    collateral[msg.sender][token] += actualReceived; <span class="code-comment">// Correct!</span>
}
  </code></div>
</div>

<h2>Bad Debt: Venus Protocol Case Study</h2>

<p>In May 2022, Venus Protocol accumulated $200M in bad debt when a whale used XVS (Venus's governance token) as collateral to borrow BNB and USDT, then dumped XVS, crashing its price faster than liquidators could respond. The protocol covered the loss with its reserves and insurance fund, but many users took losses.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; The Venus Protocol Lesson</div>
  <p>Using a protocol's own governance token as collateral is one of the most dangerous design choices in DeFi. The token has thin liquidity relative to the protocol's TVL, so large borrows against it create reflexive risk: if prices fall, liquidations cause more selling, causing more liquidations. Most sophisticated protocols today either exclude their own token from collateral or apply extremely conservative LTV ratios (20% or less).</p>
</div>

<h2>Paused Market Attack Vector</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Paused Market DoS</div>
  <div class="example-code"><code>
<span class="code-comment">// Scenario: Admin pauses USDC market due to depeg concerns</span>
<span class="code-comment">// Effect: All borrowers who used USDC as collateral cannot interact</span>

<span class="code-keyword">modifier</span> <span class="code-function">whenNotPaused</span>(<span class="code-keyword">address</span> market) {
    <span class="code-keyword">require</span>(!paused[market], <span class="code-string">"Market is paused"</span>);
    _;
}

<span class="code-comment">// PROBLEM: Repay is also blocked by the pause</span>
<span class="code-keyword">function</span> <span class="code-function">repay</span>(<span class="code-keyword">address</span> market, <span class="code-keyword">uint256</span> amount)
    <span class="code-keyword">external</span>
    <span class="code-function">whenNotPaused</span>(market) <span class="code-comment">// ← This blocks repayment!</span>
{
    <span class="code-comment">// While this is blocked, interest still accrues</span>
    <span class="code-comment">// Borrower's health factor falls</span>
    <span class="code-comment">// They get liquidated even though they WANTED to repay</span>
}

<span class="code-comment">// ✅ CORRECT: Pause should block new borrows, not repayment</span>
<span class="code-keyword">function</span> <span class="code-function">borrow</span>(<span class="code-keyword">address</span> market, <span class="code-keyword">uint256</span> amount)
    <span class="code-keyword">external</span>
    <span class="code-function">whenNotPaused</span>(market) <span class="code-comment">// ← Correct: block new debt creation</span>
{ ... }

<span class="code-keyword">function</span> <span class="code-function">repay</span>(<span class="code-keyword">address</span> market, <span class="code-keyword">uint256</span> amount)
    <span class="code-keyword">external</span>
    <span class="code-comment">// No pause check on repayment — always allow debt reduction</span>
{ ... }
  </code></div>
</div>

<h2>Cross-Asset Contagion in Multi-Asset Lending</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Multi-Asset Lending Risk</div>
  <div class="example-code"><code>
<span class="code-comment">// Multi-asset lending protocols allow one collateral to back many debts</span>
<span class="code-comment">// This creates contagion risk: one asset's collapse affects all borrowers</span>

<span class="code-comment">// Example: Aave has 30+ supported assets</span>
<span class="code-comment">// User A: deposits ETH ($100K), borrows USDC ($75K) — health factor 1.33</span>
<span class="code-comment">// User A is also: deposits WBTC ($50K), borrows USDT ($35K) — health factor 1.43</span>
<span class="code-comment">// Compound's approach: separate markets (cETH, cWBTC — isolated)</span>
<span class="code-comment">// Aave's approach: cross-collateral (all assets in one position)</span>

<span class="code-comment">// Security implication: cross-collateral → single oracle failure affects everything</span>
<span class="code-comment">// If ETH oracle returns inflated price:</span>
<span class="code-comment">// User A's health factor improves → can borrow even more USDC</span>
<span class="code-comment">// This borrowed USDC is used to repay in another protocol</span>
<span class="code-comment">// Creates complex cross-protocol attack surface</span>

<span class="code-comment">// ❌ VULNERABLE PATTERN: Global pause freezes all positions</span>
<span class="code-keyword">modifier</span> <span class="code-function">globalNotPaused</span>() {
    <span class="code-keyword">require</span>(!globalPaused, <span class="code-string">"Protocol paused"</span>);
    _;
}
<span class="code-keyword">function</span> <span class="code-function">repay</span>(...) <span class="code-keyword">external</span> <span class="code-function">globalNotPaused</span> { ... }
<span class="code-comment">// A global pause prevents ALL repayments → ALL positions can be liquidated</span>

<span class="code-comment">// ✅ SAFER: Per-market pause with repayment always allowed</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> marketPaused;
<span class="code-keyword">function</span> <span class="code-function">borrow</span>(<span class="code-keyword">address</span> market, ...) <span class="code-keyword">external</span> {
    <span class="code-keyword">require</span>(!marketPaused[market], <span class="code-string">"Market paused"</span>); <span class="code-comment">// Only new borrows blocked</span>
}
<span class="code-keyword">function</span> <span class="code-function">repay</span>(<span class="code-keyword">address</span> market, ...) <span class="code-keyword">external</span> {
    <span class="code-comment">// No pause check — always allow debt reduction</span>
}
  </code></div>
</div>

<h2>Auditing Checklist for Lending Protocols</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Category</th><th>Check</th><th>Severity if Missing</th></tr>
  </thead>
  <tbody>
    <tr><td>Interest Accrual</td><td>Is accrueInterest() called before every health check?</td><td>High</td></tr>
    <tr><td>Oracle</td><td>Can the price feed be manipulated in one block?</td><td>Critical</td></tr>
    <tr><td>Collateral</td><td>Are fee-on-transfer tokens handled via balance delta?</td><td>High</td></tr>
    <tr><td>Liquidation</td><td>Can users always repay even when market is paused?</td><td>High</td></tr>
    <tr><td>Reentrancy</td><td>CEI pattern in deposit, withdraw, liquidate?</td><td>Critical</td></tr>
    <tr><td>Rounding</td><td>Does rounding always favor the protocol?</td><td>Medium</td></tr>
    <tr><td>Bad Debt</td><td>Is there an insurance fund? What's the governance token LTV?</td><td>High</td></tr>
    <tr><td>Collateral Factor</td><td>Can LTV be set > 100% by admin?</td><td>Critical</td></tr>
    <tr><td>Donation Attack</td><td>Does any function reduce collateral without a health check?</td><td>Critical</td></tr>
    <tr><td>Utilization Cap</td><td>Is there a maximum utilization rate to prevent lock-out DoS?</td><td>Medium</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Auditor's Heuristic</div>
  <p>For every lending protocol function, ask: "What happens if the price drops 50% between when the user initiated this transaction and when it executes?" Any function whose correctness depends on price stability without fresh oracle reads is a potential vulnerability. Always trace how <code>accrueInterest()</code> and <code>getPrice()</code> interact with every user-facing function.</p>
</div>

<h2>Euler Finance: The Most Complex DeFi Hack ($197M, March 2023)</h2>

<p>The Euler Finance exploit is one of the most technically sophisticated lending protocol attacks in history. The attacker discovered a combination of a missing health check on the <code>donateToReserves()</code> function and the ability to create a "soft liquidation" that left a position in a state where the protocol owed the attacker more than the attacker owed the protocol.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Euler Finance Attack Pattern</div>
  <div class="example-code"><code>
<span class="code-comment">// Euler had a donateToReserves() function that allowed anyone to</span>
<span class="code-comment">// donate collateral to the protocol's reserves</span>
<span class="code-comment">// CRITICAL BUG: it did NOT check the health factor of the donor after donation</span>

<span class="code-keyword">function</span> <span class="code-function">donateToReserves_BUGGY</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// Reduce the caller's eToken (collateral token) balance</span>
    eToken.<span class="code-function">burn</span>(msg.sender, amount);
    <span class="code-comment">// Add to protocol reserves</span>
    totalReserves += amount;
    <span class="code-comment">// ❌ MISSING: checkLiquidity(msg.sender)</span>
    <span class="code-comment">// The caller might now be undercollateralized — but nobody checks!</span>
}

<span class="code-comment">// Attack sequence (simplified):</span>
<span class="code-comment">// 1. Flash borrow 30M DAI</span>
<span class="code-comment">// 2. Deposit 20M DAI into Euler → receive 20M eDAI (collateral token)</span>
<span class="code-comment">// 3. Mint 200M dDAI (debt token) — leveraged position</span>
<span class="code-comment">// 4. Repay 10M DAI → eDAI increases by 10M (standard Euler mechanics)</span>
<span class="code-comment">// 5. donateToReserves(100M eDAI) ← removes collateral, no health check</span>
<span class="code-comment">// 6. Now position is massively undercollateralized</span>
<span class="code-comment">// 7. Second attacker address liquidates the first at a discount</span>
<span class="code-comment">// 8. Net result: attacker ends up with more assets than liabilities</span>
<span class="code-comment">// Total stolen: ~$197M across multiple assets</span>

<span class="code-comment">// Fix: check health factor after EVERY operation that reduces collateral</span>
<span class="code-keyword">function</span> <span class="code-function">donateToReserves_FIXED</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    eToken.<span class="code-function">burn</span>(msg.sender, amount);
    totalReserves += amount;
    <span class="code-function">checkLiquidity</span>(msg.sender); <span class="code-comment">// ✅ Always check after reducing collateral</span>
}
  </code></div>
</div>

<h2>Liquidation Incentive Design</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Liquidation Mechanics and Edge Cases</div>
  <div class="example-code"><code>
<span class="code-comment">// Standard liquidation: liquidator repays borrower's debt, receives collateral at discount</span>
<span class="code-keyword">function</span> <span class="code-function">liquidate</span>(
    <span class="code-keyword">address</span> borrower,
    <span class="code-keyword">address</span> debtAsset,
    <span class="code-keyword">uint256</span> debtAmount,
    <span class="code-keyword">address</span> collateralAsset
) <span class="code-keyword">external</span> {
    <span class="code-comment">// Step 1: Verify position is liquidatable</span>
    <span class="code-keyword">require</span>(<span class="code-function">getHealthFactor</span>(borrower) < <span class="code-number">1e18</span>, <span class="code-string">"Position healthy"</span>);

    <span class="code-comment">// Step 2: Cap liquidation at 50% of outstanding debt (prevents over-liquidation)</span>
    <span class="code-keyword">uint256</span> maxLiquidatable = <span class="code-function">getDebt</span>(borrower, debtAsset) / <span class="code-number">2</span>;
    <span class="code-keyword">uint256</span> actualDebt = debtAmount > maxLiquidatable ? maxLiquidatable : debtAmount;

    <span class="code-comment">// Step 3: Calculate collateral bonus (e.g., 5% liquidation incentive)</span>
    <span class="code-keyword">uint256</span> debtValueInCollateral = <span class="code-function">convertDebtToCollateral</span>(actualDebt);
    <span class="code-keyword">uint256</span> collateralToSeize = debtValueInCollateral * <span class="code-number">10500</span> / <span class="code-number">10000</span>; <span class="code-comment">// 5% bonus</span>

    <span class="code-comment">// Step 4: Execute — liquidator pays debt, receives collateral</span>
    IERC20(debtAsset).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), actualDebt);
    <span class="code-function">repayDebt</span>(borrower, debtAsset, actualDebt);
    <span class="code-function">transferCollateral</span>(borrower, msg.sender, collateralAsset, collateralToSeize);

    <span class="code-comment">// Edge case: What if collateralToSeize > borrower's collateral balance?</span>
    <span class="code-comment">// This happens during rapid price drops — position went from healthy to deeply</span>
    <span class="code-comment">// underwater before liquidation could happen</span>
    <span class="code-comment">// Result: liquidator receives less than the 5% bonus → unprofitable</span>
    <span class="code-comment">// Solution: protocol absorbs bad debt via insurance fund</span>
}
  </code></div>
</div>

<h2>Interest Rate Model Security</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Utilization Rate Manipulation</div>
  <p>The utilization rate (borrows/deposits) determines the interest rate. An attacker who wants to grief depositors can borrow a huge amount to spike utilization to 100%, sending interest rates to 1000%+ APY. Depositors cannot withdraw because all liquidity is borrowed. Their funds are locked while their deposits earn the high rate — but if the attacker also holds the debt, they are paying themselves interest. This is a DoS on withdrawals combined with interest rate manipulation. Mitigation: set a maximum utilization cap (e.g., 95%) above which new borrows are blocked.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Utilization Griefing Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// Attacker scenario: deposit $1M USDC, borrow $990K USDC (99% utilization)</span>
<span class="code-comment">// Jump rate model at 99% utilization → ~500% APY borrow rate</span>
<span class="code-comment">// All other depositors' USDC is now locked — they cannot withdraw</span>
<span class="code-comment">// Attacker controls both sides: they earn 500% on their deposit,</span>
<span class="code-comment">// they pay 500% on their borrow — net cost is only gas + protocol fees</span>
<span class="code-comment">// BUT: other depositors are locked for the duration of the attack</span>

<span class="code-comment">// ✅ PROTECTION: Maximum borrow cap</span>
<span class="code-keyword">function</span> <span class="code-function">borrow</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> currentUtil = <span class="code-function">utilizationRate</span>();
    <span class="code-keyword">uint256</span> newUtil = (<span class="code-function">totalBorrows</span>() + amount) * <span class="code-number">1e18</span> / <span class="code-function">totalDeposits</span>();

    <span class="code-comment">// Block borrows that would push utilization above 95%</span>
    <span class="code-keyword">require</span>(newUtil <= MAX_UTILIZATION, <span class="code-string">"Exceeds max utilization"</span>);

    <span class="code-function">_borrow</span>(msg.sender, amount);
}
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> MAX_UTILIZATION = <span class="code-number">95e16</span>; <span class="code-comment">// 95%</span>
  </code></div>
</div>

<h2>Liquidation Design Flaws</h2>

<p>The liquidation mechanism is the safety valve that keeps a lending protocol solvent. Poorly designed liquidations can fail to close underwater positions, create perverse incentives for liquidators, or allow liquidators to extract more than the safety bonus justifies.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Liquidation Close Factor and Bonus Attacks</div>
  <div class="example-code"><code>
<span class="code-comment">// Liquidation parameters:</span>
<span class="code-comment">// Close Factor: what fraction of debt can be repaid in one liquidation (e.g. 50%)</span>
<span class="code-comment">// Liquidation Bonus: how much extra collateral the liquidator receives (e.g. 5%)</span>

<span class="code-comment">// Bug 1: Close factor too high → full liquidation of borderline position</span>
<span class="code-comment">// Health Factor = 0.99 (barely undercollateralized)</span>
<span class="code-comment">// Close Factor = 100% → liquidator can close ENTIRE position at once</span>
<span class="code-comment">// User loses 5% bonus on 100% of their collateral for a 1% health factor violation</span>
<span class="code-comment">// Fix: Close factor 50% — multiple liquidations needed, price has time to recover</span>

<span class="code-comment">// Bug 2: Liquidation bonus makes protocol insolvent when collateral is illiquid</span>
<span class="code-comment">// If collateral price crashes 30%:</span>
<span class="code-comment">// Debt value = $100    Collateral value = $70</span>
<span class="code-comment">// Liquidation bonus = 5% → liquidator gets $70 collateral but only repays $66.67</span>
<span class="code-comment">// Protocol still has $100 debt liability but $0 remaining collateral</span>
<span class="code-comment">// Bad debt = $33.33 per position → platform insolvency at scale</span>
<span class="code-comment">// Fix: Aave uses a "bad debt socialization" — remaining bad debt is covered by</span>
<span class="code-comment">// the Safety Module (stakers accept the loss)</span>

<span class="code-comment">// Bug 3: No liquidation bot incentive for small positions</span>
<span class="code-comment">// Gas cost to liquidate: ~200K gas × 100 gwei = $40</span>
<span class="code-comment">// 5% bonus on $500 position = $25 — liquidation is unprofitable</span>
<span class="code-comment">// Result: small underwater positions accumulate as unliquidated bad debt</span>
<span class="code-comment">// Fix: minimum position size, or scaled liquidation bonus for small positions</span>

<span class="code-comment">// ✅ Safe liquidation: check borrower's position is actually undercollateralized</span>
<span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> borrower, <span class="code-keyword">uint256</span> repayAmount) <span class="code-keyword">external</span> {
    accrueInterest(); <span class="code-comment">// Always accrue before health check</span>
    <span class="code-keyword">require</span>(<span class="code-function">getHealthFactor</span>(borrower) < <span class="code-number">1e18</span>, <span class="code-string">"Not liquidatable"</span>);

    <span class="code-comment">// Close factor: max repayAmount = 50% of borrower's total debt</span>
    <span class="code-keyword">uint256</span> maxRepay = (borrowDebt[borrower] * CLOSE_FACTOR) / <span class="code-number">1e18</span>;
    <span class="code-keyword">require</span>(repayAmount <= maxRepay, <span class="code-string">"Exceeds close factor"</span>);

    <span class="code-comment">// Collateral seized = repayAmount × (1 + liquidationBonus) / collateralPrice</span>
    <span class="code-keyword">uint256</span> seized = (repayAmount * (<span class="code-number">1e18</span> + LIQUIDATION_BONUS)) / collateralPrice;
    <span class="code-keyword">require</span>(seized <= collateral[borrower], <span class="code-string">"Insufficient collateral"</span>);

    <span class="code-comment">// CEI: effects before interactions</span>
    borrowDebt[borrower] -= repayAmount;
    collateral[borrower] -= seized;
    collateral[msg.sender] += seized;

    <span class="code-comment">// Interaction: pull repay token from liquidator</span>
    debtToken.<span class="code-function">safeTransferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), repayAmount);
}
  </code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Flash loan attacks on lending protocols almost always involve oracle manipulation — the protocol is tricked into believing collateral is worth more than it is.</li>
  <li>Always call <code>accrueInterest()</code> before any health factor check to prevent stale debt calculations.</li>
  <li>Measure received token amounts using balance deltas, never trust the <code>amount</code> parameter with unknown tokens.</li>
  <li>Market pauses should never block repayment — only new borrows and new collateral deposits.</li>
  <li>Using a protocol's own governance token as high-LTV collateral creates reflexive liquidation risk.</li>
  <li>Every function that reduces collateral — including donation and donation-like mechanisms — must check the health factor afterward.</li>
  <li>High utilization rates can be weaponized to lock depositors' funds — maximum utilization caps prevent this DoS vector.</li>
  <li>Reentrancy in lending protocols can be subtle — the vulnerability may be in the health check, not the transfer.</li>
</ul>

<div class="resources">
  <a href="https://medium.com/cream-finance/c-r-e-a-m-finance-post-mortem-amp-exploit-6ceb20a630c5" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">CREAM Finance $130M Flash Loan Post-Mortem</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/aave/aave-v3-core" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Source Code</div><div class="resource-title">Aave v3 Core — Reference Implementation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.compound.finance/v2/comptroller/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Compound v2 Comptroller Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/venus-blizz-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C8;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Venus Protocol Bad Debt — Rekt News</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
