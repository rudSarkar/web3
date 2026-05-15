---
layout: lesson
title: "Arrays & Iteration"
lesson_id: "l2-5"
lesson_slug: "arrays-iteration"
chapter_id: 2
lesson_order: 5
level: beginner
time: "30 min"
---

<p>Arrays are the natural way to represent ordered collections in Solidity, but they come with traps that have caused major exploits. Gas costs, bounded growth, storage vs memory semantics, and safe deletion patterns are all topics that appear in real audits. This lesson gives you a complete and security-aware picture of arrays in Solidity.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Arrays in Smart Contracts</div>
  <p>Unlike in traditional programming, arrays in Solidity have significant gas implications. Storing data in a storage array costs 22,100 gas per new element (cold SSTORE). Reading each element in a loop costs 2,100 gas (cold SLOAD). These costs make unbounded arrays — arrays that grow without limit — one of the most common denial-of-service attack vectors in deployed contracts.</p>
</div>

<h2>Fixed-Size Arrays vs Dynamic Arrays</h2>

<div class="example">
  <div class="example-header">&#x1F4CA; Array Types in Solidity</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ArrayTypes</span> {
    <span class="code-comment">// FIXED-SIZE: size is part of the type, known at compile time</span>
    <span class="code-keyword">uint256</span>[<span class="code-number">3</span>] <span class="code-keyword">public</span> votes;                 <span class="code-comment">// always 3 elements</span>
    <span class="code-keyword">address</span>[<span class="code-number">5</span>] <span class="code-keyword">public</span> committee;             <span class="code-comment">// always 5 elements</span>

    <span class="code-comment">// DYNAMIC: size can grow/shrink, stored with a length slot</span>
    <span class="code-keyword">uint256</span>[] <span class="code-keyword">public</span> proposals;              <span class="code-comment">// starts empty</span>
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> members;               <span class="code-comment">// grows with push()</span>

    <span class="code-keyword">function</span> <span class="code-function">addMember</span>(<span class="code-keyword">address</span> m) <span class="code-keyword">external</span> {
        members.<span class="code-function">push</span>(m);                     <span class="code-comment">// appends, updates length</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">removeLast</span>() <span class="code-keyword">external</span> {
        members.<span class="code-function">pop</span>();                       <span class="code-comment">// removes last, refunds gas</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">getLength</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> members.length;               <span class="code-comment">// length is a property</span>
    }

    <span class="code-keyword">function</span> <span class="code-function">getAt</span>(<span class="code-keyword">uint256</span> i) <span class="code-keyword">external view returns</span> (<span class="code-keyword">address</span>) {
        <span class="code-keyword">require</span>(i &lt; members.length, <span class="code-string">"out of bounds"</span>);
        <span class="code-keyword">return</span> members[i];                   <span class="code-comment">// access by index</span>
    }
}</code></div>
</div>

<h2>Memory Arrays: Fixed Size, No Push</h2>

<div class="example">
  <div class="example-header">&#x1F4BB; Memory Arrays — Declaration and Limitations</div>
  <div class="example-code"><code><span class="code-keyword">function</span> <span class="code-function">buildArray</span>(<span class="code-keyword">uint256</span> n) <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span>) {
    <span class="code-comment">// Memory arrays MUST declare size at creation — cannot use push()</span>
    <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> result = <span class="code-keyword">new uint256</span>[](n);

    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; n; i++) {
        result[i] = i * i;  <span class="code-comment">// assign by index</span>
    }
    <span class="code-keyword">return</span> result;
    <span class="code-comment">// result is NOT persisted — lives only during this call</span>
}

<span class="code-comment">// TRAP: you cannot push() to a memory array</span>
<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> arr = <span class="code-keyword">new uint256</span>[](<span class="code-number">5</span>);
<span class="code-comment">// arr.push(1);  ← COMPILE ERROR</span>

<span class="code-comment">// TRAP: assigning a storage array to memory makes a copy</span>
<span class="code-keyword">function</span> <span class="code-function">copyExample</span>() <span class="code-keyword">external view</span> {
    <span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> copy = members;  <span class="code-comment">// copies entire storage array to memory</span>
    <span class="code-comment">// Expensive! Gas = 2,100 * members.length for SLOADs</span>
    <span class="code-comment">// Only do this if you need the whole array in memory at once</span>
}</code></div>
</div>

