---
layout: lesson
title: "Building Your Reputation as an Auditor"
lesson_id: "l8-4"
lesson_slug: "building-reputation"
chapter_id: 8
lesson_order: 4
level: advanced
time: "30 min"
---

<p>In smart contract security, reputation is everything. The difference between earning $20K per year from competitive audits and $200K per year from private audits is almost entirely determined by reputation — who knows your work, what they think of its quality, and how prominently you appear in the places top protocols look for auditors. This lesson is about building that reputation deliberately, compounding it over time, and turning it into a sustainable career.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Why Reputation Matters More Than Skill</div>
  <p>Two auditors with identical technical skills will have very different career trajectories if one publishes writeups, engages publicly, and builds relationships while the other audits in silence. Private audit firms and protocols looking for solo auditors search for visible, verified track records. A public GitHub with 10 well-written reports is worth more than 100 anonymous contest submissions when applying for private work.</p>
</div>

<h2>Public Writeups: Your Most Powerful Reputation Asset</h2>

<p>After every contest ends and results are published, write a detailed technical writeup of your best finding (or even a finding you missed, explaining why). Writeups serve three audiences: protocols evaluating you for private work, other auditors who will share your content, and your future self who will reference the pattern again.</p>

<div class="example">
  <div class="example-header">&#x1F50D; What Makes a Great Security Writeup</div>
  <div class="example-code"><code>
<span class="code-comment">// Structure of a high-quality post-contest writeup:</span>

<span class="code-comment">// 1. CONTEXT (2-3 paragraphs)</span>
<span class="code-comment">//    - What does the protocol do?</span>
<span class="code-comment">//    - What was the scope of the audit?</span>
<span class="code-comment">//    - Brief overview of your approach</span>

<span class="code-comment">// 2. THE FINDING (core of the writeup)</span>
<span class="code-comment">//    - What is the vulnerability? Explain to a smart beginner.</span>
<span class="code-comment">//    - Walk through the code with annotated snippets</span>
<span class="code-comment">//    - Show WHY this is exploitable (not just THAT it is)</span>

<span class="code-comment">// 3. THE PROOF OF CONCEPT</span>
<span class="code-comment">//    - Full working Foundry test, copy-pasteable</span>
<span class="code-comment">//    - Expected output with explanation</span>

<span class="code-comment">// 4. THE FIX</span>
<span class="code-comment">//    - Show the before and after code</span>
<span class="code-comment">//    - Explain WHY the fix works</span>

<span class="code-comment">// 5. LESSONS LEARNED</span>
<span class="code-comment">//    - What pattern should readers look for in future audits?</span>
<span class="code-comment">//    - What made this hard to find? What made it click?</span>
<span class="code-comment">//    - Related vulnerabilities or resources</span>

<span class="code-comment">// What makes readers share it:</span>
<span class="code-comment">// - The "aha!" moment is clear and satisfying</span>
<span class="code-comment">// - Non-experts can follow the logic</span>
<span class="code-comment">// - The PoC actually runs</span>
<span class="code-comment">// - The pattern generalizes to other protocols</span>
  </code></div>
</div>

<h2>Where to Publish</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Platform</th><th>Audience</th><th>Advantages</th><th>Best For</th></tr>
  </thead>
  <tbody>
    <tr><td>GitHub Pages / Jekyll</td><td>Technical developers, auditors</td><td>Version-controlled, free, professional</td><td>Long-form technical writeups, portfolio site</td></tr>
    <tr><td>Hashnode</td><td>Broader developer community</td><td>SEO-friendly, built-in audience, custom domain</td><td>Regular posts, beginners wanting discoverability</td></tr>
    <tr><td>Mirror.xyz</td><td>Web3-native audience</td><td>On-chain publishing, crypto-native community</td><td>Web3 security content, connecting with DeFi community</td></tr>
    <tr><td>Substack</td><td>General + professional</td><td>Email list building, paid subscriptions possible</td><td>Regular newsletter format, building subscriber base</td></tr>
    <tr><td>Twitter / X thread</td><td>Crypto Twitter, broad reach</td><td>Immediate virality potential, direct community engagement</td><td>Short-form summaries linking to longer writeups</td></tr>
  </tbody>
</table>

<h2>Twitter/X Strategy for Security Researchers</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Building a Twitter Presence in Web3 Security</div>
  <div class="example-code"><code>
