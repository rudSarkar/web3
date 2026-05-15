---
layout: lesson
title: "Token Standards & Weird ERC20s"
lesson_id: "l5-6"
lesson_slug: "token-security"
chapter_id: 5
lesson_order: 6
level: advanced
time: "45 min"
---

<p>The ERC20 standard was designed to be simple and flexible. Those properties made it wildly successful — and wildly dangerous. Hundreds of tokens deviate from the naive implementation that most protocol developers assume when they write token-handling code. These "weird ERC20s" have caused dozens of protocol exploits. As an auditor, your job is to ask: "What happens if this token has a transfer fee? What if its balance changes without a transfer? What if transfer() returns false instead of reverting?" This lesson catalogs every major ERC20 deviation and its protocol-breaking implications.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; The ERC20 Assumption Problem</div>
  <p>Most protocol developers write code assuming: <code>transfer(amount)</code> always transfers exactly <code>amount</code>, balances never change without a transfer, <code>transfer()</code> reverts on failure, decimals is 18, and there is no callback on transfer. Every single one of these assumptions can be violated by real, widely-used tokens. The d-mmit/weird-erc20 repository documents 30+ known token behaviors that break these assumptions.</p>
</div>

<h2>Category 1: Fee-on-Transfer Tokens</h2>

<p>Fee-on-transfer tokens deduct a percentage from every transfer. USDT on BSC charges 0.3%. The STA token charges 1%. PAXG charges 0.02%. Any protocol that records the <code>amount</code> parameter instead of the actual received balance will have its accounting break immediately.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Fee-on-Transfer Breaking Protocol Accounting</div>
  <div class="example-code"><code>
<span class="code-comment">// ❌ BROKEN: Naive token accounting</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>)) <span class="code-keyword">public</span> userDeposits;

<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    IERC20(token).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    userDeposits[msg.sender][token] += amount; <span class="code-comment">// Records 1000, got 997!</span>
}

<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    userDeposits[msg.sender][token] -= amount;
    IERC20(token).<span class="code-function">transfer</span>(msg.sender, amount); <span class="code-comment">// Tries to transfer 1000</span>
    <span class="code-comment">// Contract only has 997 → fails, OR steals from other users' deposits</span>
}

<span class="code-comment">// ✅ CORRECT: Always measure balance delta</span>
<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> before = IERC20(token).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    IERC20(token).<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    <span class="code-keyword">uint256</span> after = IERC20(token).<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    userDeposits[msg.sender][token] += (after - before); <span class="code-comment">// Records 997 ✅</span>
}
  </code></div>
</div>

<h2>Category 2: Rebasing Tokens</h2>

<p>Rebasing tokens like stETH (Lido staked ETH) and AMPL (Ampleforth) change all balances simultaneously without emitting Transfer events. stETH balances increase by ~4% per year as staking rewards accrue. AMPL rebases daily to target a price. Any protocol that caches a user's balance will have stale data.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Rebasing Token — Cached Balance Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// stETH balance changes every day (rebase oracle update)</span>
<span class="code-comment">// A protocol that caches stETH balance at deposit time will have stale data</span>

<span class="code-comment">// ❌ VULNERABLE: Snapshot deposit amount</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> depositedStETH;

<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    stETH.<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    depositedStETH[msg.sender] = amount; <span class="code-comment">// Cached: 100 stETH</span>
}

<span class="code-comment">// One year later: stETH has rebased 4% — contract holds 104 stETH</span>
<span class="code-comment">// But depositedStETH[user] still says 100</span>
<span class="code-comment">// The 4 extra stETH are stuck — or worse, claimable by another user</span>

<span class="code-comment">// ✅ CORRECT: Track shares (the non-rebasing unit)</span>
<span class="code-comment">// stETH has a separate concept: "shares" that don't rebase</span>
<span class="code-comment">// 100 stETH = 95.something shares (at 5% premium)</span>
<span class="code-comment">// Next year: those same shares = 104 stETH</span>

<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> depositedShares;

<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> sharesBefore = stETH.<span class="code-function">sharesOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    stETH.<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    <span class="code-keyword">uint256</span> sharesAfter = stETH.<span class="code-function">sharesOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>));
    depositedShares[msg.sender] += sharesAfter - sharesBefore; <span class="code-comment">// ✅</span>
}
  </code></div>
</div>

