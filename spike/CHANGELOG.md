# Changelog

Hodos follows [Semantic Versioning](https://semver.org).

## 1.2.1 (2026-12-28)

### Changed

- The README starts with the reason for Hodos: joined strings do not say what kind of path they are. The upload attack comes later, next to the sections on checking names. The section on routes has a program.
- The package includes the pages [Adapters](https://github.com/Ethan826/hodos/blob/main/docs/adapters.md), [Examples](https://github.com/Ethan826/hodos/blob/main/docs/examples.md), and [Typed URL routes](https://github.com/Ethan826/hodos/blob/main/docs/routes.md), in `docs`. The library itself is the same as in 1.2.0.

## 1.2.0 (2026-12-28)

### Added

- `hodos-path/routes`, an entry for typed URL routes. You describe an address such as `/users/7/orders?page=2` once. `safeRender` then writes links to it from typed values, and `safeParse` reads the values out of a request. `safeParse` accepts only the spelling that Hodos writes. `safeParseLenient` also accepts other spellings, such as `+` for a space or the parameters in another order. It returns the parameters that the route does not have in `unknown`.
- `hodos-path/effect/routes`, `hodos-path/neverthrow/routes`, and `hodos-path/fp-ts/routes`. Their functions that read and write URLs return the result type of Effect, neverthrow, or fp-ts. The names are the ones in `hodos-path/routes` without `safe`, such as `parse` and `render`. `route`, `append`, and `pattern` still throw.
- The page [Typed URL routes](https://github.com/Ethan826/hodos/blob/main/docs/routes.md), with programs that you can run.

## 1.1.2 (2026-12-28)

### Security

- `uploadSegment` refuses the names of Windows devices in fullwidth letters, such as `ＮＵＬ.txt`, with the code `LookAlikeName`. 1.1.1 accepted them. A program that applies the Unicode normalization NFKC to the checked name gets `NUL.txt`. Older versions of Windows can take that name for a device, and then the upload is lost. The name does not lead out of your folder. `uploadSegment` also refuses other characters that NFKC turns into a letter or digit of a device name, as in `COM①.txt`. It still accepts `còn.txt` and `NUL•txt`, which an older Windows program could turn into `con.txt` and `NUL.txt`.

### Fixed

- `ReducerAppend.combineAll` of the Effect entry throws an error with the code `NotAList` for a value that is not a list, such as `{}`, `7`, or a text. 1.1.1 gave the empty directory for `{}`, `7`, and an empty text, so a program could write a file to the wrong folder. For `undefined`, 1.1.1 threw a `TypeError`. A `Set`, a generator, and any other iterable still work. TypeScript refuses most of these calls, but it accepts a value of type `any`.

### Changed

- `combineAll` takes longer for long lists, because it looks for empty places. For 1,000 paths it takes about 85 microseconds on an M2 Pro, and 1.1.1 took 23.
- The README starts with an upload that leads out of its folder, and shows how to stop it. The examples with Effect and neverthrow are on a page of their own, [Adapters](https://github.com/Ethan826/hodos/blob/main/docs/adapters.md).

## 1.1.1 (2026-12-27)

### Security

- `uploadSegment` refuses more names that become dangerous after an older Windows program converts them to its own character set. 1.1.0 accepted them. For example, `ƒ` can become `f`, so `a%2ƒb` can become `a%2fb`, which a server can decode to `a/b`. A name with several such escapes, and `..` between them, can lead out of your folder. If you check uploaded filenames with `uploadSegment`, update. If any program converts a name after the check, check the converted name too.

  `uploadSegment` now gives the code `LookAlikeName` for each of these:
  - a name that can get an escape such as `%2f` or `%25`, because a character in it can become `%`, a letter, or a digit. For example, `‰` can become `%`, so `5‰25.txt` fails, and so does `a%2ƒb`. `100‰.txt` still passes.
  - a name that can become a short name of Windows, a second name that Windows can give a file. A program that opens `GIT~1` can get the folder `.git`. The characters `～`, `˜`, `∼`, and `≈` can become `~`, so `GIT～1.TXT`, `1～3.pdf`, and `ch1～3.pdf` fail. A short name has at most eight characters before the ending, and the last of them are `~` and a number. So `2025～2026.pdf` and `1月～3月.xlsx` still pass.
  - `Niñ1.txt`, if the tilde of the `ñ` is stored as a character of its own (U+0303), because the name can become `Nin~1.txt`. With the usual `ñ` it still passes.
  - a name that starts with `～`, `˜`, `∼`, or `≈`, such as `～memo.txt`, or with a character that can become a dash, such as `─ notes.txt`, `█ plan.txt`, or `↔ map.txt`. A command line can read `~` at the start as your home folder, and a dash as an option.
  - `%7e` and `%2d`, the escapes of `~` and `-`, at the start of a name or in a short name, such as `%7eroot` and `GIT%7e1`. No conversion is needed for these, only a program that decodes them. `foo%7Ebar.txt` still passes.

### Changed

- `uploadSegment` takes longer to check a name with characters outside ASCII. For a Japanese name of 12 characters it takes about 12 microseconds on an M2 Pro, and 1.1.0 took 2. For a name in plain ASCII the time is the same as before.

## 1.1.0 (2026-12-27)

### Security

- `uploadSegment` refuses more names that can lead out of your folder, or become a hidden name such as `.htaccess`, after an older Windows program converts them to its own character set. 1.0.1 accepted them. If you check uploaded filenames with `uploadSegment`, update. If any program converts a name after the check, check the converted name too. These refusals use the existing codes `LookAlike` and `LookAlikeName`:
  - a name with `´` (U+00B4) or `ˊ` (U+02CA), such as `rock´n´roll.mp3`. `café.txt` and `rock'n'roll.mp3` still pass.
  - a name that starts with `Š`, such as `Škoda.pdf`. `Dušan Šimek.pdf` and `file-Škoda.pdf` still pass.
  - a name whose second character is `：`, a similar colon, or `…`, such as `Q：質問.txt` or `I… think.txt`. It still passes if the first character is a digit such as `1`, or a Chinese, Japanese, or Korean letter, as in `例：a.pdf`. `議事録：最終.docx` passes too.
  - a name that starts with `•`, `·`, or `…` and then a letter, a digit, or `_`, such as `…and more.txt`. `• list.txt` still passes.
  - a name of only dots or bullets, such as `••`. `•••.txt` still passes.
  - some names with two or more dots or bullets, or `…`, after an accented letter, such as `café••` or `Café...Šport.pdf`. `André….pdf` still passes.

### Changed

- `uploadSegment` now refuses a name with three or more white space characters in a row, because a long run can push an ending such as `.exe` out of view. It also refuses white space of any kind at the start or the end, such as a no-break space (U+00A0). `Invoice   2026.pdf`, with three spaces, fails with the new code `WhiteSpace`, and passes with two. A no-break space gives `LeadingCharacter` at the start and `WhiteSpace` at the end.
- `uploadSegment` refuses more characters that a person cannot see, with the code `InvisibleCharacter`: the blank braille character U+2800, and format characters that draw nothing, such as U+FFF9.
- `url.parseLenient` refuses a colon in the first name of a relative path, as in `12:30` or `a:b`, with the code `InvalidEncoding`. [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986#section-4.2) forbids it there, and a browser reads `a:b` as an address with the scheme `a`. Write `./12:30` or `12%3A30`. `/12:30` and `notes/12:30` are still read.
- `directory`, which makes a directory from checked names, throws an error with the code `NotAList` for a list with an empty place, such as `new Array(3)`. 1.0.1 skipped the empty places, and refused them only in `directoryFrom`. If your program relied on this, remove them first with `list.filter(() => true)`.
- Functions that take a path, a name, or an extension now refuse a value of the wrong kind, with the new code `NotAPath`, `NotAName`, or `NotAnExtension`. TypeScript refuses most of these calls, but it accepts a value of type `any`, or a copy of a path from `structuredClone`, which is not a path. To copy a path or send it elsewhere, write it with `render`. 1.0.1 threw a `TypeError` or gave a wrong answer. For example, `win32.render` wrote the POSIX path `/a/` as `\a\`.
- `equals` throws an error with the code `NotAPath` for two paths of different kinds, such as a POSIX path and a Windows path. 1.0.1 gave `false`, or in some cases `true` for relative paths with the same names. TypeScript refuses such a call unless the type of the paths allows both kinds, as `AnyPath<Target>` does. In that case, compare the kinds first with `targetOf`.
- The type `UnwritablePath` now includes `NotAPath`, and `InvalidUploadSegment` includes `WhiteSpace`. A `switch` over their codes without a `default` case may stop compiling. So may an Effect program that handles only `InvalidRoot` from the `render` of a path service. Add a `default` case to the `switch`, and handle `NotAPath` in the Effect program.
- `append` now checks both paths, so it takes about 1.8 times as long as in 1.0.1: 200,000 calls took 81 ms, and 46 ms before, on an M2 Pro. Parsing a path takes about 1.3 times as long.

### Added

- Hodos runs on Node 22. 1.0.1 needed Node 24.
- `win32.share` and the functions that read Windows paths accept the server `wsl$`, in any letter case. Windows shows [the files of a Linux distribution](https://learn.microsoft.com/en-us/windows/wsl/filesystems) there, so `\\wsl$\Ubuntu\home\` is now a path.
- `url.parseLenient` reads `[`, `]`, `|`, and `^` without escapes, as in `/pages/[id].js`. So it reads a path that you take from a browser or from `URL`, which [can leave these characters as they are](https://url.spec.whatwg.org/#path-percent-encode-set).
- `console.log` shows what a path contains. For `/srv/data/` it prints `{ target: 'posix', anchor: 'abs', root: { kind: 'slash' }, endpoint: 'dir', names: [ 'srv', 'data' ] }`. A name prints as `{ target: 'posix', text: 'data' }`. 1.0.1 printed nested internal objects. If you log paths, their names now appear in the log.
- The types `CommonPathFault` and `RefusedText` are now in the main entry and `hodos-path/neverthrow` too. 1.0.1 exported them only for Effect and fp-ts.

### Fixed

- `win32.drive` throws an error with the code `InvalidRoot` for anything but one capital letter. In 1.0.1, a program without types could call `win32.drive("c")` and get `c:\`, which `win32.parse` refuses.
- `WrongAnchor` and `WrongEndpoint` no longer repeat a wrong word that a program passes as the anchor or the endpoint. In that case the error has no `expected` field.

## 1.0.1 (2026-12-26)

### Security

- `uploadSegment` now refuses a slash, a dot, or any other character that is written as an escape of more bytes than it needs, in four bytes or more. 1.0.0 accepted `a%f0%80%80%afb`, which a server that decodes such escapes reads as `a/b`. The forms of two and three bytes were refused already. If you check uploaded filenames with `uploadSegment`, update.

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
- A program that writes declaration files (`declaration: true`) can export every function. The new exported types are `SafeReader` and `ThrowingReader` in the main entry, and `CommonPathFault`, `RefusedText`, and `RelativeDirectory` in the entries for Effect and fp-ts.

### Added

- `hodos-path`, the main entry, with no dependencies. `posix`, `win32`, and `url` check names, join paths with `append`, and read and write their text.
- `NativePaths`, an interface for the path functions of the system that a program runs on. `posixPaths` and `win32Paths` implement it.
- `uploadSegment`, a stricter check for filenames that come from someone you do not trust.
- `extension` and `withExtension`, which add an extension such as `.json` to a checked name.
- `hodos-path/effect`, for Effect 4.2.1 or later. Functions that can refuse return Effect's `Result`. The entry has the service `Paths` with a layer for each system, and schemas for `posix`, `win32`, `url`, and native paths.
- `hodos-path/neverthrow`, for neverthrow 8. Functions that can refuse return a neverthrow `Result`.
- `hodos-path/fp-ts`, for fp-ts 2.16 or later. Functions that can refuse return an `Either`. `PosixPathsProvider` and `Win32PathsProvider` supply the path functions to a `Reader`.