<span class="code-comment">// Content types that build followers in Web3 security:</span>

<span class="code-comment">// 1. EXPLOIT EXPLAINERS (highest engagement)</span>
<span class="code-comment">//    When a new exploit happens: be one of the first to explain it clearly</span>
<span class="code-comment">//    Thread format: "How the [Protocol] $XM hack worked, explained:"</span>
<span class="code-comment">//    Show the vulnerable code, the attack flow, the root cause</span>
<span class="code-comment">//    This positions you as someone who understands attacks deeply</span>

<span class="code-comment">// 2. FINDING ANNOUNCEMENTS</span>
<span class="code-comment">//    After contest results are public:</span>
<span class="code-comment">//    "I found a [severity] bug in [Protocol] contest — here's how:"</span>
<span class="code-comment">//    Link to your full writeup</span>
<span class="code-comment">//    Never share findings before the contest ends — always wait</span>

<span class="code-comment">// 3. EDUCATIONAL CONTENT</span>
<span class="code-comment">//    "Most auditors miss this ERC20 edge case:" + code snippet</span>
<span class="code-comment">//    "The correct way to use Chainlink latestRoundData():" + code</span>
<span class="code-comment">//    Bite-sized, immediately useful, shareable</span>

<span class="code-comment">// 4. ENGAGEMENT</span>
<span class="code-comment">//    Reply to posts from: @PatrickAlphaC, @pcaversaccio, @0xOwenThurm,</span>
<span class="code-comment">//    @bytes032, @0xnevi, @pashovkrum, @berndartmueller</span>
<span class="code-comment">//    Add value in replies — corrections, additional context, examples</span>
<span class="code-comment">//    DM top auditors after they post something you found valuable</span>

<span class="code-comment">// Realistic timeline:</span>
<span class="code-comment">// Month 1-3: Posting consistently → 100-500 followers</span>
<span class="code-comment">// Month 4-6: First viral thread → 1K-5K followers</span>
<span class="code-comment">// Month 7-12: Recognized in community → inbound DMs from protocols</span>
  </code></div>
</div>

<h2>GitHub Profile: Your Technical Portfolio</h2>

<div class="example">
  <div class="example-header">&#x1F50D; GitHub Profile Structure for Auditors</div>
  <div class="example-code"><code>
<span class="code-comment">// Recommended GitHub repository structure:</span>

<span class="code-comment">// repo: audit-reports/</span>
<span class="code-comment">// ├── README.md (table of all your audits with links and payout amounts)</span>
<span class="code-comment">// ├── 2024-01-protocol-name/</span>
<span class="code-comment">// │   ├── report.md (your formatted finding reports)</span>
<span class="code-comment">// │   └── poc/</span>
<span class="code-comment">// │       └── ReentrancyTest.t.sol</span>
<span class="code-comment">// └── 2024-02-another-protocol/</span>

<span class="code-comment">// repo: ctf-solutions/</span>
<span class="code-comment">// ├── ethernaut/ (completed levels with writeups)</span>
<span class="code-comment">// ├── damn-vulnerable-defi/ (completed with explanations)</span>
<span class="code-comment">// └── curta-puzzles/ (on-chain CTF solutions)</span>

<span class="code-comment">// repo: security-tools/</span>
<span class="code-comment">// ├── slither-detectors/ (custom detectors you've written)</span>
<span class="code-comment">// ├── foundry-templates/ (audit test templates)</span>
<span class="code-comment">// └── oracle-checker/ (your oracle validation helper library)</span>

<span class="code-comment">// Profile README.md should include:</span>
<span class="code-comment">// - One-line bio: "Smart contract security researcher | Code4rena Top 20"</span>
<span class="code-comment">// - Total value of bugs found (if significant)</span>
<span class="code-comment">// - Links to top 3 writeups</span>
<span class="code-comment">// - Audit contest leaderboard positions</span>
<span class="code-comment">// - Contact info (Twitter, email for private audits)</span>
  </code></div>
</div>

