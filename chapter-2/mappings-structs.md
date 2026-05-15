---
layout: lesson
title: "Mappings & Structs"
lesson_id: "l2-4"
lesson_slug: "mappings-structs"
chapter_id: 2
lesson_order: 4
level: beginner
time: "30 min"
---

<p>Mappings and structs are the backbone of Solidity data modeling. Every ERC20 token balance, every NFT owner record, every DeFi position — they all live in mappings and structs. Getting them wrong produces some of the most subtle and dangerous bugs in smart contract development: default-value confusion, storage pointer misuse, and unbounded iteration DoS. This lesson covers both features thoroughly with a security lens throughout.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; Mappings are Not Databases</div>
  <p>A Solidity mapping looks like a dictionary or hash map, but it works differently. There is no "list of keys", no "size", and no iteration. Instead, every possible key in the universe is implicitly initialized to the zero value of the value type. This fundamental property is the source of many subtle bugs where "not set" is indistinguishable from "set to zero".</p>
</div>

<h2>Mapping Fundamentals</h2>

<div class="example">
  <div class="example-header">&#x1F5FA;&#xFE0F; Mapping Declaration, Access, and Update</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">MappingBasics</span> {
    <span class="code-comment">// Declaration: mapping(KeyType => ValueType)</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> =&gt; <span class="code-keyword">address</span>) <span class="code-keyword">public</span> tokenOwner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">bytes32</span> =&gt; <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> usedHashes;

    <span class="code-comment">// Reading: always returns a value (zero if key was never set)</span>
    <span class="code-keyword">function</span> <span class="code-function">getBalance</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> balances[user];  <span class="code-comment">// returns 0 for unknown addresses</span>
    }

    <span class="code-comment">// Writing: just assign to the key</span>
    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> {
        balances[msg.sender] += msg.value;
    }

    <span class="code-comment">// Deleting: resets value to zero (NOT the same as removing a key)</span>
    <span class="code-keyword">function</span> <span class="code-function">clearBalance</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external</span> {
        <span class="code-keyword">delete</span> balances[user];  <span class="code-comment">// sets balances[user] = 0, refunds gas</span>
    }

    <span class="code-comment">// Key types allowed: value types, bytes, string</span>
    <span class="code-comment">// Key types NOT allowed: arrays, mappings, structs</span>
}</code></div>
</div>

<h2>How Mapping Storage Slots Are Computed</h2>

<p>Mappings don't use contiguous storage like arrays. Instead, each value lives at a slot computed by hashing the key with the mapping's base slot. This is important for understanding storage layout and using <code>vm.store</code> in tests:</p>

<div class="example">
  <div class="example-header">&#x1F511; Mapping Storage Slot Computation</div>
  <div class="example-code"><code><span class="code-comment">// For a mapping at storage slot N:</span>
<span class="code-comment">// Value for key K lives at: keccak256(abi.encode(K, N))</span>

<span class="code-comment">// Example: balances is declared first, so it's at slot 0</span>
<span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;  <span class="code-comment">// slot 0</span>

<span class="code-comment">// balances[0xAbCd...1234] lives at:</span>
<span class="code-comment">// keccak256(abi.encode(0xAbCd...1234, uint256(0)))</span>

<span class="code-comment">// In Foundry tests — directly manipulate mapping values:</span>
<span class="code-keyword">bytes32</span> slot = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encode</span>(userAddress, <span class="code-keyword">uint256</span>(<span class="code-number">0</span>)));
vm.<span class="code-function">store</span>(address(token), slot, <span class="code-keyword">bytes32</span>(<span class="code-keyword">uint256</span>(<span class="code-number">1000e18</span>)));
<span class="code-comment">// Now token.balances[userAddress] == 1000e18</span>

<span class="code-comment">// This is why mappings have NO size/length — the slot is computed,</span>
<span class="code-comment">// not stored. The EVM doesn't track which keys exist.</span></code></div>
</div>

<h2>Nested Mappings: The Allowance Pattern</h2>

<div class="example">
  <div class="example-header">&#x1F517; Nested Mapping — ERC20 Allowances</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ERC20Allowance</span> {
    <span class="code-comment">// owner => spender => amount</span>
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>)) <span class="code-keyword">public</span> allowance;

    <span class="code-keyword">function</span> <span class="code-function">approve</span>(<span class="code-keyword">address</span> spender, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        allowance[msg.sender][spender] = amount;
        emit <span class="code-function">Approval</span>(msg.sender, spender, amount);
    }

    <span class="code-keyword">function</span> <span class="code-function">transferFrom</span>(<span class="code-keyword">address</span> from, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(allowance[from][msg.sender] &gt;= amount, <span class="code-string">"not approved"</span>);
        allowance[from][msg.sender] -= amount;
        balances[from] -= amount;
        balances[to] += amount;
    }

    <span class="code-comment">// SECURITY: The ERC20 approve + transferFrom race condition</span>
    <span class="code-comment">// If owner calls approve(spender, 100) then approve(spender, 50),</span>
    <span class="code-comment">// the spender can front-run and transfer 100 + 50 = 150</span>
    <span class="code-comment">// Mitigation: use increaseAllowance / decreaseAllowance pattern</span>
    <span class="code-comment">// or ERC20Permit (EIP-2612) for permit-based approvals</span>
}</code></div>
</div>

