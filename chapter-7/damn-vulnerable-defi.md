---
layout: lesson
title: "Damn Vulnerable DeFi — Real DeFi Exploits"
lesson_id: "l7-2"
lesson_slug: "damn-vulnerable-defi"
chapter_id: 7
lesson_order: 2
level: advanced
time: "ongoing"
---

<p>After Ethernaut, <strong>Damn Vulnerable DeFi (DVDF)</strong> is where your training becomes serious. Created by tinchoabbate (The Red Guild), every challenge replicates a real DeFi vulnerability class that has caused actual losses. Where Ethernaut teaches individual opcodes and simple patterns, DVDF teaches you to think like a DeFi attacker — across protocols, across flash loans, across governance systems.</p>

<h2>Why DVDF Is Harder Than Ethernaut</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>Ethernaut</th><th>Damn Vulnerable DeFi</th></tr>
  </thead>
  <tbody>
    <tr><td>Difficulty</td><td>Beginner to intermediate</td><td>Intermediate to advanced</td></tr>
    <tr><td>Protocol complexity</td><td>Single contracts</td><td>Multi-contract DeFi systems</td></tr>
    <tr><td>Flash loans</td><td>Not required</td><td>Core mechanic in many levels</td></tr>
    <tr><td>Capital required</td><td>None (simple calls)</td><td>Flash loans provide unlimited capital</td></tr>
    <tr><td>Attack style</td><td>Single transaction usually</td><td>Complex multi-step transactions</td></tr>
    <tr><td>Setup</td><td>Browser + MetaMask</td><td>Foundry (local) recommended</td></tr>
    <tr><td>Real analogues</td><td>Historical bugs</td><td>Current DeFi attack patterns</td></tr>
    <tr><td>Time per challenge</td><td>30 min - 2 hrs</td><td>2 hrs - 2 days</td></tr>
  </tbody>
</table>

<h2>DeFi Primitives You Must Know First</h2>

<p>Before attempting DVDF, you need solid understanding of these DeFi building blocks:</p>

<div class="example">
  <div class="example-header">&#x1F4D6; DeFi Primitives Quick Reference</div>
  <div class="example-code"><code><span class="code-comment">1. AMMs (Automated Market Makers) — e.g., Uniswap
   x * y = k  (constant product formula)
   - Liquidity providers deposit token pairs
   - Price determined by pool ratio (not orderbook)
   - Slippage: large trades move price unfavorably
   - Oracle risk: price can be manipulated in a block

2. Lending Protocols — e.g., Aave, Compound
   - Deposit collateral → borrow other assets
   - Health factor = collateral value / borrowed value
   - Liquidation if health factor drops below 1
   - Interest rates: algorithmic, based on utilization

3. Flash Loans
   - Borrow ANY amount with NO collateral
   - Must repay principal + fee in the SAME transaction
   - If not repaid: entire transaction reverts (no risk to protocol)
   - Used legitimately for: arbitrage, collateral swaps, liquidations
   - Used maliciously for: price manipulation, governance attacks

4. Governance Tokens
   - Token holders vote on protocol changes
   - Voting power proportional to token balance
   - Flash loan + governance = massive voting power for one block

5. Price Oracles
   - Smart contracts that report asset prices
   - On-chain: derived from AMM pool ratios (manipulable)
   - Off-chain: Chainlink (cryptographically secure, not manipulable)</span></code></div>
</div>

<h2>Flash Loans — Mechanics in Depth</h2>

<div class="example">
  <div class="example-header">&#x26A1; Flash Loan Execution Flow</div>
  <div class="example-code"><code><span class="code-comment">Flash Loan Flow (Aave V3 pattern):

┌─────────────────────────────────────────────────────────┐
│                    Single Transaction                     │
│                                                           │
│  1. Attacker calls flashLoan(amount)                     │
│              ↓                                           │
│  2. Pool transfers 'amount' tokens to Attacker           │
│              ↓                                           │
│  3. Pool calls executeOperation() on Attacker            │
│              ↓                                           │
│  4. *** Attacker has the funds — do anything here ***    │
│     - Manipulate price oracles                           │
│     - Vote in governance                                 │
│     - Liquidate undercollateralized positions            │
│     - Drain other contracts                              │
│              ↓                                           │
│  5. Attacker repays amount + fee (0.05-0.09%)            │
│              ↓                                           │
│  6. Pool checks: repaid in full? YES → tx succeeds       │
│                                   NO  → entire tx REVERTS│
└─────────────────────────────────────────────────────────┘

