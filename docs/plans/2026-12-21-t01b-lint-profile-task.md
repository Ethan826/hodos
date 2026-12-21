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
   brand needs.
6. Coordinator: in Domain and Features, refuse `globalThis`, `eval`,
   `Function`, `Date`, `Math.random`, and the mutable collections `Set`,
   `Map`, `WeakSet` and `WeakMap`.
7. Coordinator: `no-floating-promises` applies to `src` and `test` with
   `ignoreVoid: false`, so `void promise` is an error too. fast-check 5
   runs a property asynchronously, and a dropped promise reported a false
   law as passing (observed 2026-12-21).
8. Coordinator: the bundle bans `await`, `async` and `Promise` in tests,
   because Effect replaces them. Drop those bans for `test` only, by exact
   match as in ruling 3. Every other test rule stays.
9. Coordinator: the size limits apply to `src`, all six of them. The
   recursion audit runs with no approvals. It refuses an approvals file
   inside the project, so the gate writes an empty one to a temporary
   directory. Add `no-import-type-side-effects`, which overlaps with the
   layer gate on purpose.
10. Coordinator: the T01a gate code breaks 344 of these rules, about a
    quarter of them line width. T01c brings `tools` under them. State this
    in `docs/architecture.md`.
11. Coordinator: verify the lock before importing any vendored file, the
    bundle's own verifier included. The verified directory listing must
    equal the lock's: a missing, altered, extra or linked file fails.
12. Coordinator: any warning fails, and so does a run that lints no file.
    `src/facade/index.ts` must be among the linted and audited files.
13. Coordinator: `eslint.config.js` and the fixture tests build their
    configuration with one shared function that takes the project root, so
    the fixtures prove the configuration that `src` gets.
14. Coordinator: new gate code and tests go in `tools/gates/`, in
    TypeScript where they do not have to be JavaScript, run by `node` and
    `node --test` with no build step.

A coordinator prototype showed rulings 2 to 9 working together with these
versions, on `src/facade/index.ts` and on small samples.

## Tests

Fixtures are linted with the shared configuration in projects of their own.
Each failing row asserts the exact file, line, rule and message, and that
nothing else is reported. Each has a corrected twin that reports nothing.

| Fact | Counterexample the test must catch |
| --- | --- |
| Each bundle rule family still reports in Domain: loops, `let`, mutation, `throw`, `try`, `instanceof`, casts, `!`, `async`, `JSON`, magic numbers, a type-checker suppression, an inline disable comment | A configuration that drops more than the one object |
| The same families report in the Facade | A configuration that lints only the core |
| Ordinary dependency-free code passes in Domain: `map`, `join`, `??`, `=== undefined`, `.length`, a branded string, an exhaustive `switch` on `_tag` | A configuration that keeps the Effect-only bans |
| In Domain, `t._tag === "A"`, a destructured `_tag` and `t["_tag"]` fail. In Runtime, `switch (t._tag)` and `.length` fail | A rule that allows every read, or allows it in every layer |
| A `switch` missing a case fails, with and without `default` | A rule that accepts `default` |
| Each item in ruling 5 fails in Domain and in Runtime; the `unique symbol` brand passes; `declare const x: string` fails | A rule that refuses every `declare`, or only `declare global` |
| Each global in ruling 6 fails in Domain; `Date` and `Map` pass in Runtime | A rule applied to every layer, or only to `globalThis` |
| In a test file, a dropped promise and `void promise` fail, and an awaited one passes; `throw` still fails | A configuration that turns off all test rules, or accepts `void` |
| Each of the six size limits passes at its limit and fails one past it | A limit that is off by one, or not wired |
| Direct and mutual recursion in Domain fail the audit; the approvals list is empty | A gate that runs only ESLint |
| Changing one byte, removing a file, adding a file, and replacing a file with a link each fail in both vendored directories, before any vendored code runs | A gate that trusts the bundle's own verifier, or checks only listed files |
| A malformed lock fails: invalid JSON, an unknown directory, a missing directory, a duplicate path, a path that leaves the directory | A gate that skips what it cannot read |
| `buildConfig` output with no matching object, or two, throws; so does a list without a selector named in rulings 3 and 8 | A filter that silently matches nothing after an upgrade |
| An empty `src`, a warning, and a missing `src/facade/index.ts` fail | A run that passes on nothing |

## Rules

- Do not change `src`, `tools/vendor`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`,
  `tsconfig.json`, `bun.lock`, or the dependencies in `package.json`.
  Scripts in `package.json` are in scope.
- Keep every T01a test and check. Change T01a code only where a shared
  function needs exporting.
- No casts, non-null assertions, suppression comments, or skipped tests,
  outside fixtures that exist to fail.
- Install nothing and make no commit.

## Done when

- `bun run check` runs everything it ran before, then the lock check, the
  lint gate, the audit and the new tests, and stays under one minute.
- Each gate prints what it scanned.
- `docs/architecture.md` says what the lint gate enforces, what it leaves
  to T01c and what it misses. `README.md` names the command.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs the check in the worktree and in a fresh export,
and sees the full command fail on each of four plants: a cast in Domain, a
`declare global` in Domain, a recursive function in Domain, and one changed
byte in a vendored file.