<h2>Category 3: Tokens with Blacklists</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Blacklist Token DoS Attack</div>
  <div class="example-code"><code>
<span class="code-comment">// USDC and USDT both have blacklist functionality</span>
<span class="code-comment">// Centre (USDC issuer) can blacklist any address</span>
<span class="code-comment">// Transfers to/from blacklisted addresses revert</span>

<span class="code-comment">// Attack: Protocol has a reward distribution function</span>
<span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>(<span class="code-keyword">address</span>[] <span class="code-keyword">memory</span> recipients) <span class="code-keyword">external</span> {
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < recipients.length; i++) {
        USDC.<span class="code-function">transfer</span>(recipients[i], rewardPerUser); <span class="code-comment">// ← REVERTS if blacklisted!</span>
        <span class="code-comment">// Entire loop fails — no one gets their rewards</span>
    }
}

<span class="code-comment">// ❌ Any user who becomes blacklisted bricks the payout loop</span>

<span class="code-comment">// ✅ CORRECT: Pull-over-push pattern</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> pendingRewards;

<span class="code-keyword">function</span> <span class="code-function">accrueRewards</span>(<span class="code-keyword">address</span>[] <span class="code-keyword">memory</span> recipients) <span class="code-keyword">external</span> {
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < recipients.length; i++) {
        pendingRewards[recipients[i]] += rewardPerUser; <span class="code-comment">// Just update mapping</span>
    }
}

<span class="code-keyword">function</span> <span class="code-function">claimReward</span>() <span class="code-keyword">external</span> {
    <span class="code-keyword">uint256</span> amount = pendingRewards[msg.sender];
    pendingRewards[msg.sender] = <span class="code-number">0</span>;
    USDC.<span class="code-function">transfer</span>(msg.sender, amount);
    <span class="code-comment">// If this user is blacklisted, only THEIR claim fails — others unaffected</span>
}
  </code></div>
</div>

<h2>Category 4: Tokens That Return False on Failure</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Missing Return Value Check</div>
  <div class="example-code"><code>
<span class="code-comment">// BNB token (ERC20 non-compliant) returns false on failed transfer</span>
<span class="code-comment">// ZRX token returns false instead of reverting</span>
<span class="code-comment">// ERC20 spec allows this — transfer() MAY return bool</span>

<span class="code-comment">// ❌ VULNERABLE: Ignoring return value</span>
<span class="code-keyword">function</span> <span class="code-function">badPayout</span>(<span class="code-keyword">address</span> recipient, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    IERC20(token).<span class="code-function">transfer</span>(recipient, amount); <span class="code-comment">// Returns false silently!</span>
    <span class="code-comment">// No revert — execution continues as if transfer succeeded</span>
    <span class="code-comment">// Balance state updated, funds not actually sent</span>
}

<span class="code-comment">// ✅ CORRECT: Use OpenZeppelin SafeERC20</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol"</span>;

<span class="code-keyword">using</span> SafeERC20 <span class="code-keyword">for</span> IERC20;

<span class="code-keyword">function</span> <span class="code-function">safePayout</span>(<span class="code-keyword">address</span> recipient, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    IERC20(token).<span class="code-function">safeTransfer</span>(recipient, amount);
    <span class="code-comment">// safeTransfer: checks return value, reverts if false, handles missing return</span>
}

<span class="code-comment">// What SafeERC20.safeTransfer() does internally:</span>
<span class="code-comment">// 1. Makes a low-level call to token.transfer()</span>
<span class="code-comment">// 2. Checks: if no return data was provided, treat as success (for old tokens)</span>
<span class="code-comment">// 3. If return data provided, require it decodes to true</span>
<span class="code-comment">// 4. Revert if transfer failed for any reason</span>
  </code></div>
</div>

<h2>Category 5: ERC777 Reentrancy via Callbacks</h2>

<div class="example">
  <div class="example-header">&#x1F50D; ERC777 tokensReceived() Reentrancy</div>
  <div class="example-code"><code>
<span class="code-comment">// ERC777 is ERC20 compatible but adds hooks:</span>
<span class="code-comment">// tokensToSend() — called on sender before transfer</span>
<span class="code-comment">// tokensReceived() — called on recipient after transfer</span>

