# Brief: a lawful path-construction library for TypeScript

This is a design task. Produce a written design with a
prior-art survey, an algebra with proofs, a type-level encoding, and a
list of open questions. Do not write the library itself beyond short
illustrative signatures.

## The problem

TypeScript code builds paths and URLs by string interpolation:

```ts
const file = `/data/${user}/${name}.json`
const url = `${base}/api/${id}`
```

Nothing stops `name` from containing `/`, `..`, a NUL byte, a Windows
drive letter, a reserved Windows name such as `CON`, or a
percent-encoded slash. Nothing records whether the result is absolute
or relative, a file or a directory, a native path or a URL path. Joins
done with Node's `path.join` or `path.resolve` are better than
interpolation but still take raw strings, and an absolute segment
silently replaces everything before it.

I want a small library that resists misuse, in which a path is built from validated
parts by lawful operations, and rendered to a string once, at the
platform boundary. Node's `path.posix`, `path.win32` or the WHATWG
`URL` machinery produces the final form.

## What I already believe (challenge any of it)

- Raw `join` and `resolve` over arbitrary strings are not a monoid: an
  absolute right operand resets the result, and `..` depends on what
  came before. A lawful design needs a restricted domain.
- Validated relative segments under concatenation form a monoid (the
  free monoid on segments), with the empty relative path as identity.
- Appending a relative path to an absolute root is probably a monoid
  action (`Root × Rel → Root`) rather than a monoid, and only a directory root
  may take further segments.
- Phantom type parameters can track absolute or relative, file or
  directory, and target (POSIX, Windows, URL), as Haskell's `path` and
  PureScript's `pathy` do.
- Segment validity depends on the target: forbidden characters,
  reserved names and length limits on Windows; `/` and NUL on POSIX;
  percent-encoding rules for URL paths.

## Questions to answer

1. Prior art. Survey, with links, at least: Haskell `path`,
   `system-filepath` (deprecated, had Semigroup and Monoid instances),
   `filepath`'s OsPath; PureScript `pathy`; Rust `std::path` and
   `camino`; Scala `os-lib`; Python `pathlib` (pure versus concrete
   paths); Swift `System.FilePath` and swift-tools-support-core's
   `AbsolutePath`/`RelativePath`; and every TypeScript package you can
   find (for example `typed-file-system-path`, `path-ts`, `pathe`,
   `upath`, Deno's `@std/path`, Effect's `Path` service). For each:
   what it distinguishes in types, which operations are lawful, how it
   handles Windows and URLs, and whether it states or tests laws. Say
   plainly whether a TypeScript library already does what is described
   here.
2. The algebra. Define the carrier sets, the operations, and the laws
   (associativity, identity, the action laws, any normalization
   idempotence). Prove each law on the stated domain, or give a
   counterexample. Cover `..` (forbid it in segments, or model it as a
   group-like inverse with a "cannot go above root" rule) and say which
   choice keeps the laws.
3. Rendering. How each target renders a value: `path.posix.join`,
   `path.win32.join` and `URL`, including drive-relative Windows paths
   (`C:foo`), UNC roots, and URL path versus query versus fragment.
   State which properties hold after rendering (for example, that
   rendering then parsing returns the same value) and which do not.
4. Type-level encoding. TypeScript has no higher-kinded types. fp-ts
   simulated them by module augmentation (the `URItoKind` registry).
   Effect 4 uses a type-lambda encoding instead (`effect/HKT`:
   `interface TypeLambda` with `Target` and `Kind<F, In, Out2, Out1,
   Target>`), and its `Combiner` (semigroup) and `Reducer` (monoid)
   are plain values over a concrete type, with no HKT. Decide whether a
   path library needs HKTs at all. My expectation: a monoid on a
   concrete type `RelPath<T>` needs none, and phantom parameters are
   ordinary type parameters; HKTs would matter only to abstract over
   path kinds as type constructors. Argue it either way, and if HKTs
   are not needed, say what the simplest correct encoding is (branded
   or phantom types, smart constructors, opaque types).
5. Integration with Effect 4. How the monoid and action map onto
   `Combiner`, `Reducer` and Effect's `Path` service; whether segment
   parsing should be an Effect `Schema`; how errors are typed.
6. Testing. Which laws to test with property-based tests (fast-check),
   which generators reach the hard cases (Windows reserved names,
   Unicode normalization, percent-encoding, empty segments, trailing
   separators), and what a test must show that a passing example
   cannot.
7. Scope and cost. The smallest version worth shipping, what it leaves
   out, and roughly how many lines and tests it needs.

## Constraints

- Defer to published sources over your own conventions; cite each
  claim about another library to its documentation or source.
- Separate what you verified from what you infer.
- Prefer the established design where one exists, and justify any
  departure.
- Keep native paths, Git tree paths, URL paths, globs and display
  strings distinct; do not let one type stand for two of them.

## Output

A markdown document with sections matching the seven questions, a
table summarizing the prior-art survey, the laws with their proofs or
counterexamples, short TypeScript signatures for the proposed API, and
a closing list of open questions that need the owner's decision.
