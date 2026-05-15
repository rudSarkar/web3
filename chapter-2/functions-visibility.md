---
layout: lesson
title: "Functions & Visibility"
lesson_id: "l2-2"
lesson_slug: "functions-visibility"
chapter_id: 2
lesson_order: 2
level: beginner
time: "30 min"
---

<p>Functions are where the action happens — and where the vast majority of audit findings live. Missing access control, incorrect modifiers, selector collisions, and unprotected initializers are consistently in the top 10 vulnerability categories. This lesson covers every aspect of Solidity functions with complete exploit examples.</p>

<h2>Function Anatomy — Every Keyword Explained</h2>

<div class="example">
  <div class="example-header">&#x1F4CB; Full Function Signature Breakdown</div>
  <div class="example-code"><code><span class="code-comment">// Complete function signature with all optional keywords:</span>
<span class="code-keyword">function</span> <span class="code-function">functionName</span>(
    <span class="code-keyword">uint256</span> param1,
    <span class="code-keyword">address</span> <span class="code-keyword">calldata</span> param2   <span class="code-comment">// storage location for reference types</span>
)
    <span class="code-keyword">external</span>                    <span class="code-comment">// visibility: who can call this</span>
    <span class="code-keyword">payable</span>                     <span class="code-comment">// state mutability: accepts ETH</span>
    <span class="code-function">onlyOwner</span>                  <span class="code-comment">// custom modifier</span>
    <span class="code-function">nonReentrant</span>               <span class="code-comment">// another modifier</span>
    <span class="code-keyword">returns</span> (<span class="code-keyword">uint256</span> result)    <span class="code-comment">// return type (can be named)</span>
{
    <span class="code-comment">// function body</span>
}

<span class="code-comment">// Minimal function (pure utility):</span>
<span class="code-keyword">function</span> <span class="code-function">add</span>(<span class="code-keyword">uint256</span> a, <span class="code-keyword">uint256</span> b) <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> a + b;
}</code></div>
</div>

<h2>Visibility Modifiers — Full Comparison Table</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Visibility</th><th>Called From Outside?</th><th>Called Internally?</th><th>Inherited Contracts?</th><th>Gas (External Call)</th></tr>
  </thead>
  <tbody>
    <tr><td><code>public</code></td><td>Yes</td><td>Yes</td><td>Yes</td><td>Standard</td></tr>
    <tr><td><code>external</code></td><td>Yes</td><td>No (must use this.f())</td><td>Yes</td><td>Slightly cheaper (calldata not copied)</td></tr>
    <tr><td><code>internal</code></td><td>No</td><td>Yes</td><td>Yes</td><td>N/A (not externally callable)</td></tr>
    <tr><td><code>private</code></td><td>No</td><td>Yes (only this contract)</td><td>No</td><td>N/A (not externally callable)</td></tr>
  </tbody>
</table>

<div class="example">
  <div class="example-header">&#x1F512; Visibility Demonstration</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">VisibilityDemo</span> {
    <span class="code-comment">// public: callable by anyone (internal or external)</span>
    <span class="code-keyword">function</span> <span class="code-function">publicFunc</span>() <span class="code-keyword">public pure returns</span> (<span class="code-keyword">string memory</span>) {
        <span class="code-keyword">return</span> <span class="code-string">"anyone can call me"</span>;
    }

    <span class="code-comment">// external: only callable via external tx or call (cheaper for large calldata)</span>
    <span class="code-keyword">function</span> <span class="code-function">externalFunc</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">string memory</span>) {
        <span class="code-comment">// Cannot call internalFunc() directly here — must be from outside</span>
        <span class="code-keyword">return</span> <span class="code-string">"only from outside"</span>;
    }

    <span class="code-comment">// internal: only this contract and contracts that inherit from it</span>
    <span class="code-keyword">function</span> <span class="code-function">internalFunc</span>() <span class="code-keyword">internal pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> <span class="code-number">42</span>;
    }

    <span class="code-comment">// private: only THIS contract — not even child contracts</span>
    <span class="code-keyword">function</span> <span class="code-function">privateFunc</span>() <span class="code-keyword">private pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> <span class="code-number">99</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">callBoth</span>() <span class="code-keyword">external view returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-comment">// OK — can call internal and private from within same contract</span>
        <span class="code-keyword">return</span> <span class="code-function">internalFunc</span>() + <span class="code-function">privateFunc</span>();
    }
}