<span class="code-comment">// ❌ VULNERABLE: ERC777 used in a lending protocol</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-keyword">require</span>(balances[msg.sender] >= amount);

    <span class="code-comment">// If token is ERC777, this calls tokensReceived() on recipient</span>
    IERC777(token).<span class="code-function">send</span>(msg.sender, amount, <span class="code-string">""</span>);

    balances[msg.sender] -= amount; <span class="code-comment">// Updated AFTER → classic reentrancy!</span>
}

<span class="code-comment">// Attacker's tokensReceived() hook:</span>
<span class="code-keyword">function</span> <span class="code-function">tokensReceived</span>(...) <span class="code-keyword">external</span> {
    <span class="code-keyword">if</span> (victim.balanceOf(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>)) > <span class="code-number">0</span>) {
        victim.<span class="code-function">withdraw</span>(amount); <span class="code-comment">// Reenter before balance is updated</span>
    }
}

<span class="code-comment">// Fix: nonReentrant modifier + CEI pattern</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> <span class="code-keyword">nonReentrant</span> {
    <span class="code-keyword">require</span>(balances[msg.sender] >= amount);
    balances[msg.sender] -= amount; <span class="code-comment">// Update BEFORE transfer</span>
    IERC777(token).<span class="code-function">send</span>(msg.sender, amount, <span class="code-string">""</span>); <span class="code-comment">// Transfer after</span>
}
  </code></div>
</div>

<h2>Category 6: Decimal Edge Cases</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Decimal Mismatch Bugs</div>
  <div class="example-code"><code>
<span class="code-comment">// Standard assumption: all ERC20 tokens have 18 decimals</span>
<span class="code-comment">// Reality:</span>
<span class="code-comment">// USDC/USDT: 6 decimals</span>
<span class="code-comment">// WBTC: 8 decimals</span>
<span class="code-comment">// GUSD (Gemini): 2 decimals</span>
<span class="code-comment">// Yam Finance: attempted 24 decimals (rebase bug)</span>

<span class="code-comment">// ❌ BROKEN: Hardcoded 1e18 for all tokens</span>
<span class="code-keyword">function</span> <span class="code-function">calculateValue_BROKEN</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">uint256</span> priceInUSD = oracle.<span class="code-function">getPrice</span>(token); <span class="code-comment">// 18 decimal price</span>
    <span class="code-keyword">return</span> amount * priceInUSD / <span class="code-number">1e18</span>; <span class="code-comment">// WRONG for USDC (6 decimals)!</span>
    <span class="code-comment">// 1 USDC = 1e6 units, not 1e18</span>
    <span class="code-comment">// This returns 1e12 times too small a value</span>
}

<span class="code-comment">// ✅ CORRECT: Normalize decimals</span>
<span class="code-keyword">function</span> <span class="code-function">calculateValue_SAFE</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">uint8</span> decimals = IERC20Metadata(token).<span class="code-function">decimals</span>();
    <span class="code-keyword">uint256</span> priceInUSD = oracle.<span class="code-function">getPrice</span>(token); <span class="code-comment">// 18 decimal price (USD)</span>

    <span class="code-comment">// Normalize amount to 18 decimals before calculation</span>
    <span class="code-keyword">uint256</span> normalizedAmount = amount * <span class="code-number">10</span> ** (<span class="code-number">18</span> - decimals);
    <span class="code-keyword">return</span> normalizedAmount * priceInUSD / <span class="code-number">1e18</span>;
}
  </code></div>
</div>

<h2>ERC721 Security: safeTransferFrom and Callbacks</h2>

<div class="example">
  <div class="example-header">&#x1F50D; ERC721 onERC721Received Reentrancy</div>
  <div class="example-code"><code>
<span class="code-comment">// safeTransferFrom() calls onERC721Received() on the recipient if it's a contract</span>
<span class="code-comment">// This is a reentrancy vector in NFT protocols</span>

<span class="code-comment">// ❌ VULNERABLE: NFT marketplace listing vulnerability</span>
<span class="code-keyword">function</span> <span class="code-function">fulfillListing</span>(<span class="code-keyword">uint256</span> tokenId, <span class="code-keyword">uint256</span> price) <span class="code-keyword">external</span> <span class="code-keyword">payable</span> {
    <span class="code-keyword">require</span>(msg.value == price, <span class="code-string">"Wrong price"</span>);

    <span class="code-comment">// safeTransferFrom triggers onERC721Received on msg.sender</span>
    nft.<span class="code-function">safeTransferFrom</span>(listing.seller, msg.sender, tokenId);

    <span class="code-comment">// Attacker's onERC721Received() can call fulfillListing() again!</span>
    listings[tokenId].seller.<span class="code-function">call</span>{value: price}(<span class="code-string">""</span>); <span class="code-comment">// Pay seller</span>
    <span class="code-keyword">delete</span> listings[tokenId]; <span class="code-comment">// Updated too late</span>
}