Key insight: Between steps 3-5, attacker can do ANYTHING
with amounts far exceeding their capital (e.g., $1B flash loans exist)</span></code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F4BB; Generic Flash Loan Attack Template</div>
  <div class="example-code"><code><span class="code-comment">// Generic flash loan attacker (Aave V3 pattern)</span>
<span class="code-keyword">contract</span> <span class="code-function">FlashLoanAttacker</span> <span class="code-keyword">is</span> <span class="code-function">IFlashLoanSimpleReceiver</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">immutable</span> POOL;
    <span class="code-keyword">address</span> <span class="code-keyword">immutable</span> TOKEN;

    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> pool, <span class="code-keyword">address</span> token) {
        POOL = pool;
        TOKEN = token;
    }

    <span class="code-keyword">function</span> <span class="code-function">attack</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// Borrow as much as the pool has</span>
        <span class="code-keyword">uint256</span> amount = IERC20(TOKEN).<span class="code-function">balanceOf</span>(POOL);
        IFlashLoanPool(POOL).<span class="code-function">flashLoanSimple</span>(
            <span class="code-keyword">address</span>(<span class="code-keyword">this</span>),  <span class="code-comment">// receiver</span>
            TOKEN,          <span class="code-comment">// asset</span>
            amount,         <span class="code-comment">// amount</span>
            <span class="code-string">""</span>,             <span class="code-comment">// params</span>
            <span class="code-number">0</span>               <span class="code-comment">// referral code</span>
        );
    }

    <span class="code-comment">// Called by pool AFTER sending us the tokens</span>
    <span class="code-keyword">function</span> <span class="code-function">executeOperation</span>(
        <span class="code-keyword">address</span> asset,
        <span class="code-keyword">uint256</span> amount,
        <span class="code-keyword">uint256</span> premium,       <span class="code-comment">// fee amount</span>
        <span class="code-keyword">address</span>,               <span class="code-comment">// initiator (ignored)</span>
        <span class="code-keyword">bytes calldata</span>         <span class="code-comment">// params (ignored)</span>
    ) <span class="code-keyword">external returns</span> (<span class="code-keyword">bool</span>) {
        <span class="code-comment">// *** YOUR ATTACK LOGIC HERE ***
        // At this point we have 'amount' tokens
        // Example: manipulate oracle, liquidate, drain victim</span>

        <span class="code-comment">// Repay: approve pool to take back amount + fee</span>
        <span class="code-keyword">uint256</span> amountOwed = amount + premium;
        IERC20(asset).<span class="code-function">approve</span>(POOL, amountOwed);

        <span class="code-keyword">return true</span>;  <span class="code-comment">// Signal successful execution</span>
    }
}</code></div>
</div>

<h2>The 7 Most Important DVDF Challenges</h2>

<h3>1. Unstoppable — Flash Loan Griefing</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>The pool counts its token balance using a storage variable. But what if someone sends tokens directly to the contract (not through the deposit function)? The storage variable would no longer match the actual token balance. When the flash loan function checks the two values are equal, it reverts. A simple 1-token transfer breaks the protocol forever — this is a DoS via invariant violation, not a fund theft.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Unstoppable — The Pattern</div>
  <div name="example-code"><code><span class="code-comment">// The vulnerable check in UnstoppableVault:
uint256 balanceBefore = totalAssets();
// ... flash loan executes ...
if (convertToShares(totalSupply) != balanceBefore) revert InvalidBalance();

// If accounting variable != actual balance, every flash loan reverts
// Attack: transfer 1 token directly to the pool (bypassing deposit())
// Now: accounting says X, actual balance is X+1 → PERMANENT DoS</span></code></div>
  </div>

<h3>2. Naive Receiver — Flash Loan Fee Drain</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>A receiver contract has ETH but its flash loan callback <strong>anyone can trigger</strong>. The fee is 1 ETH per flash loan call. The attacker keeps initiating flash loans on behalf of the victim receiver — each call costs the receiver 1 ETH in fees. After 10 calls, the receiver is drained. The vulnerability: the receiver doesn't check who initiated the flash loan.</p>
</div>

<h3>3. Truster — Arbitrary Call Exploit</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>The flash loan pool allows the borrower to specify an arbitrary <code>target</code> and <code>data</code> for a <code>call()</code> after lending. The attacker uses this to make the POOL itself call <code>approve(attacker, MAX_UINT)</code> on the token. After the flash loan ends (and attacker repays), the attacker calls <code>transferFrom(pool, attacker, pool_balance)</code>. The pool approved itself — now the attacker drains it in a second transaction.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Truster — Arbitrary Call Exploit Pattern</div>
  <div class="example-code"><code><span class="code-comment">// Pool allows arbitrary call in its name during flash loan:
