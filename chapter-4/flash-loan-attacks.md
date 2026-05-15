---
layout: lesson
title: "Flash Loan Attacks"
lesson_id: "l4-8"
lesson_slug: "flash-loan-attacks"
chapter_id: 4
lesson_order: 8
level: advanced
time: "60 min"
---

<p>Flash loans are uncollateralized loans that must be borrowed and repaid within a single transaction. If repayment fails, the entire transaction reverts as if it never happened. This atomic guarantee makes them safe to offer — but also gives attackers access to billions of dollars of capital for a few hundred dollars in gas fees. Flash loans did not create new vulnerabilities, but they made attacking existing ones economically viable for anyone.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Flash loans are neutral technology — used for legitimate arbitrage, liquidations, and collateral swaps daily. But they are also the primary amplification tool for oracle manipulation and governance attacks. Euler Finance lost $197M in a flash-loan-enabled attack. Understanding flash loans is essential for auditing any DeFi protocol.</p>
</div>

<h2>How Flash Loans Work</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Flash Loan Mechanics — Atomic Borrowing</div>
  <div class="example-code"><code><span class="code-comment">// The atomicity guarantee:
// If repayment fails, entire transaction reverts — steps 1-4 never happened
// The lender protocol takes ZERO credit risk

// STEP 1: Borrower calls flashLoan(amount, callbackData)
// STEP 2: Protocol sends amount tokens to borrower's contract
// STEP 3: Protocol calls borrower.onFlashLoan(amount, fee, callbackData)
// STEP 4: Borrower does ANYTHING with the tokens in the callback
// STEP 5: Borrower returns amount + fee to the protocol
// STEP 6: Protocol verifies repayment — if insufficient, REVERT everything

// Flash Loan Sources and Fees:
// Aave V3:    0.09% fee  (flashLoan / flashLoanSimple)
// Uniswap V3: 0.05% fee  (flash)
// Balancer:   0.00% fee  (flashLoan)
// MakerDAO:   0.00% fee  (dai flashMint)</span></code></div>
</div>

<h2>ERC3156: Standard Flash Loan Interface</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; ERC3156 Flash Loan Callback Template</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/interfaces/IERC3156FlashBorrower.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/token/ERC20/IERC20.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">FlashLoanAttacker</span> <span class="code-keyword">is</span> <span class="code-function">IERC3156FlashBorrower</span> {
    <span class="code-keyword">address public immutable</span> lender;
    <span class="code-keyword">address public</span> owner;

    <span class="code-keyword">bytes32 private constant</span> CALLBACK_SUCCESS =
        <span class="code-function">keccak256</span>(<span class="code-string">"ERC3156FlashBorrower.onFlashLoan"</span>);

    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> _lender) {
        lender = _lender;
        owner = msg.sender;
    }

    <span class="code-comment">// Entry point: initiate the flash loan</span>
    <span class="code-keyword">function</span> <span class="code-function">initiateAttack</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        <span class="code-keyword">bytes memory</span> data = <span class="code-function">abi.encode</span>(token, amount);
        <span class="code-function">IERC3156FlashLender</span>(lender).<span class="code-function">flashLoan</span>(<span class="code-keyword">this</span>, token, amount, data);
    }

    <span class="code-comment">// Called by the lender — this contract holds amount tokens here</span>
    <span class="code-keyword">function</span> <span class="code-function">onFlashLoan</span>(
        <span class="code-keyword">address</span> initiator,
        <span class="code-keyword">address</span> token,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">uint256</span> fee,
        <span class="code-keyword">bytes calldata</span> data
    ) <span class="code-keyword">external override returns</span> (<span class="code-keyword">bytes32</span>) {
        <span class="code-keyword">require</span>(msg.sender == lender, <span class="code-string">"Not lender"</span>);
        <span class="code-keyword">require</span>(initiator == address(<span class="code-keyword">this</span>), <span class="code-string">"Not initiator"</span>);

        <span class="code-comment">// ALL ATTACK LOGIC GOES HERE</span>
        <span class="code-comment">// This contract holds amount tokens at this point</span>
        <span class="code-function">_executeAttack</span>(token, amount);

        <span class="code-comment">// Approve repayment: amount + fee must be returned</span>
        <span class="code-function">IERC20</span>(token).<span class="code-function">approve</span>(lender, amount + fee);

        <span class="code-keyword">return</span> CALLBACK_SUCCESS;
    }

    <span class="code-keyword">function</span> <span class="code-function">_executeAttack</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">internal</span> {
        <span class="code-comment">// Attacker-specific exploit logic: manipulate oracle, drain protocol, etc.</span>
    }
}</code></div>
</div>