<span class="code-comment">// ✅ CORRECT: CEI + nonReentrant</span>
<span class="code-keyword">function</span> <span class="code-function">fulfillListing</span>(<span class="code-keyword">uint256</span> tokenId, <span class="code-keyword">uint256</span> price) <span class="code-keyword">external</span> <span class="code-keyword">payable</span> <span class="code-keyword">nonReentrant</span> {
    <span class="code-keyword">require</span>(msg.value == price);
    <span class="code-keyword">address</span> seller = listings[tokenId].seller;
    <span class="code-keyword">delete</span> listings[tokenId]; <span class="code-comment">// Clear state FIRST</span>

    nft.<span class="code-function">safeTransferFrom</span>(seller, msg.sender, tokenId); <span class="code-comment">// Then external calls</span>
    seller.<span class="code-function">call</span>{value: price}(<span class="code-string">""</span>);
}
  </code></div>
</div>

<h2>Token Compatibility Reference Table</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Weird Behavior</th><th>Example Tokens</th><th>Protocols at Risk</th><th>Defense</th></tr>
  </thead>
  <tbody>
    <tr><td>Fee-on-transfer</td><td>USDT (BSC), STA, PAXG</td><td>DEXes, lending, vaults</td><td>Balance delta measurement</td></tr>
    <tr><td>Rebasing</td><td>stETH, AMPL, OHM</td><td>Any caching balance</td><td>Track shares, not amounts</td></tr>
    <tr><td>Blacklist</td><td>USDC, USDT, BUSD</td><td>Push-style payouts</td><td>Pull pattern (claim-based)</td></tr>
    <tr><td>False on failure</td><td>BNB, ZRX, EURS</td><td>Any token transfer</td><td>SafeERC20</td></tr>
    <tr><td>No return value</td><td>USDT (mainnet), old tokens</td><td>Any token transfer</td><td>SafeERC20</td></tr>
    <tr><td>ERC777 callbacks</td><td>imBTC, GLM</td><td>Lending, DEXes</td><td>CEI + nonReentrant</td></tr>
    <tr><td>Non-18 decimals</td><td>USDC (6), WBTC (8), GUSD (2)</td><td>Price/value calculations</td><td>Read decimals(), normalize</td></tr>
    <tr><td>Upgradeable</td><td>USDC, DAI, USDT</td><td>All protocols using them</td><td>Accept the risk, monitor</td></tr>
    <tr><td>Pausable</td><td>USDC, USDT</td><td>Protocols with locked liquidity</td><td>Emergency withdrawal paths</td></tr>
  </tbody>
</table>

<div class="note tip">
  <div class="note-title">&#x1F4A1; The Auditor's Universal Token Question</div>
  <p>For every function that handles ERC20 tokens, ask these questions in order: (1) What if this is a fee-on-transfer token? (2) What if this token's balance changes between blocks? (3) What if transfer() returns false instead of reverting? (4) What if transfer() triggers a callback? (5) What if this token has non-standard decimals? If the code handles all five correctly, the token handling is likely sound.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Upgradeable Tokens: The Invisible Risk</div>
  <p>USDC, USDT, and many other major stablecoins are upgradeable proxies. Their behavior can change after an audit. A protocol that is perfectly safe with today's USDC implementation might be vulnerable after Centre upgrades it. This risk cannot be fully mitigated through code — it requires legal agreements, monitoring, and governance procedures to respond if behavior changes.</p>
</div>

<h2>ERC1155 Multi-Transfer Callbacks</h2>

<div class="example">
  <div class="example-header">&#x1F50D; ERC1155 Batch Transfer Reentrancy</div>
  <div class="example-code"><code>
<span class="code-comment">// ERC1155.safeBatchTransferFrom() calls onERC1155BatchReceived() on recipient</span>
<span class="code-comment">// This is a reentrancy vector in multi-token protocols (NFT marketplaces, gaming)</span>

