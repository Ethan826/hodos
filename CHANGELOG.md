# Changelog

Hodos follows [Semantic Versioning](https://semver.org).

## 1.0.1 (2026-12-26)

### Security

- `uploadSegment` now refuses a slash, a dot or any other character that is written as an escape of more bytes than it needs, in four bytes or more. 1.0.0 accepted `a%f0%80%80%afb`, which a server that decodes such escapes reads as `a/b`. The forms of two and three bytes were refused already. If you check uploaded filenames with `uploadSegment`, update.

### Changed

- The README no longer promises that 1.x adds no failure codes. If you `switch` on `code`, add a `default` case.

### Fixed

- On Node 26, `uploadSegment` refused some valid names in which a joiner (U+200C or U+200D) stands after a letter that takes two UTF-16 units, such as an Arabic mathematical letter. Node 24 accepted them.
- `directoryFrom` now fails with the code `NotAList` for an array with a hole, such as `new Array(3)`. 1.0.0 skipped the holes, so that array gave an empty directory, and a long one took seconds. If a program relied on this, remove the holes first with `list.filter(() => true)`.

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