<h2>Flash Loan Attack Patterns</h2>

<div class="example">
  <div class="example-header">&#x1F3E6; Pattern 1: Governance Token Flash Loan Vote</div>
  <div class="example-code"><code><span class="code-comment">// Vulnerable: governance counts votes at time of execution</span>
<span class="code-comment">// not at time of vote — flash loan borrows enough tokens to pass any proposal</span>

<span class="code-comment">// Attack flow:</span>
<span class="code-comment">// 1. Deploy malicious proposal (e.g., drain treasury to attacker)</span>
<span class="code-comment">// 2. Flash loan 51% of governance tokens from lending market</span>
<span class="code-comment">// 3. Vote YES on malicious proposal with borrowed tokens</span>
<span class="code-comment">// 4. Execute proposal (if no timelock)</span>
<span class="code-comment">// 5. Repay flash loan + fee</span>
<span class="code-comment">// Result: treasury drained, repaid loan, kept profit</span>

<span class="code-comment">// DEFENSE: Snapshot voting power at proposal creation block</span>
<span class="code-comment">// A flash loan is within ONE block — snapshot from PREVIOUS block prevents this</span>
<span class="code-keyword">function</span> <span class="code-function">getVotingPower</span>(<span class="code-keyword">address</span> voter, <span class="code-keyword">uint256</span> snapshotBlock)
    <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// Read voting power at a PAST block — immune to current-block flash loans</span>
    <span class="code-keyword">return</span> governanceToken.<span class="code-function">getPastVotes</span>(voter, snapshotBlock);
}</code></div>
</div>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Pattern 2: Euler Finance Attack — $197M</div>
  <div class="example-code"><code><span class="code-comment">// Simplified explanation of the Euler Finance exploit (March 2023)</span>

<span class="code-comment">// THE BUG: donateToReserves() had no health check after execution</span>
<span class="code-comment">// This allowed intentionally creating an insolvent position</span>

<span class="code-comment">// STEP 1: Flash loan 30M DAI from Aave</span>
<span class="code-comment">// STEP 2: Deposit 20M DAI into Euler — receive eDAI tokens (collateral)</span>
<span class="code-comment">// STEP 3: Borrow 200M eDAI against deposit (Euler allows leverage internally)</span>
<span class="code-comment">// STEP 4: Repay 10M borrowed eDAI (reduces some debt, but still over-leveraged)</span>
<span class="code-comment">// STEP 5: Call donateToReserves(100M eDAI) — KEY BUG: no health check</span>
<span class="code-comment">//   donating collateral makes the position insolvent intentionally</span>
<span class="code-comment">// STEP 6: Second attacker address liquidates the first at a discount</span>
<span class="code-comment">//   Self-liquidation: attacker controls both sides, pockets the liquidation bonus</span>
<span class="code-comment">// STEP 7: Exit position, repay flash loan, keep profit</span>

<span class="code-comment">// ROOT CAUSE: Missing health check after donateToReserves()</span>
<span class="code-comment">// FIX: Require position to be healthy after every operation that modifies it</span>

