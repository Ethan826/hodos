# Hodos vision

Hodos (Greek *hodos*, way or road) is a small TypeScript library for file paths
and URL paths. A program checks each name once, builds paths from the checked
names, and turns a path into text only at the point where the platform needs it.

The owner has approved this page as the contract for the first release, 1.0.

## Initial release

Checking and building:

- Check every untrusted name with a function that can fail. Joining names that
  passed cannot fail, by the algebraic laws in the research.
- Support POSIX paths, ordinary Win32 paths and the paths of HTTP(S) URLs. The
  type of a path includes its target (one of those three, or `native`, which is
  described below), its root and its
  endpoint (whether it ends at a directory or a file).
- Support Windows paths that start at a drive or at an ordinary UNC share, such
  as `\\server\docs`, and let the caller tell a drive from a share. Refuse
  `IPC$` as the name of a share.
- Convert a relative Windows path to POSIX without failing. Every valid
  Windows name is a valid POSIX name.
- Let a program run on Linux and Windows without naming either. It depends on
  one interface, `NativePaths`, and its setup supplies the implementation for
  the system. The names in these paths are valid on both systems.
- Add a file extension to a name that was already checked. This cannot fail.
- For untrusted names, offer a stricter check that the caller can choose.
- Give each public function that can fail in two forms, as Zod does. `parse`
  throws, and `safeParse` returns `{ success: true, data }` or
  `{ success: false, error }`. A caller can tell errors apart by their `code`.
  Writing a path of `NativePaths` has the safe form only, because a caller would
  not expect it to fail.

Reading and writing text:

- Offer two separate readers: a strict one, which accepts only the spelling that
  Hodos writes, and a tolerant one.
- Write a native directory with a separator at the end, so that a reader of the
  text can tell a directory from a file. A URL path has endpoint types of its
  own, with and without a trailing slash, and its own encoding step.
- Accept a literal percent sign in a URL name, and encode each name exactly
  once. When reading an encoded path, refuse encoded separators, `.` and `..`,
  and malformed encodings.

Packaging and evidence:

- Ship a core with no dependencies, and optional adapters for Effect 4, fp-ts and
  neverthrow. Each adapter has an entry point of its own, and only its users need
  the library.
- The core may define
  independent higher-kinded abstractions (functions over type constructors such
  as `Option`) where an interface with laws needs them.
- Run on Node and Bun without a platform adapter: the core writes and reads its
  own text and calls no platform function.
- Verify the core with written proofs and property-based tests, and the public
  types with compiler checks. Include the known path attacks in the test suite,
  and test the Windows rules on real Windows.
- Before publishing, try the packed library on real path code in the Skills
  repository, the owner's collection of agent skills.

## The release after it

The full integration in the Skills repository follows the initial release.
[Directions after 1.0](docs/future-directions.md) has other ideas.

## Outside the initial release

The initial release leaves out:

- going up to a parent directory
- Windows paths whose meaning depends on the current directory or drive, and
  extended namespaces such as `\\?\`
- Git tree paths and glob evaluation
- query strings, URL schemes other than HTTP and HTTPS, and empty names inside
  a URL path.

Hodos also cannot tell whether a file is really inside a folder, or whether a
name is too long for a volume. Both depend on the disk, so a program must check
them when it opens the file.

The [research](docs/research.md) records the twelve design decisions that the
owner approved and the later ones, with the sources, the proposed laws and the
first acceptance workflow.