<h2>Competitive Platform Rankings</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; How Leaderboards Work</div>
  <p><strong>Code4rena:</strong> Ranking is based on "H/M score" — a weighted sum of High and Medium findings, normalized to exclude duplicates. Top 10 auditors on the leaderboard receive invitations to private competitions (Code4rena "Pro League") with much higher prize pools and less competition.<br><br>
  <strong>Sherlock Watson:</strong> Staking-based system — you stake your own USDC as a Watson, and your payout multiplier increases based on historical accuracy rate. Accurate Watsons who consistently find valid bugs earn more per finding. Poor accuracy (submitting invalid findings) reduces your multiplier.<br><br>
  Both platforms have transparent public leaderboards — your ranking is visible to anyone, including private audit firms evaluating candidates.</p>
</div>

<h2>Getting into a Security Team</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Paths from Solo Auditor to Team/Firm</div>
  <div class="example-code"><code>
<span class="code-comment">// PATH 1: Solo → Informal Team</span>
<span class="code-comment">// Find 2-3 auditors at similar skill level</span>
<span class="code-comment">// Agree to audit the same contests together</span>
<span class="code-comment">// Share findings, build complementary expertise</span>
<span class="code-comment">// Eventually formalize as a named team on C4/Sherlock</span>
<span class="code-comment">// Named teams get team profiles on leaderboards</span>

<span class="code-comment">// PATH 2: Apprenticeship Programs</span>
<span class="code-comment">// yAcademy: yacademy.dev — competitive fellowship program</span>
<span class="code-comment">//   Apply → selected candidates audit real protocols with mentorship</span>
<span class="code-comment">//   Acceptance rate: ~5-10% of applicants</span>
<span class="code-comment">//   Prerequisites: demonstrated independent findings</span>

<span class="code-comment">// Spearbit Residency: spearbit.com</span>
<span class="code-comment">//   Senior-level program for experienced auditors</span>
<span class="code-comment">//   Requires: strong contest track record or prior firm experience</span>

<span class="code-comment">// PATH 3: Applying to Audit Firms</span>
<span class="code-comment">// Tier 1 (Trail of Bits, Consensys Diligence, Zellic, Spearbit):</span>
<span class="code-comment">// - Requires: 2+ years of demonstrable security work</span>
<span class="code-comment">// - Requires: technical interview + audit exercise</span>

<span class="code-comment">// Tier 2 (Cyfrin, Pashov, Sherlock Team, Cantina Security):</span>
<span class="code-comment">// - Requires: strong contest leaderboard presence</span>
<span class="code-comment">// - Requires: public writeups showing analytical quality</span>
<span class="code-comment">// - Pathway: DM the firm founders on Twitter with your portfolio</span>

<span class="code-comment">// Tip: Most firm hires happen via personal referral</span>
<span class="code-comment">// Building relationships with existing firm members is the fastest path</span>
  </code></div>
</div>

<h2>Realistic Earnings Timeline</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Milestone</th><th>Realistic Timeline</th><th>Typical Earnings</th><th>Key Unlock</th></tr>
  </thead>
  <tbody>
    <tr><td>First valid finding (Low/Med)</td><td>1-3 months</td><td>$50-$500</td><td>Proves you can find real bugs</td></tr>
    <tr><td>Consistent Medium findings</td><td>3-6 months</td><td>$500-$3K/contest</td><td>Public writeup portfolio building</td></tr>
    <tr><td>First High finding</td><td>4-8 months</td><td>$2K-$15K/finding</td><td>Top 50 on C4 leaderboard; DMs from protocols</td></tr>
    <tr><td>Top 20 leaderboard (C4/Sherlock)</td><td>9-18 months</td><td>$5K-$30K/contest</td><td>Private audit invitations, firm interest</td></tr>
    <tr><td>Private audit practice</td><td>12-24 months</td><td>$15K-$60K/audit (1-2 weeks)</td><td>$100K+ annual income achievable</td></tr>
    <tr><td>Team/firm position</td><td>18-36 months</td><td>$120K-$300K+ salary</td><td>Full-time security career</td></tr>
  </tbody>
</table>

<h2>Communities to Join</h2>

<div class="example">
  <div class="example-header">&#x1F50D; Key Communities for Security Researchers</div>
  <div class="example-code"><code>
<span class="code-comment">// DISCORD SERVERS (join all of these):</span>
<span class="code-comment">// Code4rena Discord: discord.gg/code4rena</span>
<span class="code-comment">// - #wardens channel: post questions, share findings after contests end</span>
<span class="code-comment">// - Watch for: #new-contest announcements</span>

