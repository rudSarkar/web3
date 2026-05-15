---
layout: lesson
title: "Variables & Data Types"
lesson_id: "l2-1"
lesson_slug: "variables-data-types"
chapter_id: 2
lesson_order: 1
level: beginner
time: "30 min"
---

<p>Solidity's type system is the first place most auditors look for bugs. Integer overflow, precision loss, timestamp manipulation, and storage collision vulnerabilities all originate in how data types behave. This lesson covers every important type with security implications for each.</p>

<h2>Value Types — The Complete Reference</h2>

<p>Value types are stored directly (not as references). When assigned to a new variable, they are copied.</p>

<table class="comparison-table">
  <thead>
    <tr><th>Type</th><th>Size</th><th>Range / Values</th><th>Default</th><th>Security Note</th></tr>
  </thead>
  <tbody>
    <tr><td>bool</td><td>1 bit (stored as 1 byte)</td><td>true / false</td><td>false</td><td>Can be accidentally reset by bad initialization</td></tr>
    <tr><td>uint8</td><td>8 bits</td><td>0 to 255</td><td>0</td><td>Overflows at 255 in unchecked blocks</td></tr>
    <tr><td>uint16</td><td>16 bits</td><td>0 to 65,535</td><td>0</td><td>Common in Uniswap tick math</td></tr>
    <tr><td>uint32</td><td>32 bits</td><td>0 to 4,294,967,295</td><td>0</td><td>Timestamps fit in uint32 until year 2106</td></tr>
    <tr><td>uint64</td><td>64 bits</td><td>0 to 1.8 * 10^19</td><td>0</td><td>Often used for timestamps, amounts</td></tr>
    <tr><td>uint128</td><td>128 bits</td><td>0 to 3.4 * 10^38</td><td>0</td><td>Uniswap v3 uses for liquidity</td></tr>
    <tr><td>uint256</td><td>256 bits</td><td>0 to 1.15 * 10^77</td><td>0</td><td>Default uint — use this unless you have reason not to</td></tr>
    <tr><td>int256</td><td>256 bits</td><td>-5.8*10^76 to 5.8*10^76</td><td>0</td><td>type(int256).min negation can overflow!</td></tr>
    <tr><td>address</td><td>20 bytes</td><td>Ethereum address</td><td>address(0)</td><td>address(0) check is critical for access control</td></tr>
    <tr><td>bytes32</td><td>32 bytes</td><td>Fixed byte array</td><td>0x00...00</td><td>Commonly used for hashes, roles</td></tr>
    <tr><td>enum</td><td>uint8 internally</td><td>Named values</td><td>First value</td><td>Casting invalid uint to enum = undefined behavior</td></tr>
  </tbody>
</table>

<h2>Integers in Depth — Sizes, Overflow, and Safety</h2>

<div class="example">
  <div class="example-header">&#x1F522; Integer Types — Sizes and Arithmetic</div>
  <div class="example-code"><code><span class="code-comment">// All integer types and their boundaries</span>
<span class="code-keyword">uint8</span>   maxU8   = <span class="code-number">255</span>;            <span class="code-comment">// 2^8 - 1</span>
<span class="code-keyword">uint16</span>  maxU16  = <span class="code-number">65535</span>;          <span class="code-comment">// 2^16 - 1</span>
<span class="code-keyword">uint256</span> maxU256 = type(<span class="code-keyword">uint256</span>).max;  <span class="code-comment">// 2^256 - 1 = 115792089...71615</span>

<span class="code-keyword">int256</span>  maxI256 = type(<span class="code-keyword">int256</span>).max;  <span class="code-comment">// 2^255 - 1</span>
<span class="code-keyword">int256</span>  minI256 = type(<span class="code-keyword">int256</span>).min;  <span class="code-comment">// -2^255</span>

<span class="code-comment">// DANGER: type(int256).min negation overflows!</span>
<span class="code-keyword">int256</span> danger = -type(<span class="code-keyword">int256</span>).min;  <span class="code-comment">// REVERTS in 0.8.x! Still = min in unchecked</span>

<span class="code-comment">// Retrieving min/max at runtime:</span>
<span class="code-keyword">function</span> <span class="code-function">getMaxUint</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> type(<span class="code-keyword">uint256</span>).max;
}