<span class="code-keyword">function</span> <span class="code-function">donateToReserves</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-function">_decreaseCollateral</span>(msg.sender, amount);
    <span class="code-function">_increaseReserves</span>(amount);
    <span class="code-comment">// ❌ BUG: No health check — position can be insolvent after this</span>

    <span class="code-comment">// ✅ FIX: Add health check</span>
    <span class="code-keyword">require</span>(<span class="code-function">_isHealthy</span>(msg.sender), <span class="code-string">"Position unhealthy after donation"</span>);
}</code></div>
</div>

<h2>Defenses Against Flash Loan Attacks</h2>

<div class="example">
  <div class="example-header">&#x1F512; Defense: Snapshots, TWAP, Lock Periods, and Health Checks</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">FlashLoanResistantProtocol</span> {
    <span class="code-keyword">uint256 public constant</span> MIN_LOCK_BLOCKS = <span class="code-number">1</span>;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> depositBlock;

    <span class="code-comment">// DEFENSE 1: Block same-transaction deposit+borrow</span>
    <span class="code-comment">// Flash loans deposit and borrow in the same block</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        depositBlock[msg.sender] = block.number;
        <span class="code-comment">// ... update balances</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">borrow</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-comment">// ✅ Cannot deposit and borrow in the same block</span>
        <span class="code-keyword">require</span>(
            block.number > depositBlock[msg.sender] + MIN_LOCK_BLOCKS,
            <span class="code-string">"Deposit too recent — flash loan prevention"</span>
        );
        <span class="code-comment">// ... borrow logic</span>
    }

    <span class="code-comment">// DEFENSE 2: TWAP pricing — immune to same-block manipulation</span>
    <span class="code-keyword">function</span> <span class="code-function">getCollateralValue</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">uint256</span> twapPrice = <span class="code-function">_get30MinTWAP</span>();  <span class="code-comment">// Cannot be moved by flash loan</span>
        <span class="code-keyword">return</span> (amount * twapPrice) / <span class="code-number">1e18</span>;
    }

    <span class="code-comment">// DEFENSE 3: Health check AFTER every operation</span>
    <span class="code-keyword">modifier</span> <span class="code-function">checkHealthAfter</span>() {
        _;  <span class="code-comment">// Execute function first</span>
        <span class="code-keyword">require</span>(<span class="code-function">_isPositionHealthy</span>(msg.sender), <span class="code-string">"Position unhealthy"</span>);
    }

    <span class="code-keyword">function</span> <span class="code-function">_get30MinTWAP</span>() <span class="code-keyword">internal view returns</span> (<span class="code-keyword">uint256</span>) { <span class="code-keyword">return</span> <span class="code-number">2000e18</span>; }
    <span class="code-keyword">function</span> <span class="code-function">_isPositionHealthy</span>(<span class="code-keyword">address</span>) <span class="code-keyword">internal view returns</span> (<span class="code-keyword">bool</span>) { <span class="code-keyword">return true</span>; }
    <span class="code-keyword">function</span> <span class="code-function">_decreaseCollateral</span>(<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span>) <span class="code-keyword">internal</span> {}
    <span class="code-keyword">function</span> <span class="code-function">_increaseReserves</span>(<span class="code-keyword">uint256</span>) <span class="code-keyword">internal</span> {}
    <span class="code-keyword">function</span> <span class="code-function">_isHealthy</span>(<span class="code-keyword">address</span>) <span class="code-keyword">internal view returns</span> (<span class="code-keyword">bool</span>) { <span class="code-keyword">return true</span>; }
}</code></div>
</div>

