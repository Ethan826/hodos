# Hodos vision

Hodos (Greek *hodos*, way or road) is a small TypeScript library for constructing
paths safely from validated parts and rendering them at the platform boundary.

## Initial release

- Admit untrusted components through fallible smart constructors. Compose
  admitted values using total operations justified by algebraic laws.
- Provide POSIX, ordinary Win32 and HTTP(S) pathname domains, with distinct
  target, root and endpoint types.
- Support fully qualified Windows drive and ordinary UNC roots, and let the
  caller tell a drive from a share. Refuse `IPC$` as the name of a share.
- Convert a relative Windows path to POSIX without failing. Every valid
  Windows name is a valid POSIX name.
- Offer a stricter check, which the caller chooses, for names that come from
  strangers.
- Give each public function that can fail in two forms, as Zod does. `parse`
  throws, and `safeParse` returns `{ success: true, data }` or
  `{ success: false, error }`. An error's `code` says which one it is.
- Keep strict canonical parsing separate from a tolerant importer. Preserve
  native directory intent using a trailing separator. Use trailing-slash and
  terminal URL endpoint types with a distinct URL encoding boundary.
- Admit literal percent as decoded URL data and encode each segment exactly
  once. Reject encoded separators, dot traversal and malformed encodings
  during encoded path admission.
- Ship a dependency-free core with one entry point. Independent higher-kinded
  abstractions are welcome when their interfaces and laws justify them.
- Run on Node and Bun without a platform adapter: the core writes and reads its
  own text and calls no platform function.
- Verify the core with explicit proofs and property-based tests, the public
  types with compiler checks, and the packed library in a trial on real path
  code in the Skills repository before it is published. Include the known path
  attacks in the test suite, and test the Windows rules on real Windows.

## The release after it

Adapters for Effect 4, fp-ts and neverthrow ship together, each at its own
optional entry point. The full integration in the Skills repository also
follows the initial release.
[Directions after 1.0](docs/future-directions.md) has the details.

## Outside the initial release

Parent navigation, ambiguous Windows roots, extended namespaces, Git tree
paths, glob evaluation, query strings, arbitrary URL schemes and inner empty
URL segments are outside the initial release. Filesystem containment and
volume-dependent limits require platform facts at the I/O boundary.

The [research](docs/research.md) records the twelve approved design decisions,
the later ones, sources, proposed laws, and first acceptance workflow.