<span class="code-comment">// Wrapping arithmetic (useful when you want overflow behavior):</span>
<span class="code-keyword">unchecked</span> {
    <span class="code-keyword">uint256</span> wrapped = type(<span class="code-keyword">uint256</span>).max + <span class="code-number">1</span>;  <span class="code-comment">// = 0 (wraps around)</span>
}</code></div>
</div>

<h2>Reference Types — Arrays, Structs, Mappings</h2>

<div class="example">
  <div class="example-header">&#x1F4C2; Reference Types in Solidity</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ReferenceTypes</span> {
    <span class="code-comment">// FIXED-SIZE ARRAY: size known at compile time</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">5</span>] <span class="code-keyword">public</span> fixedArray;

    <span class="code-comment">// DYNAMIC ARRAY: size can change</span>
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> users;

    <span class="code-comment">// STRUCT: group related data</span>
    <span class="code-keyword">struct</span> <span class="code-function">User</span> {
        <span class="code-keyword">address</span> wallet;
        <span class="code-keyword">uint256</span> balance;
        <span class="code-keyword">uint64</span>  lastActive;
        <span class="code-keyword">bool</span>    isActive;
    }
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-function">User</span>) <span class="code-keyword">public</span> userProfiles;

    <span class="code-comment">// MAPPING: key-value store (cannot iterate!)</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// NESTED MAPPING: e.g. allowances[owner][spender] = amount</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>)) <span class="code-keyword">public</span> allowances;

    <span class="code-keyword">function</span> <span class="code-function">arrayOps</span>() <span class="code-keyword">external</span> {
        users.<span class="code-function">push</span>(msg.sender);          <span class="code-comment">// add to end</span>
        users.<span class="code-function">pop</span>();                    <span class="code-comment">// remove last element</span>
        <span class="code-keyword">uint256</span> len = users.length;      <span class="code-comment">// get length</span>
        <span class="code-keyword">delete</span> users[<span class="code-number">0</span>];                 <span class="code-comment">// zeroes element, does NOT shift others</span>
    }
}</code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mappings Cannot Be Iterated or Returned</div>
  <p>Mappings do not store their keys. You cannot loop over all entries in a mapping, and you cannot return a mapping from a function. If you need to iterate, maintain a separate array of keys alongside the mapping. This is a common source of confusion for beginners.</p>
</div>

<h2>Storage Locations: storage, memory, calldata</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Location</th><th>Where</th><th>Lifetime</th><th>Mutable?</th><th>Cost</th><th>When to Use</th></tr>
  </thead>
  <tbody>
    <tr><td><code>storage</code></td><td>On-chain, contract state</td><td>Forever</td><td>Yes</td><td>Very expensive (20K write)</td><td>State variables, persistent data</td></tr>
    <tr><td><code>memory</code></td><td>In-memory, temporary</td><td>Function call duration</td><td>Yes</td><td>Cheap (3 gas/word)</td><td>Local variables, return values, complex objects</td></tr>
    <tr><td><code>calldata</code></td><td>Input data buffer</td><td>Function call duration</td><td>No (read-only)</td><td>Cheapest</td><td>External function params (saves gas vs memory)</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F4BE; Storage Location Examples</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">StorageLocations</span> {
    <span class="code-keyword">uint256</span>[] <span class="code-keyword">public</span> myArray;  <span class="code-comment">// storage (state variable)</span>

    <span class="code-comment">// calldata: cheapest for external function inputs (read-only)</span>
    <span class="code-keyword">function</span> <span class="code-function">processData</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">calldata</span> input) <span class="code-keyword">external pure</span>
        <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>)
    {
        <span class="code-comment">// input is calldata — cannot modify input[0] = 5 (compile error)</span>
        <span class="code-keyword">return</span> input[<span class="code-number">0</span>];
    }

    <span class="code-comment">// memory: mutable temporary copy</span>
    <span class="code-keyword">function</span> <span class="code-function">processDataMutable</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> input) <span class="code-keyword">external pure</span>
        <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span>)
    {
        input[<span class="code-number">0</span>] = <span class="code-number">42</span>;  <span class="code-comment">// OK — memory is mutable</span>
        <span class="code-keyword">return</span> input[<span class="code-number">0</span>];
    }

    <span class="code-comment">// CRITICAL: Storage pointer vs memory copy</span>
    <span class="code-keyword">function</span> <span class="code-function">storageRef</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// storage reference — modifies the actual state variable</span>
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">storage</span> ref = myArray;
        ref.<span class="code-function">push</span>(<span class="code-number">99</span>);  <span class="code-comment">// myArray is now [99]</span>

        <span class="code-comment">// memory copy — does NOT modify state</span>
        <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> copy = myArray;
        copy[<span class="code-number">0</span>] = <span class="code-number">123</span>;  <span class="code-comment">// myArray[0] is STILL 99</span>
    }
}</code></div>
</div>

