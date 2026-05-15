---
layout: lesson
title: "Free Comprehensive Courses"
lesson_id: "l9-1"
lesson_slug: "free-courses"
chapter_id: 9
lesson_order: 1
level: intermediate
time: "ongoing"
---

<p>After CTF challenges, structured courses fill knowledge gaps and teach industry best practices. All resources in this lesson are <strong>completely free</strong> — and the free options in Web3 security are genuinely world-class. The top auditors in the industry built their skills using these exact resources.</p>

<div class="note tip">
  <div class="note-title">&#x1F4A1; How to Use This Lesson</div>
  <p>You do not need to take all of these courses. The recommended path is: <strong>Cyfrin Updraft first</strong>, then supplement with specific resources for gaps in your knowledge. Do not take 5 courses simultaneously — depth beats breadth for skill development.</p>
</div>

<h2>1. Cyfrin Updraft — The Gold Standard</h2>

<p>Created by Patrick Collins (ex-Chainlink) and Tincho (The Red Guild), Cyfrin Updraft is the most comprehensive free security curriculum available. Period. If you only take one course, take this one.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Course Module</th><th>Duration</th><th>What You'll Build/Learn</th></tr>
  </thead>
  <tbody>
    <tr><td>Blockchain Basics</td><td>4 hours</td><td>Cryptography, consensus, EVM fundamentals</td></tr>
    <tr><td>Solidity Fundamentals</td><td>8 hours</td><td>Full Solidity syntax, testing with Foundry</td></tr>
    <tr><td>Smart Contract Development</td><td>12 hours</td><td>DeFi protocols: stablecoins, DEX, lending</td></tr>
    <tr><td>Security and Auditing</td><td>24+ hours</td><td>Full audit methodology, 5 complete audits</td></tr>
    <tr><td>Advanced Security</td><td>16+ hours</td><td>Assembly, Yul, EVM deep dives, MEV</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F3AF; Cyfrin Updraft Security Course — What You Get</div>
  <div class="example-code"><code><span class="code-comment">The Security and Auditing module teaches:

1. Audit methodology (not just "find bugs"):
   - Reading documentation first
   - Scoping: what's in scope, what's out
   - Writing effective reports
   - Severity classification
   - Communication with development teams

2. 5 complete audits you perform yourself:
   - PasswordStore (simple, 2 bugs)
   - PuppyRaffle (reentrancy, randomness, DoS)
   - TSwap (AMM, price oracle)
   - Boss Bridge (bridge security, L1/L2)
   - Thunder Loan (flash loans, ERC-4626)

3. Guest lectures from industry:
   - Trail of Bits: formal verification
   - Sigma Prime: consensus layer security
   - Guardian Audits: DeFi auditing methodology

4. Tools deep dive:
   - Slither (static analysis)
   - Echidna (fuzzing)
   - Foundry (testing)
   - Aderyn (Rust-based analysis)

URL: https://updraft.cyfrin.io/</span></code></div>
</div>

<h2>2. Patrick Collins — Full Course on YouTube</h2>

<p>The legendary Solidity and Foundry full course on YouTube. Over 30 hours of content covering everything from Remix IDE basics to advanced Foundry testing and DeFi protocol development. This is the course that launched thousands of Web3 careers.</p>

<div class="example">
  <div class="example-header">&#x1F4FA; Patrick Collins YouTube Course — Content Breakdown</div>
  <div class="example-code"><code><span class="code-comment">Course: "Learn Solidity, Blockchain Development, & Smart Contracts | Powered By AI"

Hours 0-6: Solidity Basics
  - What is a blockchain?
  - Writing your first contract in Remix
  - Variables, functions, mappings
  - Storage: memory, calldata, storage

Hours 6-16: Foundry Fundamentals
  - Setting up Foundry
  - Testing with forge test
  - Deploying with forge script
  - Gas optimization techniques
  - 3 full projects: Fund Me, Lottery, ERC-20

Hours 16-26: DeFi and Advanced Topics
  - How Uniswap works
  - Stablecoins and DAI mechanics
  - Cross-chain bridges
  - Merkle trees and proofs
  - Signatures and EIP-712

