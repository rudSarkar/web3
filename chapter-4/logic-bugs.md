---
layout: lesson
title: "Logic & Business Logic Bugs"
lesson_id: "l4-12"
lesson_slug: "logic-bugs"
chapter_id: 4
lesson_order: 12
level: advanced
time: "50 min"
---

<p>Logic bugs are the hardest category of smart contract vulnerabilities to find. Unlike reentrancy or overflow — where a detector can mechanically flag suspicious patterns — logic bugs require understanding what the protocol is supposed to do and verifying that the code does exactly that. The code compiles, deploys, and runs without errors. It just does the wrong thing. These bugs consistently cause the largest financial losses because no static analysis tool catches them, and they often survive multiple audits.</p>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical</div>
  <p>Logic bugs are responsible for the largest DeFi losses that weren't immediately attributable to known vulnerability classes. Compound's governance bug distributed $80M in unexpected COMP rewards. Yearn's yDAI accounting error lost millions. These bugs are invisible to automated tools — finding them requires deep protocol understanding.</p>
</div>

<h2>What Logic Bugs Look Like</h2>

<p>Logic bugs manifest as: the contract does what it was written to do, but what it was written to do is wrong. The code faithfully executes an incorrect specification. There are five main subcategories: incorrect accounting, state machine errors, rounding direction errors, missing invariant checks, and incompatible token handling.</p>

<h2>Type 1: Incorrect Accounting</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Incorrect Accounting — Fee Not Deducted from Protocol Balance</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">contract</span> <span class="code-function">BrokenFeeAccounting</span> {
    <span class="code-keyword">uint256 public</span> totalDeposits;
    <span class="code-keyword">uint256 public</span> protocolFees;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> userDeposits;

    <span class="code-keyword">uint256 public constant</span> FEE_RATE = <span class="code-number">100</span>;  <span class="code-comment">// 1% (basis points)</span>

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">uint256</span> fee = msg.value / FEE_RATE;
        <span class="code-keyword">uint256</span> netDeposit = msg.value - fee;

        <span class="code-comment">// ❌ BUG: totalDeposits tracks msg.value (GROSS) not netDeposit</span>
        <span class="code-comment">// But only netDeposit is credited to user</span>
        <span class="code-comment">// Protocol: total tracked = 100 ETH, actual user claims = 99 ETH</span>
        <span class="code-comment">// After 100 users: tracked = 10000 ETH, fees collected = 100 ETH</span>
        <span class="code-comment">// Users can withdraw 9900 ETH but totalDeposits says 10000 ETH</span>
        <span class="code-comment">// Any report/invariant using totalDeposits is wrong</span>
        totalDeposits += msg.value;         <span class="code-comment">// ❌ Should be += netDeposit</span>
        protocolFees += fee;
        userDeposits[msg.sender] += netDeposit;
    }

    <span class="code-comment">// ✅ FIXED: Track net deposits consistently</span>
    <span class="code-keyword">function</span> <span class="code-function">depositFixed</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">uint256</span> fee = msg.value / FEE_RATE;
        <span class="code-keyword">uint256</span> netDeposit = msg.value - fee;

        totalDeposits += netDeposit;        <span class="code-comment">// ✅ Tracks net, not gross</span>
        protocolFees += fee;
        userDeposits[msg.sender] += netDeposit;
    }

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(userDeposits[msg.sender] >= amount, <span class="code-string">"Insufficient balance"</span>);
        userDeposits[msg.sender] -= amount;
        totalDeposits -= amount;

        (bool ok,) = msg.sender.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}</code></div>
</div>