<h2>Foundry Fork Test: Flash Loan Simulation</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Fork Test — Flash Loan Attack on Mainnet Fork</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/token/ERC20/IERC20.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">FlashLoanAttackTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-keyword">address constant</span> AAVE_POOL = <span class="code-string">0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2</span>;
    <span class="code-keyword">address constant</span> USDC = <span class="code-string">0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48</span>;

    <span class="code-function">FlashLoanAttacker</span> <span class="code-keyword">public</span> attacker;
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> victim;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        <span class="code-comment">// Fork mainnet at a specific block for reproducibility</span>
        <span class="code-function">vm.createSelectFork</span>(<span class="code-function">vm.envString</span>(<span class="code-string">"MAINNET_RPC_URL"</span>), <span class="code-number">19500000</span>);

        victim = address(<span class="code-keyword">new</span> <span class="code-function">VulnerableLendingProtocol</span>());
        attacker = <span class="code-keyword">new</span> <span class="code-function">FlashLoanAttacker</span>(AAVE_POOL);

        <span class="code-comment">// Seed victim with 1M USDC (simulates protocol TVL)</span>
        <span class="code-function">deal</span>(USDC, victim, <span class="code-number">1_000_000</span> * <span class="code-number">1e6</span>);
    }

    <span class="code-comment">/// @notice Demonstrates flash loan attack draining vulnerable protocol</span>
    <span class="code-keyword">function</span> <span class="code-function">test_flashLoanAttackDrainsProtocol</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">uint256</span> victimBefore = <span class="code-function">IERC20</span>(USDC).<span class="code-function">balanceOf</span>(victim);

        <span class="code-comment">// Borrow 50M USDC, execute attack callback, repay</span>
        attacker.<span class="code-function">initiateAttack</span>(USDC, <span class="code-number">50_000_000</span> * <span class="code-number">1e6</span>);

        <span class="code-keyword">uint256</span> victimAfter = <span class="code-function">IERC20</span>(USDC).<span class="code-function">balanceOf</span>(victim);
        <span class="code-function">assertLt</span>(victimAfter, victimBefore, <span class="code-string">"Victim should lose funds"</span>);
        <span class="code-function">assertGt</span>(
            <span class="code-function">IERC20</span>(USDC).<span class="code-function">balanceOf</span>(address(attacker)),
            <span class="code-number">0</span>,
            <span class="code-string">"Attacker should gain funds"</span>
        );
    }

    <span class="code-comment">/// @notice Demonstrates that the fixed protocol resists the attack</span>
    <span class="code-keyword">function</span> <span class="code-function">test_fixedProtocol_resistsFlashLoan</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">address</span> fixedVictim = address(<span class="code-keyword">new</span> <span class="code-function">FlashLoanResistantProtocol</span>());
        <span class="code-function">deal</span>(USDC, fixedVictim, <span class="code-number">1_000_000</span> * <span class="code-number">1e6</span>);

        <span class="code-comment">// Attack should revert</span>
        <span class="code-function">vm.expectRevert</span>();
        attacker.<span class="code-function">initiateAttack</span>(USDC, <span class="code-number">50_000_000</span> * <span class="code-number">1e6</span>);

        <span class="code-comment">// Funds intact</span>
        <span class="code-function">assertEq</span>(<span class="code-function">IERC20</span>(USDC).<span class="code-function">balanceOf</span>(fixedVictim), <span class="code-number">1_000_000</span> * <span class="code-number">1e6</span>);
    }
}</code></div>
</div>

<h2>Real-World Flash Loan Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Flash Loan Source</th><th>Attack Type</th></tr>
  </thead>
  <tbody>
    <tr><td>Euler Finance</td><td>2023</td><td>$197M</td><td>Aave</td><td>Unguarded donateToReserves + self-liquidation loop</td></tr>
    <tr><td>bZx Fulcrum</td><td>2020</td><td>$350k</td><td>dYdX</td><td>Flash loan moved Uniswap price, exploited bZx collateral check</td></tr>
    <tr><td>Harvest Finance</td><td>2020</td><td>$34M</td><td>Uniswap</td><td>Flash loan manipulated Curve USDC/USDT price, exploited Harvest valuation</td></tr>
    <tr><td>Pancake Bunny</td><td>2021</td><td>$45M</td><td>PancakeSwap</td><td>Flash loan BNB, pumped BUNNY price, minted BUNNY at stale price, dumped</td></tr>
    <tr><td>Cream Finance</td><td>2021</td><td>$130M</td><td>Aave + MakerDAO</td><td>Recursive flash loans to manipulate crETH2 price oracle</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Flash loans amplify existing vulnerabilities — they do not create new ones.</strong> Every flash loan attack exploits an underlying bug: bad oracle, missing health check, or flawed governance snapshot. Fix the underlying vulnerability, not the flash loan.</li>
  <li><strong>TWAP oracles and historical voting snapshots are flash-loan resistant.</strong> Flash loans operate within one block. Any mechanism looking at past blocks cannot be manipulated by a single-block flash loan.</li>
  <li><strong>Always run health checks after every state-changing operation.</strong> Euler's critical bug was that donateToReserves() allowed creating unhealthy positions with no validation.</li>
  <li><strong>Same-block deposit+borrow patterns enable flash loan attacks.</strong> A minimum one-block delay between deposit and borrow prevents flash-loan-funded collateral attacks.</li>
  <li><strong>Write Foundry fork tests against real mainnet state.</strong> vm.createSelectFork lets you test against real Aave and Uniswap contracts at any block. Use this to simulate realistic attack scenarios.</li>
