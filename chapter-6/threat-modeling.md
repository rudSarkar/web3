---
layout: lesson
title: "Threat Modeling for Smart Contracts"
lesson_id: "l6-2"
lesson_slug: "threat-modeling"
chapter_id: 6
lesson_order: 2
level: advanced
time: "40 min"
---

<p>Threat modeling is structured thinking about how a system can be attacked. Instead of randomly hunting for bugs, you systematically ask: "What does this system protect? Who would want to attack it? How could they do it?" For smart contracts, threat modeling is especially powerful because the attack surface is clearly defined by the code, and the assets at risk are usually denominated in exact dollar amounts. A two-hour threat model session often yields more findings than two days of unfocused code reading.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Why Threat Modeling Works</div>
  <p>Most auditors find vulnerabilities by pattern recognition — they recognize a reentrancy pattern, a flash loan opportunity, a missing access check. Threat modeling forces you to think about vulnerabilities you have not seen before, by reasoning from attacker goals rather than defender code. The two approaches are complementary: pattern recognition finds known issues fast, threat modeling finds novel issues that checklists miss.</p>
</div>

<h2>Step 1: Define the Assets</h2>

<p>What is this protocol protecting? Be specific. "User funds" is too vague. List every category of asset with an approximate dollar value at risk.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Asset Inventory Template</div>
  <div class="example-code"><code>
<span class="code-comment">// Asset Inventory: DeFi Lending Protocol</span>

<span class="code-comment">// Financial Assets</span>
<span class="code-comment">// 1. Deposited collateral (ETH, WBTC, USDC) — $50M TVL</span>
<span class="code-comment">// 2. Protocol treasury (fee income) — $2M</span>
<span class="code-comment">// 3. Liquidation incentive reserves — $500K</span>

<span class="code-comment">// Governance Assets</span>
<span class="code-comment">// 4. Admin role — controls oracle, can upgrade contracts</span>
<span class="code-comment">// 5. Governance token voting power — controls protocol direction</span>

<span class="code-comment">// Data Assets</span>
<span class="code-comment">// 6. Price oracle data — determines solvency of all positions</span>
<span class="code-comment">// 7. User position data — health factors, borrowing limits</span>
<span class="code-comment">// 8. Interest rate parameters — determines yield for depositors</span>

<span class="code-comment">// Priority (by attack value):</span>
<span class="code-comment">// $50M collateral >> $2M treasury >> governance >> data</span>
  </code></div>
</div>

<h2>Step 2: Map Trust Boundaries</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Trust Boundary Analysis</div>
  <div class="example-code"><code>
<span class="code-comment">// Trust levels in a typical DeFi protocol</span>

<span class="code-comment">// FULLY TRUSTED (runs with protocol authority)</span>
<span class="code-comment">// - Protocol's own contracts</span>
<span class="code-comment">// - OpenZeppelin library code (audited, widely used)</span>

<span class="code-comment">// CONDITIONALLY TRUSTED (trusted for specific functions only)</span>
<span class="code-comment">// - Admin/Owner: trusted to not rug, but should be timelock-protected</span>
<span class="code-comment">// - Chainlink: trusted for honest reporting, but can go stale or hit circuit breaker</span>
<span class="code-comment">// - Uniswap pool: trusted for k invariant, NOT trusted for price</span>

<span class="code-comment">// UNTRUSTED (must be treated as adversarial)</span>
<span class="code-comment">// - Any msg.sender that is not a known address</span>
<span class="code-comment">// - Token contracts (can have callbacks, fees, blacklists)</span>
<span class="code-comment">// - Liquidators (rational profit-seekers, may be MEV bots)</span>
<span class="code-comment">// - Governance proposals (any token holder can submit)</span>
<span class="code-comment">// - Flash loan providers (give capital to unknown actors)</span>

<span class="code-comment">// Critical question: What happens when a TRUSTED party becomes adversarial?</span>
<span class="code-comment">// If admin is compromised: what can they do? What can they not do?</span>
<span class="code-comment">// If Chainlink reports wrong price: what fails first?</span>
<span class="code-comment">// If a governance vote passes a malicious proposal: what is the blast radius?</span>
  </code></div>