<h2>The Unbounded Loop DoS Attack — Full Detail</h2>

<p>This is one of the most commonly found vulnerabilities in smart contract audits. The attack is simple: grow the array until the iteration function exhausts the block gas limit and reverts, permanently disabling protocol functionality:</p>

<div class="example">
  <div class="example-header">&#x1F4A3; Full Unbounded Loop Exploit and Fix</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: staking contract that iterates all stakers</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableStaking</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> stakers;              <span class="code-comment">// anyone can append</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> staked;

    <span class="code-keyword">function</span> <span class="code-function">stake</span>() <span class="code-keyword">external payable</span> {
        stakers.<span class="code-function">push</span>(msg.sender);           <span class="code-comment">// no cap on stakers!</span>
        staked[msg.sender] += msg.value;
    }

    <span class="code-comment">// Attack: call stake() 10,000 times from different addresses</span>
    <span class="code-comment">// Then this function hits the 30M gas block limit and reverts forever</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewards</span>(<span class="code-keyword">uint256</span> rewardPool) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> total = <span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance;
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; stakers.length; i++) {
            <span class="code-comment">// SLOAD (stakers[i]) + SLOAD (staked[x]) + SSTORE (rewards[x])</span>
            rewards[stakers[i]] += rewardPool * staked[stakers[i]] / total;
        }
    }
}

<span class="code-comment">// SAFE: pull payment — users claim individually</span>
<span class="code-keyword">contract</span> <span class="code-function">SafeStaking</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> staked;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> rewardPerToken;          <span class="code-comment">// accumulates over time</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> rewardDebt;

    <span class="code-keyword">function</span> <span class="code-function">claim</span>() <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> pending = staked[msg.sender] * rewardPerToken - rewardDebt[msg.sender];
        rewardDebt[msg.sender] = staked[msg.sender] * rewardPerToken;
        payable(msg.sender).<span class="code-function">transfer</span>(pending);
    }
}</code></div>
</div>

<h2>Safe Deletion: swap-and-pop</h2>

<p>Deleting an element from the middle of a dynamic array using <code>delete arr[i]</code> leaves a zero gap — it does not remove the element or shift others. The correct pattern for unordered arrays is swap-and-pop:</p>

<div class="example">
  <div class="example-header">&#x1F5D1;&#xFE0F; Deleting Elements Correctly</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">SafeDeletion</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> items;

    <span class="code-comment">// BAD: leaves a zero address at position i</span>
    <span class="code-keyword">function</span> <span class="code-function">badRemove</span>(<span class="code-keyword">uint256</span> index) <span class="code-keyword">external</span> {
        <span class="code-keyword">delete</span> items[index];    <span class="code-comment">// items[index] = address(0), length unchanged</span>
        <span class="code-comment">// Array now has a zero in the middle — corrupted!</span>
    }

    <span class="code-comment">// GOOD: swap-and-pop — O(1), maintains no-gap invariant</span>
    <span class="code-keyword">function</span> <span class="code-function">swapAndPop</span>(<span class="code-keyword">uint256</span> index) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(index &lt; items.length, <span class="code-string">"out of bounds"</span>);
        items[index] = items[items.length - <span class="code-number">1</span>];   <span class="code-comment">// copy last to index</span>
        items.<span class="code-function">pop</span>();                                <span class="code-comment">// remove last</span>
        <span class="code-comment">// Order is NOT preserved — use only for unordered arrays</span>
    }

    <span class="code-comment">// For ORDER-PRESERVING deletion (expensive — O(n) shifts):</span>
    <span class="code-keyword">function</span> <span class="code-function">orderedRemove</span>(<span class="code-keyword">uint256</span> index) <span class="code-keyword">external</span> {
        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = index; i &lt; items.length - <span class="code-number">1</span>; i++) {
            items[i] = items[i + <span class="code-number">1</span>];  <span class="code-comment">// shift left</span>
        }
        items.<span class="code-function">pop</span>();
        <span class="code-comment">// Avoid this for large arrays — O(n) gas cost</span>
    }
}</code></div>
</div>

<h2>bytes and string: Byte Array Relatives</h2>