<span class="code-keyword">contract</span> <span class="code-function">Child</span> <span class="code-keyword">is</span> <span class="code-function">VisibilityDemo</span> {
    <span class="code-keyword">function</span> <span class="code-function">test</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
        <span class="code-keyword">return</span> <span class="code-function">internalFunc</span>();   <span class="code-comment">// OK — internal is inherited</span>
        <span class="code-comment">// return privateFunc(); — ERROR: private is NOT inherited</span>
    }
}</code></div>
</div>

<h2>State Mutability — pure, view, payable, nonpayable</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Mutability</th><th>Reads State?</th><th>Writes State?</th><th>Receives ETH?</th><th>Gas (External Call)</th></tr>
  </thead>
  <tbody>
    <tr><td><code>pure</code></td><td>No</td><td>No</td><td>No</td><td>Free if called off-chain</td></tr>
    <tr><td><code>view</code></td><td>Yes</td><td>No</td><td>No</td><td>Free if called off-chain</td></tr>
    <tr><td>(nonpayable)</td><td>Yes</td><td>Yes</td><td>No (reverts if ETH sent)</td><td>Standard gas</td></tr>
    <tr><td><code>payable</code></td><td>Yes</td><td>Yes</td><td>Yes</td><td>Standard gas</td></tr>
  </tbody>
</table>

<div class="note info">
  <div class="note-title">&#x1F4D6; Free Calls: view and pure Functions</div>
  <p><code>view</code> and <code>pure</code> functions cost no gas when called from off-chain (e.g., a frontend calling them via eth_call). They DO cost gas when called from within a transaction (on-chain call from another contract). This distinction matters for auditing: if a <code>view</code> function is called within a write transaction, it still consumes gas.</p>
</div>

<h2>Function Modifiers — Custom Access Control</h2>

<div class="example">
  <div class="example-header">&#x1F512; Writing and Using Modifiers</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ModifierDemo</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> isAdmin;

    <span class="code-comment">// MODIFIER: Runs code before (and optionally after) the function
    // The _; is where the function body executes</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwner</span>() {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        <span class="code-keyword">_</span>;  <span class="code-comment">// Function body runs here</span>
    }

    <span class="code-keyword">modifier</span> <span class="code-function">whenNotPaused</span>() {
        <span class="code-keyword">require</span>(!paused, <span class="code-string">"Contract is paused"</span>);
        <span class="code-keyword">_</span>;
    }

    <span class="code-comment">// Modifier with parameter:</span>
    <span class="code-keyword">modifier</span> <span class="code-function">onlyRole</span>(<span class="code-keyword">address</span> requiredRole) {
        <span class="code-keyword">require</span>(isAdmin[msg.sender], <span class="code-string">"Missing role"</span>);
        <span class="code-keyword">_</span>;
    }

    <span class="code-comment">// Multiple modifiers: execute LEFT to RIGHT
    // onlyOwner runs first, then whenNotPaused, then function body</span>
    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> <span class="code-function">whenNotPaused</span> {
        paused = <span class="code-keyword">true</span>;
    }

    <span class="code-comment">// Modifier with code AFTER the function body (guards on exit):</span>
    <span class="code-keyword">modifier</span> <span class="code-function">checkInvariant</span>() {
        <span class="code-keyword">_</span>;  <span class="code-comment">// Function body runs first</span>
        <span class="code-comment">// Then this check runs AFTER:</span>
        <span class="code-keyword">require</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance &gt; <span class="code-number">0</span>, <span class="code-string">"Balance invariant violated"</span>);
    }
}</code></div>
</div>

<h2>Constructor — Initialization Bugs</h2>