<h2>Type Casting — Safe and Unsafe Conversions</h2>

<div class="example">
  <div class="example-header">&#x1F504; Type Casting — Explicit and Implicit</div>
  <div class="example-code"><code><span class="code-comment">// Implicit conversion (safe — widening)</span>
<span class="code-keyword">uint8</span>  small = <span class="code-number">100</span>;
<span class="code-keyword">uint256</span> big  = small;   <span class="code-comment">// OK: 100 fits in uint256</span>

<span class="code-comment">// Explicit conversion — DANGEROUS if truncating</span>
<span class="code-keyword">uint256</span> large = <span class="code-number">300</span>;
<span class="code-keyword">uint8</span>   truncated = <span class="code-keyword">uint8</span>(large);   <span class="code-comment">// 300 % 256 = 44 — silent data loss!</span>

<span class="code-comment">// In Solidity 0.8.x: explicit truncation is allowed but silent
// You MUST check bounds yourself before downcasting</span>
<span class="code-keyword">function</span> <span class="code-function">safeCast</span>(<span class="code-keyword">uint256</span> value) <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint8</span>) {
    <span class="code-keyword">require</span>(value &lt;= type(<span class="code-keyword">uint8</span>).max, <span class="code-string">"Value too large"</span>);
    <span class="code-keyword">return</span> <span class="code-keyword">uint8</span>(value);
}

<span class="code-comment">// Or use OpenZeppelin SafeCast library:</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/utils/math/SafeCast.sol"</span>;
<span class="code-keyword">uint8</span> safe = SafeCast.<span class="code-function">toUint8</span>(large);  <span class="code-comment">// Reverts if &gt; 255</span>

<span class="code-comment">// address conversions:</span>
<span class="code-keyword">address</span> addr = <span class="code-keyword">address</span>(<span class="code-number">0x1234</span>);
<span class="code-keyword">address payable</span> payableAddr = <span class="code-keyword">payable</span>(addr);  <span class="code-comment">// Required to send ETH</span>
<span class="code-keyword">uint256</span> asUint = <span class="code-keyword">uint256</span>(<span class="code-keyword">uint160</span>(addr));      <span class="code-comment">// address → uint: must go via uint160</span></code></div>
</div>

<h2>Integer Overflow/Underflow — History and the 0.8.x Fix</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Historical Vulnerability: Integer Overflow</div>
  <p>Before Solidity 0.8.0 (released December 2020), integer arithmetic silently wrapped around on overflow/underflow. This caused some of the biggest hacks in early DeFi history. The BeautyChain token lost hundreds of millions because a multiplication overflow allowed minting unlimited tokens.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Integer Overflow PoC — Pre-0.8.x Vulnerability</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE (Solidity &lt; 0.8.0)</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableToken</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-comment">// UNDERFLOW: if balances[msg.sender] = 0 and amount = 1:
        // 0 - 1 = 2^256 - 1 (wraps to max uint256!)
        // The require passes because 2^256-1 >= 1</span>
        <span class="code-keyword">require</span>(balances[msg.sender] - amount &gt;= <span class="code-number">0</span>);  <span class="code-comment">// BUG: always true for uint!</span>
        balances[msg.sender] -= amount;   <span class="code-comment">// Attacker now has massive balance</span>
        balances[to] += amount;
    }
}

<span class="code-comment">// CORRECT fix for &lt; 0.8.0: Use SafeMath (OpenZeppelin)</span>
<span class="code-keyword">using</span> SafeMath <span class="code-keyword">for</span> <span class="code-keyword">uint256</span>;
balances[msg.sender] = balances[msg.sender].<span class="code-function">sub</span>(amount);  <span class="code-comment">// Reverts on underflow</span>

