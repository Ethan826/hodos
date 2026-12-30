# T01b: dependency-free lint profile

Read `AGENTS.md`, `docs/architecture.md`, `tools/vendor/README.md` and the
existing gate in `tools/gates/` first. The program plan is
`docs/plans/2026-12-21-t01-rigor-adoption-plan.md`.

## Problem

`bun run check` runs no linter. A cast, a `throw`, a loop, unbounded
recursion or a suppression comment in `src` passes today. Domain can also
reach the platform without an import, which the layer gate cannot see: a
triple-slash `lib` reference, `declare global` and `globalThis` all pass
(observed 2026-12-21).

## Task

Add a lint gate for `src` and `test`, run by `bun run check`:

- A check that the vendored files match `tools/vendor/vendor.lock.json`.
- `eslint.config.js`, built from the vendored Skills bundle and Tarlatan
  limits, with the adjustments below.
- The bundle's recursion audit.
- Must-fail fixtures with corrected twins, run in the ordinary check.

The coordinator has copied the vendored files, written the lock and
installed eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.74.0 and
eslint-plugin-functional 10.0.1.

## Input domain

- Linted files are the `.ts` files under `src` and `test`. The layer gate
  already refuses every other kind of file under `src`, and every file
  under `test` for now. The `test` rules are proved by fixtures only.
- The layer table is `architecture.layers.json`, as T01a parses it.
- The vendored directories hold regular files only.
- Files under `tools` are outside this gate. See ruling 10.

## Rulings (settled)

1. Owner, 2026-12-21: use the released artifacts now. Do not edit a
   vendored file.
2. Coordinator: call `buildConfig` with Domain and Features as
   `coreLayers`. It returns one object that sets `no-restricted-properties`,
   and holds the bans on native methods, null checks and native
   collections whose replacements are Effect modules. Remove that object.
   Throw unless exactly one matches.
3. Owner, 2026-12-21: in Domain and Features, `.length` is allowed, and
   `_tag` is read only as the discriminant of a `switch`. Destructuring
   `_tag` and `x["_tag"]` stay errors there. Both bundle bans stay in every
   other layer. Take the bundle's list and drop its two selectors by exact
   match, and throw unless each matches exactly once.
4. Coordinator: `@typescript-eslint/switch-exhaustiveness-check` applies
   everywhere, and a `default` case does not make a switch over a union
   exhaustive.
5. Coordinator: in all of `src`, refuse dynamic `import()`, every
   triple-slash reference (`lib`, `path` and `types`), `declare global`,
   `declare module`, namespaces, and ambient functions, classes, enums and
   variables. One exception: `declare const x: unique symbol`, which a type
   brand needs. It holds for that declarator only, not for others in the
   same statement. A type-only `import("...").T` stays legal.
   `@typescript-eslint/triple-slash-reference` misses a reference with an
   attribute before it, such as `preserve="true"` or `resolution-mode`
   (confirmed with 8.74.0). The TypeScript parser lists all three kinds, so
   extend the T01a syntax check, which already refuses `path` (F2).
6. Coordinator: in Domain and Features, refuse `globalThis`, `eval`,
   `Function`, `Date`, `Math.random`, and the mutable collections `Set`,
   `Map`, `WeakSet` and `WeakMap`.
7. Coordinator: `no-floating-promises` applies to `src` and `test` with
   `ignoreVoid: false`, so `void promise` is an error too. fast-check 5
   runs a property asynchronously, and a dropped promise reported a false
   law as passing (observed 2026-12-21).
8. Coordinator: the bundle bans `await`, `async` and `Promise` in tests,
   because Effect replaces them. Drop those bans for `test` only, by exact
   match as in ruling 3. Every other test rule stays as the bundle ships
   it. The bundle allows `.length` in tests, and that stays (F3).
9. Coordinator: the six size limits apply to `src`. File length and line
   width also apply to `test`, as in Tarlatan. The four limits on a
   declaration do not (F3). The recursion audit runs with no approvals. It
   refuses an approvals file inside the project, so the gate writes an
   empty one to a temporary directory. Add `no-import-type-side-effects`, which overlaps with the
   layer gate on purpose.
10. Coordinator: the T01a gate code breaks 344 of these rules, about a
    quarter of them line width. T01c brings `tools` under them. State this
    in `docs/architecture.md`.
11. Coordinator: verify the lock before importing any vendored file, the
    bundle's own verifier included. The verified directory listing must
    equal the lock's: a missing, altered or extra file fails, and so does a
    symbolic link in place of a file or a directory. Hard links need no
    check, since the bytes are verified. Validate the whole lock before
    using a path from it (F7).
    In `check`, the lock check runs before every gate test, because the
    test glob picks up the new tests. The lint gate also verifies the lock
    itself, so running it alone is safe (F1).
12. Coordinator: any warning fails. The files ESLint reports on must equal
    the T01a inventory, and so must the files the audit scanned. An empty
    run, or one without `src/facade/index.ts`, fails (F8).
13. Coordinator: `eslint.config.js` and the fixture tests build their
    configuration with one shared function that takes the project root, so
    the fixtures prove the configuration that `src` gets. That function is
    JavaScript, because the vendored files have no type declarations and a
    static import of one fails the tools compilation. A fixture project
    has its own `tsconfig.json` and an `eslint.config.js` that calls the
    function, since the audit looks the configuration up from each file.