Hours 26-32: Security
  - Common vulnerability patterns
  - Writing security-focused tests
  - Using Slither for static analysis
  - Audit workflow overview

After this course: You can build, test, and deploy
  → Move to Cyfrin Updraft Security for the auditing layer</span></code></div>
</div>

<h2>3. Secureum Bootcamp — Community Legend</h2>

<p>Secureum is a highly intensive community-run security education program. The free materials (RACE exams and documentation) are among the most important resources for anyone serious about Ethereum security.</p>

<div class="example">
  <div class="example-header">&#x1F393; Secureum Bootcamp Materials</div>
  <div class="example-code"><code><span class="code-comment">What Secureum Offers (Free):

1. RACE Exams (Regular Audit Competitive Exam)
   - Monthly 8-question multiple choice exam
   - Top scorers get public recognition
   - Questions sourced from real audit findings
   - Archive: https://ventral.digital/posts/2022/8/14/rareskills-solidity-riddles

2. Epoch0 Free Content:
   - Ethereum 101 (200+ slides)
   - Solidity 101 (200+ slides)
   - Solidity 201 (advanced, 200+ slides)
   - Security pitfalls (300+ pitfalls documented)
   - Audit techniques and findings

3. Community:
   - Discord server with thousands of security researchers
   - Weekly discussion threads on recent exploits

Quality of free materials: EXCEPTIONAL
   - Used by professional auditors as reference
   - More complete than most paid courses
   - Regularly updated

URL: https://secureum.xyz/
RACE archive: search "Secureum RACE" on GitHub</span></code></div>
</div>

<h2>4. Ethereum.org Developer Docs — The Official Source</h2>

<p>When you need authoritative information about how Ethereum works, there is only one source: the official Ethereum documentation. Particularly valuable for understanding EVM mechanics, transaction lifecycle, and consensus.</p>

<div class="example">
  <div class="example-header">&#x1F4DA; ethereum.org — What to Read and When</div>
  <div class="example-code"><code><span class="code-comment">Key sections for security auditors:

ethereum.org/developers/docs/
  ├── intro-to-ethereum/          ← Start here if brand new
  ├── accounts/                   ← EOAs vs contracts
  ├── transactions/               ← Transaction structure
  ├── blocks/                     ← Block structure
  ├── gas/                        ← Gas mechanics
  ├── evm/                        ← EVM opcodes and execution
  ├── smart-contracts/            ← Solidity overview
  ├── standards/tokens/erc-20/    ← ERC-20 standard (most used)
  ├── standards/tokens/erc-721/   ← NFT standard
  └── consensus-mechanisms/       ← PoS mechanics

Most important for auditors:
  1. EVM docs: understanding opcode costs and behavior
  2. Transaction docs: understanding msg.sender, tx.origin, value
  3. ABI specification: understanding how calls are encoded

The ABI spec is particularly important:
  → How function selectors work
  → How arguments are encoded
  → Why selector clashes happen</span></code></div>
</div>

<h2>5. OpenZeppelin Learn — Contract Patterns Reference</h2>

<p>OpenZeppelin maintains a comprehensive library of audited, battle-tested smart contract patterns. Reading their source code and documentation is one of the best ways to learn what "correct" looks like.</p>

<div class="example">
  <div class="example-header">&#x1F6E1;&#xFE0F; OpenZeppelin — Essential Resources for Auditors</div>
  <div class="example-code"><code><span class="code-comment">OpenZeppelin Contracts Library:
  https://docs.openzeppelin.com/contracts/5.x/

Essential contracts to read and understand:
  Access Control:
    - Ownable.sol         ← Simplest ownership pattern
    - AccessControl.sol   ← Role-based access (RBAC)
    - Pausable.sol        ← Emergency pause mechanism

  Token Standards:
    - ERC20.sol           ← Full ERC-20 implementation
    - ERC721.sol          ← NFT implementation
    - ERC1155.sol         ← Multi-token standard

  Finance/DeFi:
    - VestingWallet.sol   ← Vesting patterns
    - PaymentSplitter.sol ← Revenue sharing

  Proxy Patterns:
    - TransparentProxy    ← Most common proxy type
    - UUPS Proxy          ← Upgrade logic in implementation
    - ERC1967Storage      ← Storage slots for proxy

  Security:
    - ReentrancyGuard.sol ← nonReentrant modifier
    - SafeERC20.sol       ← Safe token transfer wrappers
    - MerkleProof.sol     ← Allowlist patterns