<span class="code-comment">// Solidity 0.8.0+: Arithmetic is CHECKED BY DEFAULT</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.0</span>;
<span class="code-comment">// Now: 0 - 1 reverts with Panic(0x11)</span>
<span class="code-comment">// SafeMath is no longer needed for simple arithmetic</span>

<span class="code-comment">// When you WANT wrap-around behavior (e.g., in gas-optimized loops):</span>
<span class="code-keyword">unchecked</span> {
    i++;  <span class="code-comment">// Saves gas by skipping overflow check — safe if you know i &lt; max</span>
}</code></div>
</div>

<h2>Special Global Variables — msg, block, tx</h2>

<div class="example">
  <div class="example-header">&#x1F30D; Global Variables Reference</div>
  <div class="example-code"><code><span class="code-comment">// MSG — Information about the current call</span>
msg.sender;     <span class="code-comment">// address: who called this function (immediate caller)</span>
msg.value;      <span class="code-comment">// uint256: ETH sent (in wei) with this call</span>
msg.data;       <span class="code-comment">// bytes: full calldata (ABI-encoded function call)</span>
msg.sig;        <span class="code-comment">// bytes4: function selector (first 4 bytes of msg.data)</span>

<span class="code-comment">// BLOCK — Information about the current block</span>
block.timestamp;  <span class="code-comment">// uint256: current block time (Unix seconds) — CAN BE MANIPULATED</span>
block.number;     <span class="code-comment">// uint256: current block height</span>
block.basefee;    <span class="code-comment">// uint256: current block's base fee (EIP-1559)</span>
block.difficulty; <span class="code-comment">// uint256: PoW difficulty (now PREVRANDAO in PoS)</span>
block.chainid;    <span class="code-comment">// uint256: chain ID (1 = mainnet)</span>
block.coinbase;   <span class="code-comment">// address payable: current block's validator address</span>
block.gaslimit;   <span class="code-comment">// uint256: block gas limit</span>

<span class="code-comment">// TX — Information about the originating transaction</span>
tx.origin;        <span class="code-comment">// address: EOA that initiated the entire tx chain (NEVER use for auth!)</span>
tx.gasprice;      <span class="code-comment">// uint256: gas price of the transaction</span>

<span class="code-comment">// OTHERS</span>
gasleft();        <span class="code-comment">// uint256: remaining gas in current execution</span>
<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance;  <span class="code-comment">// uint256: ETH balance of this contract</span>
blockhash(n);     <span class="code-comment">// bytes32: hash of block n (only last 256 blocks)</span></code></div>
</div>

<h2>Constants and Immutables — Gas Savings and Security</h2>

<div class="example">
  <div class="example-header">&#x1F4B0; constant vs immutable</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">GasOptimized</span> {
    <span class="code-comment">// CONSTANT: value set at compile time, inlined in bytecode
    // No SLOAD needed — free to read!
    // Must be a literal value or constant expression</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> MAX_SUPPLY = <span class="code-number">1_000_000</span> * <span class="code-number">10</span>**<span class="code-number">18</span>;
    <span class="code-keyword">bytes32</span> <span class="code-keyword">public constant</span> ADMIN_ROLE = keccak256(<span class="code-string">"ADMIN_ROLE"</span>);

    <span class="code-comment">// IMMUTABLE: set once in constructor, then inlined in bytecode
    // No SLOAD needed — free to read!
    // Value determined at deploy time (not compile time)</span>
    <span class="code-keyword">address</span> <span class="code-keyword">public immutable</span> owner;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public immutable</span> deploymentTime;

    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;             <span class="code-comment">// Set once in constructor</span>
        deploymentTime = block.timestamp;
    }

    <span class="code-comment">// REGULAR STATE VARIABLE: stored in contract storage slot
    // Costs 2,100 gas (cold) or 100 gas (warm) to read</span>
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> mutableValue;  <span class="code-comment">// expensive to read</span>
}</code></div>
</div>