<h2>Type 2: State Machine Bugs</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; State Machine — Invalid Transitions</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">BrokenAuction</span> {
    <span class="code-keyword">enum</span> <span class="code-function">State</span> { Open, Closed, Settled }
    <span class="code-function">State</span> <span class="code-keyword">public</span> state;
    <span class="code-keyword">uint256 public</span> endTime;
    <span class="code-keyword">address public</span> highestBidder;
    <span class="code-keyword">uint256 public</span> highestBid;

    <span class="code-keyword">function</span> <span class="code-function">bid</span>() <span class="code-keyword">external payable</span> {
        <span class="code-comment">// ❌ Bug 1: Does not check state is Open</span>
        <span class="code-comment">// Users can bid on a Closed or Settled auction</span>
        <span class="code-keyword">require</span>(msg.value > highestBid, <span class="code-string">"Bid too low"</span>);
        highestBidder = msg.sender;
        highestBid = msg.value;
    }

    <span class="code-keyword">function</span> <span class="code-function">close</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// ❌ Bug 2: Can be called before endTime</span>
        <span class="code-comment">// No check that auction period has elapsed</span>
        state = <span class="code-function">State</span>.Closed;
    }

    <span class="code-keyword">function</span> <span class="code-function">settle</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// ❌ Bug 3: Can settle before closing</span>
        <span class="code-comment">// State machine allows Open → Settled (skips Closed)</span>
        <span class="code-keyword">require</span>(state != <span class="code-function">State</span>.Settled, <span class="code-string">"Already settled"</span>);
        state = <span class="code-function">State</span>.Settled;
        (bool ok,) = highestBidder.<span class="code-function">call</span>{value: address(<span class="code-keyword">this</span>).balance}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }

    <span class="code-comment">// ✅ Fixed state machine — enforces correct transitions</span>
    <span class="code-keyword">function</span> <span class="code-function">bidFixed</span>() <span class="code-keyword">external payable</span> {
        <span class="code-keyword">require</span>(state == <span class="code-function">State</span>.Open, <span class="code-string">"Auction not open"</span>);
        <span class="code-keyword">require</span>(block.timestamp < endTime, <span class="code-string">"Auction ended"</span>);
        <span class="code-keyword">require</span>(msg.value > highestBid, <span class="code-string">"Bid too low"</span>);
        highestBidder = msg.sender;
        highestBid = msg.value;
    }

    <span class="code-keyword">function</span> <span class="code-function">closeFixed</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(state == <span class="code-function">State</span>.Open, <span class="code-string">"Not open"</span>);
        <span class="code-keyword">require</span>(block.timestamp >= endTime, <span class="code-string">"Not ended yet"</span>);
        state = <span class="code-function">State</span>.Closed;
    }

    <span class="code-keyword">function</span> <span class="code-function">settleFixed</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(state == <span class="code-function">State</span>.Closed, <span class="code-string">"Must be closed first"</span>);
        state = <span class="code-function">State</span>.Settled;
        (bool ok,) = highestBidder.<span class="code-function">call</span>{value: address(<span class="code-keyword">this</span>).balance}(<span class="code-string">""</span>);
        <span class="code-keyword">require</span>(ok);
    }
}</code></div>
</div>

<h2>Type 3: Rounding Direction Errors</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Wrong Rounding Direction — Systematic Insolvency</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">LendingPool</span> {
    <span class="code-keyword">uint256 public</span> totalAssets;
    <span class="code-keyword">uint256 public</span> totalShares;

    <span class="code-comment">// Converting assets to shares (deposit)</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> assets) <span class="code-keyword">external returns</span> (<span class="code-keyword">uint256</span> shares) {
        <span class="code-comment">// ❌ Rounds UP when minting shares to depositor</span>
        <span class="code-comment">// Each depositor gets slightly more shares than they deserve</span>
        <span class="code-comment">// Over time: totalShares inflates faster than totalAssets</span>
        <span class="code-comment">// Each share is worth less than it should be → insolvency risk</span>
        shares = (assets * totalShares + totalAssets - <span class="code-number">1</span>) / totalAssets;  <span class="code-comment">// ❌ Round UP</span>
        totalShares += shares;
        totalAssets += assets;
    }

    <span class="code-comment">// ✅ CORRECT: Round DOWN when minting shares (favors protocol)</span>
    <span class="code-keyword">function</span> <span class="code-function">depositFixed</span>(<span class="code-keyword">uint256</span> assets) <span class="code-keyword">external returns</span> (<span class="code-keyword">uint256</span> shares) {
        shares = (assets * totalShares) / totalAssets;  <span class="code-comment">// ✅ Round DOWN</span>
        totalShares += shares;
        totalAssets += assets;
    }

    <span class="code-comment">// Rounding direction rules for lending protocols:</span>
    <span class="code-comment">// Deposit (mint shares):    Round DOWN → depositor gets fewer shares → safer</span>
    <span class="code-comment">// Withdraw (burn shares):   Round UP → user burns more shares → safer</span>
    <span class="code-comment">// Borrow (debt tracking):   Round UP → user owes slightly more → safer</span>
    <span class="code-comment">// Collateral value:         Round DOWN → collateral worth less → safer</span>
}</code></div>
</div>