14. Coordinator: new gate code and tests go in `tools/gates/`, in
    TypeScript where they do not have to be JavaScript, run by `node` and
    `node --test` with no build step.

A coordinator prototype showed rulings 2 to 9 working together with these
versions, on `src/facade/index.ts` and on small samples.

## Tests

Fixtures are linted with the shared configuration in temporary projects,
never under `test`, which the layer gate refuses. Each failing row asserts
every diagnostic: file, line, rule, message and severity, and that there is
no other. One construct may report twice, as a loop does, and an ignored
inline comment reports a warning whose rule is null (F9). Each has a
corrected twin that reports nothing.

| Fact | Counterexample the test must catch |
| --- | --- |
| Each bundle rule family still reports in Domain: loops, `let`, mutation, `throw`, `try`, `instanceof`, `x[0]`, casts, `!`, `async`, `JSON`, `Effect.runSync`, `Schema.decodeSync`, inline `Schema.Literals`, magic numbers, one type-aware rule from the strict set, a type-checker suppression, an inline disable comment | A configuration that drops more than the one object |
| One fixture holding a loop, a cast and a `throw` reports them in each of the six layers | A configuration that lints only some layers |
| Ordinary dependency-free code passes in Domain and in Features: `map`, `join`, `??`, `=== undefined`, `.length`, a branded string, an exhaustive `switch` on `_tag`, a type-only `import("...").T` from an allowed layer | A configuration that keeps the Effect-only bans, or relaxes only Domain |
| In Domain and in Features, these fail: `t._tag === "A"`, `switch (t._tag === "A")`, `t?._tag`, a destructured `_tag`, `t["_tag"]` and the same with a template literal | An exemption for anything inside a `switch` head |
| In each other layer, `switch (t._tag)` and `.length` fail | An exemption for every layer |
| A `switch` missing a case fails, with and without `default`, in Domain, in Runtime and in a test file | A rule that accepts `default`, or covers only the core |
| Each item in ruling 5 fails in Domain and in Runtime, references with an attribute first included; the `unique symbol` brand passes; `declare const x: string` fails, alone and beside a brand in one statement | The lint rule alone; a rule that refuses every `declare`; an exception for the whole statement |
| Each global in ruling 6 fails in Domain and in Features, and so do `Math["random"]` and `random` destructured from `Math`; `Date`, `Map` and `Math.random` pass in Runtime | A rule applied to every layer, or only to one spelling |
| `import { type T } from` fails, and `import type { T } from` passes | A configuration without `no-import-type-side-effects` |
| In a source file and in a test file, a dropped promise and `void promise` fail | A configuration that accepts `void`, or covers only tests |
| In a test file, each of the seven constructs that ruling 8 frees passes; `throw` and a cast still fail; `.length` passes | A configuration that turns off all test rules, or frees only `await` |
| Each of the six size limits passes at its limit in `src` and fails one past it. In a test file the two file limits do the same and a 31-line declaration passes. Width counts code points | A limit that is off by one, not wired, or applied to the wrong files |
| The audit, run directly, reports direct and mutual recursion in Domain, and reports an empty approvals list | A gate whose recursion failure comes only from ESLint |
| Changing one byte, removing a file, adding a file, and replacing a file or a directory with a symbolic link each fail in both vendored directories | A check of listed files only, or one that trusts the bundle's own verifier |
| With a vendored file changed to write a marker file when loaded, the lock check, the lint gate and the audit each fail and the marker does not appear | A gate that verifies after importing |
| A malformed lock fails: invalid JSON, a duplicate JSON key, another schema version, a malformed digest, an unknown, missing or duplicate directory, a duplicate path, a path that leaves the directory | A gate that skips what it cannot read |
| The configuration function throws when the object in ruling 2 matches zero or two times, and when a selector named in rulings 3 and 8 does | A filter that silently matches nothing, or too much, after an upgrade |
| A result list missing one inventoried file fails and names it; likewise an extra file, an empty list, a warning, and a missing `src/facade/index.ts` | A run that passes because it linted only the facade |

## Rules

- Do not change `src`, `tools/vendor`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`,
  `tsconfig.json`, `bun.lock`, or the dependencies in `package.json`.
  Scripts in `package.json` are in scope.
- Keep every T01a test and check. Change T01a code only to export a shared
  function and to extend the syntax check for ruling 5.
- No casts, non-null assertions, suppression comments, or skipped tests,
  outside fixtures that exist to fail.
- Install nothing and make no commit.

## Done when

- `bun run check` runs everything it ran before, then the lock check, the
  lint gate, the audit and the new tests, and stays under one minute.
- Each gate prints what it scanned.
- `docs/architecture.md` says what the lint gate enforces, what it leaves
  to T01c and what it misses: platform APIs not named here, access through
  a value passed in, a mutable tuple type, a class assigning its own
  fields, and recursion outside the audit's local graph. It does not claim
  that the gate proves purity or termination (F4). `README.md` names the
  command.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs the check in the worktree and in a fresh export,
and sees the full command fail on each of four plants: a cast in Domain, a
`declare global` in Domain, a recursive function in Domain, and one changed
byte in a vendored file. Each must fail at the gate meant to catch it.

F-numbers are findings of task review mxxuwlnh-1918sb.
