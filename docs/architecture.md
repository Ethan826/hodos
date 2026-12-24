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
| Features | User-recognizable operations built from Domain, including typed append, portable conversion and construction workflows; uses Domain's tagged results | Domain, Features |
| Format | Strict canonical and tolerant native/URL input decoding, canonical spelling, component encoding and decoding; calls the shared Domain admission policies and translates failures to public codes and messages | Domain, Features result types, Format |
| Runtime | Node-compatible POSIX, Win32 and WHATWG URL implementations of the platform capabilities declared in Domain | Domain, Runtime, platform APIs |
| Program | Selects and wires target-specific implementations where a platform capability is needed | Domain, Features, Format, Runtime, Program |
| Facade | Typed public entry points, including safe result and throwing forms of fallible functions. Delegates directly or through Program; owns no path policy | Domain, Features, Format, Program, Facade |

The core comprises Domain and Features. It imports only its own permitted
layers and has no runtime package dependencies. The target-specific rules
that affect admission or equality are product decisions. Define them once in
Domain, using exact types and immutable data. Format translates external
syntax into those types and reports representation errors; it never
normalizes away rejected traversal before admission.

The facade can expose plain read-only data or opaque handles. Public
constructors decode untrusted input once. Validated segments and paths carry
their invariant into every subsequent operation. Within the core, invalid
inputs return tagged errors. Format writes the tags as public codes and
adds the `InvalidName` code when a directory construction fails. The
public safe forms return `{ success: true, data }` or
`{ success: false, error }`; the throwing forms unwrap those same results
and throw a plain `Error` with the public failure as its cause. Total
composition accepts only admitted values.

Rendering uses the supplied target without ambient cwd or host inference.
POSIX, Windows and URL use a shared renderer and reader with target-specific
spelling, endpoint vocabulary, name encoding and admission, and root
recognition. The renderer joins validated root and encoded name texts and
adds the separators it needs.
Domain seals starting locations so a relative path has no root and an
absolute path has a root of its target. Windows supports fully qualified
drive and share roots. Tests use Node platform operations as a reference. For a
pure format operation that needs platform functionality, Program supplies a
typed capability implemented by Runtime, following Effect Platform's
separation of interface from implementation. Format remains responsible for
canonical syntax. URL pathname decoding splits on literal slash, checks the
UTF-8 and permitted raw characters of each name, decodes it once, checks the
canonical spelling for strict reading and then applies the Domain name
rules. This happens before WHATWG parsing can erase rejected dot
segments. Origin, query and fragment are separate values.

Hodos has no application shell or Native layer of its own. The Skills
repository is its first external consumer. Optional adapters for Effect,
fp-ts and neverthrow are planned for after 1.0. They belong in facade
modules and may depend on their libraries without introducing them into
Domain or Features. Any runtime-varying capabilities are ordinary records of
functions. Higher-kinded abstractions belong where a real, lawful
type-constructor interface requires them; an independent type-lambda
encoding can be used there. `type-lambda.ts` holds that encoding and
`type-classes.ts` the interfaces with their laws. The `*-instances.ts`
modules hold the instances. They are not exported, and the tests run every
law on them.

### Tree-shaking

A bundle must hold only what an application imports and what its functions
call. `package.json` declares that no module has side effects. `posix`,
`win32` and `url` are module namespaces. Calls that initialize their individual
constructors carry a `@__PURE__` mark.
`tools/gates/tree-shaking.test.ts` bundles single exports with Bun and checks
what each keeps and leaves out. It tests no other bundler, and it does not
notice a missing mark on the rules in `segment-rules.ts`, because Bun drops
that whole module when nothing uses it.

## Verification before library implementation