<h2>Type 4: ERC4626 Share Price Manipulation (Inflation Attack)</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; ERC4626 Inflation Attack — First Depositor Manipulation</div>
  <div class="example-code"><code><span class="code-comment">// The classic ERC4626 share price inflation attack:</span>

<span class="code-comment">// SETUP: New vault deployed, totalShares = 0, totalAssets = 0</span>

<span class="code-comment">// STEP 1: Attacker deposits 1 wei</span>
<span class="code-comment">// shares minted = 1 wei (1:1 ratio when vault is empty)</span>
<span class="code-comment">// Vault: totalShares = 1, totalAssets = 1</span>

<span class="code-comment">// STEP 2: Attacker DIRECTLY transfers 1000 ETH to vault (not via deposit)</span>
<span class="code-comment">// This inflates totalAssets WITHOUT minting shares</span>
<span class="code-comment">// Vault: totalShares = 1, totalAssets = 1000 ETH + 1 wei</span>
<span class="code-comment">// Share price: 1000 ETH per share!</span>

<span class="code-comment">// STEP 3: Victim deposits 1999 ETH</span>
<span class="code-comment">// shares = 1999 ETH * 1 / (1000 ETH + 1 wei) = 1 (integer division!)</span>
<span class="code-comment">// Victim gets 1 share, attacker has 1 share</span>
<span class="code-comment">// Each share is now worth (1999 + 1000 ETH) / 2 = 1499.5 ETH</span>

<span class="code-comment">// STEP 4: Attacker redeems their 1 share for 1499.5 ETH</span>
<span class="code-comment">// Attacker spent: 1 wei deposit + 1000 ETH donation = 1000 ETH</span>
<span class="code-comment">// Attacker received: 1499.5 ETH → profit of ~499.5 ETH</span>
<span class="code-comment">// Victim deposited 1999 ETH and gets back 1499.5 ETH → lost 499.5 ETH</span>

<span class="code-comment">// ✅ FIX 1: Virtual shares (OpenZeppelin ERC4626 uses this)</span>
<span class="code-comment">// Initialize with virtual offset: totalShares = 1, totalAssets = 1</span>
<span class="code-comment">// Makes manipulation cost-prohibitive without affecting real users</span>

<span class="code-comment">// ✅ FIX 2: Minimum deposit amount — prevents 1-wei initial deposits</span>
<span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> assets) <span class="code-keyword">external returns</span> (<span class="code-keyword">uint256</span> shares) {
    <span class="code-keyword">require</span>(assets >= <span class="code-number">1000</span>, <span class="code-string">"Minimum deposit required"</span>);
    <span class="code-comment">// ...</span>
}</code></div>
</div>

<h2>Type 5: Fee-on-Transfer Token Incompatibility</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Fee-on-Transfer Token Bug</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">FoTTokenVulnerable</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> depositedAmount;
    <span class="code-function">IERC20</span> <span class="code-keyword">public</span> token;

    <span class="code-comment">// ❌ Assumes amount received == amount specified</span>
    <span class="code-comment">// Fee-on-transfer tokens deduct a fee during transfer</span>
    <span class="code-comment">// Example: SAFEMOON has a 10% transfer tax</span>
    <span class="code-comment">// User deposits 100 SAFEMOON → protocol receives 90 SAFEMOON</span>
    <span class="code-comment">// But depositedAmount[user] = 100 → user can withdraw 100 → protocol is insolvent</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        token.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), amount);
        depositedAmount[msg.sender] += amount;  <span class="code-comment">// ❌ Records gross, not net</span>
    }

    <span class="code-comment">// ✅ FIXED: Measure actual received amount using balance change</span>
    <span class="code-keyword">function</span> <span class="code-function">depositFixed</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> balanceBefore = token.<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>));
        token.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), amount);
        <span class="code-keyword">uint256</span> balanceAfter = token.<span class="code-function">balanceOf</span>(address(<span class="code-keyword">this</span>));

        <span class="code-comment">// ✅ Only credit what was actually received</span>
        <span class="code-keyword">uint256</span> actualReceived = balanceAfter - balanceBefore;
        depositedAmount[msg.sender] += actualReceived;
    }
}</code></div>
</div>

<h2>Type 6: Rebasing Token Issues</h2>