<div class="example">
  <div class="example-header">&#x1F3D7;&#xFE0F; Constructor Patterns and Pitfalls</div>
  <div class="example-code"><code><span class="code-keyword">contract</span> <span class="code-function">ConstructorDemo</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public immutable</span> createdAt;

    <span class="code-comment">// Constructor runs ONCE at deployment — code is NOT stored on-chain</span>
    <span class="code-keyword">constructor</span>(<span class="code-keyword">address</span> _owner) {
        <span class="code-keyword">require</span>(_owner != <span class="code-keyword">address</span>(<span class="code-number">0</span>), <span class="code-string">"Invalid owner"</span>);  <span class="code-comment">// Critical check</span>
        owner = _owner;
        createdAt = block.timestamp;
    }
}

<span class="code-comment">// HISTORICAL BUG: Parity Multisig constructor naming
// In old Solidity, constructors were named the same as the contract
// If the contract was renamed but constructor wasn't → it became public!</span>

<span class="code-comment">// Old vulnerable pattern (Solidity &lt; 0.4.22):</span>
<span class="code-keyword">contract</span> <span class="code-function">WalletLibrary</span> {
    <span class="code-comment">// Developer renamed the contract but forgot to rename "constructor"
    // initWallet() is now a PUBLIC function anyone can call!
    // Attacker calls initWallet() after deployment → becomes new owner</span>
    <span class="code-keyword">function</span> <span class="code-function">initWallet</span>(<span class="code-keyword">address</span>[] memory owners) <span class="code-keyword">public</span> {
        owner = msg.sender;  <span class="code-comment">// Anyone can become owner! $150M frozen</span>
    }
}

<span class="code-comment">// PROXY PATTERN BUG: initialize() replaces constructor
// With proxy contracts, constructors don't run — you must call initialize()
// If initialize() has no onlyOwner check and no check for re-initialization:</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableProxy</span> {
    <span class="code-keyword">bool</span> <span class="code-keyword">private</span> initialized;
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;

    <span class="code-comment">// VULNERABLE: No initialization guard</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> _owner) <span class="code-keyword">external</span> {
        owner = _owner;  <span class="code-comment">// Anyone can call this and become owner!</span>
    }

    <span class="code-comment">// SECURE: Add initialization guard</span>
    <span class="code-keyword">function</span> <span class="code-function">initializeSecure</span>(<span class="code-keyword">address</span> _owner) <span class="code-keyword">external</span> {
        <span class="code-keyword">require</span>(!initialized, <span class="code-string">"Already initialized"</span>);
        initialized = <span class="code-keyword">true</span>;
        owner = _owner;
    }
}</code></div>
</div>

<h2>Fallback and Receive Functions</h2>

<div class="example">
  <div class="example-header">&#x1F4E5; receive() and fallback() Explained</div>
  <div class="example-code"><code><span class="code-comment">// receive(): Called when ETH is sent with no calldata
// fallback(): Called when no function matches the selector, or when receive() doesn't exist

contract FallbackDemo {
    event Received(address sender, uint256 value, bytes data);

    // Called when: ETH sent + empty calldata (plain ETH transfer)
    receive() external payable {
        emit Received(msg.sender, msg.value, "");
    }

    // Called when: function selector doesn't match any function
    // OR: ETH sent with non-empty calldata and no receive()
    fallback() external payable {
        emit Received(msg.sender, msg.value, msg.data);
    }
}

// Decision tree for incoming call to a contract:
//
//   Is msg.data empty?
//   YES → Does receive() exist? YES → call receive()
//                               NO  → call fallback() (if payable)
//   NO  → Does a function match msg.sig? YES → call that function
//                                        NO  → call fallback()
//                                              (if it exists, else revert)

// SECURITY: Unexpected ETH via selfdestruct or coinbase
// A contract CAN receive ETH without any function being called:
//   1. selfdestruct(address(victim)) — forces ETH into victim, no receive() called
//   2. coinbase reward — if a validator lists contract as coinbase
// Invariants like require(address(this).balance == something) can break!</span></code></div>
</div>

