# Decision-core architecture

Hodos follows the decision-core architecture of the Skills repository, the
owner's collection of agent skills. In this architecture a core of plain
functions makes every decision. These functions decide what a path means and
which names Hodos accepts. Code outside the core translates text, calls the
platform, and presents the public functions.

[architecture.layers.json](../architecture.layers.json) lists which layer may
import which, and the layer gate described below enforces it.

| Layer | What goes in it | May import |
| --- | --- | --- |
| Domain | The types for paths and names, the words for roots and endpoints, the rules for names and roots, and the errors of a refused name or share. Domain also checks what kind of path, name, or extension a value is, and defines when two paths are equal and the algebra of sequences | Domain |
| Features | Operations a user would recognize, built from Domain and returning its tagged results. Today these are the two call styles of `append`, the checks of the values that `append`, `equals`, `withExtension`, and the instances of the adapters take, the conversion of relative Windows paths to POSIX, which cannot fail, and `uploadSegment`, the stricter check for untrusted names, with its errors | Domain, Features |
| Format | The strict and lenient readers for native and URL text. Format also decides the canonical spelling, writes roots such as `C:\`, encodes names, and decodes them. It has the errors of a text that is not the requested path. It calls Domain's rules and translates every failure to public codes and messages | Domain, Features result types, Format |
| Runtime | Implementations, for Node and compatible systems, of the POSIX, Win32, and WHATWG URL capabilities that Domain declares | Domain, Runtime, platform APIs |
| Program | The choice of an implementation for each target, where a platform capability is needed | Domain, Features, Format, Runtime, Program |
| Facade | The public functions. In the main entry, a function that reads any text has a safe and a throwing form. Most functions that take a checked value, such as `file`, have only the throwing form. The facade calls the other layers directly or through Program, and does not make decisions about paths | Domain, Features, Format, Program, Facade |

`posixPaths` and `win32Paths` are plain records of functions in the facade,
because neither calls the platform.

`src` has no Runtime or Program folder today, because Hodos does not call any
platform function. Add either layer when it has a first job. The import rules
already cover both.

## How a path moves through the layers

Domain and Features are the core. They import only the layers in the table and
no packages. A rule that affects which names a path can hold, or which paths are
equal, is a product decision. Define it once, in Domain, with exact types and
immutable data. `uploadSegment` is a stricter check that a caller can choose. No
path depends on it, so its rules are in Features.

Format translates text into Domain's types and reports text that it cannot read.
It must pass every `..` to Domain's rules, which refuse the name, and must never
resolve one first. The public constructors decode untrusted text once. After
that a name or a path has a type that only valid values can have, so no later
operation checks its text again. The facade can return plain read-only data or
opaque values.

A wrong value can still get past TypeScript. A part of `JSON.parse(body)` has the
type `any`, and `structuredClone(path)` has the type of a path but is an empty
object. So the public functions that take a path, a name, or an extension first
check what kind of value they got. Checking a path takes the same work however
many names it has, because the check reads only its target, its anchor, and its
endpoint.

Domain has these checks, in `path-kind.ts` for paths, `name-kind.ts` for names,
and `extension.ts` for extensions. A function that needs only one of them, such
as `posix.render`, uses it directly. `src/features/checked-paths.ts` says what
`append`, `equals`, `withExtension`, and the instances of the adapters need, and
in which order to check it. For example, `append(base, child)` first checks that
the base is a directory, and then that the child is a relative path of the same
target. Both layers return results, and the facade throws.

Inside the core, a function given bad input returns a tagged error. Format
writes the tag as a public code, and adds the code `InvalidName` when building a
directory from a list fails. The safe public functions return
`{ success: true, data }` or `{ success: false, error }`. The throwing ones
unwrap the same result and throw a plain `Error` with the public failure as its
cause. A function without a safe form, such as `append`, throws its failure in
the same way.

The caller always gives the target, and Hodos never reads the current directory
or guesses the system it runs on. A program that has to run on Linux and Windows
depends on the interface `NativePaths`, and its setup supplies `posixPaths` or
`win32Paths`. Both make paths of a fourth target, `"native"`, whose names follow
the Windows rules, because those names are valid on both systems. One
implementation can be given a path that starts at a root of the other system. It
cannot write that path, so `safeRender` returns a result, and `NativePaths` has
no `render` that throws.

POSIX, Windows, and URL paths share one renderer and one reader. The targets
differ in spelling, in the words for endpoints, in the rules for encoding and
accepting names, and in how a root is recognized. The renderer joins the text of
a checked root to the encoded names and adds the separators.

The start of a path is a sealed value that only Domain can make, so a relative
path has no root and an absolute path has a root of its own target. On Windows a
root is a fully qualified drive or a share. The tests compare results with
Node's path functions. If a pure format operation ever needs the platform,
Domain declares the capability as a type, Runtime has the implementation, and
Program passes the implementation in, as Effect Platform separates an interface
from its implementation. Format still decides the canonical spelling.

The URL reader works in this order:

1. Split the text at each literal slash.
2. Check that each name is valid UTF-8 and uses only permitted raw characters.
3. Decode the name once.
4. In the strict reader, check that the text has the canonical spelling.
5. Apply Domain's rules for names.

All five steps come before any WHATWG parsing, which would remove the dot
segments that Hodos must refuse. The origin, the query, and the fragment are
separate values.

The decision-core architecture also describes an application shell and a Native
layer. Hodos has neither, because it is a library. The Skills repository is to
be the first other project that uses Hodos.

The optional adapters for Effect, fp-ts, and neverthrow belong in facade modules.
Those for paths came with 1.0, and those for routes with 1.2.0. An adapter may
depend on its library, but Domain and Features may not. If a capability has to
vary at runtime, write it as an ordinary record of functions, as `NativePaths`
is.

In the Effect adapter, `native.PathFromString` is a schema for a native path. The
spelling depends on the system, so decoding and encoding ask for the service
`Paths`, and the type of the schema says so.

Use a higher-kinded abstraction only where a real, lawful interface for type
constructors needs one. `type-lambda.ts` defines an independent encoding of type
constructors, `type-classes.ts` has the interfaces with their laws, and the
`*-instances.ts` modules have the instances. The instances are not exported, and
the tests run every law on them.

### Tree-shaking

A bundle must include only the functions that an application imports and the
code that those functions call. `package.json` declares that no module has side
effects, and `posix`, `win32`, and `url` are module namespaces. Each call that
initializes one of their constructors is marked `@__PURE__`.

`tools/gates/tree-shaking.test.ts` bundles single exports with Bun and checks
what each bundle includes and leaves out. It does not test any other bundler. It
also cannot notice a missing mark on the rules in `segment-rules.ts`, because
Bun drops that whole module when nothing uses it.

## Where the check runs

GitHub Actions runs the full `bun run check` on `ubuntu-24.04`,
`ubuntu-24.04-arm`, `windows-2025`, and `windows-11-arm` for every pull request,
push to `main`, and manual dispatch. These jobs use Node 26.6.0. One more job on
`ubuntu-24.04` runs the check on Node 24.0.0. That is the lowest version for the
tests, which are TypeScript files that Node 22.0.0 cannot run.

The same workflow has two other jobs. `real-windows` runs
`bun run check:windows` on both Windows runners, and [Windows
names](windows-names.md) describes that test. `oldest-node` uses Node 22.0.0, the
lowest version that `package.json` allows. It packs the library, installs it in
an empty project and compares the answers of its eight entry points with the
expected ones. It also compares the [recorded answers](#recorded-answers) with
those of Node 22.0.0. A change lands only after all of these jobs pass on its
pull request.

On macOS the developer's machine runs the check before a change lands, except
the speed tests, `tools/gates/*cost*.test.ts`. They measure time, and other work
on that machine can make them fail. The `macos-26` runner is often unavailable on
GitHub, so it runs the full check only weekly and by manual dispatch. The weekly run
stops if the repository has no activity for 60 days, because GitHub then
[disables a scheduled
workflow](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
in a public repository.

On Windows, run `git config --global core.autocrlf false` before the checkout,
as the workflow does. Otherwise Git can write CRLF line endings, and the
vendored files no longer match their digests. The checkout also needs symbolic
links enabled.

The tools write paths from the project root with `/` on every system. They use
`slashPath` to change only the separators of the system they run on, including
those in compiler filenames and link targets, so a backslash in a POSIX name
stays as it is. `pathFromRoot` refuses a path outside the root, including a path
on another Windows drive. Filesystem calls use native paths, and Node's module
preload uses a file URL.

## What the check covers

`bun run check` covers the direction of imports, for source and for tests, and
the few imports that the core may have. Both rules come from
architecture.layers.json. The check also covers the facade's contract, the words
for each target, which layer defines each typed error, misuse that must not
compile, the algebraic proofs, and the fast-check properties.

### Layer gate

`bun run check` type-checks the tools, then runs the layer gate and its tests.
The gate lists the TypeScript files in the declared layers, compares that list
with the import graph that dependency-cruiser builds, and checks every import
against the layer table, type imports included.

It fails when it finds:

- a hidden entry, a symbolic link, or another kind of file, except a regular
  `.DS_Store`, which it ignores
- no source file, or no facade entry point
- an unresolved import or a cycle
- an import of anything outside the layers, except Node's built-in modules in
  Runtime
- an import from Features into Format that is not a type-only import or export.
  Marking every name inline with `type` does not count, because the declaration
  is still a value declaration
- a triple-slash `path`, `lib`, or `types` reference.

The same rules cover `test/<layer>/`, including the type-only rule for Format,
and the only other file allowed there is a regular `test/tsconfig.json`. Tests
may also import `node:test`, `node:assert/strict`, and `fast-check`, and Facade
tests may import Effect and its subpaths. These test rules apply to Runtime
tests as well. Source modules cannot import tests.

Two kinds of forbidden import can pass the gate. Format can import any type from
Features, because the gate cannot tell the result types from the others. A
dynamic import whose name is computed also passes, because dependency-cruiser
does not see it.

The root TypeScript project compiles the source without Node's globals, and the
test project adds Node's types. The check compiles both, and runs the library
tests with Node. Tests that need the file system or the TypeScript compiler API
are in `tools/gates`.

### Package gate

A gate test packs the library as npm would, installs the tarball in an empty
project and uses it there. It fails when the tarball has a file that no entry
point needs, apart from the README, the license texts, and three pages of `docs`, or
lacks one that an entry point needs. It also fails when the
package has an entry point besides the four for paths and the four for routes,
or a dependency besides the optional libraries of the adapters. The installed
library must run on Node and Bun, type-check, and give the expected answers
through all eight entry points. The test uses only the TypeScript version that
the project pins.

### Recorded answers

Hodos can give another answer on another runtime, because each version of Node and
Bun has its own Unicode tables and its own engine for regular expressions. So the
folder `tools/gates/runtime-corpus` has the recorded answers to about 5,000 texts, and
`runtime-corpus.test.ts` compares them with what Node and Bun answer now.

- `every-runtime.txt` has the answers that must be the same everywhere.
- `unicode-17.0.txt` and the other files with a version have those that can depend
  on the version of Unicode.

If a runtime has a version without a file, the test fails and prints the command
that records one. Compare the new file with the others before you commit it. If
you change a rule for names on purpose, run the same command. The difference in
the files then shows every recorded answer that your change affects.

The test cannot tell whether an answer is right, only whether it has changed.

### Comparison with other programs

A test that is made from the same list as the code repeats the mistakes of that
list. These tests take the right answers from other programs:

| What Hodos decides | Compared with |
| --- | --- |
| Which names Windows reserves | Python's `ntpath.isreserved` |
| Which characters are invisible, dashes, or white space | Perl's `Unicode::UCD` |
| How to read a URL path and its escapes | `URL` and `TextDecoder` |
| Which characters an older Windows program can change | The character sets of Windows, asked on Windows |

The answers of Python and Perl are in `reserved-names.json` and
`unicode-sets.json`, so the check runs neither program. The scripts that wrote the
two files are beside them. The test compares a digest of each file, so nobody can
change an answer by hand without changing the test too.

### Values of the wrong kind

TypeScript refuses a wrong value, but a program can still pass one, for example a
part of `JSON.parse(body)`. `untyped-matrix.test.ts` calls every function of the
package with 47 values, such as `undefined`, `7`, and a path of another system, in
each argument. Hodos has to answer each wrong one with a failure that has the right
code. The provider of the fp-ts entry is the only exception, because a wrong one is
a mistake in the setup of a program. If you export a new function, the test fails
until you add it to the tables in `untyped-tables.fixtures.ts` or
`untyped-effect.fixtures.ts`.

### Sentences with tests

`docs/claims.json` has every sentence of some sections of the README. Beside each
one it names the tests that show the sentence to be true, or says why no test can.
`claims.test.ts` fails if a sentence or a test in the list is gone, or if one of
these sections gets a new sentence. When you change such a sentence, change the
list too, and look at whether the test still shows what the sentence says. The
test cannot judge that.

It also runs the examples of the README, of [Adapters](adapters.md) and of
[Examples](examples.md) with the path services of both systems.

### Files on a real disk

`disk-names.test.ts` creates a file for each of about 220 names that Hodos accepts,
in a new temporary folder. The disk must then have exactly one file, in the right
folder and with the right name. The test uses the system that it runs on, so
GitHub runs it on Linux and Windows.

### Random cases

The property tests make up their own cases. In the check, they get a fixed seed and
so have the same cases in every run. A failure in a pull request then comes from
its own change.

`.github/workflows/random.yml` looks for faults that the fixed cases miss. Once a
week it runs these tests and the disk test with new seeds on Linux and Windows. If
a run fails, its log has the command that repeats the failure, such as
`node tools/gates/random-run.ts 451564434`.

### Speed gates

Two gates fail when a change makes common calls do much more work.

`tools/gates/call-cost.test.ts` times 11 calls, each beside plain code that does
similar work. It looks at the ratio of the two times, because machines differ in
speed. For example, `append` to a short path usually takes 2.1 times as long as
the plain code. The gate fails when a ratio is more than 2.5 times the usual one.
It also fails when a ratio is less than half the usual one, because it could then
miss a later slowdown. In that case, set a lower usual ratio.

`tools/gates/list-passes.test.ts` counts how often each of ten calls goes over a
list of 1,000 names. Each call has a limit, such as six times for `directory`. The
gate also fails when checking a name compiles a regular expression. The counts do
not depend on time, so this gate runs on macOS too before a change lands. It does
not count a loop over the indices of a list, so it can miss one.

### Vendored skills

`.claude/skills` contains four skills copied byte for byte from a Skills
release, so that every agent in a checkout can read them. `.agents/skills` is a
link to them for Codex. `VENDORED.json` records the release, its commit, and the
SHA-256 of each file. `bun run check` refuses a changed, missing, extra, or linked
file, and a Codex link that leads elsewhere. The check cannot tell whether the
manifest matches the release.

To move to a new release, copy its four skills and rewrite the manifest in the
same commit. The skills also mention effect-v4 and gate-integrity, which are not
copied.

### Lint gate

The lint uses two vendored bundles of rules, one from Skills and one from
Tarlatan, the owner's supervisor for coding agents. `bun run check` compares
both with a complete list of SHA-256 digests before it loads them. ESLint then
applies the strict Skills rules for types, functional style, syntax, and
recursion to the TypeScript in `src` and `test`, adjusted for a core with no
dependencies.

These rules concern tagged values:

- Domain and Features may use native methods, null checks, and `length`, and may
  switch directly on `_tag`. So may `src/format/public-failure.ts`, which
  translates the internal tags to public codes.
- A switch over a union must cover every case, even when it has a default.
- No layer and no test may destructure `_tag` or read it with a static computed
  name.
- Outside the core, tell the core's results apart with a field, as in
  `"success" in result`. Read a public `SafeResult` with `if (result.success)`.
  Facade code and its tests may also use `Match.tag` or a guard such as
  `Schema.is`.

Source may throw only in `src/facade/throwing.ts`, and only with
`throw new Error(message, { cause })`. The syntax check of the README's examples
allows a switch only directly on a discriminant.

Core code may not use:

- `globalThis`, `eval`, `Function`, `Date`, `Math`, `Reflect`, `Intl`, or the
  mutable native collections
- `WeakRef`, `FinalizationRegistry`, `SharedArrayBuffer`, `Atomics`,
  `ArrayBuffer`, `DataView`, or the typed arrays
- `localeCompare`, `toLocaleUpperCase`, `toLocaleLowerCase`, or `toLocaleString`
  on any value, whether by a dot, a static computed name, or destructuring.

For the names in the first two items, the lint reports only a use as a value, so
a type, such as a parameter of type `Map` or `Uint8Array`, passes.

Source may not have dynamic imports, namespaces, or ambient declarations other
than those of unique symbol brands. Type imports marked only inline, promises
that nobody awaits (voided ones too), type assertions, and suppression comments
also fail. Tests follow the bundle's rules for tests, which permit native
promises and async functions. In tests, dynamic imports and dropped promises
fail, including the promise of a fast-check assertion.

A source file may have 250 lines, and a test file or a fixture 350, because
Prettier gives each entry of a long table its own lines. A line may have 80
Unicode code points. A declaration in the source may have 30 lines, three nested
decisions, eight counting branches, and eight local bindings. All of these limits
come from the Tarlatan bundle, except the 350 lines, which Hodos sets. Any
ESLint diagnostic fails the check.

### Recursion audit

The recursion audit refuses recursion that the owner has not approved, and no
exception is approved today. It is separate from the lint. The lint gate
compares the files it scanned with every file in the layers, and the audit
compares the files that it scanned with those in the source. Both require the
facade entry point.

### Lint of the gate code

The gate tests and their fixtures, `*.test.ts` and `*.fixtures.ts` under
`tools/gates`, follow the same rules as the files in `test`. Their lint compares
the files it scanned with a listing of the directory. It fails when it finds no
gate test, even if it finds fixtures, and when it finds a link or a special
file. The check also runs gate tests in nested folders.

The rest of the gate code is not linted yet. A trial run on 2026-12-22 found 329
breaches in it. Task T01c2 is to correct them, once the owner has decided
whether that code uses Effect.

### Code that the gates miss

The lint gate does not report:

- platform APIs that the bans do not list
- platform access through a value passed in
- a computed member name that is known only at runtime
- mutable tuple types
- a class that assigns its own fields.

The recursion audit covers the calls between local functions that it supports,
so recursion outside those calls can go unnoticed. The gates are therefore only
evidence that the core is pure and always terminates. The design and its proofs
have to establish both.
