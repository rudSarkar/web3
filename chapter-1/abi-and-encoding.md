---
layout: lesson
title: "ABI & Contract Interaction"
lesson_id: "l1-6"
lesson_slug: "abi-and-encoding"
chapter_id: 1
lesson_order: 6
level: intermediate
time: "30 min"
---

<p>Every interaction with a smart contract — from a frontend button click to a DeFi protocol's internal call — passes through the ABI encoding system. The ABI (Application Binary Interface) defines how data is serialized into bytes for transport between callers and contracts. Misunderstanding ABI encoding is behind several real vulnerabilities: selector collisions, ABI smuggling, and proxy calldata attacks. This lesson covers the complete encoding system with security eyes open throughout.</p>

<div class="note info">
  <div class="note-title">&#x1F4D6; What ABI Stands For</div>
  <p>Application Binary Interface. In traditional software, an ABI defines how compiled programs call each other. In Ethereum, the ABI is the standard that defines how calldata is structured so that a contract can decode which function to call and with what arguments. Without an ABI, calling a contract would require knowing the raw bytecode layout.</p>
</div>

<h2>Function Selectors — The First 4 Bytes</h2>

<p>Every function call begins with a 4-byte selector that tells the contract which function to invoke. The selector is derived entirely from the function signature — the function name and its parameter types, with no spaces and no parameter names:</p>

<div class="example">
  <div class="example-header">&#x1F522; How Function Selectors Are Computed</div>
  <div class="example-code"><code><span class="code-comment">// Selector = first 4 bytes of keccak256(function signature)</span>
<span class="code-comment">// Signature = "functionName(type1,type2,...)"</span>

<span class="code-comment">// Example: transfer(address,uint256)</span>
keccak256(<span class="code-string">"transfer(address,uint256)"</span>)
<span class="code-comment">// = 0xa9059cbb2ab09eb219583f4a59a5d0623ade346d962bcd4e46b11da047c9049b</span>
<span class="code-comment">// First 4 bytes: 0xa9059cbb  ← the selector</span>

<span class="code-comment">// Verify with cast:</span>
<span class="code-comment">// cast sig "transfer(address,uint256)"</span>
<span class="code-comment">// Output: 0xa9059cbb</span>

<span class="code-comment">// Solidity generates the selector at compile time:</span>
<span class="code-keyword">bytes4</span> <span class="code-keyword">constant</span> TRANSFER_SELECTOR = <span class="code-keyword">bytes4</span>(<span class="code-keyword">keccak256</span>(<span class="code-string">"transfer(address,uint256)"</span>));

<span class="code-comment">// Or use abi.encodeWithSignature for dynamic computation:</span>
<span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> data = <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSignature</span>(<span class="code-string">"transfer(address,uint256)"</span>, recipient, amount);</code></div>
</div>

<h2>ABI Encoding: How Parameters Are Packed</h2>

<p>After the 4-byte selector comes the encoded parameters. The ABI encoding rules are precise and worth knowing in detail — they determine exactly how bytes map to Solidity values:</p>

<div class="example">
  <div class="example-header">&#x1F4E6; ABI Encoding Rules by Type</div>
  <div class="example-code"><code><span class="code-comment">// Static types (fixed size): encoded inline, padded to 32 bytes</span>
<span class="code-comment">// uint256, address, bool, bytes32, int, fixed-size arrays</span>

<span class="code-comment">// Dynamic types: encoded as offset + length + data</span>
<span class="code-comment">// bytes, string, dynamic arrays, structs with dynamic members</span>

<span class="code-comment">// Example: transfer(address recipient, uint256 amount)</span>
<span class="code-comment">// transfer(0xAbCd...1234, 1000000000000000000)</span>

<span class="code-comment">// Calldata breakdown (hex):</span>
<span class="code-string">0xa9059cbb</span>                                                         <span class="code-comment">// selector</span>
<span class="code-string">000000000000000000000000AbCd1234AbCd1234AbCd1234AbCd1234AbCd1234</span>   <span class="code-comment">// address (padded left)</span>
<span class="code-string">0000000000000000000000000000000000000000000000000de0b6b3a7640000</span>   <span class="code-comment">// 1e18 = 1 ETH worth</span>