<h2>Function Selectors and Selector Clashes</h2>

<div class="example">
  <div class="example-header">&#x1F50F; Function Selectors — 4-Byte Identifiers</div>
  <div class="example-code"><code><span class="code-comment">// Function selector = first 4 bytes of keccak256("functionName(types)")
// This is how the EVM knows which function to call</span>

<span class="code-comment">// Computing selectors:</span>
keccak256(<span class="code-string">"transfer(address,uint256)"</span>)  = <span class="code-string">0xa9059cbb...</span>
<span class="code-comment">// First 4 bytes: 0xa9059cbb — this is the ERC-20 transfer selector</span>

<span class="code-comment">// SELECTOR COLLISION: Two functions with different names can have the same selector!
// keccak256 of any two different strings can produce the same first 4 bytes.
// Probability: ~1 in 4 billion — but with intentional crafting, easily found.</span>

<span class="code-comment">// Example: These two functions have the SAME selector (intentionally crafted)</span>
<span class="code-keyword">function</span> <span class="code-function">transfer</span>(<span class="code-keyword">address</span>, <span class="code-keyword">uint256</span>) <span class="code-keyword">external</span> { }   <span class="code-comment">// 0xa9059cbb</span>
<span class="code-keyword">function</span> <span class="code-function">gasprice_bit_ether</span>(<span class="code-keyword">int128</span>) <span class="code-keyword">external</span> { }  <span class="code-comment">// Also 0xa9059cbb!</span>

<span class="code-comment">// ATTACK VECTOR: Malicious proxy implementation
// A transparent proxy routes calls via delegatecall based on selectors
// If attacker inserts a malicious function with the same selector as an admin function:
//   → Admin calls upgradeTo() on proxy
//   → Proxy routes to malicious function with same selector
//   → Attacker controls the upgrade logic
// This is why transparent proxy pattern keeps admin-only functions in the proxy itself</span>

<span class="code-comment">// Tool to find collisions: https://sig.eth.samczsun.com/
// Auditors check for selector clashes between proxy and implementation</span></code></div>
</div>

<h2>Return Values — Single, Multiple, Named</h2>

<div class="example">
  <div class="example-header">&#x1F519; Return Value Patterns</div>
  <div class="example-code"><code><span class="code-comment">// Single return value:</span>
<span class="code-keyword">function</span> <span class="code-function">getOne</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>) {
    <span class="code-keyword">return</span> <span class="code-number">42</span>;
}

<span class="code-comment">// Multiple return values (tuple):</span>
<span class="code-keyword">function</span> <span class="code-function">getMultiple</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span>, <span class="code-keyword">bool</span>, <span class="code-keyword">address</span>) {
    <span class="code-keyword">return</span> (<span class="code-number">42</span>, <span class="code-keyword">true</span>, <span class="code-keyword">address</span>(<span class="code-number">0</span>));
}

<span class="code-comment">// Named return values (can assign directly, return is optional):</span>
<span class="code-keyword">function</span> <span class="code-function">getNamed</span>() <span class="code-keyword">external pure returns</span> (<span class="code-keyword">uint256</span> amount, <span class="code-keyword">bool</span> success) {
    amount = <span class="code-number">42</span>;
    success = <span class="code-keyword">true</span>;
    <span class="code-comment">// No explicit return needed — named returns are automatically returned</span>
}

<span class="code-comment">// SECURITY: Unchecked return values!
// External calls return (bool success, bytes memory data)
// If you don't check success, failed calls are silently ignored</span>
(<span class="code-keyword">bool</span> ok, ) = addr.<span class="code-function">call</span>{value: amount}(<span class="code-string">""</span>);
<span class="code-keyword">require</span>(ok, <span class="code-string">"Transfer failed"</span>);  <span class="code-comment">// ALWAYS check this</span>