<div class="example">
  <div class="example-header">&#x26A0;&#xFE0F; Rebasing Token — Balance Changes Without Transfers</div>
  <div class="example-code"><code><span class="code-comment">// Rebasing tokens (stETH, AMPL) change all holder balances automatically</span>
<span class="code-comment">// based on an external factor (staking rewards, target price)</span>
<span class="code-comment">// Protocol cannot track these balance changes if it only stores deposit amounts</span>

<span class="code-keyword">contract</span> <span class="code-function">RebasingTokenVulnerable</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> deposited;  <span class="code-comment">// Tracks at deposit time</span>

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        stETH.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), amount);
        deposited[msg.sender] = amount;  <span class="code-comment">// ❌ Stale after rebase</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> amount = deposited[msg.sender];
        <span class="code-comment">// After a positive rebase: contract holds MORE than sum of deposits</span>
        <span class="code-comment">// First withdrawers get exact amount; last withdrawers get less (or nothing)</span>
        stETH.<span class="code-function">transfer</span>(msg.sender, amount);
    }

    <span class="code-comment">// ✅ FIX: Track shares in the rebasing token, not absolute amounts</span>
    <span class="code-comment">// stETH uses shares — convert to shares on deposit, back to tokens on withdraw</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> => <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> shares;

    <span class="code-keyword">function</span> <span class="code-function">depositFixed</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> sharesReceived = stETH.<span class="code-function">getSharesByPooledEth</span>(amount);
        stETH.<span class="code-function">transferFrom</span>(msg.sender, address(<span class="code-keyword">this</span>), amount);
        shares[msg.sender] += sharesReceived;  <span class="code-comment">// ✅ Track shares — immune to rebase</span>
    }
    
    <span class="code-function">IStETH</span> stETH = <span class="code-function">IStETH</span>(address(<span class="code-number">0</span>));
}</code></div>
</div>

<h2>How to Find Logic Bugs: Invariant Testing</h2>

<div class="example">
  <div class="example-header">&#x1F9EA; Foundry Invariant Test — Properties That Must Always Hold</div>
  <div class="example-code"><code><span class="code-comment">// SPDX-License-Identifier: MIT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8</span>.<span class="code-number">20</span>;

<span class="code-keyword">import</span> <span class="code-string">"forge-std/Test.sol"</span>;
<span class="code-keyword">import</span> <span class="code-string">"./LendingPool.sol"</span>;

<span class="code-comment">// Handler contract: provides inputs to the fuzzer</span>
<span class="code-keyword">contract</span> <span class="code-function">LendingPoolHandler</span> {
    <span class="code-function">LendingPool</span> <span class="code-keyword">public</span> pool;
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> actors;

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> actorIndex, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">address</span> actor = actors[actorIndex % actors.length];
        amount = <span class="code-function">bound</span>(amount, <span class="code-number">1</span>, <span class="code-number">1000</span> ether);
        <span class="code-function">vm.prank</span>(actor);
        pool.<span class="code-function">deposit</span>{value: amount}();
    }

    <span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">uint256</span> actorIndex, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">address</span> actor = actors[actorIndex % actors.length];
        amount = <span class="code-function">bound</span>(amount, <span class="code-number">1</span>, pool.userDeposits(actor));
        <span class="code-function">vm.prank</span>(actor);
        pool.<span class="code-function">withdraw</span>(amount);
    }
}