<h2>Structs: Grouping Related Data</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Struct Declaration and Usage</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">StructDemo</span> {
    <span class="code-keyword">struct</span> <span class="code-function">Position</span> {
        <span class="code-keyword">address</span> owner;        <span class="code-comment">// 20 bytes</span>
        <span class="code-keyword">uint96</span>  collateral;   <span class="code-comment">// 12 bytes — fits with address in one slot!</span>
        <span class="code-keyword">uint128</span> debt;         <span class="code-comment">// 16 bytes</span>
        <span class="code-keyword">uint128</span> timestamp;    <span class="code-comment">// 16 bytes — fits with debt in one slot!</span>
        <span class="code-keyword">bool</span>    isActive;     <span class="code-comment">// 1 byte</span>
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> =&gt; <span class="code-function">Position</span>) <span class="code-keyword">public</span> positions;

    <span class="code-keyword">function</span> <span class="code-function">openPosition</span>(<span class="code-keyword">uint256</span> id) <span class="code-keyword">external payable</span> {
        <span class="code-comment">// Direct struct initialization (creates in storage)</span>
        positions[id] = <span class="code-function">Position</span>({
            owner:      msg.sender,
            collateral: <span class="code-keyword">uint96</span>(msg.value),
            debt:       <span class="code-number">0</span>,
            timestamp:  <span class="code-keyword">uint128</span>(block.timestamp),
            isActive:   <span class="code-keyword">true</span>
        });
    }

    <span class="code-keyword">function</span> <span class="code-function">updateDebt</span>(<span class="code-keyword">uint256</span> id, <span class="code-keyword">uint128</span> newDebt) <span class="code-keyword">external</span> {
        <span class="code-comment">// Storage reference — modifies the struct in place (efficient)</span>
        <span class="code-function">Position</span> <span class="code-keyword">storage</span> pos = positions[id];
        pos.debt = newDebt;   <span class="code-comment">// one SSTORE instead of rewriting whole struct</span>
    }
}</code></div>
</div>

<h2>Struct Packing: Saving Gas with Storage Layout</h2>

<p>The EVM stores data in 32-byte (256-bit) slots. Multiple small variables can be packed into a single slot, dramatically reducing SLOAD/SSTORE costs. Variable declaration order determines packing:</p>

<table class="comparison-table">
  <thead>
    <tr><th>Struct Layout</th><th>Slots Used</th><th>Gas Cost (3 SLOADs)</th><th>Verdict</th></tr>
  </thead>
  <tbody>
    <tr><td>uint256, uint128, uint128</td><td>2 slots</td><td>~4,200 gas</td><td>Efficient — 128s share slot</td></tr>
    <tr><td>uint256, uint256, uint128</td><td>3 slots</td><td>~6,300 gas</td><td>Inefficient — 128 gets own slot</td></tr>
    <tr><td>uint128, uint256, uint128</td><td>3 slots</td><td>~6,300 gas</td><td>Inefficient — uint256 breaks packing</td></tr>
    <tr><td>address (20B), uint96 (12B)</td><td>1 slot</td><td>~2,100 gas</td><td>Perfect pack — 20+12=32 bytes</td></tr>
    <tr><td>address (20B), uint256</td><td>2 slots</td><td>~4,200 gas</td><td>uint256 can't fit with address</td></tr>
  </tbody>
</table>