</ul>

<div class="resources">
  <a href="https://docs.aave.com/developers/guides/flash-loans" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D6;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Aave Flash Loan Developer Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-3156" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DC;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-3156: Flash Loans Standard</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/euler-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Euler Finance $197M Post-Mortem</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Aave v3 Flash Loan Implementation Pattern</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Aave v3 executeOperation Callback</div>
  <div class="example-code"><code><span class="code-comment">// Aave v3 uses a different callback signature than ERC3156</span>
<span class="code-keyword">interface</span> <span class="code-function">IPool</span> {
    <span class="code-keyword">function</span> <span class="code-function">flashLoan</span>(
        <span class="code-keyword">address</span> receiverAddress,
        <span class="code-keyword">address</span>[] calldata assets,
        <span class="code-keyword">uint256</span>[] calldata amounts,
        <span class="code-keyword">uint256</span>[] calldata interestRateModes,
        <span class="code-keyword">address</span> onBehalfOf,
        <span class="code-keyword">bytes</span> calldata params,
        <span class="code-keyword">uint16</span> referralCode
    ) <span class="code-keyword">external</span>;
}

<span class="code-keyword">contract</span> <span class="code-function">AaveFlashLoanReceiver</span> {
    <span class="code-keyword">address constant</span> AAVE_POOL = <span class="code-string">0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2</span>;

    <span class="code-keyword">function</span> <span class="code-function">initiateAttack</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">address</span>[] memory assets = <span class="code-keyword">new</span> <span class="code-keyword">address</span>[](<span class="code-number">1</span>);
        <span class="code-keyword">uint256</span>[] memory amounts = <span class="code-keyword">new</span> <span class="code-keyword">uint256</span>[](<span class="code-number">1</span>);
        <span class="code-keyword">uint256</span>[] memory modes = <span class="code-keyword">new</span> <span class="code-keyword">uint256</span>[](<span class="code-number">1</span>);

        assets[<span class="code-number">0</span>] = token;
        amounts[<span class="code-number">0</span>] = amount;
        modes[<span class="code-number">0</span>] = <span class="code-number">0</span>;  <span class="code-comment">// 0 = no debt (must repay in same tx)</span>

        <span class="code-function">IPool</span>(AAVE_POOL).<span class="code-function">flashLoan</span>(
            address(<span class="code-keyword">this</span>),
            assets, amounts, modes,
            address(<span class="code-keyword">this</span>),
            <span class="code-string">""</span>,  <span class="code-comment">// params — passed to executeOperation</span>
            <span class="code-number">0</span>   <span class="code-comment">// referral code</span>
        );
    }

    <span class="code-comment">// Aave calls this after sending tokens to this contract</span>
    <span class="code-keyword">function</span> <span class="code-function">executeOperation</span>(
        <span class="code-keyword">address</span>[] calldata assets,
        <span class="code-keyword">uint256</span>[] calldata amounts,
        <span class="code-keyword">uint256</span>[] calldata premiums,  <span class="code-comment">// 0.09% fee</span>
        <span class="code-keyword">address</span> initiator,
        <span class="code-keyword">bytes</span> calldata params
    ) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-keyword">require</span>(msg.sender == AAVE_POOL, <span class="code-string">"Not Aave pool"</span>);
        <span class="code-keyword">require</span>(initiator == address(<span class="code-keyword">this</span>), <span class="code-string">"Not initiator"</span>);

        <span class="code-comment">// ← Execute attack logic here ←</span>
        <span class="code-comment">// At this point: this contract holds amounts[0] of assets[0]</span>

        <span class="code-comment">// Approve repayment: amount + fee</span>
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < assets.length; ) {
            <span class="code-keyword">uint256</span> repay = amounts[i] + premiums[i];
            <span class="code-function">IERC20</span>(assets[i]).<span class="code-function">approve</span>(AAVE_POOL, repay);
            <span class="code-keyword">unchecked</span> { ++i; }
        }

        <span class="code-keyword">return true</span>;  <span class="code-comment">// Signal success to Aave</span>
    }
}</code></div>
</div>