</div>

<h2>The STRIDE Framework for Smart Contracts</h2>

<p>STRIDE is a threat categorization framework originally from Microsoft's software security team. Each letter represents a class of threat. Applying it systematically to a DeFi protocol surfaces issues that free-form analysis misses.</p>

<table class="comparison-table">
  <thead>
    <tr><th>STRIDE Category</th><th>Smart Contract Equivalent</th><th>Example</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>S</strong>poofing</td><td>Impersonating a trusted address (msg.sender manipulation, signature forgery)</td><td>ecrecover returns address(0) accepted as valid signer</td></tr>
    <tr><td><strong>T</strong>ampering</td><td>Modifying contract state without authorization (storage slot collision, unauthorized writes)</td><td>Upgradeable proxy storage collision overwrites admin slot</td></tr>
    <tr><td><strong>R</strong>epudiation</td><td>Actions that leave no trace (missing events, silent failures)</td><td>Admin changes oracle with no event emitted</td></tr>
    <tr><td><strong>I</strong>nformation Disclosure</td><td>MEV, front-running, sandwich attacks extracting value from pending transactions</td><td>Pending liquidation front-run for profit</td></tr>
    <tr><td><strong>D</strong>enial of Service</td><td>Blocking protocol functions (gas DoS, infinite loops, blacklisted tokens, paused markets)</td><td>Attacker deposits dust to make a loop run out of gas</td></tr>
    <tr><td><strong>E</strong>levation of Privilege</td><td>Gaining admin rights or bypassing access control (role confusion, initialize() not called)</td><td>Uninitialized implementation contract taken over via initialize()</td></tr>
  </tbody>
</table>

<h2>Attack Surface Mapping</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Attack Surface Questionnaire (for every function)</div>
  <div class="example-code"><code>
<span class="code-comment">// Apply these questions to EVERY external/public function:</span>

<span class="code-comment">// 1. WHO can call this?</span>
<span class="code-comment">//    - anyone? specific role? specific address?</span>
<span class="code-comment">//    - is the access control check correct? can it be bypassed?</span>

<span class="code-comment">// 2. WHEN can this be called (at what times)?</span>
<span class="code-comment">//    - can it be called before initialization?</span>
<span class="code-comment">//    - can it be called when the protocol is paused?</span>
<span class="code-comment">//    - can it be called multiple times in the same block?</span>

<span class="code-comment">// 3. WHAT state does it change?</span>
<span class="code-comment">//    - what mappings/variables are modified?</span>
<span class="code-comment">//    - is the order of state changes correct (CEI pattern)?</span>
<span class="code-comment">//    - can state be left in an inconsistent intermediate state?</span>

<span class="code-comment">// 4. What EXTERNAL calls does it make?</span>
<span class="code-comment">//    - are return values checked?</span>
<span class="code-comment">//    - can external calls revert unexpectedly?</span>
<span class="code-comment">//    - do external calls happen before or after state updates?</span>

<span class="code-comment">// 5. What INPUT validation exists?</span>
<span class="code-comment">//    - what happens with amount = 0?</span>
<span class="code-comment">//    - what happens with amount = type(uint256).max?</span>
<span class="code-comment">//    - what happens with address(0)?</span>
<span class="code-comment">//    - what happens with a malicious contract address?</span>

<span class="code-comment">// Example application to a withdraw() function:</span>
<span class="code-keyword">function</span> <span class="code-function">withdraw</span>(<span class="code-keyword">address</span> token, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// WHO: anyone — correct? can they withdraw others' funds?</span>
    <span class="code-comment">// WHEN: while paused? after position is liquidated?</span>
    <span class="code-comment">// STATE: does balances[msg.sender] update before the transfer?</span>
    <span class="code-comment">// EXTERNAL: safeTransfer or raw transfer? return value checked?</span>
    <span class="code-comment">// INPUT: amount=0 (waste gas?), amount>balance (underflow?)</span>
}
  </code></div>
</div>