<span class="code-keyword">contract</span> <span class="code-function">LendingPoolInvariantTest</span> <span class="code-keyword">is</span> <span class="code-function">Test</span> {
    <span class="code-function">LendingPool</span> <span class="code-keyword">public</span> pool;
    <span class="code-function">LendingPoolHandler</span> <span class="code-keyword">public</span> handler;

    <span class="code-keyword">function</span> <span class="code-function">setUp</span>() <span class="code-keyword">public</span> {
        pool = <span class="code-keyword">new</span> <span class="code-function">LendingPool</span>();
        handler = <span class="code-keyword">new</span> <span class="code-function">LendingPoolHandler</span>(pool);
        <span class="code-function">targetContract</span>(address(handler));
    }

    <span class="code-comment">/// @notice Invariant 1: Sum of user deposits must equal total tracked deposits</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_userDepositsSumEqualsTotal</span>() <span class="code-keyword">public</span> {
        <span class="code-keyword">uint256</span> sumOfDeposits = <span class="code-number">0</span>;
        <span class="code-keyword">address</span>[] memory actors = handler.<span class="code-function">getActors</span>();
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i < actors.length; ) {
            sumOfDeposits += pool.<span class="code-function">userDeposits</span>(actors[i]);
            <span class="code-keyword">unchecked</span> { ++i; }
        }
        <span class="code-function">assertEq</span>(sumOfDeposits, pool.totalDeposits(), <span class="code-string">"Deposit sum mismatch"</span>);
    }

    <span class="code-comment">/// @notice Invariant 2: Total deposits must not exceed actual ETH balance</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_totalDepositsCoveredByBalance</span>() <span class="code-keyword">public</span> {
        <span class="code-function">assertLe</span>(
            pool.totalDeposits(),
            address(pool).balance,
            <span class="code-string">"Protocol insolvent: tracking more than it holds"</span>
        );
    }

    <span class="code-comment">/// @notice Invariant 3: Protocol fees should be non-negative</span>
    <span class="code-keyword">function</span> <span class="code-function">invariant_feesNonNegative</span>() <span class="code-keyword">public</span> {
        <span class="code-function">assertGe</span>(pool.protocolFees(), <span class="code-number">0</span>, <span class="code-string">"Negative fees impossible"</span>);
    }
}</code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip</div>
  <p>The most effective way to find logic bugs is to write down all invariants before you read the code — properties that must be true for the protocol to be solvent and correct. Then check whether the code enforces each one. Invariants for a lending protocol: totalDebt never exceeds totalAssets, no user's withdrawable balance exceeds their deposit, fee accounting is exact. If the code doesn't enforce these, you have a bug.</p>
</div>

<h2>How to Audit Logic Bugs: A Process</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Logic Bug Audit Checklist</div>
  <div class="example-code"><code><span class="code-comment">// STEP 1: Read the protocol documentation and whitepaper FIRST</span>
<span class="code-comment">// Understand the intended behavior before reading the code</span>
<span class="code-comment">// Any deviation between spec and code is a candidate logic bug</span>

<span class="code-comment">// STEP 2: List all state variables and their intended invariants</span>
<span class="code-comment">// totalDebt: the total amount currently borrowed across all users</span>
<span class="code-comment">// totalAssets: the total value locked in the protocol</span>
<span class="code-comment">// Invariant: totalDebt &lt;= totalAssets at all times (solvency)</span>

<span class="code-comment">// STEP 3: Trace every path that changes critical state variables</span>
<span class="code-comment">// For each variable: when does it increase? When does it decrease?</span>
<span class="code-comment">// Are the increases and decreases symmetric?</span>
<span class="code-comment">// Is there any path that changes one without the other?</span>

<span class="code-comment">// STEP 4: Look for rounding asymmetries</span>
<span class="code-comment">// When you deposit: does rounding favor user or protocol?</span>
<span class="code-comment">// When you withdraw: does rounding favor user or protocol?</span>
<span class="code-comment">// If BOTH favor the user: protocol gradually becomes insolvent</span>

<span class="code-comment">// STEP 5: Identify special tokens that might break assumptions</span>
<span class="code-comment">// Fee-on-transfer: SAFEMOON, PAXG (older version)</span>
<span class="code-comment">// Rebasing: stETH, AMPL, OHM</span>
<span class="code-comment">// Non-standard decimals: USDC (6), WBTC (8) vs typical 18</span>
<span class="code-comment">// Tokens that can pause transfers: many centralized stablecoins</span>

<span class="code-comment">// STEP 6: Write invariant tests and let the fuzzer find violations</span>
<span class="code-comment">// forge test --match-contract InvariantTest</span>
<span class="code-comment">// Let it run for thousands of sequences and check invariants hold</span></code></div>
</div>