<span class="code-comment">// ALSO DANGEROUS: ERC-20 transfer() returns bool on some tokens, reverts on others
// Always use OpenZeppelin's SafeERC20 for token transfers:</span>
<span class="code-keyword">using</span> SafeERC20 <span class="code-keyword">for</span> IERC20;
token.<span class="code-function">safeTransfer</span>(to, amount);  <span class="code-comment">// Handles both revert and bool=false</span></code></div>
</div>

<h2>Access Control Patterns</h2>

<div class="example">
  <div class="example-header">&#x1F511; Access Control — From Simple to Role-Based</div>
  <div class="example-code"><code><span class="code-comment">// PATTERN 1: Simple Ownable (single admin)</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/access/Ownable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SimpleAccess</span> <span class="code-keyword">is</span> <span class="code-function">Ownable</span> {
    <span class="code-keyword">constructor</span>() <span class="code-function">Ownable</span>(msg.sender) {}

    <span class="code-keyword">function</span> <span class="code-function">adminOnly</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        <span class="code-comment">// Only the owner can call this</span>
    }
}

<span class="code-comment">// PATTERN 2: Role-Based Access Control (RBAC)</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts/access/AccessControl.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">RoleBasedAccess</span> <span class="code-keyword">is</span> <span class="code-function">AccessControl</span> {
    <span class="code-keyword">bytes32 public constant</span> MINTER_ROLE = keccak256(<span class="code-string">"MINTER_ROLE"</span>);
    <span class="code-keyword">bytes32 public constant</span> PAUSER_ROLE = keccak256(<span class="code-string">"PAUSER_ROLE"</span>);

    <span class="code-keyword">constructor</span>() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
    }

    <span class="code-keyword">function</span> <span class="code-function">mint</span>() <span class="code-keyword">external</span> <span class="code-function">onlyRole</span>(MINTER_ROLE) {
        <span class="code-comment">// Only accounts with MINTER_ROLE can call this</span>
    }
}

<span class="code-comment">// PATTERN 3: Custom modifier with mapping</span>
<span class="code-keyword">contract</span> <span class="code-function">CustomAccess</span> {
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">bool</span>) <span class="code-keyword">public</span> operators;

    <span class="code-keyword">modifier</span> <span class="code-function">onlyOperator</span>() {
        <span class="code-keyword">require</span>(operators[msg.sender], <span class="code-string">"Not an operator"</span>);
        <span class="code-keyword">_</span>;
    }
}</code></div>
</div>

<h2>Common Vulnerabilities — Full Exploit Examples</h2>

<h3>1. Missing Access Control</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Exploit: Anyone Can Call Admin Functions</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: Critical function missing access control</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableVault</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-comment">// BUG: Anyone can call this — no onlyOwner modifier!</span>
    <span class="code-keyword">function</span> <span class="code-function">withdrawAll</span>(<span class="code-keyword">address payable</span> to) <span class="code-keyword">external</span> {
        to.<span class="code-function">transfer</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance);
    }

    <span class="code-comment">// Attacker calls: vault.withdrawAll(attackerAddress) → drains vault</span>
}

<span class="code-comment">// SECURE:</span>
<span class="code-keyword">function</span> <span class="code-function">withdrawAll</span>(<span class="code-keyword">address payable</span> to) <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
    to.<span class="code-function">transfer</span>(<span class="code-keyword">address</span>(<span class="code-keyword">this</span>).balance);
}</code></div>
</div>

<h3>2. Modifier Logic Error</h3>

<div class="example">
  <div class="example-header">&#x1F4A5; Exploit: Modifier That Always Passes</div>
  <div class="example-code"><code><span class="code-comment">// BUG: The check is there but it's wrong — never reverts</span>
<span class="code-keyword">modifier</span> <span class="code-function">brokenCheck</span>() {
    <span class="code-keyword">if</span> (msg.sender != owner) {
        <span class="code-comment">// Developer forgot the revert/require — just does nothing on failure!</span>
    }
    <span class="code-keyword">_</span>;
}

<span class="code-comment">// BUG: Missing underscore in wrong place (modifier never executes function)
modifier badModifier() {
    require(msg.sender == owner);
    // No _; — the function body NEVER runs!
}

