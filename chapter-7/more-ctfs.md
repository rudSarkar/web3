---
layout: lesson
title: "More CTFs: Capture the Ether, QuillCTF, Paradigm"
lesson_id: "l7-3"
lesson_slug: "more-ctfs"
chapter_id: 7
lesson_order: 3
level: advanced
time: "ongoing"
---

<p>After Ethernaut and Damn Vulnerable DeFi, you have a solid foundation. Now it is time to broaden your exposure across different CTF platforms, each teaching different vulnerability patterns at increasing levels of sophistication. This lesson covers all the major platforms, how they compare, and a systematic methodology for approaching any CTF challenge.</p>

<h2>CTF Platform Comparison</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Platform</th><th>Difficulty</th><th>Style</th><th>Best For</th><th>Cost</th></tr>
  </thead>
  <tbody>
    <tr><td>Ethernaut</td><td>Beginner-Medium</td><td>Guided, one vuln per level</td><td>Starting out</td><td>Free</td></tr>
    <tr><td>Damn Vulnerable DeFi</td><td>Medium-Hard</td><td>Multi-contract DeFi systems</td><td>DeFi exploits</td><td>Free</td></tr>
    <tr><td>Capture The Ether</td><td>Beginner-Medium</td><td>Classic Solidity vulns</td><td>EVM fundamentals</td><td>Free</td></tr>
    <tr><td>QuillCTF</td><td>Medium-Hard</td><td>Modern DeFi challenges</td><td>Current patterns</td><td>Free</td></tr>
    <tr><td>Paradigm CTF</td><td>Expert</td><td>Competition, novel research</td><td>Top-level prep</td><td>Free (competitive)</td></tr>
    <tr><td>Mr. Steal Yo Crypto</td><td>Hard</td><td>Real protocol clones</td><td>Advanced DeFi</td><td>Free</td></tr>
    <tr><td>Curta CTF</td><td>Expert</td><td>Gas golf + logic</td><td>EVM optimization</td><td>Free</td></tr>
    <tr><td>ETH Security Wargames</td><td>Medium</td><td>Guided learning</td><td>Structured practice</td><td>Free</td></tr>
  </tbody>
</table>

<h2>Capture The Ether — The Classic</h2>

<p>Created by smarx, Capture The Ether is one of the earliest smart contract CTFs. Some challenges use very old Solidity patterns (pre-0.8.0), which makes it excellent for understanding historical vulnerabilities that still appear in legacy codebases.</p>

<h3>Why It's Still Valuable</h3>
<ul>
  <li><strong>EVM fundamentals</strong>: Forces you to understand how the EVM works at a low level</li>
  <li><strong>Historical bugs</strong>: Overflow, constructor naming — bugs that made headlines</li>
  <li><strong>Block-level manipulation</strong>: Teaches blockhash and pseudo-randomness deeply</li>
  <li><strong>Storage layout</strong>: Levels requiring you to read raw storage slots</li>
</ul>

<div class="example">
  <div class="example-header">&#x1F3AF; CTE Key Challenges and Concepts</div>
  <div class="example-code"><code><span class="code-comment">Category: Math
  - Token Sale: Integer overflow in unit price calculation
    → (uint overflow attack on multiplication)
  - Token Whale: Transfer between accounts triggers underflow
    → Understanding approve/transferFrom interaction

Category: Accounts
  - Fuzzy Identity: Force an address to have a specific hash property
    → CREATE2 address prediction and mining

Category: Miscellaneous
  - Assume Ownership: Unprotected ownership function
    → Classic missing access control
  - Deploy a contract: Understand how contracts are deployed
    → EVM CREATE opcode

Category: Lotteries (all about fake randomness)
  - Guess the number: Read "private" storage variables
    → storage slot layout
  - Predict the blockhash: Blockhash returns 0 for old blocks
    → Exploit: submit block number 256+ blocks old
  - Predict the future: Commit-reveal scheme needed
    → blockhash manipulation</span></code></div>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; CTE: Predict the Blockhash Exploit</div>
  <div class="example-code"><code><span class="code-comment">// Ethereum only stores blockhashes for the last 256 blocks
// blockhash(N) returns 0x0 for blocks more than 256 old