<span class="code-comment">// ❌ VULNERABLE: NFT fractional protocol with batch redemption</span>
<span class="code-keyword">function</span> <span class="code-function">redeemBatch</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> ids, <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> amounts) <span class="code-keyword">external</span> {
    <span class="code-comment">// Calculate total value</span>
    <span class="code-keyword">uint256</span> totalValue = <span class="code-function">calculateValue</span>(ids, amounts);

    <span class="code-comment">// Burn ERC1155 tokens — triggers onERC1155BatchReceived if msg.sender is contract</span>
    nft1155.<span class="code-function">safeBatchTransferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), ids, amounts, <span class="code-string">""</span>);

    <span class="code-comment">// State update AFTER external call → reentrancy possible</span>
    totalRedeemed += totalValue;
    ETH.<span class="code-function">transfer</span>(msg.sender, totalValue);
}

<span class="code-comment">// ✅ CORRECT: Use nonReentrant + CEI</span>
<span class="code-keyword">function</span> <span class="code-function">redeemBatch</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> ids, <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> amounts)
    <span class="code-keyword">external</span>
    <span class="code-keyword">nonReentrant</span>
{
    <span class="code-keyword">uint256</span> totalValue = <span class="code-function">calculateValue</span>(ids, amounts);
    totalRedeemed += totalValue; <span class="code-comment">// Effect BEFORE interaction</span>

    nft1155.<span class="code-function">safeBatchTransferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), ids, amounts, <span class="code-string">""</span>);
    ETH.<span class="code-function">transfer</span>(msg.sender, totalValue);
}
  </code></div>
</div>

<h2>The ERC4626 Vault Share Inflation Attack</h2>

<div class="example">
  <div class="example-header">&#x1F50D; First Depositor Share Inflation</div>
  <div class="example-code"><code>
<span class="code-comment">// ERC4626 standard vault: shares = assets * totalShares / totalAssets</span>
<span class="code-comment">// When totalShares = 0 and totalAssets = 0: first depositor gets 1:1 shares</span>

<span class="code-comment">// ❌ VULNERABLE: No minimum shares / virtual offset</span>
<span class="code-keyword">function</span> <span class="code-function">deposit_BUGGY</span>(<span class="code-keyword">uint256</span> assets) <span class="code-keyword">external</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> shares) {
    <span class="code-comment">// When totalSupply=0: shares = assets (safe)</span>
    <span class="code-comment">// First depositor deposits 1 wei → gets 1 share</span>
    <span class="code-keyword">if</span> (totalSupply() == <span class="code-number">0</span>) {
        shares = assets;
    } <span class="code-keyword">else</span> {
        shares = assets * totalSupply() / totalAssets();
    }
    _mint(msg.sender, shares);
    asset.<span class="code-function">transferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), assets);
}

<span class="code-comment">// Attack sequence (share inflation / first depositor attack):</span>
<span class="code-comment">// 1. Attacker deposits 1 wei → gets 1 share</span>
<span class="code-comment">// 2. Attacker sends 1000 USDC directly to vault (NOT via deposit)</span>
<span class="code-comment">// 3. Now: totalShares=1, totalAssets=1000e6+1 ≈ $1000</span>
<span class="code-comment">// 4. Victim deposits 1999 USDC:</span>
<span class="code-comment">//    shares = 1999e6 * 1 / (1000e6 + 1) = 1 share (rounds down to 1)</span>
<span class="code-comment">// 5. Victim gets 1 share, attacker also has 1 share</span>
<span class="code-comment">// 6. Total assets: ~3000 USDC, 2 shares → each worth ~1500 USDC</span>
<span class="code-comment">// 7. Attacker withdraws their 1 share → gets ~1500 USDC (profit: +$500)</span>
<span class="code-comment">// 8. Victim loses $500 of their $1999 deposit</span>

<span class="code-comment">// ✅ FIX 1: OpenZeppelin's virtual offset (ERC4626 in OZ 5.0)</span>
<span class="code-comment">// Add a virtual 1 share and 1 asset at genesis to prevent 0/0 state</span>
<span class="code-keyword">function</span> <span class="code-function">totalAssets</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">override</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> asset.<span class="code-function">balanceOf</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>)) + <span class="code-number">1</span>; <span class="code-comment">// Virtual offset</span>
}
<span class="code-keyword">function</span> <span class="code-function">totalSupply</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">override</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> <span class="code-keyword">super</span>.<span class="code-function">totalSupply</span>() + <span class="code-number">1</span>; <span class="code-comment">// Virtual offset</span>
}