<table class="comparison-table">
  <thead>
    <tr><th>Feature</th><th>constant</th><th>immutable</th><th>state variable</th></tr>
  </thead>
  <tbody>
    <tr><td>When value set</td><td>Compile time</td><td>Constructor</td><td>Anytime</td></tr>
    <tr><td>Can be changed after deploy?</td><td>No</td><td>No</td><td>Yes</td></tr>
    <tr><td>Gas to read</td><td>Free (inlined)</td><td>Free (inlined)</td><td>100-2,100 gas (SLOAD)</td></tr>
    <tr><td>Can use runtime values?</td><td>No</td><td>Yes (constructor args)</td><td>Yes</td></tr>
  </tbody>
</table>

<h2>Common Vulnerabilities — Real Examples</h2>

<h3>1. Precision Loss from Integer Division</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Precision Loss Exploit</div>
  <div class="example-code"><code><span class="code-comment">// Solidity uses INTEGER division — always rounds DOWN</span>
<span class="code-keyword">uint256</span> a = <span class="code-number">1</span>;
<span class="code-keyword">uint256</span> b = <span class="code-number">3</span>;
<span class="code-keyword">uint256</span> result = a / b;  <span class="code-comment">// = 0, not 0.333...</span>

<span class="code-comment">// Real vulnerability: fee calculation rounding</span>
<span class="code-keyword">function</span> <span class="code-function">calculateFee</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// BUG: If amount &lt; 100, fee = 0 (rounding to zero)
    // Attacker can make many small transactions with zero fee</span>
    <span class="code-keyword">return</span> amount / <span class="code-number">100</span>;  <span class="code-comment">// 1% fee — but 50 / 100 = 0</span>
}

<span class="code-comment">// FIX: Multiply before dividing to preserve precision
// Use fixed-point math with a scaling factor (e.g., 1e18 = WAD)</span>
<span class="code-keyword">uint256</span> <span class="code-keyword">constant</span> WAD = <span class="code-number">1e18</span>;
<span class="code-keyword">function</span> <span class="code-function">calculateFeeFixed</span>(<span class="code-keyword">uint256</span> amount) <span class="code-keyword">public pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-comment">// Multiply first, scale down last</span>
    <span class="code-keyword">return</span> (amount * <span class="code-number">1</span> * WAD / <span class="code-number">100</span>) / WAD;
    <span class="code-comment">// Or simply: require amount has enough precision</span>
}</code></div>
</div>

<h3>2. Timestamp Dependence Vulnerability</h3>

<div class="note important">
  <div class="note-title">&#x1F6A8; block.timestamp Can Be Manipulated</div>
  <p>Validators can adjust <code>block.timestamp</code> by up to ~15 seconds from the true time. While small, this is enough to manipulate any smart contract that uses timestamps for logic like "is this auction over?", "can this reward be claimed?", or — most dangerously — as a source of randomness.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Timestamp Manipulation Vulnerability</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: Using timestamp as pseudo-random number</span>
<span class="code-keyword">contract</span> <span class="code-function">BadLottery</span> {
    <span class="code-keyword">function</span> <span class="code-function">pickWinner</span>() <span class="code-keyword">external</span> {
        <span class="code-comment">// NEVER do this: timestamp is not random
        // A validator proposing this block CONTROLS the timestamp
        // They can choose a timestamp where they win!</span>
        <span class="code-keyword">uint256</span> winner = block.timestamp % participants.length;
        participants[winner].<span class="code-function">transfer</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance);
    }
}

<span class="code-comment">// Also dangerous: block.difficulty (now PREVRANDAO in PoS)
// PREVRANDAO is better than timestamp but still manipulable by validators</span>

<span class="code-comment">// SECURE: Use Chainlink VRF for true randomness</span>
<span class="code-keyword">import</span> <span class="code-string">"@chainlink/contracts/src/v0.8/VRFConsumerBaseV2.sol"</span>;

<span class="code-comment">// Timestamp IS acceptable for:
// - Timelocks (15-second manipulation is fine for 24h locks)
// - Cooldown periods where precision doesn't matter
// - Display purposes

// Timestamp is NOT acceptable for:
// - Randomness (any amount of control is exploitable)
// - High-value financial cutoffs (exact-second matters)</span></code></div>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Safe Arithmetic vs Overflow Demonstration</div>
  <div class="example-code"><code><span class="code-comment">// Deploy this in Remix IDE to see overflow behavior</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.20</span>;