<div class="example">
  <div class="example-header">&#x1F4DD; bytes vs string vs bytes32</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ByteArrays</span> {
    <span class="code-comment">// bytes: dynamic byte array — like byte[] but more efficient</span>
    <span class="code-keyword">bytes</span> <span class="code-keyword">public</span> rawData;

    <span class="code-comment">// string: like bytes but for UTF-8 text — no index access</span>
    <span class="code-keyword">string</span> <span class="code-keyword">public</span> name;

    <span class="code-comment">// bytes32: FIXED 32-byte array — cheapest for short data</span>
    <span class="code-keyword">bytes32</span> <span class="code-keyword">public</span> symbol;

    <span class="code-comment">// Converting between bytes and string:</span>
    <span class="code-keyword">function</span> <span class="code-function">setName</span>(<span class="code-keyword">string</span> <span class="code-keyword">calldata</span> n) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(<span class="code-keyword">bytes</span>(n).length &lt;= <span class="code-number">64</span>, <span class="code-string">"name too long"</span>);  <span class="code-comment">// length check</span>
        name = n;
    }

    <span class="code-comment">// Concatenation — Solidity 0.8.12+</span>
    <span class="code-keyword">function</span> <span class="code-function">concat</span>(<span class="code-keyword">string</span> <span class="code-keyword">memory</span> a, <span class="code-keyword">string</span> <span class="code-keyword">memory</span> b) <span class="code-keyword">external pure</span>
        <span class="code-keyword">returns</span> (<span class="code-keyword">string</span> <span class="code-keyword">memory</span>) {
        <span class="code-keyword">return</span> <span class="code-keyword">string</span>.<span class="code-function">concat</span>(a, b);   <span class="code-comment">// native concat (0.8.12+)</span>
    }

    <span class="code-comment">// Old way (before 0.8.12):</span>
    <span class="code-comment">// return string(abi.encodePacked(a, b));</span>
}</code></div>
</div>

<h2>Calldata Arrays: Gas-Efficient Input</h2>

<div class="example">
  <div class="example-header">&#x26FD; calldata vs memory for Array Parameters</div>
  <div class="example-code"><code><span class="code-comment">// calldata: read-only, stays in calldata region (very cheap)</span>
<span class="code-keyword">function</span> <span class="code-function">processCalldata</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">calldata</span> ids) <span class="code-keyword">external</span> {
    <span class="code-comment">// No copy to memory — reads directly from calldata</span>
    <span class="code-comment">// Gas: 4 gas/zero byte, 16 gas/non-zero byte in calldata</span>
    <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = <span class="code-number">0</span>; i &lt; ids.length; i++) {
        process(ids[i]);  <span class="code-comment">// CALLDATALOAD — cheap</span>
    }
}

<span class="code-comment">// memory: copied from calldata first (more expensive)</span>
<span class="code-keyword">function</span> <span class="code-function">processMemory</span>(<span class="code-keyword">uint256</span>[] <span class="code-keyword">memory</span> ids) <span class="code-keyword">external</span> {
    <span class="code-comment">// Array is copied from calldata to memory on function entry</span>
    <span class="code-comment">// Use only if you need to MODIFY the array during processing</span>
    ids[<span class="code-number">0</span>] = <span class="code-number">999</span>;  <span class="code-comment">// allowed in memory, not in calldata</span>
}

<span class="code-comment">// Rule: use calldata for external function array inputs unless</span>
<span class="code-comment">// you need to modify the array, then use memory</span></code></div>
</div>

<div class="note info">
  <div class="note-title">&#x1F4D6; calldata vs memory Array Parameters</div>
  <p>For <code>external</code> functions, always prefer <code>calldata</code> over <code>memory</code> for array parameters you only need to read. When an array is marked <code>memory</code>, Solidity copies the entire array from calldata into EVM memory at function entry — that costs gas proportional to the array size. With <code>calldata</code>, the data stays in the calldata region and is read directly, with no copy cost.</p>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip: Use bytes32 Instead of string for Short Labels</div>
  <p>If your string values are always 32 bytes or shorter (names, symbols, roles), use <code>bytes32</code> instead of <code>string</code>. A <code>bytes32</code> value is stored in a single storage slot and requires no length prefix or dynamic allocation. A <code>string</code> requires an SLOAD for the length, plus additional SLOADs for each 32-byte chunk of content. For ERC20 <code>symbol</code> and <code>name</code>, many gas-optimized tokens store them as <code>bytes32</code> and convert to string only on return.</p>
