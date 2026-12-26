# Changelog

Hodos follows [Semantic Versioning](https://semver.org).

## 1.0.0 (2026-12-25)

The first release.

### Changed since 1.0.0-rc.1

- A value that is not text now fails with the code `NotText`, or `InvalidServer` for the server of a Windows share. TypeScript refuses such a value, but one from `JSON.parse` has the type `any`. In the candidate, the list `[".."]` could pass as a name and give the path `../`.
- `directoryFrom` fails with the code `NotAList` for a value that is not an array. In the candidate it threw a `TypeError`, and so did `safeDirectoryFrom`.
- A program that writes declaration files (`declaration: true`) can export every function. The new exported types are `SafeReader` and `ThrowingReader` in the main entry, and `CommonPathFault`, `RefusedText` and `RelativeDirectory` in the entries for Effect and fp-ts.

### Added

- `hodos-path`, the main entry, with no dependencies. `posix`, `win32` and `url` check names, join paths with `append`, and read and write their text.
- `NativePaths`, an interface for the path functions of the system that a program runs on. `posixPaths` and `win32Paths` implement it.
- `uploadSegment`, a stricter check for filenames that come from someone you do not trust.
- `extension` and `withExtension`, which add an extension such as `.json` to a checked name.
- `hodos-path/effect`, for Effect 4.2.1 or later. Functions that can refuse return Effect's `Result`. The entry has the service `Paths` with a layer for each system, and schemas for `posix`, `win32`, `url` and native paths.
- `hodos-path/neverthrow`, for neverthrow 8. Functions that can refuse return a neverthrow `Result`.
- `hodos-path/fp-ts`, for fp-ts 2.16 or later. Functions that can refuse return an `Either`. `PosixPathsProvider` and `Win32PathsProvider` supply the path functions to a `Reader`.