<h2>Flash Loan Economic Analysis</h2>

<p>Understanding when flash loan attacks are economically viable helps prioritize which protocol vulnerabilities to fix first. Not all bugs are equally exploitable with flash loans — profitability depends on the value at risk, the flash loan fee, and gas costs.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Attack Type</th><th>Flash Loan Amplification</th><th>Break-Even Threshold</th><th>Real Example</th></tr>
  </thead>
  <tbody>
    <tr><td>Oracle manipulation</td><td>Very high — any price discrepancy exploitable</td><td>Low — any poorly-priced collateral works</td><td>Mango Markets ($115M)</td></tr>
    <tr><td>Governance attack</td><td>High — any exploitable proposal</td><td>Medium — needs brief lack of timelock</td><td>Beanstalk ($182M)</td></tr>
    <tr><td>Reentrancy amplification</td><td>Medium — amplifies existing reentrancy</td><td>High — base reentrancy must exist</td><td>Cream Finance</td></tr>
    <tr><td>Arbitrage</td><td>High — captures price differences</td><td>Very low — just needs price discrepancy</td><td>Legitimate MEV</td></tr>
  </tbody>
</table>

<div class="note info">
  <div class="note-title">&#x1F4D6; Flash Loans Are Not the Root Cause</div>
  <p>Flash loans are often blamed for hacks, but they are merely an amplification tool. The Mango Markets attacker could have done the same attack with $100M of their own capital — the flash loan just made it cheaper and accessible. The root cause is always the underlying vulnerability: the oracle, the governance snapshot, the missing health check. Protocols should not try to detect or prevent flash loans — they should fix the vulnerabilities that flash loans exploit.</p>
</div>

<h2>Uniswap V3 Flash Swaps</h2>

<p>Uniswap V3 implements flash loans as "flash swaps" — you can borrow any token from a pool and repay at the end of the same callback, either with the same token plus a fee (0.05%–1%) or with the other pool token at the current spot price. This makes Uniswap V3 a popular flash loan source alongside Aave, often used by arbitrageurs and attackers alike.</p>

<div class="example">
  <div class="example-header">Uniswap V3 Flash Swap Callback Interface</div>
  <div class="example-code"><code><span class="code-keyword">interface</span> IUniswapV3FlashCallback {
    <span class="code-comment">/// @param fee0 Fee owed for token0 borrowed</span>
    <span class="code-comment">/// @param fee1 Fee owed for token1 borrowed</span>
    <span class="code-comment">/// @param data Arbitrary data passed from flash() call</span>
    <span class="code-keyword">function</span> <span class="code-function">uniswapV3FlashCallback</span>(
        <span class="code-keyword">uint256</span> fee0,
        <span class="code-keyword">uint256</span> fee1,
        bytes calldata data
    ) <span class="code-keyword">external</span>;
}

