# Decisions about the library

Why does Hodos refuse `Škoda.pdf`, or have no `render` that throws for native
paths? This page has the decisions behind Hodos 1.1.1, made from 2026-12-22 to
2026-12-27. An empty reason means that none was recorded. If a decision changed,
you see only the new rule and the date of the change, unless you could still meet
the old rule in an older version.

[Research](research.md#accepted-owner-decisions) has the first twelve decisions,
for example that a path cannot go up with `..`, and more detail on some of the later
ones. The [README](../README.md) teaches the library.

## Results and failures

The tests are in `test/facade`, for example
[`throwing.test.ts`](../test/facade/throwing.test.ts),
[`not-text.test.ts`](../test/facade/not-text.test.ts) and
[`wrong-kinds-of-path.test.ts`](../test/facade/wrong-kinds-of-path.test.ts).

| Decision | Reason | Date |
| --- | --- | --- |
| A function that throws, such as `parse`, throws a plain `Error`. Its `cause` is the failure that `safeParse` returns, and its message lists the codes, as in `Hodos refused the input: InvalidName, DotSegment`. | | 2026-12-22 |
| `directoryFrom` reports a bad name as `parse` does. For `["a", ".."]` the failure is `InvalidName` with `position: 1` and a `reason` whose code is `DotSegment`. | | 2026-12-22 |
| `data` does not compile until your program has checked `success`. The type of a result is `SafeResult`. | In Zod, the model for these results, it compiles and gives `undefined`. | 2026-12-22 |
| A value that is not text fails with `NotText`, in the safe forms and in those that throw. | TypeScript lets a value of type `any` through, such as one from `JSON.parse`. | 2026-12-25 |
| `directoryFrom` and `directory` fail with `NotAList` for a value that is not a list, and for a list with an empty place, such as `new Array(3)`. 1.0.0 skipped the empty places, and `directory` still did in 1.0.1. | With 1.0.0, a long list of empty places took seconds. | 2026-12-25 |
| From the version after 1.1.1, `ReducerAppend.combineAll` of the Effect entry fails with `NotAList` for a value that is not a list, and for a text. A `Set`, a generator and any other iterable work. | In 1.1.1, `combineAll({})` gave the empty directory. | 2026-12-27 |
| A value of the wrong kind fails with `NotAPath`, `NotAName` or `NotAnExtension`. A valid path in the wrong place, such as a Windows path in `posix.render`, also gives `NotAPath`, and `expected` says what belongs there. | 1.0.1 threw a `TypeError` or gave a wrong answer. | 2026-12-25 |
| `win32.drive` throws `InvalidRoot` for anything but one capital letter. | In 1.0.1, a program without types could call `win32.drive("c")` and get `c:\`, which `win32.parse` refuses. | 2026-12-25 |
| `parse` takes a word for where the path starts, such as `"abs"`, and one for how it ends, such as `"dir"`. If a program passes a word that is not valid there, `WrongAnchor` or `WrongEndpoint` has no `expected` field. | The word can come from a request, and failures often end up in logs. | 2026-12-25 |
| A later 1.x version can add a failure code, so give a `switch` on `code` a `default` case. The README of 1.0.0 promised that only `uploadSegment` would get new codes. That promise no longer holds. | Semantic Versioning does not ask for more. | 2026-12-26 |
| The main entry exports the types `CommonPathFault` and `RefusedText`, as the adapters do. | | 2026-12-26 |

## Path values

The test of the printed form is
[`shown-paths.test.ts`](../tools/gates/shown-paths.test.ts).

| Decision | Reason | Date |
| --- | --- | --- |
| `console.log` of a path shows its target, anchor, root, endpoint and names. | With the root, `C:\a\` and `D:\a\` print differently. | 2026-12-26 |
| `String(path)` and `JSON.stringify(path)` do not throw. They give `[object Object]` and `{}`, so write a path with `render`. | An error there would break JSON loggers and sorting. | 2026-12-26 |
| Hodos refuses a path that another installed copy of Hodos made, with `NotAPath`. If you publish a library that takes or returns Hodos paths, list `hodos-path` in its `peerDependencies`. | The property that contains a path's data stays private to each copy. | 2026-12-25 |

## File paths on Linux and Windows

[Windows names](windows-names.md) describes the tests on real Windows. Others are
in [`posix-lenient.test.ts`](../test/format/posix-lenient.test.ts),
[`windows-root.test.ts`](../test/facade/windows-root.test.ts),
[`wsl-share.test.ts`](../test/facade/wsl-share.test.ts) and
[`native-paths.test.ts`](../test/facade/native-paths.test.ts).

| Decision | Reason | Date |
| --- | --- | --- |
| `win32.rootOf` tells a drive from a share. Its `kind` is `"drive"` or `"share"`. | | 2026-12-22 |
| Hodos refuses `IPC$` as the name of a share. | It leads to a channel for messages between programs. | 2026-12-22 |
| Hodos refuses the names of devices, also with an extension, as in `NUL.txt`. | Microsoft says not to use them, and that `NUL.txt` is equivalent to `NUL`. | 2026-12-23 |
| `COM0`, `LPT0` and `CLOCK$` are ordinary names. | The rule follows what Windows does, and both tested versions treat them as ordinary. | 2026-12-25 |
| The server `wsl$` is accepted, in any letter case. Paths that start with `\\?\` or `\\.\` are still refused. | Windows shows the files of a Linux distribution at `\\wsl$\`. | 2026-12-25 |
| `posix.parseLenient` reads `./-rf` as `-rf`, and the README warns about it. | A command such as `rm` can take `-rf` for an option. | 2026-12-22 |
| `NativePaths` has `safeRender` and no `render` that throws. | Writing can fail, for example when a path starts at `C:\` and the program writes it for Linux. | 2026-12-24 |

## URL paths

These rules are for `url.parseLenient`. `url.parse` still accepts only the
spelling that `url.render` writes. The tests are
[`url-lenient-whatwg.test.ts`](../test/facade/url-lenient-whatwg.test.ts) and
[`url-lenient-scheme.test.ts`](../test/facade/url-lenient-scheme.test.ts).

| Decision | Reason | Date |
| --- | --- | --- |
| `url.parseLenient` reads `[`, `]`, `\|` and `^` without escapes, as in `/pages/[id].js`. | A browser or `URL` can leave these characters as they are. | 2026-12-25, `^` on 2026-12-26 |
| It refuses a plain colon in the first name of a relative path, such as `a:b`, with `InvalidEncoding`. It reads `./a:b` and `a%3Ab`. | A browser can take `a` for a scheme, the part of an address such as `https`. | 2026-12-25 |

## Names of uploaded files

`uploadSegment` is a stricter check for names that you do not trust. The README
[explains its rules](../README.md#valid-filenames-can-still-be-unsafe). Its tests
are the files in `test/facade` whose names start with `upload-`. One of them,
[`upload-ordinary-names.test.ts`](../test/facade/upload-ordinary-names.test.ts),
checks ordinary names.

| Decision | Reason | Date |
| --- | --- | --- |
| The function is called `uploadSegment`, and its failure type `InvalidUploadSegment`. A name that passes has the same type as one from `segment`. | | 2026-12-22 |
| In doubt, `uploadSegment` refuses a name that another program could make dangerous, with a few exceptions such as `½` below. So `Škoda.pdf` fails, and `file-Škoda.pdf` passes. | An older Windows program can turn `Š` into `\`, and Hodos cannot see what happens to a name after the check. | 2026-12-26 |
| A name can have at most 255 bytes in UTF-8, and you cannot change the limit. A longer name fails with `NameTooLong`, whatever else is wrong with it. | Common file systems store at most 255 bytes. | 2026-12-22 |
| Every dot at the start is refused, so `.gitignore` fails. So is a character there that Unicode normalization turns into a dot, such as `．` (U+FF0E). | A name such as `.htaccess` can change how a server treats the folder. | 2026-12-22, look-alikes on 2026-12-23 |
| `¥` and `₩` are refused, as in `請求¥5000.pdf`. | Other programs can turn `¥` into `\`. | 2026-12-22 |
| Other fullwidth characters pass if they cannot become a separator, a dot name or, from the version after 1.1.1, the name of a device. `Q？.txt` passes. | | 2026-12-22 |
| An escape of `%`, of a digit or of a letter from A to F is refused, as in `50%25%20off.pdf`. | However often a program decodes a name that passes, it must not get a separator or `..`. | 2026-12-23 |
| `½` passes, although it can become `1/2` if one program normalizes the name and another converts it to an old Windows character set. | | 2026-12-23 |
| White space is refused at the start and the end, and from three characters in a row inside a name. `Invoice  2026.pdf`, with two spaces, passes. The code for a long run is `WhiteSpace`. | A long run can push an ending such as `.exe` out of view. | 2026-12-26 |
| Most characters that you cannot see are refused, such as the zero-width space and the blank braille pattern (U+2800), unless a script or an emoji needs them. Format characters that a font draws, such as U+06DD, pass. | A person cannot see them in the name. | 2026-12-26 |
| The Unicode version of Node or Bun decides about some invisible characters in emoji and in scripts such as Persian. So two versions of Node can give different answers for one name. | | 2026-12-25 |
| Variant selectors, invisible characters that choose another form of a Japanese character, are refused. | | 2026-12-22 |
| `´` (U+00B4) and `ˊ` (U+02CA) are refused anywhere, as in `rock´n´roll.mp3`. `rock'n'roll.mp3` passes. | An older Windows program can turn the name into a path out of the folder. | 2026-12-26 |
| A character that can become a colon is refused after a single first character, as in `Q：質問.txt`. It passes if the first character is a digit or a Chinese, Japanese or Korean letter, as in `例：a.pdf`, or if it comes later, as in `議事録：最終.docx`. | `C:a.txt` is a path on drive `C`. | 2026-12-26 |
| A name that starts with `•`, `·` or `…` and then a letter, a digit or `_` is refused, as in `…and more.txt`. `• list.txt` passes. | The first character can become a dot, which makes a hidden name. | 2026-12-26 |
| `～` and the other characters that can become `~` are refused where `~` is, so `1～3.pdf` and `～メモ～.txt` fail. `1月～3月.xlsx` and `2025～2026.pdf` pass. | `1~3.pdf` has the form of a short name, a second name that Windows can give a file. A command line can read `~` at the start as your home folder. | 2026-12-27 |
| A name that starts with a character that can become a dash is refused, as in `─ notes.txt`. | A command can take the name for an option. | 2026-12-27 |
| `Niñ1.txt` is refused if the tilde of `ñ` is a character of its own (U+0303). With the usual `ñ` it passes. | The name can become `Nin~1.txt`, which has the form of a short name. | 2026-12-27 |
| `%7e` and `%2d`, the escapes of `~` and `-`, are refused at the start of a name and in the form of a short name, as in `%7eroot` and `GIT%7e1`. `foo%7Ebar.txt` passes. | The decoded sign has a special meaning only in those places. | 2026-12-27 |
| From the version after 1.1.1, `uploadSegment` refuses a name that the Unicode normalization NFKC turns into the name of a device, such as `ＮＵＬ.txt`. It accepts `còn.txt` and `NUL•txt`, although an older Windows program could turn them into `con.txt` and `NUL.txt`. | "Còn" is a common Vietnamese word. For `NUL•txt`, no reason was recorded. | 2026-12-27 |

## The adapters

The tests are [`effect-adapter.test.ts`](../test/facade/effect-adapter.test.ts),
[`adapters.test.ts`](../test/facade/adapters.test.ts) and
[`native-schemas.test.ts`](../test/facade/native-schemas.test.ts). The page
[Examples](examples.md) shows the adapters in use.

| Decision | Reason | Date |
| --- | --- | --- |
| In `hodos-path/effect`, a function that can refuse returns Effect's `Result`. The failure is a plain object with `_tag`. | | 2026-12-22 |
| The Effect entry has all the functions of the main entry, without a second `safe` form. `posix`, `win32` and `url` there also have `PathFromString`, `SegmentFromString` and `ReducerAppend`. | | 2026-12-22 |
| The Effect entry needs Effect 4.2.1 or a later 4.x version. | | 2026-12-22 |
| No schema reads other spellings, as `parseLenient` does. | | 2026-12-22 |
| When a schema refuses a text, the message shows the fields of the failure, as in `{"_tag":"ForbiddenCharacter","index":1}`. | | 2026-12-23 |
| The Effect entry has schemas for native paths, in `native`. | | 2026-12-25 |
| Hodos keeps its entry for fp-ts. | The entry is easy to keep, and fp-ts is complete. | 2026-12-27 |

## Versions and runtimes

[`engines.test.ts`](../tools/gates/engines.test.ts) and
[`package.test.ts`](../tools/gates/package.test.ts) check the package.

| Decision | Reason | Date |
| --- | --- | --- |
| Hodos runs on Node 22 or later. 1.0.0 and 1.0.1 needed Node 24. | | 2026-12-25 |
| The package has ES modules only, with no second build for `require`. | | 2026-12-27 |
| We fix vulnerabilities only in the newest 1.x version. Please [report them privately](../SECURITY.md). | Everyone can read a public issue. | 2026-12-26 |

## Typed routes, which are not released

A route will describe a family of URLs, such as `/users/7/reports?page=2`, so that
a program can write and read them with typed values. No released version has
routes. The [design](plans/2026-12-25-routes-design.md) explains them, but it is
older than some of these decisions. Where the two differ, follow this page.

### Describing a route

| Decision | Reason | Date |
| --- | --- | --- |
| Routes get an entry of their own, `hodos-path/routes`. | The main entry stays small. | 2026-12-25 |
| A list describes the path and reads like the URL: `route(["users", param("user_id", integer)], { page: optional(integer) })`. Hodos will have no chain of steps as in the library [trout](https://gitlab.com/simspace-oss/trout), and no pattern in one string. | A chain is longer and does not join two finished routes. With a pattern in one string, you write the name of each parameter twice. | 2026-12-25 |
| `append` joins two routes and keeps the query parameters of both. It has the same name as the `append` for paths, so the documentation uses `import * as Routes from "hodos-path/routes"`. | | 2026-12-25 |
| `route`, `append` and `pattern` throw if the description is wrong, in the adapters too. For Effect and fp-ts, the `cause` has a `code`, while the results of other functions have `_tag`. | The description is part of the program and not input. | 2026-12-27 |
| A conversion of the wrong shape, such as `conversion({})`, fails with `InvalidConversion` when the route is described. | | 2026-12-25 |
| The adapters have the same names as the routes entry, with no extra `checked` names. | The adapters of 1.0 follow the main entry in the same way. | 2026-12-25 |
| `parts(route)` gives only the path for now. | | 2026-12-27 |
| A parameter with a key that Hodos does not know, such as `{ name: "id", as: integer, optional: true }`, is refused with `InvalidDescription`. | Hodos would otherwise ignore `optional` without a word. | 2026-12-27 |

### Reading and writing

| Decision | Reason | Date |
| --- | --- | --- |
| `parse` refuses a parameter that the route does not know. `parseLenient` accepts it and returns it beside the values. | A caller who does not want the extra parameters can ignore that field. | 2026-12-25 |
| `parse` accepts only the exact spelling. `parseLenient` accepts any order of the parameters, `+` as a space, and `?a` as an empty value. | | 2026-12-25 |
| Both refuse a bad value of an optional parameter, a broken escape, a wrong slash at the end, and a repeated parameter that the route does not declare as a list. | | 2026-12-25 |
| Both refuse `page=` for an optional integer. | Empty text is a bad value for an integer. | 2026-12-25 |
| A missing optional list writes nothing, and an empty one writes `tag=`. An item of a list cannot be empty text. | A program can then tell the two lists apart. | 2026-12-25 |
| `parseLenient` reads a missing required list as empty. `parse` refuses it with `OtherSpelling`. | | 2026-12-25 |
| A list with an empty place, such as `new Array(3)`, is refused. | Paths have the same rule. | 2026-12-25 |
| A second function, `safeRenderUrl`, writes a URL and gives it a type of its own, `RouteUrl`. In the adapters it is called `renderUrl`. The type can include URLs that the route never writes. We know of no way, without a cast, to get a URL from the route that does not fit the type. | A type that is sometimes false is worse than a wide one. | 2026-12-28 |
| A route described with `{}` as its query gets a URL type with and without a query. Only a route described without a query has the type `NoQuery`. | The type `{}` can hide parameters. | 2026-12-28 |

### Conversions

| Decision | Reason | Date |
| --- | --- | --- |
| The conversion for whole numbers is called `integer`. | It accepts negative numbers. | 2026-12-25 |
| `transform` makes a conversion from a built-in one, for example a `UserId` from `integer`. | | 2026-12-27 |
| `pair` writes two values as one line of CSV, so `[1, 5]` becomes `1,5`. | | 2026-12-27 |
| A parameter can be limited to a fixed set of numbers or booleans. The design left this out. | | 2026-12-27 |
| The `write` function of a conversion cannot refuse a value for now. | | 2026-12-27 |

### Failures of routes

| Decision | Reason | Date |
| --- | --- | --- |
| `NoMatch` says where a URL stopped matching. Its `problem` is `"otherName"`, `"tooShort"`, `"tooLong"` or `"trailingSlash"`, and all but the last have a `position`. The failure never has text from the URL, or the name that the route expected. Answer with a plain 404, and keep the failure for your log. | A program may send the failure to a visitor. | 2026-12-27 |
| The failure for a name that the route does not declare has its position and not the name. | | 2026-12-27 |
| `describeFailure` says that this version does not know a failure only for something that is not an object, or has an unknown code. For a known code with wrong fields it promises nothing. | TypeScript refuses such a call. | 2026-12-27 |
| `position` counts from 0, as elsewhere in Hodos. The sentences that describe a failure to a person count from 1. | | 2026-12-27 |

### Left out of the first release of routes

| Decision | Reason | Date |
| --- | --- | --- |
| Several items of a list in one parameter are left out. | | 2026-12-27 |
| A parameter for the rest of a path is left out. | | 2026-12-25 |
| You cannot swap trout for Hodos without changing your code, but you will be able to do everything that you need from trout. Hodos does not use io-ts, a library that trout depends on. | | 2026-12-27 |

## Left for later

After the routes, four functions will be designed together: `stripPrefix`,
`relativeTo`, one that tells whether a path is inside another, and one that finds
the common directory of several paths. They will come with an order for sorting
paths. This was decided on 2026-12-25, and 1.1.1 has none of them.