// BUG: Modifier checks wrong variable
address admin;
address owner;

modifier onlyAdmin() {
    require(msg.sender == owner);  // WRONG: should be admin
    _;
}</span></code></div>
</div>

<h3>3. Unprotected initialize() Function</h3>

<div class="note important">
  <div class="note-title">&#x1F6A8; Critical: Unprotected Proxy Initializer</div>
  <p>The Parity multisig bug ($150M frozen) and numerous proxy hacks all stem from an unprotected initialization function. When using upgradeable proxy patterns, the implementation contract's constructor does not run — you must call <code>initialize()</code>. If that function has no re-initialization guard, anyone can call it and take ownership.</p>
</div>

<div class="example">
  <div class="example-header">&#x1F4A5; Unprotected Initializer — Full Exploit</div>
  <div class="example-code"><code><span class="code-comment">// VULNERABLE: Implementation contract with unprotected initializer</span>
<span class="code-keyword">contract</span> <span class="code-function">VulnerableImplementation</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">uint256</span> <span class="code-keyword">public</span> totalSupply;

    <span class="code-comment">// No guard — anyone can call this AFTER deployment and take ownership</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>() <span class="code-keyword">external</span> {
        owner = msg.sender;  <span class="code-comment">// Attacker becomes owner</span>
        totalSupply = <span class="code-number">1e9</span>;
    }
}

<span class="code-comment">// SECURE: Using OpenZeppelin Initializable</span>
<span class="code-keyword">import</span> <span class="code-string">"@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol"</span>;

<span class="code-keyword">contract</span> <span class="code-function">SecureImplementation</span> <span class="code-keyword">is</span> <span class="code-function">Initializable</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;

    <span class="code-comment">// initializer modifier: can only be called ONCE, reverts otherwise</span>
    <span class="code-keyword">function</span> <span class="code-function">initialize</span>(<span class="code-keyword">address</span> _owner) <span class="code-keyword">external</span> <span class="code-function">initializer</span> {
        owner = _owner;
    }
}</code></div>
</div>

<div class="example tryit">
  <div class="example-header">&#x270F;&#xFE0F; Try It — Write a Contract with Proper Access Control</div>
  <div class="example-code"><code><span class="code-comment">// Deploy this in Remix and practice calling functions from different addresses</span>
<span class="code-keyword">pragma solidity</span> ^<span class="code-number">0.8.20</span>;

<span class="code-keyword">contract</span> <span class="code-function">AccessControlPractice</span> {
    <span class="code-keyword">address</span> <span class="code-keyword">public</span> owner;
    <span class="code-keyword">bool</span> <span class="code-keyword">public</span> paused;
    <span class="code-keyword">mapping</span>(<span class="code-keyword">address</span> =&gt; <span class="code-keyword">uint256</span>) <span class="code-keyword">public</span> balances;

    <span class="code-keyword">modifier</span> <span class="code-function">onlyOwner</span>() {
        <span class="code-keyword">require</span>(msg.sender == owner, <span class="code-string">"Not owner"</span>);
        <span class="code-keyword">_</span>;
    }

    <span class="code-keyword">modifier</span> <span class="code-function">whenNotPaused</span>() {
        <span class="code-keyword">require</span>(!paused, <span class="code-string">"Paused"</span>);
        <span class="code-keyword">_</span>;
    }

    <span class="code-keyword">constructor</span>() {
        owner = msg.sender;
    }

    <span class="code-keyword">function</span> <span class="code-function">deposit</span>() <span class="code-keyword">external payable</span> <span class="code-function">whenNotPaused</span> {
        balances[msg.sender] += msg.value;
    }

    <span class="code-keyword">function</span> <span class="code-function">pause</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        paused = <span class="code-keyword">true</span>;
    }

    <span class="code-keyword">function</span> <span class="code-function">unpause</span>() <span class="code-keyword">external</span> <span class="code-function">onlyOwner</span> {
        paused = <span class="code-keyword">false</span>;
    }

    <span class="code-comment">// Practice: Try calling pause() from a non-owner address
    // Try calling deposit() when paused
    // Try calling deposit() from two different accounts</span>
}</code></div>
</div>