contract PredictTheBlockHashSolver {
    PredictTheBlockHashChallenge challenge;

    function lockInGuess() external payable {
        // Guess that the blockhash will be 0x0
        // by committing now and not settling for 256+ blocks
        challenge.lockInGuess{value: 1 ether}(bytes32(0));
    }

    function settle() external {
        // Wait 256+ blocks after lockInGuess, then settle
        // The blockhash of that old block = 0x0 (not stored anymore)
        // Our guess of bytes32(0) = 0x0 → WIN!
        challenge.settle();
    }
}</span></code></div>
</div>

<h2>QuillCTF — Modern DeFi Challenges</h2>

<p>QuillCTF (by QuillAudits) features more modern Solidity patterns and DeFi constructs. These challenges are closer to real audit work — well-written contracts with subtle bugs that require careful reading.</p>

<h3>What Makes QuillCTF Different</h3>
<ul>
  <li><strong>Recent Solidity versions</strong>: Uses 0.8.x features and patterns</li>
  <li><strong>Real DeFi patterns</strong>: Staking, vesting, DEX-like contracts</li>
  <li><strong>Subtle bugs</strong>: No obvious single-line fixes — requires understanding the whole system</li>
  <li><strong>ERC standard exploits</strong>: ERC-20, ERC-721, ERC-4626 vulnerabilities</li>
</ul>

<div class="example">
  <div class="example-header">&#x1F3AF; QuillCTF Challenge Examples</div>
  <div class="example-code"><code><span class="code-comment">VRFNFTRandomDraw:
  Topic: Fake randomness, VRF manipulation
  Pattern: Challenge assumes VRF coordinator is honest
  Attack: Deploy fake VRF coordinator, return predictable values

WETH10:
  Topic: Reentrancy in token wrapper
  Pattern: withdraw() + receive() interaction in wrapped ETH
  Attack: Classic reentrancy through ETH receive

Panda Token:
  Topic: Signature replay
  Pattern: Missing nonce in off-chain signature
  Attack: Replay same signature multiple times to mint unlimited tokens

Ro0tMi4:
  Topic: Access control with CREATE2
  Pattern: Admin check uses extcodesize (0 for constructors)
  Attack: Call admin function from constructor of a new contract</span></code></div>
</div>

<h2>Paradigm CTF — Research-Grade Challenges</h2>

<p>Paradigm CTF is an annual competition run by Paradigm, one of the most respected crypto investment and research firms. These challenges are designed by world-class security researchers and often require understanding EVM internals, cryptography, or novel attack patterns.</p>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Difficulty Warning</div>
  <p>Paradigm CTF challenges are extremely difficult. They are not a good starting point. Many require deep EVM knowledge, mathematical reasoning, and understanding of advanced protocols. Attempting them too early leads to frustration. Recommended: tackle them after 6+ months of CTF practice and after completing Cyfrin Updraft's security course.</p>
</div>

<h3>What You Learn from Paradigm CTF</h3>
<ul>
  <li><strong>Novel attack patterns</strong>: Things that haven't been publicly documented yet</li>
  <li><strong>Cross-contract multi-step exploits</strong>: 5-10 contract interactions per attack</li>
  <li><strong>EVM internals</strong>: Opcode-level reasoning, assembly, storage layout</li>
  <li><strong>Cryptographic attacks</strong>: ECDSA quirks, hash collision scenarios</li>
</ul>

<h2>Mr. Steal Yo Crypto</h2>

<p>Created by the same team as Damn Vulnerable DeFi, Mr. Steal Yo Crypto features clones of real DeFi protocols (Uniswap, Compound, Curve clones) with a single bug injected. This is as close to real audit work as CTFs get.</p>

<div class="example">
  <div class="example-header">&#x1F977; Mr. Steal Yo Crypto: Style</div>
  <div class="example-code"><code><span class="code-comment">Each challenge:
  1. A near-exact clone of a known DeFi protocol
  2. One subtle bug injected (could be 1-2 lines different)
  3. You must: find the bug, build the exploit, drain the funds

Example challenge types:
  - Curve-like pool with wrong slippage calculation
  - Uniswap clone with missing reentrancy guard
  - Compound fork with incorrect interest rate rounding
  - Synthetix staking with reward accounting bug

Why this is valuable:
  - Real protocols have well-known correct implementations
  - If you know the original code, the diff is the bug
  - Teaches "diff auditing" — a common technique for forked protocols</span></code></div>