Why read OZ source: It shows you what "correct" looks like.
When auditing a fork of OZ contracts, any deviation is a finding.</span></code></div>
</div>

<h2>6. CryptoZombies — Gamified Solidity Introduction</h2>

<p>If you are completely new to Solidity and want to learn through a game-like experience, CryptoZombies is an excellent starting point. You build a "zombie game" on Ethereum while learning Solidity syntax progressively.</p>

<div class="example">
  <div class="example-header">&#x1F9DF; CryptoZombies — What It Teaches</div>
  <div class="example-code"><code><span class="code-comment">Lesson 1: Solidity Basics
  - contracts, state variables, functions
  - uint, structs, arrays

Lesson 2: Data Types
  - mappings, addresses, msg.sender
  - storage vs memory

Lesson 3: Advanced Solidity
  - function modifiers, events, payable
  - interfaces and multiple contracts

Lesson 4: Zombie Battle System
  - calling contracts, libraries

Lesson 5-6: Advanced (Web3.js, ERC-721)
  - Interacting via JavaScript
  - NFT standard implementation

Best for: Complete beginners who want a fun on-ramp
Not best for: People who already know a programming language
             → They should go straight to Cyfrin Updraft

URL: https://cryptozombies.io/</span></code></div>
</div>

<h2>7. LearnWeb3.io — Structured Learning Path</h2>

<p>LearnWeb3 provides a structured curriculum from beginner to senior level, with both Solidity and security tracks. Good for those who want a defined path with clear milestones.</p>

<h2>Recommended Learning Path by Goal</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Week</th><th>Resource</th><th>Goal</th><th>Hours</th></tr>
  </thead>
  <tbody>
    <tr><td>1-2</td><td>Cyfrin Updraft — Blockchain Basics + Solidity 101</td><td>Understand the foundation</td><td>20h</td></tr>
    <tr><td>3-4</td><td>Cyfrin Updraft — Foundry Fundamentals</td><td>Write and test Solidity</td><td>20h</td></tr>
    <tr><td>5-6</td><td>Ethernaut (levels 1-15)</td><td>Practice vulnerability patterns</td><td>30h</td></tr>
    <tr><td>7-8</td><td>Cyfrin Updraft — Security Course (start)</td><td>Learn audit methodology</td><td>20h</td></tr>
    <tr><td>9-10</td><td>DVDF challenges 1-6</td><td>DeFi attack patterns</td><td>30h</td></tr>
    <tr><td>11-12</td><td>Cyfrin Updraft — Complete 5 audits</td><td>End-to-end audit practice</td><td>30h</td></tr>
    <tr><td>13-16</td><td>Secureum RACE exams + OpenZeppelin reading</td><td>Fill knowledge gaps</td><td>40h</td></tr>
    <tr><td>17+</td><td>Code4rena First Flights / Sherlock contests</td><td>Real competition auditing</td><td>Ongoing</td></tr>
  </tbody>
</table>

<h2>How to Take Notes Effectively</h2>

<div class="example">
  <div class="example-header">&#x1F4DD; Note-Taking System for Security Learning</div>
  <div class="example-code"><code><span class="code-comment">Tool recommendation: Obsidian (free, local markdown, linkable notes)
Alternative: Notion (free tier), GitHub wiki

Folder structure:
  /vulnerabilities/         ← One file per vulnerability type
    reentrancy.md
    integer-overflow.md
    oracle-manipulation.md
  /protocols/               ← Notes on DeFi protocol mechanics
    uniswap-v2.md
    aave-v3.md
  /findings/                ← Your own findings from CTFs/audits
    [date]-[protocol]-[finding].md
  /tools/                   ← Commands and usage notes
    foundry-cheatsheet.md
    slither-tips.md