<span class="code-comment">// Secureum Discord: discord.gg/secureum</span>
<span class="code-comment">// - Weekly RACE quizzes: 16 questions on Solidity security concepts</span>
<span class="code-comment">// - Best way to test and improve knowledge systematically</span>
<span class="code-comment">// - Epoch programs: structured 8-week learning cohorts</span>

<span class="code-comment">// The Auditor's Guild: discord.gg/auditorsguild</span>
<span class="code-comment">// - Peer-to-peer community of working auditors</span>
<span class="code-comment">// - Good for: teaming up, sharing resources, referrals</span>

<span class="code-comment">// TELEGRAM:</span>
<span class="code-comment">// ETHSecurity: t.me/ETHSecurity</span>
<span class="code-comment">// - Real-time discussion of exploits and security news</span>
<span class="code-comment">// - Industry professionals, very high signal</span>

<span class="code-comment">// TWITTER LISTS to follow:</span>
<span class="code-comment">// - "Web3 Security Researchers" — list maintained by community members</span>
<span class="code-comment">// - @immunefi (for bug bounty news)</span>
<span class="code-comment">// - @code4rena (for contest announcements)</span>
<span class="code-comment">// - @sherlockdefi (for Sherlock audits)</span>
<span class="code-comment">// - @PeckShieldAlert, @CertiKAlert (for real-time exploit news)</span>
  </code></div>
</div>

<h2>Contributing to Open-Source Security</h2>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Open-Source Contribution as Reputation Signal</div>
  <p>Contributing to security tools signals three things to hiring firms: (1) you are technical enough to improve existing tools, (2) you care about the community beyond your own earnings, and (3) you are engaged with the state of the art in automated analysis. Even small contributions (a new Slither detector, a documentation fix, a bug report in a security tool) are noticed by the people who maintain those tools — who are often the same people hiring for security teams.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; Open-Source Security Contribution Ideas</div>
  <div class="example-code"><code>
<span class="code-comment">// LOW BARRIER: Documentation and issue reporting</span>
<span class="code-comment">// - File a Slither issue when you find a false positive pattern</span>
<span class="code-comment">// - Improve OpenZeppelin documentation with better security notes</span>
<span class="code-comment">// - Write a blog post explaining how a Slither detector works</span>

<span class="code-comment">// MEDIUM BARRIER: Test suite contributions</span>
<span class="code-comment">// - Add edge case tests to OpenZeppelin security test suites</span>
<span class="code-comment">// - Contribute CTF challenge solutions with writeups to GitHub</span>
<span class="code-comment">// - Create a "vulnerable contract" example for a new attack pattern</span>

<span class="code-comment">// HIGH BARRIER: Tooling contributions</span>
<span class="code-comment">// - Write a custom Slither detector for a pattern you discovered</span>
<span class="code-comment">// Example: Detector for missing Chainlink circuit breaker check</span>

<span class="code-comment">// slither/detectors/my_detector.py (Python)</span>
<span class="code-comment">// from slither.detectors.abstract_detector import AbstractDetector</span>
<span class="code-comment">// class MissingChainlinkCircuitBreakerCheck(AbstractDetector):</span>
<span class="code-comment">//     NAME = "chainlink-circuit-breaker"</span>
<span class="code-comment">//     HELP = "Missing Chainlink circuit breaker bounds check"</span>
<span class="code-comment">//     IMPACT = DetectorClassification.HIGH</span>
<span class="code-comment">// ...</span>

<span class="code-comment">// PR this to Slither: https://github.com/crytic/slither</span>
<span class="code-comment">// If merged: your name in the tool used by thousands of auditors</span>
  </code></div>
</div>

<h2>CTF Competitions as Portfolio Builders</h2>

<p>Capture the Flag (CTF) competitions are security challenges with specific exploit targets. Unlike real audits, CTFs have clear right answers and publicly verifiable solutions. They are excellent portfolio pieces because anyone can clone the repository and verify that your solution works.</p>

<div class="example">
  <div class="example-header">&#x1F50D; Key CTFs for Smart Contract Security</div>
  <div class="example-code"><code>
<span class="code-comment">// BEGINNER-FRIENDLY CTFs:</span>

<span class="code-comment">// Ethernaut (OpenZeppelin)</span>
<span class="code-comment">// ethernaut.openzeppelin.com</span>
<span class="code-comment">// 29 levels from simple (Fallback) to advanced (Motorbike, Dex2)</span>
<span class="code-comment">// Perfect starting point — guided, browser-based</span>