<h2>Real-World Logic Bug Exploits</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol</th><th>Year</th><th>Loss</th><th>Bug Type</th><th>Root Cause</th></tr>
  </thead>
  <tbody>
    <tr><td>Compound COMP</td><td>2021</td><td>$80M</td><td>Incorrect accounting</td><td>COMP distribution formula had a bug; users received far more than intended</td></tr>
    <tr><td>Yearn yDAI</td><td>2021</td><td>$11M</td><td>State machine</td><td>Accounting error in harvest() allowed users to withdraw more than deposited</td></tr>
    <tr><td>CREAM Finance</td><td>2021</td><td>$18.8M</td><td>Reentrancy + accounting</td><td>ERC77 callback allowed account balances to be read while mid-transfer</td></tr>
    <tr><td>Rari Capital</td><td>2022</td><td>$80M</td><td>Logic</td><td>Reentrancy bug in Fuse pool withdraw allowed more than deposited</td></tr>
    <tr><td>Nomad Bridge</td><td>2022</td><td>$190M</td><td>Logic</td><td>Initialization set trusted root to 0x00; any message with 0 as previous root was auto-approved</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li><strong>Logic bugs require understanding protocol intent.</strong> No tool flags them automatically. You must read the specification, understand the invariants, and verify the code maintains them in every possible execution path.</li>
  <li><strong>Write invariant tests before auditing code.</strong> List every property that must hold for the protocol to be correct and solvent. These become Foundry invariant tests that the fuzzer can break automatically.</li>
  <li><strong>Rounding direction matters profoundly in DeFi.</strong> Every division must round in the direction that protects the protocol, not the user. Consistent wrong rounding causes gradual insolvency that may not be detected until the protocol is drained.</li>
  <li><strong>Assume all tokens behave non-standardly unless proven otherwise.</strong> Fee-on-transfer and rebasing tokens break the most common DeFi accounting assumptions. Always measure actual balances received, not amounts specified.</li>
  <li><strong>State machines must have explicit transition checks on every function.</strong> Validate that the current state is correct before allowing any state transition. A function that can be called in the wrong state is a logic bug.</li>
  <li><strong>The ERC4626 inflation attack affects any vault with unbounded first deposit.</strong> Use virtual shares or minimum deposit requirements to prevent the first depositor from manipulating the share price.</li>
</ul>

<div class="resources">
  <a href="https://book.getfoundry.sh/forge/invariant-testing" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Documentation</div><div class="resource-title">Foundry: Invariant Testing Guide</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://eips.ethereum.org/EIPS/eip-4626" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DC;</div>
    <div class="resource-content"><div class="resource-type">EIP</div><div class="resource-title">EIP-4626: Tokenized Vault Standard</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://dacian.me/the-dangers-of-token-integration-vulnerabilities" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Dacian: Token Integration Vulnerabilities</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Database</div><div class="resource-title">Rekt.news — DeFi Exploit Post-Mortems</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>

<h2>Business Logic Assumptions That Break at Scale</h2>

<p>Logic bugs often emerge not from incorrect code but from correct code that fails under conditions the developer never tested. Assumptions that hold in unit tests with small numbers silently break with real user volumes, large amounts, or adversarial inputs.</p>

<div class="example">
  <div class="example-header">Percentage Calculation That Breaks Near Zero</div>
  <div class="example-code"><code><span class="code-comment">// ❌ VULNERABLE: Percentage fee rounds to zero for small amounts</span>
<span class="code-keyword">contract</span> <span class="code-function">FeeVault</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> FEE_BPS = <span class="code-number">30</span>; <span class="code-comment">// 0.3%</span>

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> fee = (amount * FEE_BPS) / <span class="code-number">10000</span>;
        <span class="code-comment">// BUG: If amount < 334, fee = 0 due to integer division
        // Attacker deposits 333 wei 1000 times → zero fee each time</span>
        _collectFee(fee);
        _credit(msg.sender, amount - fee);
    }
}

<span class="code-comment">// ✅ FIXED: Enforce minimum fee or minimum deposit amount</span>
<span class="code-keyword">contract</span> <span class="code-function">FeeVaultFixed</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> FEE_BPS = <span class="code-number">30</span>;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MIN_FEE = <span class="code-number">1</span>;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MIN_DEPOSIT = <span class="code-number">1000</span>;

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(amount >= MIN_DEPOSIT, <span class="code-string">"Deposit too small"</span>);
        <span class="code-keyword">uint256</span> fee = (amount * FEE_BPS) / <span class="code-number">10000</span>;
        fee = fee < MIN_FEE ? MIN_FEE : fee; <span class="code-comment">// ✅ Enforce minimum</span>
        <span class="code-keyword">require</span>(amount > fee, <span class="code-string">"Fee exceeds amount"</span>);
        _collectFee(fee);
        _credit(msg.sender, amount - fee);
    }
}</code></div>
</div>

<h2>Off-by-One Errors in Time Windows</h2>

<p>Time-based logic is particularly prone to off-by-one boundary errors. Whether the boundary condition is inclusive or exclusive matters enormously for security properties like vesting cliff periods, voting deadlines, and cooldown timers.</p>