For each vulnerability, record:
  - Name and category
  - Code pattern (what does vulnerable code look like?)
  - Exploit technique (how do you prove it?)
  - Detection tips (what to search for in an audit?)
  - Prevention (what's the correct fix?)
  - Real world examples (with dollar amounts and links)</span></code></div>
</div>

<h2>Building Projects While Learning</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Don't Just Follow Along — Build Your Own</div>
  <p>The most dangerous learning trap: completing a course tutorial by following each step, then discovering you cannot build anything on your own. After each major section, close the tutorial and try to rebuild what you just learned from memory. Then check the tutorial for what you missed. This active recall approach produces 4x better retention than passive watching.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F528; Projects to Build Alongside Courses</div>
  <div class="example-code"><code><span class="code-comment">Project 1 (after Solidity basics):
  Build a simple ERC-20 token WITHOUT using OpenZeppelin
  Requirements: mint, burn, transfer, approve, transferFrom
  Then: compare your implementation to OpenZeppelin's ERC20.sol
  Finding: every difference between yours and OZ is a potential vulnerability

Project 2 (after Foundry basics):
  Port your ERC-20 to Foundry tests
  Write: happy path tests, edge case tests, fuzz tests
  Goal: achieve 100% line coverage

Project 3 (after security course):
  Find an old, simple audit report (Code4rena archive)
  Read the protocol without reading the findings
  Try to find the bugs yourself
  Compare your list to the official findings

Project 4 (ongoing):
  Weekly: read 1 post-mortem from rekt.news
  Reproduce the exploit in Foundry (mainnet fork)
  Write a blog post explaining what happened</span></code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Course Hopping Without Completing</div>
  <p>Starting Cyfrin Updraft, then switching to Patrick Collins' YouTube, then starting the Secureum materials — without completing any of them. The value is in completion and building projects. Pick one primary course and finish it. Use others only to supplement specific gaps.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Taking Notes Without Reviewing Them</div>
  <p>Notes that are never reviewed are just expensive bookmarks. Schedule a weekly review: open your vulnerability library, pick 3 entries, and test yourself. Can you write the vulnerable code pattern from memory? Can you write the exploit? Regular review converts "I've seen this" into "I will always spot this".</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Skipping the Math</div>
  <p>Security auditing involves reading economic incentives, AMM math, and protocol invariants. You don't need to be a mathematician, but you must be comfortable with basic algebra and be willing to reason through formulas. Protocols that involve <code>x * y = k</code>, interest rate models, or reward distribution math require you to verify the math manually — calculators are fine, but understand what you're calculating.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Resource</th><th>Best For</th><th>Time Investment</th><th>Priority</th></tr>
  </thead>
  <tbody>
    <tr><td>Cyfrin Updraft</td><td>Complete security curriculum</td><td>80+ hours</td><td>1st — do this first</td></tr>
    <tr><td>Patrick Collins YouTube</td><td>Solidity + Foundry from scratch</td><td>30+ hours</td><td>If new to coding</td></tr>
    <tr><td>Secureum RACE Exams</td><td>Test and benchmark your knowledge</td><td>Monthly practice</td><td>Ongoing supplement</td></tr>
    <tr><td>OpenZeppelin Docs</td><td>Reference for "correct" patterns</td><td>10 hours reading</td><td>Essential reference</td></tr>
    <tr><td>ethereum.org Docs</td><td>Authoritative EVM knowledge</td><td>10 hours reading</td><td>Foundational reference</td></tr>
    <tr><td>CryptoZombies</td><td>Fun beginner on-ramp</td><td>10 hours</td><td>Only if brand new</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://updraft.cyfrin.io/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F393;</div>
    <div class="resource-content">
      <div class="resource-type">Course Platform</div>
      <div class="resource-title">Cyfrin Updraft — Free Security Curriculum</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.youtube.com/@PatrickAlphaC" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4FA;</div>
    <div class="resource-content">
      <div class="resource-type">YouTube Channel</div>
      <div class="resource-title">Patrick Collins — Solidity and Foundry Full Course</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://secureum.xyz/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F512;</div>
    <div class="resource-content">
      <div class="resource-type">Community Course</div>
      <div class="resource-title">Secureum — RACE Exams + Free Learning Materials</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">OpenZeppelin — Reference Contract Library</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/docs/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Ethereum.org — Official Developer Documentation</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