pool.flashLoan(
    0,              // borrow 0 — we don't need the funds
    attacker,       // borrower address (doesn't matter)
    address(token), // target: the token contract itself
    abi.encodeWithSignature(
        "approve(address,uint256)",
        attacker,
        type(uint256).max   // Give attacker unlimited allowance FROM the pool
    )
);
// Now pool has approved attacker to spend pool's tokens
// In next tx: token.transferFrom(pool, attacker, token.balanceOf(pool))</span></code></div>
</div>

<h3>4. Side Entrance — Flash Loan Reentrancy</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>The pool checks repayment by comparing ETH balance before and after the loan. During the flash loan callback, the attacker calls <code>deposit()</code> with the borrowed funds. This counts as "repayment" (balance is restored) but also credits the attacker's internal balance. After the flash loan, attacker calls <code>withdraw()</code> — draining the ETH that was just "deposited".</p>
</div>

<h3>5. The Rewarder — Flash Loan + Reward Manipulation</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>The reward pool distributes rewards proportional to deposited tokens at snapshot time. The attacker flash loans a massive amount of tokens, deposits them to claim a huge share of rewards, collects rewards, withdraws, and repays the flash loan — all in one transaction. No capital needed to steal a majority of the reward pool.</p>
</div>

<h3>6. Selfie — Governance Manipulation</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>The governance contract allows anyone with enough DVT tokens to queue an action. The attacker flash loans massive DVT, queues a <code>drainAllFunds()</code> governance proposal, repays the flash loan. 2 days later (after the governance delay), executes the proposal — draining the pool. Flash loans enable governance attacks even without actual token holdings.</p>
</div>

<h3>7. Compromised — Oracle Price Manipulation</h3>

<div class="note info">
  <div class="note-title">&#x1F4D6; Challenge Concept</div>
  <p>This challenge gives you encoded private keys in what appears to be a server response. These keys belong to the trusted oracle signers. With oracle signing keys, you can set the NFT price to 0 ETH, buy all NFTs cheaply, set price to max, sell them back, and drain the exchange. Real-world analogues: compromised price feed keys have caused massive oracle manipulation losses.</p>
</div>

<h2>Setting Up DVDF with Foundry</h2>

<div class="example">
  <div class="example-header">&#x1F4E6; DVDF Setup Steps</div>
  <div class="example-code"><code><span class="code-comment"># Clone the DVDF repository (Foundry version)</span>
git clone https://github.com/tinchoabbate/damn-vulnerable-defi
cd damn-vulnerable-defi

<span class="code-comment"># Install dependencies</span>
forge install

<span class="code-comment"># Verify tests run (all should FAIL initially — that's expected)</span>
forge test

<span class="code-comment"># Project structure:</span>
damn-vulnerable-defi/
├── src/                    <span class="code-comment"># Vulnerable protocol contracts</span>
│   ├── unstoppable/
│   ├── naive-receiver/
│   └── ...
├── test/                   <span class="code-comment"># Challenge setup + validation</span>
│   ├── unstoppable/
│   │   └── Unstoppable.t.sol   <span class="code-comment"># Your solution goes here</span>
│   └── ...
└── foundry.toml

<span class="code-comment"># Test structure in each challenge file:</span>
<span class="code-comment">// setUp() — sets up the scenario (victims, funds, etc.)</span>
<span class="code-comment">// test_xxxx() — your exploit goes here</span>
<span class="code-comment">// _isSolved() — validation (must return true to pass)</span>

<span class="code-comment"># Run a specific challenge:</span>
forge test --match-contract Unstoppable -vvvv</code></div>
</div>

<h2>How to Approach a Challenge You're Stuck On</h2>

<div class="example">
  <div class="example-header">&#x1F9E0; Challenge Methodology</div>
  <div class="example-code"><code><span class="code-comment">Step 1: READ THE WIN CONDITION FIRST
  Open the test file and read _isSolved()
  This tells you exactly what state you need to achieve
  Example: attacker has all tokens + pool has 0

Step 2: MAP THE SYSTEM
  List all contracts in this challenge
  Identify: who holds what funds? what are the roles?
  Draw a diagram if needed

Step 3: FIND ALL ENTRY POINTS
  What external/public functions can you call?
  What do they do to state?
  Can any of them be called by anyone? (missing access control)

Step 4: LOOK FOR INVARIANT VIOLATIONS
  What invariants should ALWAYS hold?
  "Pool balance >= deposits"
  "Reward proportional to deposit"
  Can you violate one of these?

Step 5: CONSIDER FLASH LOANS
  Do you need capital to break an invariant?
  Can you borrow it via flash loan?
  What's the sequence: borrow → exploit → repay?