</div>

<h2>CTF Solve Methodology</h2>

<p>A systematic methodology for approaching any CTF challenge. Apply this every time — even for challenges you cannot solve, going through the steps builds pattern recognition:</p>

<div class="example">
  <div class="example-header">&#x1F9E0; The 6-Step CTF Methodology</div>
  <div class="example-code"><code><span class="code-comment">Step 1: READ THE WIN CONDITION
  What does "solved" look like?
  Who has what balance? What state is set?
  Work backwards from the goal.

Step 2: READ THE FULL CONTRACT CAREFULLY
  Don't skim. Read every line.
  Pay special attention to:
    - Every require() condition
    - Every mapping/state update
    - Access control modifiers
    - External calls
    - Events (they tell you what state changes are expected)

Step 3: TRACE ALL STATE-CHANGING PATHS
  For each function: what state does it change?
  Can that state be changed unexpectedly by combining calls?
  What does each function ASSUME about the state?

Step 4: SPOT THE INVARIANT VIOLATION
  What invariant SHOULD hold?
    "pool.balance >= sum(deposits)"
    "only owner can call this"
    "price oracle can't change by more than 5% per block"
  Can you violate it?

Step 5: BUILD THE EXPLOIT
  Write the attacker contract in Foundry
  Start with the end goal: what final calls drain/win?
  Work backwards: what state do those calls need?
  Build the setup: flash loans, approvals, deposits

Step 6: TEST AND ITERATE
  forge test -vvvv shows full execution trace
  Use console.log() to debug state at each step
  If it reverts: read the exact revert reason
  Common issues: wrong amount, missing approval, wrong order</span></code></div>
</div>

<h2>Reading Other People's Writeups</h2>

<div class="example">
  <div class="example-header">&#x1F4DD; How to Extract Maximum Value from Writeups</div>
  <div class="example-code"><code><span class="code-comment">When reading someone else's CTF solution:

WHAT TO LOOK FOR:
  1. How did they identify the vulnerability?
     → What clues in the code pointed to it?
     → Could you have spotted those same clues?

  2. What was the key insight?
     → Often one sentence: "The balance check uses X but should use Y"
     → Write this insight in your own words

  3. How did they build the exploit?
     → What's the sequence of calls?
     → What approvals were needed first?

  4. What would have PREVENTED this bug?
     → Write the 2-line fix
     → What test would have caught it?

WHAT NOT TO DO:
  ✗ Don't just copy the exploit code
  ✗ Don't read the solution before genuinely trying
  ✗ Don't move on without understanding the root cause

FORMAT FOR YOUR NOTES:
  # Level: [Name]
  # Platform: [Ethernaut / DVDF / etc.]
  # Vulnerability: [Reentrancy / Integer Overflow / etc.]
  # Root Cause: [One sentence]
  # Attack: [Step-by-step sequence]
  # Fix: [How to prevent it]
  # Real World: [Analogous hack with link]</span></code></div>
</div>

<h2>Building Your Personal Vulnerability Pattern Library</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Pattern Library Strategy</div>
  <p>After each CTF challenge (solved or not), add an entry to your personal vulnerability library. Use Notion, Obsidian, or a GitHub repo. Format: vulnerability type → how to identify it in code → exploit technique → prevention. After 50+ CTF challenges, you will have a personal reference that makes you dramatically faster at finding bugs in real audits.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4DA; Example Pattern Library Entry</div>
  <div class="example-code"><code><span class="code-comment">## Vulnerability: Reentrancy via .call

### How to Identify:
  - External .call{value: X}("") before state update
  - msg.sender.call before balances[msg.sender] = 0
  - .call in a withdraw/claim function

### Exploit Technique:
  1. Deploy contract with receive() that calls back withdraw()
  2. Deposit funds to get positive balance
  3. Call withdraw() — triggers receive() before balance zeroed
  4. receive() calls withdraw() again — balance still non-zero
  5. Repeat until pool is drained

### Code Pattern (Red Flag):
  function withdraw(uint amount) external {
      require(balances[msg.sender] >= amount);
      (bool ok,) = msg.sender.call{value: amount}("");  // ← DANGER
      balances[msg.sender] -= amount;  // ← too late
  }