<span class="code-comment">// Damn Vulnerable DeFi</span>
<span class="code-comment">// damnvulnerabledefi.xyz</span>
<span class="code-comment">// 18 challenges mimicking real DeFi protocol vulnerabilities</span>
<span class="code-comment">// Best for: lending, flash loans, governance, DEX exploits</span>
<span class="code-comment">// Write Foundry solutions — post on GitHub with writeups</span>

<span class="code-comment">// ADVANCED CTFs:</span>

<span class="code-comment">// Curta Puzzles</span>
<span class="code-comment">// curta.sh</span>
<span class="code-comment">// On-chain CTF: solve on-chain to claim the solution NFT</span>
<span class="code-comment">// Proof you solved it is on-chain and publicly verifiable forever</span>

<span class="code-comment">// Paradigm CTF</span>
<span class="code-comment">// Annual event by Paradigm (top crypto VC)</span>
<span class="code-comment">// Very hard — but top performers get noticed by Paradigm and their portfolio</span>

<span class="code-comment">// How to use CTF solutions as portfolio:</span>
<span class="code-comment">// 1. Solve the challenge</span>
<span class="code-comment">// 2. Write a clear explanation: what was the vulnerability?</span>
<span class="code-comment">// 3. Show your solution code (Foundry test)</span>
<span class="code-comment">// 4. Publish on GitHub with good README</span>
<span class="code-comment">// 5. Tweet the writeup: tag the CTF creators</span>
<span class="code-comment">// CTF creators often retweet good writeups → massive exposure</span>
  </code></div>
</div>

<h2>Private Audit Pricing: What to Charge</h2>

<div class="note info">
  <div class="note-title">&#x1F4D6; Private Audit Rates in 2024-2025</div>
  <p>Private audit rates vary enormously based on reputation, timing, and protocol complexity. As a rough guide: a solo auditor with 6-12 months of verifiable contest experience charges $5K-$15K per week of work. At 12-24 months with Top 50 leaderboard position: $15K-$40K per week. Established senior auditors at boutique firms or with strong solo brands: $40K-$80K per week. These rates are per-auditor, not per-firm. The limiting factor is always reputation and demand, not technical skill — good auditors have a 2-3 month waitlist.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F50D; First Private Audit: How to Price and Structure</div>
  <div class="example-code"><code>
<span class="code-comment">// When your first private audit inquiry arrives:</span>

<span class="code-comment">// 1. SCOPE ASSESSMENT (ask the protocol)</span>
<span class="code-comment">// - How many lines of code are in scope?</span>
<span class="code-comment">// - How complex is the protocol (standard ERC20 vs novel mechanism)?</span>
<span class="code-comment">// - Are there external dependencies to review?</span>
<span class="code-comment">// - Has there been a prior audit? (affects how much ground to cover)</span>
<span class="code-comment">// - What is the timeline? (rushed timelines cost more)</span>

<span class="code-comment">// 2. TIME ESTIMATE (your honest assessment)</span>
<span class="code-comment">// Rule of thumb: 1 hour per 100 SLOC for thorough review</span>
<span class="code-comment">// 1000 SLOC = ~10 hours of core review</span>
<span class="code-comment">// Add: 20% for documentation, 20% for PoC writing, 10% for report</span>
<span class="code-comment">// 1000 SLOC → ~15 hours total → quote 2 days of work</span>

<span class="code-comment">// 3. PRICING</span>
<span class="code-comment">// Early career: $150-300/hour (to be competitive and build track record)</span>
<span class="code-comment">// With experience: $300-600/hour</span>
<span class="code-comment">// Top tier: $600-1500/hour</span>

<span class="code-comment">// 4. STRUCTURE</span>
<span class="code-comment">// 50% upfront (non-refundable if you do the work)</span>
<span class="code-comment">// 50% on delivery of draft report</span>
<span class="code-comment">// Include: one round of fix verification at no extra charge</span>
<span class="code-comment">// Exclude: continuous monitoring, on-call support</span>

<span class="code-comment">// 5. DELIVERABLES</span>
<span class="code-comment">// Written report with all findings (Critical through Informational)</span>
<span class="code-comment">// Foundry PoC tests for High/Critical findings</span>
<span class="code-comment">// Summary document for non-technical readers</span>
<span class="code-comment">// Fix verification report after protocol implements recommendations</span>
  </code></div>