<span class="code-keyword">contract</span> <span class="code-function">UniswapV3FlashBorrower</span> <span class="code-keyword">is</span> IUniswapV3FlashCallback {
    IUniswapV3Pool <span class="code-keyword">public immutable</span> pool;
    IERC20 <span class="code-keyword">public immutable</span> token0;
    IERC20 <span class="code-keyword">public immutable</span> token1;

    <span class="code-keyword">constructor</span>(address _pool) {
        pool = IUniswapV3Pool(_pool);
        token0 = IERC20(pool.<span class="code-function">token0</span>());
        token1 = IERC20(pool.<span class="code-function">token1</span>());
    }

    <span class="code-keyword">function</span> <span class="code-function">initiateFlash</span>(<span class="code-keyword">uint256</span> amount0, <span class="code-keyword">uint256</span> amount1) <span class="code-keyword">external</span> {
        bytes memory data = abi.<span class="code-function">encode</span>(msg.sender);
        pool.<span class="code-function">flash</span>(address(<span class="code-keyword">this</span>), amount0, amount1, data);
    }

    <span class="code-keyword">function</span> <span class="code-function">uniswapV3FlashCallback</span>(
        <span class="code-keyword">uint256</span> fee0,
        <span class="code-keyword">uint256</span> fee1,
        bytes calldata data
    ) <span class="code-keyword">external</span> <span class="code-keyword">override</span> {
        <span class="code-keyword">require</span>(msg.sender == address(pool), <span class="code-string">"Only pool"</span>);

        <span class="code-comment">// --- Execute arbitrage or legitimate operation here ---</span>

        <span class="code-comment">// Repay: token0 + fee0, token1 + fee1</span>
        <span class="code-keyword">uint256</span> bal0 = token0.<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>));
        <span class="code-keyword">uint256</span> bal1 = token1.<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>));
        <span class="code-keyword">if</span> (bal0 > <span class="code-number">0</span>) token0.<span class="code-function">transfer</span>(address(pool), bal0);
        <span class="code-keyword">if</span> (bal1 > <span class="code-number">0</span>) token1.<span class="code-function">transfer</span>(address(pool), bal1);
    }
}</code></div>
</div>

<h2>Collateral Swap — A Legitimate Flash Loan Use Case</h2>

<p>Not all flash loan use cases are malicious. One common legitimate pattern is "collateral swapping" — atomically changing your collateral type in a lending protocol without closing your position. This requires a flash loan to temporarily cover the withdrawal.</p>

<div class="example">
  <div class="example-header">Legitimate Collateral Swap Flow</div>
  <div class="example-code"><code><span class="code-comment">// Scenario: You have 10 ETH collateral in Aave backing 5,000 USDC debt.
// You want to swap to wBTC collateral without closing the position.
//
// Step 1: Flash borrow 5,000 USDC from Aave (to repay existing debt)
// Step 2: Repay your 5,000 USDC Aave debt → ETH collateral is now free
// Step 3: Withdraw your 10 ETH collateral
// Step 4: Swap 10 ETH → wBTC on DEX
// Step 5: Deposit wBTC as new collateral in Aave
// Step 6: Borrow 5,000 USDC again (backed by wBTC)
// Step 7: Repay the flash loan 5,000 USDC + fee
// Result: Your debt stays the same, but collateral is now wBTC</span>