### Prevention:
  - Checks-Effects-Interactions pattern
  - ReentrancyGuard (nonReentrant modifier)
  - Pull payments pattern

### Real World Analogues:
  - The DAO 2016: $60M
  - Lendf.me 2020: $25M
  - Cream Finance 2021: $130M</span></code></div>
</div>

<h2>From CTFs to Real Auditing</h2>

<div class="example">
  <div class="example-header">&#x1F4C8; The Journey: CTFs → Real Audit Work</div>
  <div class="example-code"><code><span class="code-comment">Phase 1: CTF Foundation (2-3 months)
  ✓ Complete Ethernaut levels 1-20
  ✓ Complete DVDF challenges 1-8
  ✓ Complete QuillCTF beginner challenges
  → Output: Pattern library with 30+ vulnerability types

Phase 2: Structured Learning (2-3 months)
  ✓ Cyfrin Updraft Security Course
  ✓ Read OpenZeppelin contracts source code
  ✓ Read major protocol audit reports (Aave, Compound, Uniswap)
  → Output: Understanding of professional audit methodology

Phase 3: First Competitions (2-4 months)
  ✓ Code4rena First Flights (beginner contests)
  ✓ Sherlock beginner contests
  ✓ Focus on reading, not winning — observe what top wardens find
  → Output: Understanding of professional audit reports

Phase 4: Real Auditing (ongoing)
  ✓ Code4rena and Sherlock main contests
  ✓ Immunefi bug bounties
  ✓ Private firm application (Trail of Bits, OZ, Spearbit)
  → Output: Real findings, real payouts

Key insight: CTFs teach you to find the bug.
Real auditing also requires: clear writing, impact assessment,
accurate severity rating, and professional communication.</span></code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Skipping to Harder CTFs Too Fast</div>
  <p>Paradigm CTF challenges solved by brute force memorization without understanding produce almost no skill gain. The goal is not to check boxes — it is to internalize patterns. If you cannot explain the root cause of a vulnerability you just "solved" by following a writeup, you have not actually learned it.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Not Timing Your Attempts</div>
  <p>Real audits are time-limited (3-7 days for competitive contests). Start timing yourself on CTF challenges. If you've spent 4 hours and have no progress, read a hint or one section of a writeup — not the full solution. Learn to calibrate "I should look for hints now" vs "I can figure this out with more time".</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Not Building with Foundry</div>
  <p>Solving Ethernaut in the browser console is fine for early levels. But if you continue solving CTFs via browser scripts for more than the first 5 levels, you are building the wrong muscle memory. Real auditing uses Foundry. Practice building exploit contracts in Foundry from the start.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Platform</th><th>When to Use</th><th>Key Learning</th></tr>
  </thead>
  <tbody>
    <tr><td>Capture The Ether</td><td>After Ethernaut 1-10</td><td>EVM internals, historical bugs</td></tr>
    <tr><td>QuillCTF</td><td>After DVDF</td><td>Modern Solidity patterns, DeFi</td></tr>
    <tr><td>Paradigm CTF</td><td>After 6+ months practice</td><td>Research-level novel attacks</td></tr>
    <tr><td>Mr. Steal Yo Crypto</td><td>After DVDF</td><td>Real protocol clone auditing</td></tr>
    <tr><td>All CTFs</td><td>Continuously</td><td>Pattern recognition = faster auditing</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://capturetheether.com/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3AE;</div>
    <div class="resource-content">
      <div class="resource-type">CTF Platform</div>
      <div class="resource-title">Capture The Ether — Classic Challenges</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://quillctf.super.site/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content">
      <div class="resource-type">CTF Platform</div>
      <div class="resource-title">QuillCTF — Modern DeFi Challenges</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/paradigmxyz/paradigm-ctf-2023" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3C6;</div>
    <div class="resource-content">
      <div class="resource-type">GitHub</div>
      <div class="resource-title">Paradigm CTF 2023 — Challenges Archive</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://mrstealyocrypto.xyz/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F977;</div>
    <div class="resource-content">
      <div class="resource-type">CTF Platform</div>
      <div class="resource-title">Mr. Steal Yo Crypto — Real Protocol Clones</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/Rari-Capital/solmate" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference Code</div>
      <div class="resource-title">Solmate — Well-Written Reference Contracts to Study</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