The full `bun run check` runs on GitHub Actions on
`ubuntu-24.04`, `ubuntu-24.04-arm`, `windows-2025` and
`windows-11-arm` for every pull request, push to `main` and manual dispatch.
The `macos-26` runner runs weekly and by manual dispatch because GitHub
often has no runner free. The full check runs locally on macOS before a
change lands. GitHub disables a scheduled workflow in a public repository
after 60 days without repository activity.
See [GitHub's workflow trigger documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows).
A Windows checkout needs `git config --global
core.autocrlf false` before checkout, as the workflow sets it. Otherwise
Git can write CRLF and the vendored files no longer match their digests.
The checkout also needs symbolic links enabled.

The tools write paths from the project root with `/` on every system.
At the system boundary they use `slashPath` to change only native
separators, including in compiler filenames and link targets. A POSIX
backslash in a name remains intact. `pathFromRoot` also refuses paths
outside the root, including paths on another Windows drive. Filesystem
calls use native paths and Node's module preload uses a file URL.

Establish the import-direction and core import-allowlist gates from
architecture.layers.json before adding substantive library modules. Enforce
the same dependency directions for layer-local tests. Keep the facade
contract checks, target vocabulary, typed error ownership, static misuse
cases, algebraic proofs and fast-check properties in the normal check suite.

Domain holds targets, name admission, the path value and composition.
Features holds the two call styles of `append` and the total conversion of
relative Windows paths to POSIX. The Facade re-exports the
public API. Introduce the other layers as their first responsibilities are
implemented; the declared dependency directions apply from their first use.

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
The syntax check also refuses triple-slash `lib` and `types` references.
The inventory and graph also cover `test/<layer>/`. Tests follow the same
layer directions for both source and test imports, including the Format
type-only restriction. Source modules cannot import tests. Tests may
import `node:test`, `node:assert/strict` and `fast-check`, and Facade tests
may import Effect and its subpaths. The test rules apply to Runtime tests
as well. A regular `test/tsconfig.json` is the only additional inventory
exception. The inventory requires at least one source file and the facade.

The root TypeScript project compiles source without Node globals. The
test project extends it with Node types. The check compiles both projects
and runs the library tests with Node. Tests that need filesystem access
or the TypeScript compiler API live in `tools/gates`.

### Vendored skills

`.claude/skills` holds four skills copied byte for byte from a Skills
release, so that every agent in a checkout can read them. `.agents/skills`
is a link to them for Codex. `VENDORED.json` names the release, its commit
and the SHA-256 of each file. `bun run check` refuses a changed, missing,
extra or linked file, and a Codex link that leads elsewhere. It cannot tell
whether the manifest matches the release. To move to a new release, copy it
again and rewrite the manifest in the same commit. The skills also mention
effect-v4 and gate-integrity, which are not copied.

### Lint and recursion gates

`bun run check` verifies the complete SHA-256 lock inventory of the two
vendored bundles before loading them. ESLint applies the Skills strict
typed, functional, syntax and recursion rules to TypeScript under
`src` and `test`, with the dependency-free core adjustments. Domain and
Features may use native methods, null checks and length, and may read
`_tag` directly as a switch discriminant. Format's
`src/format/public-failure.ts` has the same switch permission to translate
the internal tags to public codes. Switches over unions must cover
every case even when they have a default. All layers and tests refuse
destructured and static computed reads of `_tag`. Outside the core,
use a field guard such as `"success" in result` on the core's result.
Read a public `SafeResult` with `if (result.success)`. Facade code and Facade
tests may also use `Match.tag` or a guard such as `Schema.is`. Source code
may throw only in `src/facade/throwing.ts`, and only using
`throw new Error(message, { cause })`. The README
example's syntax check allows direct switch discriminants only. Core code
may not access `globalThis`, `eval`, `Function`, `Date`, `Math`, `Reflect`,
`Intl` or mutable native collections. Core code also prohibits access to
`localeCompare`, `toLocaleUpperCase`, `toLocaleLowerCase` and `toLocaleString`
on any receiver through dotted access, static computed names or destructuring.
Source code prohibits dynamic imports, namespaces
and ambient declarations except unique symbol brand declarations.
Inline-only type imports, floating promises including voided promises,
type assertions and suppression comments fail. Test files retain the
bundle's test rules with native promises and async functions permitted.

The Tarlatan limits cap files at 250 lines and line width at 80 Unicode
code points. Source declarations have budgets of 30 lines, three nested
decisions, eight counting branches and eight local bindings.
The independent recursion audit runs with an empty approvals manifest.
The lint gate compares its scan with the whole layer inventory. The
recursion audit compares its scan with the source portion. Both require
the facade entry point. Any ESLint diagnostic fails. Dynamic imports and
dropped promises, including fast-check assertions, also fail in tests.
The gate tests and their fixtures, `*.test.ts` and `*.fixtures.ts` under
`tools/gates`, follow the rules of the files under `test`. Their lint
compares its scan with a listing of the directory. It fails when it finds no
gate test, fixtures alone included, and when it finds a link or a special file.
The check runs gate tests in nested folders too. The other gate code is still outside the lint. It had 329 breaches
in the coordinator's measurement on 2026-12-22, and T01c2 corrects them.

The core also refuses `WeakRef`, `FinalizationRegistry`,
`SharedArrayBuffer`, `Atomics`, `ArrayBuffer`, `DataView` and the typed
arrays. These bans see a use as a value. They do not see a type, such as a
parameter of type `Map` or `Uint8Array`.

Platform APIs beyond the named bans, access through a value passed in,
computed member names whose strings are determined at runtime,
mutable tuple types and classes assigning their own fields can escape
the lint gate. The recursion audit covers its supported local call
graph, with recursion outside that graph potentially escaping review.
These checks provide evidence toward purity and termination, which
remain properties to establish through the design and its proofs.