<span class="code-keyword">function</span> <span class="code-function">executeOperation</span>(
    address[] calldata assets,
    <span class="code-keyword">uint256</span>[] calldata amounts,
    <span class="code-keyword">uint256</span>[] calldata premiums,
    address initiator,
    bytes calldata params
) <span class="code-keyword">external</span> <span class="code-keyword">returns</span> (bool) {
    <span class="code-comment">// Decode: which collateral to exit, which to enter, swap parameters</span>
    (
        address exitCollateral,
        address enterCollateral,
        bytes memory swapData
    ) = abi.<span class="code-function">decode</span>(params, (address, address, bytes));

    <span class="code-comment">// Repay existing debt using flash-borrowed USDC</span>
    ILendingPool(AAVE).<span class="code-function">repay</span>(assets[<span class="code-number">0</span>], amounts[<span class="code-number">0</span>], <span class="code-number">2</span>, initiator);

    <span class="code-comment">// Withdraw freed collateral</span>
    ILendingPool(AAVE).<span class="code-function">withdraw</span>(exitCollateral, type(<span class="code-keyword">uint256</span>).max, address(<span class="code-keyword">this</span>));

    <span class="code-comment">// Swap to new collateral (ETH → wBTC)</span>
    <span class="code-function">_swapOnDEX</span>(exitCollateral, enterCollateral, swapData);

    <span class="code-comment">// Deposit new collateral and re-borrow to repay flash loan</span>
    IERC20(enterCollateral).<span class="code-function">approve</span>(AAVE, type(<span class="code-keyword">uint256</span>).max);
    ILendingPool(AAVE).<span class="code-function">deposit</span>(enterCollateral, IERC20(enterCollateral).<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>)), initiator, <span class="code-number">0</span>);
    ILendingPool(AAVE).<span class="code-function">borrow</span>(assets[<span class="code-number">0</span>], amounts[<span class="code-number">0</span>] + premiums[<span class="code-number">0</span>], <span class="code-number">2</span>, <span class="code-number">0</span>, initiator);

    <span class="code-comment">// Approve Aave to pull repayment</span>
    IERC20(assets[<span class="code-number">0</span>]).<span class="code-function">approve</span>(AAVE, amounts[<span class="code-number">0</span>] + premiums[<span class="code-number">0</span>]);
    <span class="code-keyword">return</span> true;
}</code></div>
</div>

<h2>Flash Loan Attack Detection Checklist</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Check</th><th>What to Look For</th><th>Detection Method</th></tr>
  </thead>
  <tbody>
    <tr><td>Oracle reads</td><td>Spot price read before and after large swap in same tx</td><td>Trace analysis, Tenderly simulation</td></tr>
    <tr><td>Balance snapshots</td><td>Protocol checks <code>balanceOf()</code> rather than internal accounting</td><td>Static analysis, Slither detector</td></tr>
    <tr><td>Governance voting</td><td>Snapshot taken at current block, not historical</td><td>Compound-style <code>getPriorVotes()</code> review</td></tr>
    <tr><td>Same-block borrows</td><td>Token borrowed and returned in same block without fee</td><td>On-chain event monitoring</td></tr>
    <tr><td>Large single-tx flows</td><td>Millions of dollars moved atomically through multiple protocols</td><td>MEV bots, Flashbots transparency</td></tr>
    <tr><td>Reentrancy vectors</td><td>Callback interfaces (executeOperation, onFlashLoan) that call back into protocol</td><td>Call graph analysis, reentrancy guards</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Flash loans provide uncollateralized capital for a single transaction — any vulnerability exploitable with enough capital is potentially exploitable with a flash loan.</li>
  <li>The root cause is never the flash loan itself — it is always the underlying vulnerability (oracle, governance snapshot, missing health check).</li>
  <li>Protocols should never rely on <code>balanceOf()</code> for price discovery — always use internal accounting or time-weighted oracles.</li>
  <li>Governance snapshots must use historical block numbers (<code>getPriorVotes()</code>) to prevent flash-loan voting power manipulation.</li>
  <li>The Euler Finance exploit ($197M) was returned after negotiation — most flash loan exploits are not so fortunate.</li>
  <li>Flash loans have legitimate uses: arbitrage, collateral swapping, liquidations, self-liquidation — recognize the pattern without assuming malice.</li>
</ul>

<div class="resources">
  <a href="https://docs.aave.com/developers/guides/flash-loans" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4D8;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Aave Flash Loans Developer Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-3156" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-3156 — Flash Loan Standard</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/euler-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Post-Mortem</div><div class="resource-title">Euler Finance Rekt — Flash Loan Attack $197M</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