<span class="code-comment">// ✅ FIX 2: Minimum initial deposit burned to dead address</span>
<span class="code-comment">// First depositor must deposit at least 1000 shares</span>
<span class="code-comment">// 1000 shares are burned to dead address — expensive to manipulate</span>
  </code></div>
</div>

<h2>Token Integration Checklist</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Integration Pattern</th><th>Specific Check</th><th>Tool</th></tr>
  </thead>
  <tbody>
    <tr><td>Any ERC20 deposit</td><td>Balance delta measurement instead of amount parameter</td><td>Manual review</td></tr>
    <tr><td>Any ERC20 transfer</td><td>SafeERC20 used (safeTransfer, safeTransferFrom)</td><td>Slither unchecked-transfer detector</td></tr>
    <tr><td>Price calculation</td><td>Decimals read dynamically via decimals()</td><td>Manual + grep for 1e18 hardcoded</td></tr>
    <tr><td>ERC777 token</td><td>CEI pattern + nonReentrant on all transfer recipients</td><td>Manual review of receive functions</td></tr>
    <tr><td>ERC721 safe transfer</td><td>nonReentrant on functions that call safeTransferFrom</td><td>Manual review</td></tr>
    <tr><td>ERC4626 vault</td><td>Virtual offset or minimum initial deposit to prevent inflation</td><td>Manual review of totalAssets/totalSupply</td></tr>
    <tr><td>Rebasing token</td><td>Track shares not amounts; verify shares() function exists</td><td>Manual review</td></tr>
    <tr><td>Unknown token whitelist</td><td>Is there a whitelist? Fee-on-transfer tokens blocked?</td><td>Manual review of token validation</td></tr>
  </tbody>
</table>

<div class="note important">
  <div class="note-title">&#x1F6A8; The Universal Token Question</div>
  <p>Before approving any protocol for production that handles arbitrary ERC20 tokens, the auditor must answer: "What happens if someone deploys a malicious ERC20 that (1) returns false from transfer(), (2) calls the protocol back via tokensReceived(), (3) has 0 decimals, (4) deducts 100% as a fee, and (5) changes its behavior after being whitelisted?" If the protocol breaks under any of these scenarios, it is not safe for arbitrary token support and should require a strict whitelist with documented assumptions about each whitelisted token.</p>
</div>

<h2>Token Approval Attacks and Unlimited Approvals</h2>

<p>The ERC20 allowance mechanism has its own attack surface. Protocols that request maximum approvals, fail to reset approvals after use, or do not handle the race condition in the original <code>approve()</code> function expose users to ongoing risk even after they stop using the protocol.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Approval Security Patterns</div>
  <div class="example-code"><code>
<span class="code-comment">// The ERC20 approval race condition (original design flaw):</span>
<span class="code-comment">// Alice approves Bob for 100 tokens</span>
<span class="code-comment">// Alice changes approval to 50 tokens (Alice submits tx)</span>
<span class="code-comment">// Bob sees Alice's pending tx in mempool — front-runs it</span>
<span class="code-comment">// Bob spends 100 tokens BEFORE new approval takes effect</span>
<span class="code-comment">// Alice's new approval goes through → Bob can spend 50 MORE</span>
<span class="code-comment">// Bob spent 150 tokens total instead of 50</span>
<span class="code-comment">// Fix: use increaseAllowance()/decreaseAllowance() or EIP-2612 permits</span>

<span class="code-comment">// Protocol-side approval issues:</span>

<span class="code-comment">// ❌ Infinite approval to external contract</span>
<span class="code-keyword">function</span> <span class="code-function">initialize</span>() <span class="code-keyword">external</span> {
    token.<span class="code-function">approve</span>(externalProtocol, <span class="code-keyword">type</span>(<span class="code-keyword">uint256</span>).max);
    <span class="code-comment">// If externalProtocol is compromised → all protocol tokens drained</span>
}

<span class="code-comment">// ✅ Just-in-time approval</span>
<span class="code-keyword">function</span> <span class="code-function">swapAndDeposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    token.<span class="code-function">safeApprove</span>(router, amount); <span class="code-comment">// Only approve what's needed</span>
    router.<span class="code-function">swapExactTokensForTokens</span>(amount, ...);
    token.<span class="code-function">safeApprove</span>(router, <span class="code-number">0</span>); <span class="code-comment">// Reset to 0 after use</span>
}