<span class="code-comment">// Dynamic type example: send(address, bytes)</span>
<span class="code-comment">// The 'bytes' parameter is encoded as:</span>
<span class="code-comment">// [offset to data][length of data][data padded to 32-byte boundary]</span></code></div>
</div>

<h2>Step-by-Step Calldata Decoding</h2>

<p>Let's decode a real piece of calldata byte by byte. This is exactly what an auditor does when reviewing suspicious transactions on Etherscan:</p>

<div class="example">
  <div class="example-header">&#x1F50D; Decoding Calldata — Full Walkthrough</div>
  <div class="example-code"><code><span class="code-comment">// Raw calldata from a USDC transfer transaction:</span>
<span class="code-string">0xa9059cbb</span>
<span class="code-string">000000000000000000000000d8dA6BF26964aF9D7eEd9e03E53415D37aA96045</span>
<span class="code-string">00000000000000000000000000000000000000000000000000000000000F4240</span>

<span class="code-comment">// Byte 0-3:   0xa9059cbb → selector for transfer(address,uint256)</span>
<span class="code-comment">// Byte 4-35:  address = 0xd8dA...6045 (padded with 12 zero bytes on left)</span>
<span class="code-comment">// Byte 36-67: uint256 = 0xF4240 = 1,000,000 = 1 USDC (6 decimals)</span>

<span class="code-comment">// Decode using cast:</span>
cast <span class="code-function">calldata</span> <span class="code-string">"transfer(address,uint256)"</span> \
  0xa9059cbb000000000000000000000000d8dA...00000000000000000000000000000000000F4240
<span class="code-comment">// Output:</span>
<span class="code-comment">// address: 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045</span>
<span class="code-comment">// uint256: 1000000</span>

<span class="code-comment">// Decode calldata from a live transaction on Etherscan:</span>
<span class="code-comment">// 1. Find tx on Etherscan → "Input Data" tab → "Decode Input Data"</span>
<span class="code-comment">// 2. Or use cast tx &lt;txhash&gt; --rpc-url mainnet | grep input</span></code></div>
</div>

<h2>Encoding Functions in Foundry/Solidity</h2>

<div class="example">
  <div class="example-header">&#x1F527; abi.encode, abi.encodeWithSelector, abi.encodeWithSignature</div>
  <div class="example-code"><code><span class="code-comment">// abi.encode — encode values without selector (for hashing, storage)</span>
<span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> encoded = <span class="code-keyword">abi</span>.<span class="code-function">encode</span>(address(<span class="code-number">0x1234</span>), <span class="code-keyword">uint256</span>(<span class="code-number">100</span>));

<span class="code-comment">// abi.encodePacked — tightly packed (no padding) — for hashing</span>
<span class="code-keyword">bytes32</span> hash = <span class="code-keyword">keccak256</span>(<span class="code-keyword">abi</span>.<span class="code-function">encodePacked</span>(msg.sender, tokenId, nonce));

<span class="code-comment">// abi.encodeWithSelector — adds 4-byte selector at front</span>
<span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> callData = <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSelector</span>(
    IERC20.<span class="code-function">transfer</span>.selector,  <span class="code-comment">// 0xa9059cbb</span>
    recipient,
    amount
);

<span class="code-comment">// abi.encodeWithSignature — computes selector from string</span>
<span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> callData2 = <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSignature</span>(
    <span class="code-string">"transfer(address,uint256)"</span>,
    recipient,
    amount
);

<span class="code-comment">// abi.decode — decode bytes back to types</span>
(<span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amt) = <span class="code-keyword">abi</span>.<span class="code-function">decode</span>(encoded, (<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span>));

<span class="code-comment">// WARNING: abi.encodePacked with variable-length types can collide!</span>
<span class="code-comment">// keccak256(abi.encodePacked("a","bc")) == keccak256(abi.encodePacked("ab","c"))</span>
<span class="code-comment">// Always use abi.encode (with padding) for hashing multiple dynamic types</span></code></div>
</div>

<h2>Events: Indexed Topics vs Data</h2>

<p>Events have their own encoding system. Understanding it matters for both writing efficient events and auditing off-chain monitoring systems:</p>

<div class="example">
  <div class="example-header">&#x1F4E1; Event Encoding — Topics and Data</div>
  <div class="example-code"><code><span class="code-comment">// Event declaration:</span>