<h2>Threat Actors in DeFi</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Know Your Adversary</div>
  <p>Not all attackers have the same capabilities. A retail user might accidentally trigger a bug. A sophisticated MEV bot will exploit a two-block front-run opportunity automatically. A nation-state attacker (like North Korea's Lazarus Group) will spend months on social engineering and infrastructure infiltration. When threat modeling, consider each actor type and what they can realistically do.</p>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Threat Actor</th><th>Capabilities</th><th>Primary Targets</th><th>Examples</th></tr>
  </thead>
  <tbody>
    <tr><td>External Attacker</td><td>Flash loans, MEV, public blockchain access, programming skill</td><td>Financial exploits via contract bugs</td><td>Beanstalk hacker, Euler hacker</td></tr>
    <tr><td>Rogue Admin</td><td>All admin key powers</td><td>Direct fund theft, parameter manipulation</td><td>Multichain admin key theft</td></tr>
    <tr><td>MEV Bot</td><td>Transaction ordering, sandwich attacks, liquidation racing</td><td>Slippage extraction, liquidation profit</td><td>Every mainnet block</td></tr>
    <tr><td>Malicious Governance</td><td>Voting power (bought or flash loaned)</td><td>Treasury, protocol upgrades</td><td>Beanstalk, Build Finance DAO</td></tr>
    <tr><td>Compromised Dependency</td><td>Whatever the dependency is trusted to do</td><td>Supply chain — library injection</td><td>Ledger Connect Kit hack</td></tr>
    <tr><td>Nation-State</td><td>Social engineering, zero-days, physical access to key holders</td><td>Validator keys, bridge operators</td><td>Ronin (Lazarus Group)</td></tr>
  </tbody>
</table>

<h2>Writing Protocol Invariants</h2>

<p>An invariant is a property that must ALWAYS be true regardless of the sequence of operations. Writing invariants before auditing gives you a concrete target: find any code path that violates them.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Protocol Invariant Examples</div>
  <div class="example-code"><code>
<span class="code-comment">// Invariants for a lending protocol:</span>

<span class="code-comment">// INVARIANT 1: Protocol is always solvent</span>
<span class="code-comment">// totalCollateralValue >= totalDebtValue (at any price within liquidation bounds)</span>
<span class="code-comment">// Violation: any mechanism that allows debt to exceed collateral value</span>

<span class="code-comment">// INVARIANT 2: Share accounting is correct</span>
<span class="code-comment">// sum(userDeposits[user]) == totalDeposited</span>
<span class="code-comment">// Violation: double-counting on deposit, lost accounting on fee-on-transfer</span>

<span class="code-comment">// INVARIANT 3: Undercollateralized positions can always be liquidated</span>
<span class="code-comment">// if healthFactor(user) < 1.0 then liquidate(user) MUST succeed</span>
<span class="code-comment">// Violation: reentrancy lock on collateral token blocks liquidation</span>

<span class="code-comment">// INVARIANT 4: Interest always increases, never decreases</span>
<span class="code-comment">// borrowIndex[t+1] >= borrowIndex[t] for all t</span>
<span class="code-comment">// Violation: admin can reset borrowIndex to a lower value</span>

<span class="code-comment">// INVARIANT 5: Only the depositor (or liquidator for undercollateralized) can withdraw</span>
<span class="code-comment">// withdrawal requires: caller == depositor OR healthFactor(depositor) < 1.0</span>
<span class="code-comment">// Violation: missing access check on withdraw, reentrancy bypasses check</span>

<span class="code-comment">// Invariants for an AMM:</span>
<span class="code-comment">// reserve0 * reserve1 >= k_at_last_mint (k can only grow)</span>
<span class="code-comment">// token0.balanceOf(pool) >= reserve0 (actual balance >= recorded reserve)</span>
<span class="code-comment">// totalSupply(lpToken) > 0 iff reserve0 > 0 AND reserve1 > 0</span>
  </code></div>
</div>

<h2>DeFi-Specific Threat Categories</h2>

<div class="example">
  <div class="example-header">&#x1F50D; DeFi Threat Checklist by Category</div>
  <div class="example-code"><code>
<span class="code-comment">// ORACLE THREATS</span>
<span class="code-comment">// - Can price be manipulated in one block? (spot price oracle)</span>
<span class="code-comment">// - Can price go stale? (missing heartbeat check)</span>
<span class="code-comment">// - Can price report 0 or negative? (missing sanity check)</span>
<span class="code-comment">// - Can oracle hit circuit breaker? (Chainlink min/max answer)</span>

<span class="code-comment">// FLASH LOAN THREATS</span>
<span class="code-comment">// - Does this function behave differently if caller has $1B in the same tx?</span>
<span class="code-comment">// - Can flash-borrowed tokens manipulate governance?</span>
<span class="code-comment">// - Can flash-borrowed collateral manipulate oracle?</span>

<span class="code-comment">// REENTRANCY THREATS</span>
<span class="code-comment">// - Does any external call happen before state updates?</span>
<span class="code-comment">// - Does the protocol send ETH? (ETH is the original reentrancy vector)</span>
<span class="code-comment">// - Are ERC777 or ERC721 callbacks possible?</span>
<span class="code-comment">// - Is there cross-function reentrancy (reenters a different function)?</span>
<span class="code-comment">// - Is there read-only reentrancy (reading stale state during callback)?</span>

<span class="code-comment">// ADMIN/GOVERNANCE THREATS</span>
<span class="code-comment">// - What can the owner do without timelock?</span>
<span class="code-comment">// - Can a governance proposal drain the treasury?</span>
<span class="code-comment">// - Can voting power be flash-borrowed?</span>
<span class="code-comment">// - Is there a veto mechanism?</span>

<span class="code-comment">// MEV THREATS</span>
<span class="code-comment">// - Is there a pending transaction that can be sandwiched?</span>
<span class="code-comment">// - Can liquidations be front-run?</span>
<span class="code-comment">// - Are there any profitable arbitrage opportunities that damage users?</span>
  </code></div>
</div>

<h2>The Threat Model Template</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It: Fill Out This Template for Any Protocol</div>
  <div class="example-code"><code>
<span class="code-comment">// THREAT MODEL: [Protocol Name]</span>
<span class="code-comment">// Date: [date]</span>
<span class="code-comment">// Auditor: [handle]</span>

<span class="code-comment">// === ASSETS ===</span>
<span class="code-comment">// 1. [Asset]: $[value] at risk via [mechanism]</span>
<span class="code-comment">// 2. [Governance power]: controls [what]</span>

<span class="code-comment">// === TRUST MODEL ===</span>
<span class="code-comment">// Fully trusted: [list]</span>
<span class="code-comment">// Conditionally trusted: [list + what they're trusted for]</span>
<span class="code-comment">// Untrusted: [list]</span>

<span class="code-comment">// === INVARIANTS (must always be true) ===</span>
<span class="code-comment">// 1. [invariant description] — violation leads to: [consequence]</span>
<span class="code-comment">// 2. ...</span>

<span class="code-comment">// === TOP THREATS ===</span>
<span class="code-comment">// 1. [threat]: [actor] could [action] via [mechanism] → [impact]</span>
<span class="code-comment">//    Likelihood: [high/med/low], Impact: [high/med/low]</span>
<span class="code-comment">//    Mitigations present: [list]</span>
<span class="code-comment">//    Gaps to investigate: [list]</span>

<span class="code-comment">// === HIGHEST PRIORITY FUNCTIONS TO AUDIT ===</span>
<span class="code-comment">// 1. [function] — because it [reason]</span>
<span class="code-comment">// 2. ...</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Invariant-Driven Bug Hunting</div>
  <p>Once you have written your invariants, the audit process becomes: "For each invariant, find a sequence of valid function calls that violates it." This is the foundation of property-based fuzzing (Echidna, Foundry invariant tests). Write your invariants in plain English first, then translate them into code for automated testing. Any path your fuzzer finds that violates an invariant is a bug.</p>
</div>

<h2>Quantifying Threats: Likelihood × Impact Scoring</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Threat Prioritization Matrix</div>
  <div class="example-code"><code>
<span class="code-comment">// Score each threat: Likelihood (1-3) × Impact (1-3) = Priority (1-9)</span>

<span class="code-comment">// Scoring guide:</span>
<span class="code-comment">// Likelihood:</span>
<span class="code-comment">// 3 = Any attacker can execute with public knowledge and no capital</span>
<span class="code-comment">// 2 = Requires some capital ($10K-$1M) or timing</span>
<span class="code-comment">// 1 = Requires key compromise, insider access, or nation-state resources</span>

<span class="code-comment">// Impact:</span>
<span class="code-comment">// 3 = Loss of >$1M or complete protocol failure</span>
<span class="code-comment">// 2 = Loss of $10K-$1M or significant protocol impairment</span>
<span class="code-comment">// 1 = Loss of <$10K or minor functionality degradation</span>

<span class="code-comment">// Example threat scoring for a lending protocol:</span>
<span class="code-comment">// Threat: Flash loan + oracle spot price manipulation</span>
<span class="code-comment">// Likelihood: 3 (no capital needed — flash loans are free)</span>
<span class="code-comment">// Impact: 3 (full protocol drain)</span>
<span class="code-comment">// Priority: 9/9 — CRITICAL, investigate immediately</span>

<span class="code-comment">// Threat: Admin key phishing (social engineering)</span>
<span class="code-comment">// Likelihood: 1 (requires targeting specific person)</span>
<span class="code-comment">// Impact: 3 (admin can drain protocol)</span>
<span class="code-comment">// Priority: 3/9 — High but operationally controlled</span>

<span class="code-comment">// Threat: Missing event on parameter change</span>
<span class="code-comment">// Likelihood: 3 (always missing — it is a code bug)</span>
<span class="code-comment">// Impact: 1 (monitoring impaired, no direct loss)</span>
<span class="code-comment">// Priority: 3/9 — Low finding (Informational)</span>

<span class="code-comment">// Use priority scores to allocate your audit time:</span>
<span class="code-comment">// Priority 7-9: Drop everything and investigate now</span>
<span class="code-comment">// Priority 4-6: Schedule for deep manual review</span>
<span class="code-comment">// Priority 1-3: Checklist pass, may be Low/Info finding</span>
  </code></div>
</div>

<h2>MEV as a Threat Category</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; Understanding MEV Threats in Threat Modeling</div>
  <p>Maximal Extractable Value (MEV) is the profit that can be extracted by controlling transaction ordering. MEV exists on a spectrum: some MEV (arbitrage) is benign and makes markets more efficient. Other MEV (sandwich attacks, liquidation racing, front-running) directly harms users. When threat modeling, explicitly ask: "For each function that changes prices, balances, or states — can a miner or MEV bot profit by ordering transactions around this one?" Any "yes" is a MEV threat that deserves at least a Low finding in your report.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; MEV Threat Identification Patterns</div>
  <div class="example-code"><code>
<span class="code-comment">// Ask for each external function: "Can a MEV bot profit by sandwiching this?"</span>

<span class="code-comment">// 1. TOKEN SWAPS — highest MEV surface</span>
<span class="code-keyword">function</span> <span class="code-function">swap</span>(<span class="code-keyword">uint256</span> amountIn) <span class="code-keyword">external</span> {
    <span class="code-comment">// MEV threat: sandwich attack</span>
    <span class="code-comment">// Defense: amountOutMin parameter (slippage protection)</span>
    <span class="code-comment">// Threat level: High if no amountOutMin, Low if protected</span>
}

<span class="code-comment">// 2. LIQUIDATIONS — competitive MEV</span>
<span class="code-keyword">function</span> <span class="code-function">liquidate</span>(<span class="code-keyword">address</span> borrower) <span class="code-keyword">external</span> {
    <span class="code-comment">// MEV threat: front-running by bots scanning for unhealthy positions</span>
    <span class="code-comment">// This is "benign" MEV — liquidations should happen</span>
    <span class="code-comment">// But: if liquidation does not revert atomically, bot might succeed</span>
    <span class="code-comment">// even if position was already liquidated → wasted gas, minor DoS</span>
}

<span class="code-comment">// 3. ORACLE UPDATES — front-running</span>
<span class="code-keyword">function</span> <span class="code-function">updatePrice</span>(<span class="code-keyword">uint256</span> newPrice) <span class="code-keyword">external</span> <span class="code-keyword">onlyOracle</span> {
    <span class="code-comment">// MEV threat: trades placed between old and new price</span>
    <span class="code-comment">// If new price is higher: buy before update, sell after</span>
    <span class="code-comment">// Synthetix-style oracle front-running</span>
    <span class="code-comment">// Defense: commit-reveal, TWAP, minimum price impact</span>
}

<span class="code-comment">// 4. REWARD HARVESTING — JIT sandwich</span>
<span class="code-keyword">function</span> <span class="code-function">claimRewards</span>() <span class="code-keyword">external</span> {
    <span class="code-comment">// MEV threat: flash stake before harvest, unstake after</span>
    <span class="code-comment">// Dilutes legitimate stakers' rewards</span>
    <span class="code-comment">// Defense: minimum staking time, snapshot-based rewards</span>
}
  </code></div>
</div>

<h2>Threat Model for Common Protocol Types</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Protocol Type</th><th>Primary Asset</th><th>Top 3 Threats</th><th>Common Vulnerability</th></tr>
  </thead>
  <tbody>
    <tr><td>Lending</td><td>Collateral ($M)</td><td>Oracle manipulation, flash loan drain, bad debt cascade</td><td>Missing accrueInterest() before health check</td></tr>
    <tr><td>AMM / DEX</td><td>LP funds</td><td>Sandwich attacks, read-only reentrancy, flash swap exploit</td><td>Missing amountOutMin on internal swaps</td></tr>
    <tr><td>Bridge</td><td>Locked TVL ($M)</td><td>Validator key compromise, message forgery, replay attack</td><td>Missing chainId in signed message</td></tr>
    <tr><td>Governance</td><td>Treasury + admin</td><td>Flash loan vote, whale accumulation, parameter griefing</td><td>Live balance read instead of snapshot</td></tr>
    <tr><td>ERC4626 Vault</td><td>User deposits</td><td>Share inflation, fee token accounting, strategy exploit</td><td>No virtual offset for first depositor</td></tr>
    <tr><td>NFT Marketplace</td><td>Sale proceeds</td><td>Reentrancy via safeTransferFrom, royalty bypass, signature replay</td><td>Missing nonReentrant on fulfillListing</td></tr>
  </tbody>
</table>

<h2>Threat Model Documentation Template</h2>

<p>A threat model is only useful if it is documented and can be referenced throughout the audit. The following template can be filled out in the first hour of any engagement and serves as the foundation for your time allocation decisions.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Threat Model Document Template</div>
  <div class="example-code"><code>
<span class="code-comment">// ============================================================</span>
<span class="code-comment">// THREAT MODEL: [Protocol Name]</span>
<span class="code-comment">// Auditor: [Your name]  Date: [Date]  Commit: [Hash]</span>
<span class="code-comment">// ============================================================</span>

<span class="code-comment">// == 1. PROTOCOL SUMMARY ==</span>
<span class="code-comment">// What does this protocol do? (1-3 sentences)</span>
<span class="code-comment">// _____________________________________________</span>

<span class="code-comment">// == 2. ASSET INVENTORY ==</span>
<span class="code-comment">// Asset | Location | Value | Custodians</span>
<span class="code-comment">// User ETH | Vault.sol | $Xm | Vault contract</span>
<span class="code-comment">// Governance tokens | GovernorToken.sol | $Ym | Token holders</span>
<span class="code-comment">// Protocol fees | Treasury.sol | $Zm | DAO multisig</span>

<span class="code-comment">// == 3. TRUST BOUNDARIES ==</span>
<span class="code-comment">// What addresses / roles does the protocol trust?</span>
<span class="code-comment">// - Owner/Admin: what can they do? Is there a timelock?</span>
<span class="code-comment">// - Oracle: Chainlink? TWAP? Who updates it?</span>
<span class="code-comment">// - External protocol: Aave, Uniswap — upgrade risk?</span>
<span class="code-comment">// - Users: what can any EOA do without permission?</span>

<span class="code-comment">// == 4. TOP 5 THREATS (ranked Likelihood × Impact) ==</span>
<span class="code-comment">// 1. [Score: 9] Flash loan oracle manipulation → drain collateral pool</span>
<span class="code-comment">// 2. [Score: 6] Admin rug via oracle update without timelock</span>
<span class="code-comment">// 3. [Score: 6] Reentrancy in deposit via ERC777 callback</span>
<span class="code-comment">// 4. [Score: 4] Fee accumulation rounds down to 0 at small amounts</span>
<span class="code-comment">// 5. [Score: 3] TWAP manipulation on thin liquidity pool</span>

<span class="code-comment">// == 5. KEY INVARIANTS TO TEST ==</span>
<span class="code-comment">// totalShares * exchangeRate == totalAssets (within rounding)</span>
<span class="code-comment">// No user can withdraw more than they deposited (net)</span>
<span class="code-comment">// All loans must be collateralized above 150% at all times</span>

<span class="code-comment">// == 6. HIGH-PRIORITY FUNCTIONS (based on asset flow) ==</span>
<span class="code-comment">// 1. deposit() — asset intake</span>
<span class="code-comment">// 2. withdraw() — asset release</span>
<span class="code-comment">// 3. borrow() — debt creation</span>
<span class="code-comment">// 4. liquidate() — forced position close</span>
<span class="code-comment">// 5. setOracle() — price update</span>

<span class="code-comment">// == 7. AUTOMATED TOOL RESULTS SUMMARY ==</span>
<span class="code-comment">// Slither: X findings (Y high, Z medium) — [investigate list]</span>
<span class="code-comment">// 4naly3er: X findings — [investigate list]</span>
<span class="code-comment">// Coverage: X% — [uncovered functions]</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Threat Model Anchors Time Allocation</div>
  <p>Once your threat model document identifies the top 5 threats by Likelihood × Impact score, your time allocation becomes objective. Spend roughly 1 hour of investigation per point of score. A score-9 threat gets 9 hours; a score-3 threat gets 3 hours. In a 7-day audit with approximately 40 hours of available time, this ensures your highest-value threats are fully investigated before lower-value ones. If you find a threat is not exploitable after investigation, score it down and reallocate time accordingly.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Threat modeling before reading code ensures you focus on the highest-value attack surfaces rather than spending time on low-risk areas.</li>
  <li>Defining assets with dollar values makes prioritization objective — a $50M collateral pool deserves more review time than a $10K fee collection mechanism.</li>
  <li>The STRIDE framework provides a systematic way to think about threat categories, including ones that are easy to overlook like Repudiation (missing events) and Information Disclosure (MEV).</li>
  <li>Trust boundary analysis identifies the most dangerous assumptions in a protocol — "we trust the oracle" becomes a concrete threat when the oracle can be manipulated or go stale.</li>
  <li>Likelihood × Impact scoring gives every threat a numerical priority, which guides your time allocation during the audit.</li>
  <li>MEV threats deserve explicit identification — sandwich attacks, front-running oracle updates, and JIT liquidity attacks are protocol design issues, not just external market forces.</li>
  <li>Writing invariants before auditing gives you a testable specification — any code path that violates an invariant is a finding, and those invariants can be encoded directly into Foundry invariant tests.</li>
  <li>DeFi-specific threats (oracle manipulation, flash loans, governance attacks, MEV) deserve dedicated threat modeling passes because they do not map cleanly to traditional STRIDE categories.</li>
</ul>

<div class="resources">
  <a href="https://www.microsoft.com/en-us/security/blog/2007/09/11/stride-chart/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content"><div class="resource-type">Framework</div><div class="resource-title">STRIDE Threat Modeling — Microsoft Security</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/nascentxyz/simple-security-toolkit/blob/main/audit-readiness-checklist.md" target="_blank" class="resource-card">
    <div class="resource-icon">&#x2705;</div>
    <div class="resource-content"><div class="resource-type">Checklist</div><div class="resource-title">Nascent Security Toolkit — Audit Readiness Checklist</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/forge/invariant-testing" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Docs</div><div class="resource-title">Foundry Invariant Testing Documentation</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/echidna" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Tool</div><div class="resource-title">Echidna — Smart Contract Fuzzer</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
