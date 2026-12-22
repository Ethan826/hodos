# Hodos vision

Hodos (Greek *hodos*, way or road) is a small TypeScript library for constructing
paths safely from validated parts and rendering them at the platform boundary.

## Initial release

- Admit untrusted components through fallible smart constructors. Compose
  admitted values using total operations justified by algebraic laws.
- Provide POSIX, ordinary Win32 and HTTP(S) pathname domains, with distinct
  target, root and endpoint types.
- Support fully qualified Windows drive and ordinary UNC roots.
- Convert relative Windows paths to POSIX. Windows names are valid on both, so
  they serve as the portable names.
- Keep strict canonical parsing separate from a tolerant importer. Preserve
  native directory intent using a trailing separator. Use trailing-slash and
  terminal URL endpoint types with a distinct URL encoding boundary.
- Admit literal percent as decoded URL data and encode each segment exactly
  once. Reject encoded separators, dot traversal and malformed encodings
  during encoded path admission.
- Ship a dependency-free core and optional Effect 4 Combiner, Reducer and
  Schema adapters. Independent higher-kinded abstractions are welcome when
  their interfaces and laws justify them.
- Use Node-compatible platform adapters first, including Bun for the first
  consumer. Follow Effect Platform as prior art for the boundary.
- Verify the core with explicit proofs and property-based tests, the public
  types with compiler checks, and the integration in the Skills repository.

Parent navigation, ambiguous Windows roots, extended namespaces, Git tree
paths, glob evaluation, arbitrary URL schemes and inner empty URL segments
are outside the initial release. Filesystem containment and volume-dependent
limits require platform facts at the I/O boundary.

The [research](docs/research.md) records the twelve approved design decisions,
sources, proposed laws, and first acceptance workflow.