<span class="code-keyword">event</span> <span class="code-function">Transfer</span>(<span class="code-keyword">address indexed</span> from, <span class="code-keyword">address indexed</span> to, <span class="code-keyword">uint256</span> value);

<span class="code-comment">// When emitted, creates a log with:</span>
<span class="code-comment">// topics[0] = keccak256("Transfer(address,address,uint256)")  ← event signature</span>
<span class="code-comment">// topics[1] = keccak256(from)  ← indexed param 1 (padded to 32 bytes)</span>
<span class="code-comment">// topics[2] = keccak256(to)    ← indexed param 2</span>
<span class="code-comment">// data      = abi.encode(value) ← non-indexed params</span>

<span class="code-comment">// Maximum 3 indexed parameters (topics[1,2,3])</span>
<span class="code-comment">// topics[0] is always reserved for the event signature hash</span>

<span class="code-comment">// Indexed = stored in bloom filter → filterable but hashed</span>
<span class="code-comment">// Non-indexed = stored in data → cheap, but requires decoding to filter</span>

<span class="code-comment">// Reading events with ethers.js:</span>
<span class="code-comment">// const filter = token.filters.Transfer(fromAddress, null);</span>
<span class="code-comment">// const events = await token.queryFilter(filter, startBlock, endBlock);</span></code></div>
</div>

<div class="note tip">
  <div class="note-title">&#x1F4A1; Tip: Use abi.encode Not abi.encodePacked for Hashing Multiple Values</div>
  <p>When hashing multiple values for signatures or permits, always use <code>abi.encode</code> rather than <code>abi.encodePacked</code>. Packed encoding concatenates values without padding, meaning <code>abi.encodePacked("ab", "c")</code> produces the same bytes as <code>abi.encodePacked("a", "bc")</code>. This collision can let an attacker forge signatures. With <code>abi.encode</code>, each value is padded to 32 bytes, making collisions impossible for different input pairs.</p>
</div>

<h2>Security Implications</h2>

<div class="note important">
  <div class="note-title">&#x1F6A8; Selector Collision Attack</div>
  <p>Two different function signatures can produce the same 4-byte selector — there are only 4 billion possible selectors but infinitely many function names. An attacker could register a function <code>collide_xyz()</code> that produces the same selector as <code>transfer(address,uint256)</code>, causing the contract to route calls to the wrong function. Always verify there are no selector collisions in your contract using <code>forge inspect MyContract methodIdentifiers</code>.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A3; ABI Smuggling — Malicious Encoded Calldata</div>
  <div class="example-code"><code><span class="code-comment">// ABI smuggling: crafting calldata that passes a signature check</span>
<span class="code-comment">// but executes a different action than intended</span>

<span class="code-comment">// Vulnerable pattern: a multisig checks the selector of inner calldata</span>
<span class="code-keyword">function</span> <span class="code-function">execute</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">bytes</span> <span class="code-keyword">calldata</span> data) <span class="code-keyword">external</span> {
    <span class="code-comment">// Only allow 'transfer' calls</span>
    <span class="code-keyword">bytes4</span> selector = <span class="code-keyword">bytes4</span>(data[:<span class="code-number">4</span>]);
    <span class="code-keyword">require</span>(selector == TRANSFER_SELECTOR, <span class="code-string">"not transfer"</span>);

    <span class="code-comment">// BUG: ABI encoding allows padding bytes that shift where the</span>
    <span class="code-comment">// actual selector lands in the decoded struct/tuple</span>
    target.<span class="code-function">call</span>(data);
}

<span class="code-comment">// Safe pattern: decode fully, then re-encode</span>
<span class="code-keyword">function</span> <span class="code-function">safeExecute</span>(<span class="code-keyword">address</span> target, <span class="code-keyword">address</span> to, <span class="code-keyword">uint256</span> amount) <span class="code-keyword">external</span> {
    <span class="code-comment">// Decode and re-encode eliminates ABI smuggling</span>
    <span class="code-keyword">bytes</span> <span class="code-keyword">memory</span> data = <span class="code-keyword">abi</span>.<span class="code-function">encodeWithSelector</span>(IERC20.<span class="code-function">transfer</span>.selector, to, amount);
    target.<span class="code-function">call</span>(data);
}</code></div>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Delegatecall with User-Supplied Calldata</div>
  <p>If a proxy contract forwards user-supplied calldata via <code>delegatecall</code> without validation, an attacker can call any function in the implementation — including admin functions like <code>upgradeTo()</code> — by crafting calldata with those selectors. The Parity Wallet hack exploited this pattern to drain $150 million in ETH. Never use <code>delegatecall</code> with unvalidated caller-provided calldata.</p>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Inspect a Live Contract's ABI</div>
  <div class="example-code"><code><span class="code-comment"># Fetch ABI of USDC on mainnet (verified on Etherscan)</span>