Step 6: BUILD AND TEST IN FOUNDRY
  Write your attacker contract
  Call it from the test
  Use console.log() to debug state at each step
  forge test -vvvv shows full execution trace</span></code></div>
</div>

<h2>Key DeFi Vulnerability Categories in DVDF</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Category</th><th>DVDF Levels</th><th>Real-World Example</th><th>Typical Loss</th></tr>
  </thead>
  <tbody>
    <tr><td>Flash Loan + Governance</td><td>Selfie, Free Rider</td><td>Beanstalk ($182M, 2022)</td><td>$50M-$200M</td></tr>
    <tr><td>Price Oracle Manipulation</td><td>Compromised, Puppet</td><td>Mango Markets ($100M, 2022)</td><td>$50M-$100M</td></tr>
    <tr><td>Reentrancy</td><td>Side Entrance</td><td>The DAO ($60M, 2016)</td><td>$10M-$100M</td></tr>
    <tr><td>Arbitrary External Calls</td><td>Truster</td><td>Euler Finance ($197M, 2023)</td><td>$50M-$200M</td></tr>
    <tr><td>Accounting Inconsistency</td><td>Unstoppable</td><td>Many DeFi protocols</td><td>$1M-$50M</td></tr>
    <tr><td>Fee Griefing</td><td>Naive Receiver</td><td>Relay contract exploits</td><td>$1M-$10M</td></tr>
    <tr><td>Flash Loan + Rewards</td><td>The Rewarder</td><td>Various yield protocols</td><td>$5M-$50M</td></tr>
  </tbody>
</table>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Trying DVDF Without Ethernaut Foundation</div>
  <p>DVDF assumes you understand reentrancy, visibility, modifiers, and basic Solidity patterns. If you are jumping straight into DVDF without Ethernaut, you will struggle unnecessarily. Complete at least the first 10 Ethernaut levels before starting DVDF.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Forgetting That Flash Loans Can Fail</div>
  <p>If your flash loan callback reverts for any reason — a failed call, a failed assertion, running out of gas — the ENTIRE transaction reverts including the flash loan itself. This means you need to test your exploit in full sequence in Foundry before committing to it. Use <code>try/catch</code> carefully and check all return values inside the callback.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Not Reading Protocol Code Before Attacking</div>
  <p>Each DVDF challenge involves multiple contracts. Read ALL of them before writing any exploit code. The vulnerability is usually in an interaction between two contracts, not within a single contract. Missing the context of how contracts interact with each other leads to hours of wrong-direction exploration.</p>
</div>

<div class="note important">
  <div class="note-title">&#x1F6A8; Ethical Note: Real Protocols Are Off-Limits</div>
  <p>DVDF teaches you techniques that are directly applicable to real DeFi attacks. These skills exist to help you find and report vulnerabilities (through bug bounty programs) — not to exploit them for personal gain. Exploiting live DeFi protocols is illegal in most jurisdictions. Use these skills ethically: report bugs, earn bounties, protect users.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Lesson</th><th>How to Apply</th></tr>
  </thead>
  <tbody>
    <tr><td>Flash loans</td><td>Unlimited capital for one transaction</td><td>Always ask: "can a flash loan fund this attack?"</td></tr>
    <tr><td>Price oracles</td><td>On-chain prices are manipulable</td><td>Check if protocol uses Chainlink or spot price</td></tr>
    <tr><td>Governance attacks</td><td>Flash loans = instant voting power</td><td>Look for governance with no time-weighted balances</td></tr>
    <tr><td>Accounting invariants</td><td>Internal accounting must match reality</td><td>Check all paths that change balances</td></tr>
    <tr><td>Arbitrary calls</td><td>Unvalidated calls let attacker take control</td><td>Any low-level .call() with attacker-controlled data is suspect</td></tr>
    <tr><td>DVDF methodology</td><td>Read win condition → map system → find invariant violation</td><td>Apply to real audits too</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://www.damnvulnerabledefi.xyz/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F525;</div>
    <div class="resource-content">
      <div class="resource-type">CTF Platform</div>
      <div class="resource-title">Damn Vulnerable DeFi — Official Site</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/tinchoabbate/damn-vulnerable-defi" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">GitHub</div>
      <div class="resource-title">DVDF Source Code + Challenge Files</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.aave.com/developers/guides/flash-loans" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Aave Flash Loans — Technical Docs</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://rekt.news/beanstalk-rekt/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4F0;</div>
    <div class="resource-content">
      <div class="resource-type">Post-Mortem</div>
      <div class="resource-title">Beanstalk $182M Governance Flash Loan Attack</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://cmichel.io/damn-vulnerable-de-fi-solutions/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">DVDF Solutions by cmichel (Reference After Trying)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