</div>

<h2>The Long Game: Reputation Compounds</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Consistency Beats Intensity</div>
  <p>The most successful auditors in the field are not those who had one spectacular finding. They are those who showed up every week for two years — auditing consistently, writing regularly, engaging genuinely. Reputation in security compounds like interest: each writeup links to the next, each community relationship generates referrals, each public finding raises your profile. The person who publishes one writeup per month for 18 months will have an order of magnitude more visibility than someone who writes 18 posts in one month and disappears. Build habits, not sprints.</p>
</div>

<h2>Navigating the Path from Solo to Team</h2>

<p>Most auditors begin as solo competitors in contests. The natural progression is toward collaborative team auditing — either as part of a small independent team, as an apprentice at an established firm, or eventually running your own firm. Each step requires reputation as its entry ticket.</p>

<div class="example">
  <div class="example-header">&#x1F50D; The Career Progression Ladder</div>
  <div class="example-code"><code>
<span class="code-comment">// Stage 1: Solo Contestant (0-12 months)</span>
<span class="code-comment">// Platform: C4, Sherlock, Cantina</span>
<span class="code-comment">// Income: $0-$30K/year</span>
<span class="code-comment">// Goal: Build leaderboard position, publish first writeups</span>
<span class="code-comment">// Milestone: First High finding, first paid payout</span>

<span class="code-comment">// Stage 2: Established Contestant (12-24 months)</span>
<span class="code-comment">// Platform: Top 50 leaderboard, Immunefi bug bounties</span>
<span class="code-comment">// Income: $30K-$80K/year</span>
<span class="code-comment">// Goal: Consistent High finds, private audit inquiries start coming in</span>
<span class="code-comment">// Milestone: First unsolicited private audit request</span>

<span class="code-comment">// Stage 3: Private Auditor (18-36 months)</span>
<span class="code-comment">// Channel: Direct protocol relationships, referrals from contests</span>
<span class="code-comment">// Income: $80K-$200K/year</span>
<span class="code-comment">// Goal: Build repeat client base, mentor newer auditors</span>
<span class="code-comment">// Milestone: Recurring client relationships, $10K+ engagements</span>

<span class="code-comment">// Stage 4: Firm / Lead Auditor (3+ years)</span>
<span class="code-comment">// Channel: Own firm or senior role at established firm</span>
<span class="code-comment">// Income: $200K+ / unlimited</span>
<span class="code-comment">// Goal: Build team, systematic client acquisition</span>
<span class="code-comment">// Milestone: Managing audits rather than (only) conducting them</span>

<span class="code-comment">// Shortcuts between stages:</span>
<span class="code-comment">// yAcademy fellowship → Stage 3 network without Stage 2 solo grind</span>
<span class="code-comment">// Paradigm CTF top finish → instant top-tier visibility</span>
<span class="code-comment">// Critical finding on major protocol (Uniswap, Aave) → brand-defining moment</span>
  </code></div>
</div>

<h2>Setting Your Private Audit Rates</h2>

<p>Pricing is one of the least-discussed but most practically important aspects of building a private audit practice. Underpricing signals lack of confidence and attracts low-quality clients. Overpricing without corresponding reputation closes doors. The right price is the one that reflects your current market position and leaves room to grow.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Experience Level</th><th>Solo Day Rate</th><th>Fixed-Scope Price</th><th>What Justifies Higher Rates</th></tr>
  </thead>
  <tbody>
    <tr><td>First 3 private audits</td><td>$500-$800/day</td><td>$2K-$8K per engagement</td><td>Competitive leaderboard rank, published writeups</td></tr>
    <tr><td>6-12 months private work</td><td>$800-$1,500/day</td><td>$8K-$25K per engagement</td><td>Track record of Critical finds, referrals from past clients</td></tr>
    <tr><td>Established reputation</td><td>$1,500-$3,000/day</td><td>$25K-$80K per engagement</td><td>Named findings in major protocols, top-10 leaderboard</td></tr>
    <tr><td>Industry leader</td><td>$3,000+/day</td><td>$80K+ per engagement</td><td>Critical finds in protocols with $500M+ TVL, book of clients</td></tr>
    <tr><td>Small team (2-3 auditors)</td><td>$4K-$8K/day combined</td><td>$30K-$150K per engagement</td><td>Team redundancy, faster turnaround, broader coverage</td></tr>
  </tbody>