<div class="example">
  <div class="example-header">Vesting Cliff Off-by-One Vulnerability</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VestingContract</span> {
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> vestStart;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> CLIFF = <span class="code-number">365</span> days;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> DURATION = <span class="code-number">1460</span> days; <span class="code-comment">// 4 years</span>

    <span class="code-comment">// ❌ VULNERABLE: Uses > instead of >= for cliff check
    // At exactly vestStart + CLIFF, the cliff check fails</span>
    <span class="code-keyword">function</span> <span class="code-function">vestedAmount</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">if</span> (block.timestamp > vestStart + CLIFF) { <span class="code-comment">// BUG: should be >=</span>
            <span class="code-keyword">uint256</span> elapsed = block.timestamp - vestStart;
            <span class="code-keyword">return</span> (totalAllocation * elapsed) / DURATION;
        }
        <span class="code-keyword">return</span> <span class="code-number">0</span>;
    }

    <span class="code-comment">// ✅ FIXED: Inclusive boundary — at exactly cliff time, cliff is passed</span>
    <span class="code-keyword">function</span> <span class="code-function">vestedAmountFixed</span>() <span class="code-keyword">public</span> <span class="code-keyword">view</span> <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">if</span> (block.timestamp >= vestStart + CLIFF) { <span class="code-comment">// ✅ Inclusive</span>
            <span class="code-keyword">uint256</span> elapsed = block.timestamp - vestStart;
            <span class="code-keyword">uint256</span> capped = elapsed > DURATION ? DURATION : elapsed;
            <span class="code-keyword">return</span> (totalAllocation * capped) / DURATION;
        }
        <span class="code-keyword">return</span> <span class="code-number">0</span>;
    }
}</code></div>
</div>

<h2>Logic Bug Detection Strategies</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Bug Type</th><th>Detection Technique</th><th>Tool</th></tr>
  </thead>
  <tbody>
    <tr><td>Accounting errors</td><td>Invariant: totalDebt == sum(userDebts)</td><td>Foundry invariant tests</td></tr>
    <tr><td>Rounding direction</td><td>Fuzz test: deposit then withdraw → never profit</td><td>Foundry fuzz tests</td></tr>
    <tr><td>State machine bugs</td><td>Enumerate all state transitions, check invalid ones revert</td><td>Formal verification (Certora)</td></tr>
    <tr><td>Fee-on-transfer tokens</td><td>Use weird-erc20 test tokens in integration tests</td><td>Foundry fork tests</td></tr>
    <tr><td>Off-by-one in time</td><td>Test at exactly the boundary timestamp with vm.warp</td><td>Foundry vm.warp</td></tr>
    <tr><td>ERC4626 inflation</td><td>Invariant: first depositor cannot profit at others' expense</td><td>Foundry invariant tests</td></tr>
    <tr><td>Share/balance divergence</td><td>Track expected vs actual amounts for all actions</td><td>Echidna property tests</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>
<ul>
  <li>Logic bugs are the hardest vulnerability class to detect with automated tools — they require understanding of intended behavior, not just code correctness.</li>
  <li>Accounting invariants (total assets equal sum of individual claims) should be tested continuously with Foundry's invariant test framework.</li>
  <li>Rounding direction is a security property: round in favor of the protocol (up for debts, down for withdrawals) to prevent accumulation of extractable value.</li>
  <li>The ERC4626 share price inflation attack is mitigated by virtual shares (e.g., OpenZeppelin's default 1000 virtual shares) — always use standard implementations.</li>
  <li>Fee-on-transfer tokens, rebasing tokens, and tokens with blacklists are integration hazards — explicitly document which token types your protocol supports.</li>
  <li>State machines should be formally specified before implementation — every transition should be deliberate, and transitions not in the spec should be impossible.</li>
</ul>

<div class="resources">
  <a href="https://github.com/crytic/properties" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Repository</div><div class="resource-title">Crytic Properties — ERC20/ERC4626 Invariant Library</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://twitter.com/transmissions11/status/1505314417544413184" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">t11s — ERC4626 Share Inflation Attack Explained</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://dacian.me/defi-slippage-attacks" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4C4;</div>
    <div class="resource-content"><div class="resource-type">Article</div><div class="resource-title">Dacian — DeFi Slippage and Logic Attacks</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