<span class="code-comment">// EIP-2612: Permit-based approvals (no separate tx needed)</span>
<span class="code-keyword">function</span> <span class="code-function">depositWithPermit</span>(
    <span class="code-keyword">uint256</span> amount,
    <span class="code-keyword">uint256</span> deadline,
    <span class="code-keyword">uint8</span> v, <span class="code-keyword">bytes32</span> r, <span class="code-keyword">bytes32</span> s
) <span class="code-keyword">external</span> {
    <span class="code-comment">// User signs approval off-chain → no front-running possible</span>
    token.<span class="code-function">permit</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount, deadline, v, r, s);
    token.<span class="code-function">safeTransferFrom</span>(msg.sender, <span class="code-keyword">address</span>(<span class="code-keyword">this</span>), amount);
    <span class="code-comment">// Audit: is permit() validated to prevent signature replay?</span>
    <span class="code-comment">// EIP-2612 uses nonces — but check that nonce is actually incremented</span>
}
  </code></div>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Token Type</th><th>Key Risk</th><th>Detection Pattern</th><th>Severity if Unhandled</th></tr>
  </thead>
  <tbody>
    <tr><td>Fee-on-Transfer</td><td>Amount received != amount sent; protocol assumes equality</td><td>Missing balance delta pattern</td><td>High — protocol math breaks</td></tr>
    <tr><td>Rebasing (positive)</td><td>Accrued yield stays in contract, not distributed to users</td><td>stETH, aToken tracked by amount not shares</td><td>Medium — user loss</td></tr>
    <tr><td>Rebasing (negative)</td><td>User balances decrease unexpectedly; health factor miscalculated</td><td>Not tracking shares for collateral</td><td>High — undercollateralization</td></tr>
    <tr><td>Blacklistable</td><td>Push payments to blacklisted address DoS loop</td><td>for loop with transfer()</td><td>Medium — protocol DoS</td></tr>
    <tr><td>False-on-failure</td><td>Silent transfer failure; protocol thinks transfer succeeded</td><td>Missing SafeERC20</td><td>Critical — loss of funds</td></tr>
    <tr><td>ERC777</td><td>Reentrancy via tokensReceived callback</td><td>transfer/transferFrom without nonReentrant</td><td>Critical — full drain</td></tr>
    <tr><td>Non-standard decimals</td><td>Price calculation overflow or severe truncation</td><td>Missing decimal normalization</td><td>High — incorrect valuations</td></tr>
    <tr><td>Upgradeable token</td><td>Token behavior changes after whitelisting</td><td>TransparentProxy or UUPS in token contract</td><td>High — trust assumption violated</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li>Never trust the <code>amount</code> parameter of a token transfer — always measure received amounts using before/after balance checks.</li>
  <li>Use <code>SafeERC20.safeTransfer()</code> and <code>safeTransferFrom()</code> for all token transfers — they handle missing return values and false returns correctly.</li>
  <li>Rebasing tokens require tracking shares (the invariant unit), not token amounts (which change every rebase).</li>
  <li>Blacklistable tokens (USDC, USDT) make push-style payment loops vulnerable to DoS — always use pull (claim-based) patterns.</li>
  <li>ERC777 callbacks create reentrancy vectors in any function that transfers ERC777 tokens — apply CEI and nonReentrant.</li>
  <li>Always query <code>decimals()</code> dynamically and normalize all token amounts before price calculations.</li>
  <li>ERC4626 vaults are vulnerable to share inflation attacks when totalSupply is 0 — use virtual offsets or burn minimum shares at initialization.</li>
  <li>The <code>safeTransferFrom</code> in ERC721 and ERC1155 triggers recipient callbacks — treat these as potential reentrancy vectors in any protocol that handles NFTs.</li>
</ul>

<div class="resources">
  <a href="https://github.com/d-mmit/weird-erc20" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Repository</div><div class="resource-title">weird-erc20 — Comprehensive Token Behavior Catalog</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/4.x/api/token/erc20#SafeERC20" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">OpenZeppelin SafeERC20 Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://medium.com/chainsecurity/balancer-rekt-cb9f0b71b2a6" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content"><div class="resource-type">Analysis</div><div class="resource-title">Balancer Fee-on-Transfer Token Exploit Analysis</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-777" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-777: Token Standard with Callbacks</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