<h2>Common Mistakes Section</h2>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #1: External Functions Calling Internal Unsafely</div>
  <p>When an <code>external</code> function needs to be called internally, you must use <code>this.functionName()</code>. This creates an actual external call — which costs extra gas and, critically, can change <code>msg.sender</code> to the contract's own address. Don't do this. Instead, extract the logic into an <code>internal</code> function that both the <code>external</code> function and internal callers can share.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #2: Not Checking Return Values of Low-Level Calls</div>
  <p><code>addr.call{value: x}("")</code> does NOT revert on failure — it returns <code>(bool success, bytes memory data)</code>. If you don't check <code>success</code>, a failed ETH transfer is silently ignored. This pattern has caused real fund losses. Always check: <code>require(success, "Transfer failed")</code>.</p>
</div>

<div class="note warning">
  <div class="note-title">&#x26A0;&#xFE0F; Mistake #3: Forgetting to Protect the initialize() Function</div>
  <p>With proxy patterns, the constructor does not run on the implementation contract. Developers must add an <code>initializer</code> modifier (from OpenZeppelin's Initializable) or equivalent guard to prevent re-initialization. Forgetting this is one of the most common critical findings in proxy contract audits.</p>
</div>

<h2>Summary / Key Takeaways</h2>

<table class="comparison-table">
  <thead>
    <tr><th>Concept</th><th>Key Rule</th><th>Security Impact</th></tr>
  </thead>
  <tbody>
    <tr><td>public vs external</td><td>external is cheaper for large calldata</td><td>Both are callable by anyone</td></tr>
    <tr><td>private</td><td>Only this contract — not inherited</td><td>Storage still readable by nodes</td></tr>
    <tr><td>pure/view</td><td>Cannot modify state</td><td>Free to call off-chain</td></tr>
    <tr><td>payable</td><td>Required to receive ETH</td><td>Missing = ETH sends revert</td></tr>
    <tr><td>Modifier</td><td>Runs before/after function</td><td>Access control backbone</td></tr>
    <tr><td>constructor()</td><td>Runs once, not stored</td><td>Initialization bugs = permanent</td></tr>
    <tr><td>initialize()</td><td>Proxy pattern constructor substitute</td><td>Must be guarded or anyone can call</td></tr>
    <tr><td>Function selector</td><td>4-byte keccak256 of signature</td><td>Collisions enable selector attacks</td></tr>
    <tr><td>receive()</td><td>Called on plain ETH sends</td><td>Unexpected ETH can break invariants</td></tr>
  </tbody>
</table>

<div class="resources">
  <a href="https://docs.soliditylang.org/en/latest/contracts.html#functions" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F4DA;</div>
    <div class="resource-content">
      <div class="resource-type">Official Docs</div>
      <div class="resource-title">Solidity — Functions Reference</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://swcregistry.io/docs/SWC-105" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6A8;</div>
    <div class="resource-content">
      <div class="resource-type">Vulnerability DB</div>
      <div class="resource-title">SWC-105: Unprotected Ether Withdrawal</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/contracts/5.x/access-control" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F6E1;&#xFE0F;</div>
    <div class="resource-content">
      <div class="resource-type">Library Guide</div>
      <div class="resource-title">OpenZeppelin — Access Control Guide</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://sig.eth.samczsun.com/" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F50D;</div>
    <div class="resource-content">
      <div class="resource-type">Tool</div>
      <div class="resource-title">Function Signature Database + Collision Finder</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
  <a href="https://docs.openzeppelin.com/upgrades-plugins/1.x/writing-upgradeable" target="_blank" class="resource-card">
    <div class="resource-icon">&#x1F504;</div>
    <div class="resource-content">
      <div class="resource-type">Guide</div>
      <div class="resource-title">OpenZeppelin — Writing Upgradeable Contracts</div>
    </div>
    <span class="resource-arrow">→</span>
  </a>
</div>