<span class="code-keyword">contract</span> <span class="code-function">OverflowDemo</span> {
    <span class="code-comment">// This will REVERT in 0.8.x (checked arithmetic)</span>
    <span class="code-keyword">function</span> <span class="code-function">checkedOverflow</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint8</span>) {
        <span class="code-keyword">uint8</span> x = <span class="code-number">255</span>;
        <span class="code-keyword">return</span> x + <span class="code-number">1</span>;  <span class="code-comment">// REVERTS with Panic(0x11)</span>
    }

    <span class="code-comment">// This will WRAP AROUND (unchecked block)</span>
    <span class="code-keyword">function</span> <span class="code-function">uncheckedOverflow</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint8</span>) {
        <span class="code-keyword">uint8</span> x = <span class="code-number">255</span>;
        <span class="code-keyword">unchecked</span> {
            <span class="code-keyword">return</span> x + <span class="code-number">1</span>;  <span class="code-comment">// Returns 0 (wraps around)</span>
        }
    }

    <span class="code-comment">// Precision loss demonstration</span>
    <span class="code-keyword">function</span> <span class="code-function">precisionLoss</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span> bad, <span class="code-keyword">uint256</span> good) {
        <span class="code-keyword">uint256</span> amount = <span class="code-number">7</span>;
        bad  = amount / <span class="code-number">3</span> * <span class="code-number">3</span>;   <span class="code-comment">// 7/3=2, 2*3=6 — WRONG (lost 1)</span>
        good = amount * <span class="code-number">3</span> / <span class="code-number">3</span>;   <span class="code-comment">// 7*3=21, 21/3=7 — CORRECT</span>
    }
}</code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: Dividing Before Multiplying</div>
  <p>Always multiply before dividing to avoid precision loss. <code>a / b * c</code> loses precision; <code>a * c / b</code> is much more accurate. This is the basis of Solidity's fixed-point math conventions (WAD = 1e18, RAY = 1e27).</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Using uint Instead of a Smaller Type to Save Gas</div>
  <p>Counterintuitively, using <code>uint8</code> or <code>uint16</code> in state variables does NOT save gas over <code>uint256</code> for isolated storage slots. The EVM operates in 256-bit words. Small types only save gas when packed together in a struct. Outside a struct, use <code>uint256</code>.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Using block.timestamp for Randomness</div>
  <p>Never use <code>block.timestamp</code>, <code>block.number</code>, or <code>blockhash()</code> as sources of randomness. All of these are visible before block inclusion and some are directly controlled by validators. Use Chainlink VRF for secure randomness.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Type / Concept</th><th>Key Fact</th><th>Security Relevance</th></tr>
  </thead>
  <tbody>
    <tr><td>uint overflow (pre-0.8)</td><td>Silently wrapped around</td><td>Balance → max uint (theft)</td></tr>
    <tr><td>Solidity 0.8.x</td><td>Checked arithmetic by default</td><td>Overflow reverts (safe)</td></tr>
    <tr><td>unchecked {}</td><td>Skips overflow checks</td><td>Only use when mathematically provable safe</td></tr>
    <tr><td>Integer division</td><td>Always rounds down (floors)</td><td>Fee rounding = zero fee exploit</td></tr>
    <tr><td>Storage location</td><td>storage / memory / calldata</td><td>Wrong location = data not persisted</td></tr>
    <tr><td>block.timestamp</td><td>Validator-adjustable by ~15s</td><td>Never use for randomness</td></tr>
    <tr><td>constant / immutable</td><td>Inlined in bytecode</td><td>Free to read, saves 2,100 gas</td></tr>
    <tr><td>Type downcasting</td><td>Silently truncates</td><td>SafeCast needed for safety</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/types.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Solidity — Types Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-101" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6A8;</div>
    <div class="resource-content">
      <div class="resource-type">Vulnerability DB</div>
      <div class="resource-title">SWC-101: Integer Overflow and Underflow</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/api/utils#SafeCast" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Library</div>
      <div class="resource-title">OpenZeppelin SafeCast Library</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-116" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6A8;</div>
    <div class="resource-content">
      <div class="resource-type">Vulnerability DB</div>
      <div class="resource-title">SWC-116: Block Timestamp Manipulation</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.chain.link/vrf" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F3B2;</div>
    <div class="resource-content">
      <div class="resource-type">Documentation</div>
      <div class="resource-title">Chainlink VRF — Secure Randomness</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