</table>

<h2>Community Leadership as Reputation Leverage</h2>

<div class="example">
  <div class="example-header">&#x1F50D; High-Leverage Community Activities</div>
  <div class="example-code"><code>
<span class="code-comment">// Activities ranked by reputation-per-hour invested:</span>

<span class="code-comment">// TIER 1: Highest leverage (1-3 hours, lasting impact)</span>
<span class="code-comment">// - Win a Paradigm CTF challenge and publish a writeup</span>
<span class="code-comment">// - Find a Critical in a top-20 DeFi protocol (Uniswap, Aave, etc.)</span>
<span class="code-comment">// - Give a talk at ETHGlobal hackathon security track</span>

<span class="code-comment">// TIER 2: High leverage (weekly, accumulates)</span>
<span class="code-comment">// - Write monthly contest writeups (Medium/Mirror, personal blog)</span>
<span class="code-comment">// - Answer questions in C4 / Sherlock Discord #questions channels</span>
<span class="code-comment">// - Add detectors or tests to Slither / Echidna (shows tool-level expertise)</span>

<span class="code-comment">// TIER 3: Good leverage (ongoing)</span>
<span class="code-comment">// - Participate in Secureum weekly RACE quizzes (fast community quiz)</span>
<span class="code-comment">// - Engage with security researchers on Twitter — quote-tweet with analysis</span>
<span class="code-comment">// - Share your audit checklist publicly (shows systematic approach)</span>

<span class="code-comment">// TIER 4: Lower leverage (necessary but not differentiating)</span>
<span class="code-comment">// - Entering contests without completing them</span>
<span class="code-comment">// - Following security Twitter without engaging</span>
<span class="code-comment">// - Completing CTF challenges privately with no writeup</span>

<span class="code-comment">// The key insight: PUBLIC visibility multiplies the value of PRIVATE work</span>
<span class="code-comment">// Finding a High bug and not writing about it = 10% of its reputational value</span>
<span class="code-comment">// Finding a High bug and publishing a clear writeup = 100% of its value</span>
  </code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Your Reputation Dashboard</div>
  <p>Track your reputation metrics monthly: (1) Solodit profile — how many validated findings are public? (2) Leaderboard positions — what percentile are you on C4 and Sherlock? (3) Writeup views — how many people are reading your published analyses? (4) Inbound messages — are protocols reaching out to you, or do you always reach out? (5) Google yourself — what does someone see when they search your auditor handle? These metrics tell you where to invest effort next.</p>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Reputation is the primary determinant of income in security — technical skill gets you started, but visibility and trust determine how high you go.</li>
  <li>Post-contest writeups are your most powerful reputation-building tool — they demonstrate analysis quality to everyone who reads them.</li>
  <li>The competitive platform leaderboards (Code4rena, Sherlock) are public signals that private audit firms use to identify candidates — treat them as your CV.</li>
  <li>Building relationships through Discord, Twitter, and contributing to open-source tools creates referral networks that generate inbound private audit opportunities.</li>
  <li>The path from beginner to $100K+ annual income typically takes 12-24 months of consistent effort — there are no shortcuts, but the trajectory is clear and achievable.</li>
  <li>Every good finding, writeup, CTF solution, and community contribution compounds — reputation built in year one is still working for you in year five.</li>
</ul>

<div class="resources">
  <a href="https://discord.gg/code4rena" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4AC;</div>
    <div class="resource-content"><div class="resource-type">Community</div><div class="resource-title">Code4rena Discord — Wardens Community</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://discord.gg/secureum" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4AC;</div>
    <div class="resource-content"><div class="resource-type">Community</div><div class="resource-title">Secureum Discord — Weekly RACE Quizzes</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://yacademy.dev" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F393;</div>
    <div class="resource-content"><div class="resource-type">Program</div><div class="resource-title">yAcademy — Security Fellowship Program</div></div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/crytic/slither/blob/master/CONTRIBUTING.md" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4BB;</div>
    <div class="resource-content"><div class="resource-type">Guide</div><div class="resource-title">Contributing to Slither — Add Your Own Detector</div></div>
    <span class="resource-arrow">→</span>
  </a>
</div>