</div>

<h2>Common Array Bugs</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Bug</th><th>Example</th><th>Consequence</th><th>Fix</th></tr>
  </thead>
  <tbody>
    <tr><td>Off-by-one in loop</td><td><code>i &lt;= arr.length</code></td><td>Index out of bounds panic</td><td>Use <code>i &lt; arr.length</code></td></tr>
    <tr><td>Modify while iterating</td><td>swap-and-pop inside loop</td><td>Skips element after pop</td><td>Iterate backward or collect indices</td></tr>
    <tr><td>delete leaves zero gap</td><td><code>delete arr[i]</code></td><td>Zero address in array, length unchanged</td><td>Use swap-and-pop</td></tr>
    <tr><td>Push from memory context</td><td>Assigning memory array to storage</td><td>Compile error or no effect</td><td>Use storage reference and push()</td></tr>
    <tr><td>Unbounded growth</td><td>No cap on push()</td><td>DoS via block gas limit</td><td>Cap size or use pull-payment</td></tr>
    <tr><td>Array length SLOAD in loop</td><td><code>arr.length</code> in condition</td><td>Extra SLOAD each iteration</td><td>Cache: <code>uint len = arr.length</code></td></tr>
  </tbody>
</table>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Modifying an Array While Iterating It</div>
  <p>Calling <code>swapAndPop(i)</code> inside a forward loop causes the element that was moved into position <code>i</code> to be skipped, because the loop increments <code>i</code> immediately after the swap. If you need to remove elements while iterating, iterate backward (from <code>length - 1</code> down to <code>0</code>) so that removals don't affect unvisited indices.</p>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Safe Pagination Pattern</div>
  <div class="example-code"><code><span class="code-comment">// Safe iteration: paginate large arrays to avoid gas limit</span>
<span class="code-keyword">contract</span> <span class="code-function">PaginatedRewards</span> {
    <span class="code-keyword">address</span>[] <span class="code-keyword">public</span> stakers;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public constant</span> PAGE_SIZE = <span class="code-number">50</span>;

    <span class="code-comment">// Process stakers in pages of 50 — caller loops over pages off-chain</span>
    <span class="code-keyword">function</span> <span class="code-function">distributeRewardsPage</span>(<span class="code-keyword">uint256</span> startIndex) <span class="code-keyword">external</span> {
        <span class="code-keyword">uint256</span> end = startIndex + PAGE_SIZE;
        <span class="code-keyword">if</span> (end &gt; stakers.length) end = stakers.length;

        <span class="code-keyword">for</span> (<span class="code-keyword">uint256</span> i = startIndex; i &lt; end; i++) {
            <span class="code-comment">// bounded — at most PAGE_SIZE iterations per call</span>
            rewards[stakers[i]] += calcReward(stakers[i]);
        }
    }

    <span class="code-comment">// Off-chain script calls this in a loop:</span>
    <span class="code-comment">// for (let i = 0; i &lt; total; i += PAGE_SIZE) {</span>
    <span class="code-comment">//   await contract.distributeRewardsPage(i);</span>
    <span class="code-comment">// }</span>
}</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Dynamic storage arrays cost 22,100 gas per push (cold SSTORE) and 2,100 per read (cold SLOAD) — growth without bounds is a DoS vector.</li>
  <li>Memory arrays must be given a fixed size at creation and cannot use <code>push()</code> — they are temporary and not persisted.</li>
  <li>Use <code>calldata</code> for external function array parameters when you only need to read the data — it avoids a memory copy and saves gas.</li>
  <li>Deleting a middle element with <code>delete arr[i]</code> leaves a zero gap. Use swap-and-pop for unordered arrays, or shift elements for ordered arrays.</li>
  <li>Cache <code>arr.length</code> in a local variable before a loop to avoid paying SLOAD costs on every iteration.</li>
  <li>If iteration over large arrays is required, implement a pagination pattern with a fixed page size rather than iterating the full array in one transaction.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/types.html#arrays" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Arrays</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-128" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Registry</div>
      <div class="resource-title">SWC-128 — DoS With Block Gas Limit</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://github.com/d-xo/weird-erc20" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">weird-erc20 — Non-Standard Token Array/Loop Issues</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/cheatcodes/deal" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Foundry Book — vm.deal for Array State Manipulation in Tests</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