<h2>Security Issues with Mappings and Structs</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Default Value Confusion</div>
  <p>An uninitialized mapping key returns the zero value — <code>0</code> for uints, <code>false</code> for bools, <code>address(0)</code> for addresses. A common bug is checking <code>if (roles[user] == ADMIN_ROLE)</code> where <code>ADMIN_ROLE</code> is <code>bytes32(0)</code> — every address that was never assigned a role would pass this check. Always define your constants as non-zero values or explicitly track "unset" state.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A3; Storage Pointer Bug — storage vs memory</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">StoragePointerBug</span> {
    <span class="code-keyword">struct</span> <span class="code-function">User</span> { <span class="code-keyword">uint256</span> balance; <span class="code-keyword">bool</span> active; }
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-function">User</span>) <span class="code-keyword">public</span> users;

    <span class="code-comment">// BUG: 'memory' copy — changes don't persist</span>
    <span class="code-keyword">function</span> <span class="code-function">badActivate</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external</span> {
        <span class="code-function">User</span> <span class="code-keyword">memory</span> u = users[user];   <span class="code-comment">// COPY to memory</span>
        u.active = <span class="code-keyword">true</span>;              <span class="code-comment">// modifies memory copy only</span>
        <span class="code-comment">// storage unchanged! users[user].active is still false</span>
    }

    <span class="code-comment">// CORRECT: 'storage' reference — writes through to storage</span>
    <span class="code-keyword">function</span> <span class="code-function">goodActivate</span>(<span class="code-keyword">address</span> user) <span class="code-keyword">external</span> {
        <span class="code-function">User</span> <span class="code-keyword">storage</span> u = users[user];  <span class="code-comment">// REFERENCE to storage</span>
        u.active = <span class="code-keyword">true</span>;              <span class="code-comment">// writes to storage</span>
    }

    <span class="code-comment">// When to use memory: read-only or when you need to modify</span>
    <span class="code-comment">// a struct for computation but NOT persist the changes</span>
}</code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Gas Tip: Pack Struct Fields for Storage Efficiency</div>
  <p>When defining structs that will be stored, order fields from largest to smallest type, grouping types that add up to 32 bytes together. For example, pair <code>address</code> (20 bytes) with <code>uint96</code> (12 bytes) — they fit in one 32-byte slot. Each additional slot consumed by a struct adds 2,100 gas (cold SLOAD) to every read. In a protocol with thousands of positions, slot packing can cut gas costs by 30-50%.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Keeping Track of Mapping Keys</div>
  <p>Since mappings have no built-in enumeration, developers often maintain a parallel array of keys. This pattern works but introduces an unbounded-loop DoS risk: if anyone can add to the key array, iterating it eventually hits the block gas limit. Use this pattern only when key growth is bounded, or move enumeration entirely off-chain.</p>
</div>

<h2>Enums: State Machines Done Right</h2>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Enum State Machine</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">Escrow</span> {
    <span class="code-keyword">enum</span> <span class="code-function">State</span> { Pending, Active, Released, Refunded }

    <span class="code-keyword">struct</span> <span class="code-function">Deal</span> {
        <span class="code-keyword">address</span> buyer;
        <span class="code-keyword">address</span> seller;
        <span class="code-keyword">uint256</span> amount;
        <span class="code-function">State</span>   state;
    }

    <span class="code-keyword">mapping</span>(<span class="code-keyword">uint256</span> =&gt; <span class="code-function">Deal</span>) <span class="code-keyword">public</span> deals;

    <span class="code-keyword">function</span> <span class="code-function">release</span>(<span class="code-keyword">uint256</span> id) <span class="code-keyword">external</span> {
        <span class="code-function">Deal</span> <span class="code-keyword">storage</span> deal = deals[id];
        <span class="code-comment">// Explicit state check prevents invalid transitions</span>
        <span class="code-keyword">require</span>(deal.state == <span class="code-function">State</span>.Active, <span class="code-string">"not active"</span>);
        <span class="code-keyword">require</span>(msg.sender == deal.buyer, <span class="code-string">"not buyer"</span>);
        deal.state = <span class="code-function">State</span>.Released;
        payable(deal.seller).<span class="code-function">transfer</span>(deal.amount);
    }

    <span class="code-comment">// BUG example: casting arbitrary uint to enum</span>
    <span class="code-comment">// State s = State(99);  // 99 is out of range — undefined behavior in 0.7</span>
    <span class="code-comment">// In Solidity 0.8: reverts with Panic(0x21) — out of range enum cast</span>
}</code></div>
</div>

<h2>Key Takeaways</h2>

<ul>
  <li>Mappings return zero for any key never set — never treat a zero return as "entry does not exist" without explicit tracking of which keys are set.</li>
  <li>Nested mappings implement the allowance pattern; the ERC20 approve race condition is a classic example of mapping-based vulnerability.</li>
  <li>Struct variable ordering controls storage packing — place smaller types together to fit multiple variables into one 32-byte slot and reduce SLOAD/SSTORE counts.</li>
  <li>Use <code>storage</code> references to update struct fields in place; a <code>memory</code> copy will not persist changes to the blockchain.</li>
  <li>Maintaining a key array for mapping enumeration is a common DoS risk — bound the array size or move enumeration off-chain.</li>
  <li>Enums should be used for explicit state machines; always validate state transitions with <code>require</code> to prevent jumping to invalid states.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/types.html#mapping-types" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Mapping Types</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.soliditylang.org/en/latest/internals/layout_in_storage.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — Storage Layout (Slot Packing Rules)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://ethereum.org/en/developers/tutorials/erc20-annotated-code/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Tutorial</div>
      <div class="resource-title">Ethereum.org — Annotated ERC20 (Mapping Patterns)</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-124" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4CB;</div>
    <div class="resource-content">
      <div class="resource-type">Registry</div>
      <div class="resource-title">SWC-124 — Write to Arbitrary Storage Location</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
