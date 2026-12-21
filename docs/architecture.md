# Decision-core architecture

Hodos is a library following the decision-core architecture established in the
Skills repository. Its public facade is the entry point for consumers. The
core owns path semantics and all lexical admission decisions, with the
platform implementation and external formats at explicit boundaries.

The layer table in [architecture.layers.json](../architecture.layers.json)
records the dependency directions.

| Layer | Responsibility | May import |
| --- | --- | --- |
| Domain | Exact path and segment values, root and endpoint vocabulary, validation policies, typed errors, equality and sequence algebra | Domain |
| Features | User-recognizable operations built from Domain, including typed append, portable conversion and construction workflows | Domain, Features |
| Format | Strict canonical and tolerant native/URL input decoding, canonical spelling, component encoding and decoding; calls the shared Domain admission policies | Domain, Features result types, Format |
| Runtime | Node-compatible POSIX, Win32 and WHATWG URL implementations of the platform capabilities declared in Domain | Domain, Runtime, platform APIs |
| Program | Selects and wires target-specific implementations where a platform capability is needed | Domain, Features, Format, Runtime, Program |
| Facade | Typed public entry points and optional Effect integration. Delegates directly or through Program; owns no path policy | Domain, Features, Format, Program, Facade |

The core comprises Domain and Features. It imports only its own permitted
layers and has no runtime package dependencies. The target-specific rules
that affect admission or equality are product decisions. Define them once in
Domain, using exact types and immutable data. Format translates external
syntax into those types and reports representation errors; it never
normalizes away rejected traversal before admission.

The facade can expose plain read-only data or opaque handles. Public
constructors decode untrusted input once. Validated segments and paths carry
their invariant into every subsequent operation. Invalid inputs return
tagged errors; total composition accepts only admitted values. Preserve
error tags and add context only when it is missing.

Native renderers use explicit Node platform operations, never ambient cwd
or host inference for a supplied target. For a pure format operation that
needs platform functionality, Program supplies a typed capability
implemented by Runtime, following Effect Platform's separation of interface
from implementation. Format remains responsible for canonical syntax. URL
pathname decoding validates the raw component before WHATWG parsing can
erase rejected dot segments. Origin, query and fragment are separate values.

Hodos has no application shell or Native layer of its own. The Skills
repository is its first external consumer. Optional Effect adapters are
facade modules and may depend on Effect without introducing it into Domain
or Features. Any runtime-varying capabilities are ordinary records of
functions. Higher-kinded abstractions belong where a real, lawful
type-constructor interface requires them; an independent type-lambda
encoding can be used there.

## Verification before library implementation

Establish the import-direction and core import-allowlist gates from
architecture.layers.json before adding substantive library modules. Enforce
the same dependency directions for layer-local tests. Keep the facade
contract checks, target vocabulary, typed error ownership, static misuse
cases, algebraic proofs and fast-check properties in the normal check suite.

The seed contains no substantive library modules yet. Introduce layers as
their first responsibilities are implemented; the declared dependency
directions apply from their first use.

### Layer gate

`bun run check` type-checks the tooling and runs the layer gate and its
tests. The gate inventories regular TypeScript implementation files in
declared source layers, refuses hidden entries, symbolic links and other
file kinds, and requires the facade entry point. A regular `.DS_Store`
file is ignored. It compares the inventory with the dependency-cruiser
source graph and checks every import edge against the layer table,
including type imports. Runtime may import Node built-ins and Facade may
import Effect and its subpaths. Other external targets, unresolved imports
and cycles fail. Format may import Features through type-only imports and
exports. All-inline type specifiers in a value declaration with a module
specifier and triple-slash path references fail.

The gate does not distinguish Features result types from other Features
types. Computed dynamic imports escape dependency-cruiser's analysis.
Platform access without imports, including triple-slash `lib` references,
`declare global` and `globalThis`, also escapes the layer gate. T01b
addresses these platform-access gaps and bans dynamic imports through lint.
Until rules for layer-local tests are established with the first tests,
the gate rejects files under `test` other than regular `.DS_Store` files.