cast interface 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --chain mainnet

<span class="code-comment"># Compute a selector</span>
cast sig <span class="code-string">"transfer(address,uint256)"</span>
<span class="code-comment"># 0xa9059cbb</span>

<span class="code-comment"># Check for selector collisions in your project</span>
forge inspect MyToken methodIdentifiers

<span class="code-comment"># Decode real calldata from a transaction</span>
cast calldata-decode <span class="code-string">"transfer(address,uint256)"</span> \
  0xa9059cbb000000000000000000000000d8dA6BF26964aF9D7eEd9e03E53415D37aA960450000000000000000000000000000000000000000000000000000000000F4240

<span class="code-comment"># Look up unknown selector in 4byte.directory</span>
cast 4byte 0xa9059cbb
<span class="code-comment"># transfer(address,uint256)</span></code></div>
</div>

<h2>Comparison: Encoding Methods</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Function</th><th>Includes Selector?</th><th>Padding?</th><th>Use Case</th><th>Collision Risk?</th></tr>
  </thead>
  <tbody>
    <tr><td>abi.encode</td><td>No</td><td>Yes (32-byte aligned)</td><td>Hashing, decoding</td><td>No</td></tr>
    <tr><td>abi.encodePacked</td><td>No</td><td>No (tight)</td><td>Hashing single type</td><td>Yes (dynamic types)</td></tr>
    <tr><td>abi.encodeWithSelector</td><td>Yes (explicit)</td><td>Yes</td><td>Low-level calls</td><td>No</td></tr>
    <tr><td>abi.encodeWithSignature</td><td>Yes (computed)</td><td>Yes</td><td>Low-level calls</td><td>No</td></tr>
    <tr><td>abi.encodeCall</td><td>Yes (type-safe)</td><td>Yes</td><td>Type-safe low-level</td><td>No</td></tr>
  </tbody>
</table>

<h2>Key Takeaways</h2>

<ul>
  <li>Function selectors are the first 4 bytes of calldata — the keccak256 of the function signature. Know how to compute and verify them with <code>cast sig</code>.</li>
  <li>ABI encoding pads every parameter to 32 bytes; dynamic types add an offset pointer and a length field. <code>abi.encodePacked</code> skips padding and can cause hash collisions with multiple dynamic arguments.</li>
  <li>Selector collisions are rare but real — always audit contracts with many functions using <code>forge inspect methodIdentifiers</code>.</li>
  <li>ABI smuggling exploits the gap between what a signature validation layer checks and what the target contract actually decodes — decode fully then re-encode to eliminate this class of bug.</li>
  <li>Events use a 4-topic log structure; <code>indexed</code> parameters are stored as topics (searchable but hashed), non-indexed go into data (cheap but not filterable).</li>
  <li>Reading calldata with <code>cast calldata-decode</code> and <code>cast 4byte</code> is an essential auditor skill for analyzing suspicious on-chain transactions.</li>
</ul>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/abi-spec.html" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Reference</div>
      <div class="resource-title">Solidity Docs — ABI Specification</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://www.4byte.directory/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">4byte.directory — Selector Database</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://medium.com/nomic-foundation-blog/malicious-backdoors-in-ethereum-proxies-62629adf3357" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DD;</div>
    <div class="resource-content">
      <div class="resource-type">Research</div>
      <div class="resource-title">ABI Smuggling in Proxy Contracts — Nomic Foundation</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://book.getfoundry.sh/reference/cast/cast-calldata-decode" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F527;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Foundry Book — cast calldata-decode Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://openchain.xyz/signatures" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F310;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">OpenChain Signature Database — Reverse Selectors</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
