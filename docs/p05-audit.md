# P05 URL pathname audit

> Changed on 2026-12-25 by [E03](plans/2026-12-25-e03-growth-tests-task.md). The growth tests no longer use doubling sizes. They compare a size with one 16 times
> larger, and refuse more than 100 times the CPU time of one run or 9 times the peak memory.

> On 2026-12-23 the tests of each rule moved from `test/facade` to the layer that
> holds the rule: `test/domain`, `test/features` or `test/format`. This audit names
> them where they were. The commit that moved them lists where each one went.

The pathname API uses decoded opaque names and a separate text boundary.
The following proposed mutations are independent replacements on the
implemented tree, except for the explicitly coupled mutation. Target
the named file and declaration when the same fragment appears more than
once. In multi-line source fragments, `\n` denotes a line break outside
a quoted source string. The coordinator owns execution and the session
record.

## Promises and guards

| Promise | Inputs and guards | Mutations |
| --- | --- | --- |
| Hand-written rendering | `url-text.test.ts`, "URL rendering uses the hand-written canonical spellings": empty, root, both anchors and endpoints, question and hash, colon, percent, space, supplementary scalar, composed and decomposed accents | M1–M5 |
| Inverse and exact canonical text | Same file, "URL strict and lenient reading invert canonical rendering"; `url-grammar.test.ts`, Unicode scalar generator and independent grammar, canonical comparison and inspection of names, anchor and endpoint | M3, M6–M8, M58 |
| Injectivity | "distinct URL path examples render distinctly"; Unicode property compares two distinct generated terminal names and the same prefix | M5, M9 |
| Strict grammar and precedence | Independent piece oracle in `url-grammar.test.ts`; short products of dot, slash, percent escapes, raw forbidden and allowed characters, both anchors and ends. Exact faults in `url-text.test.ts` | M6–M8, M10–M15, M54–M55 |
| Lenient grammar | Same oracle and text tests, needless escapes, lowercase escapes, all eight raw punctuation characters, plus, four initial-dot forms with both ends, malformed escapes, dot and empty names | M16–M24 |
| Agreement and canonicalization | Grammar oracle checks every accepted spelling's rendered form against both readers; text tests compare independent path parts | M6, M8, M16, M24 |
| Well-formed UTF-8 | `url-utf8.test.ts`, each first byte with several widths, both sides of continuation edges at each position in uppercase, lowercase and alternating letter case, interrupted and truncated sequences, BOM, maximum code point. Fatal TextDecoder with ignoreBOM supplies validity, segment admission supplies decoded name legality, re-encoding supplies canonical spelling. Both readers must return before any result comparisons. | U1–U45 |
| Totality | `url-cost.test.ts`, fresh processes on 16,777,216 plain letters and 5,592,405 encoded accents, both good and bad ends and both readers; an explicit assertion on each public call's return. Ordinary malformed inputs in grammar and UTF-8 tests. | M25, M26, U1–U44 |
| Decoded forbidden names | `url-text.test.ts`, encoded slash, backslash, NUL, ASCII control and DEL, dot names, accent before slash and supplementary scalar before slash | M7, M11, M27 |
| Position | The same exact fault tests, nonzero name positions, `./a/%` and `./a/%2F` after a dropped dot | M28, M29, M56 |
| WHATWG interoperability | "standard URL keeps origin, names and endpoint"; relative resolution against the specified base, pathname assignment for absolute cases; "lenient absolute texts give the same decoded names as URL" | M1, M30 |
| Append and render | `url-text.test.ts`, empty, root and nonempty directories, relative empty, directory and terminal children | M31, M32 |
| Native preservation | Existing POSIX and Windows text, grammar, round-trip, cost and law assertions; name encoding remains identity for native renderers | M33–M36 |
| Linear growth | `url-cost.test.ts`, separate operation and workload in fresh processes, three doubling sizes; names, plain, escaped, needless escapes, percent, separator, dot, interrupted scalar and final fault runs; smaller dot and name workloads for quadratic mutants | M37, M38 |
| Types | `facade-types.test.ts`, `path-types.test.ts`, `win32-types.test.ts`, exact signatures, bad/corrected call lines, independently written full error unions with fields. `exact.test.ts` controls extra optional fields and readonly in both directions, including nested records and unions. | M39–M42, C1 |
| Bundle and surface | `opacity.test.ts`, exact members; `tree-shaking.test.ts`, each URL member and namespace, native and general exports; positive control for every excluded marker, including the vocabulary and URI built-ins | M43–M46, M57 |
| Blank lines | `blank-lines.test.ts`, actual independent file inventory, bad fixtures from all three trees including ordinary inventory.ts and JS, empty list refusal | M47–M51 |
| Child process outcomes | `child-result.test.ts`, actual result, assertion, other exception mentioning assertion, signal, time limit | M52–M53 |

## General mutations

Paths below are relative to the repository. Each row specifies exact old
and new fragments, and its intended failing assertion. URI mutations that
would throw are guarded by return assertions.

| ID | File and old text | Replacement | Guard |
| --- | --- | --- | --- |
| M1 | `src/format/url-render.ts`: `flow(textOf<"url">, encodeURIComponent)` | `flow(textOf<"url">, encodeURI)` | hand-written A?B#C and x:y |
| M2 | same | `textOf<"url">` | hand-written spaces, percent and Unicode |
| M3 | `src/format/url-render.ts`: `renderWith<"url">(\n  spelling, /* @__PURE__ */ flow(textOf<"url">, encodeURIComponent),\n)` | `flow(renderWith<"url">(spelling, textOf), encodeURIComponent)` | hand-written root and a/b directory |
| M4 | URL renderer fragment from M1 | `flow(textOf<"url">, (text: string) => encodeURIComponent(encodeURIComponent(text)))` | hand-written percent and accent |
| M5 | same | `flow(textOf<"url">, (text: string) => encodeURIComponent(text.normalize("NFC")))` | hand-written decomposed accent, injectivity |
| M6 | `src/format/url-encoding.ts`: `encodeURIComponent(decoded) === text` | `encodeURIComponent(decoded).toLowerCase() === text.toLowerCase()` | grammar lowercase %2e, lenient canonicalization |
| M7 | `src/format/url-parse.ts`: `admitName(decoded, position)` | `admitName(text, position)` | encoded slash exact refusal; %252F inversion |
| M8 | `src/format/url-encoding.ts`: `return pipe(decodeWith(strictRaw, text, position),\n    filterOrFail(canonical, refused))` | `return decodeWith(strictRaw, text, position)` | strict %41 and lowercase escape grammar |
| M9 | URL renderer fragment from M1 | `flow(textOf<"url">, (text: string) => encodeURIComponent(text.replaceAll("%2F", "x:y")))` | distinct examples render distinctly |
| M10 | `src/format/url-parse.ts`: `spelling, readName: /* @__PURE__ */ readNameWith(decodeStrict), locate,` | `spelling, readName: readNameWith(decodeStrict), locate: (text) => locate(decodeURIComponent(text)),` | strict grammar, %252F and encoded slash; malformed input also exercises return guard |
| M11 | `src/format/url-encoding.ts`: `succeed(decodeURIComponent(text))` | `succeed(decodeURIComponent(decodeURIComponent(text)))` | strict %252F inversion; use return assertion for malformed second decode |
| M12 | `src/format/url-parse.ts`: `if (text.startsWith(reservedRoot)) return fail(invalidRoot())` | `if (text === reservedRoot) return fail(invalidRoot())` | //x/%/ exact root fault |
| M13 | `src/format/parse.ts`: `return pipe(text, grammar.locate, flatMap(checkAnchor), checkEndpoint,\n      flatMap(names))` | `return pipe(text, grammar.locate, checkEndpoint, flatMap(checkAnchor), flatMap(names))` (instantiate checkEndpoint with Anchor) | wrong anchor precedes wrong endpoint |
| M14 | Same return as M13 | `return pipe(text, grammar.locate, flatMap(checkAnchor), flatMap(names))` | endpoint precedes name, endpoint mismatch |
| M15 | `src/format/url-parse.ts`: `return pipe(decode(text, position), flatMap(admit))` | `return pipe(admit(text), flatMap(() => pipe(decode(text, position), flatMap(admit))))` | strict spelling before decoded name faults |
| M16 | `src/format/url-lenient.ts`: `text.replace(urlLeadingDot, emptyText)` | `text.replace(urlLeadingDot, emptyText).replaceAll(/\/{2,}/gu, "/")` | grammar repeated separators |
| M17 | same | `endpoint === "trailingSlash" && !text.endsWith("/") ? text + "/" : text.replace(urlLeadingDot, emptyText)` | grammar missing trailing slash |
| M18 | `src/format/url-lenient.ts`: `/^\.\/(?=[^/])/u` | `/^\.\/(?=[^])/u` | .//a exact dot failure |
| M19 | `src/format/url-encoding.ts`: `decodeWith(lenientRaw, text, position)` | `decodeWith(lenientRaw, text.replaceAll("+", "%20"), position)` | lenient punctuation canonicalization |
| M20 | `src/format/url-encoding.ts`: `/[^A-Za-z0-9_.!~*'()$&+,;=:@-]/u` | `/[^A-Za-z0-9_.!~*'()$&+,;=:@é-]/u` | raw é refusal |
| M21 | same | `/[^A-Za-z0-9_.!~*'()$&+,;=:@?-]/u` | raw ? refusal |
| M22 | same | `/[^A-Za-z0-9_.!~*'()$&+,;=:@ -]/u` | raw space refusal |
| M23 | `src/format/url-lenient.ts`: `readNameWith(decodeLenient)` | `readNameWith(decodeStrict)` (import decodeStrict instead of decodeLenient) | lenient needless, lowercase and literal punctuation |
| M24 | `src/format/url-lenient.ts`: `/^\.\/(?=[^/])/u` | `/^(?:\.\/)+(?=[^/])/u` | ././a must be refused |
| M25 | `src/format/url-encoding.ts`: `const residue = text.replace(escapedScalar, emptyText)` | `const residue = /^(?:[A-Za-z]|%[0-9A-F]{2})*$/u.test(text) ? emptyText : text.replace(escapedScalar, emptyText)` | huge plain and encoded reader return assertions |
| M26 | same | `const residue = text.replace(escapedScalar, emptyText).replaceAll("%", emptyText)` | malformed escapes return assertions |
| M27 | `src/format/url-parse.ts`: `const admit = (decoded: string) => admitName(decoded, position)` | `const admit = (decoded: string) => pipe(admitName(decoded, position), mapError((fault: InvalidPath<"url">) => "reason" in fault && "index" in fault.reason ? { ...fault, reason: { ...fault.reason, index: encodeURIComponent(decoded.slice(0, fault.reason.index)).length } } : fault))` (import mapError) | accent and supplementary scalar before slash |
| M28 | `src/format/parse.ts`: `invalidTextAt<T>(position)` | `invalidTextAt<T>(0)` | nonzero bad name position |
| M29 | `src/domain/invalid-path.ts`: `_tag: "InvalidEncoding", position,` | `_tag: "InvalidEncoding", position: 0,` | nonzero bad escape after dropped ./ |
| M30 | `src/format/url-render.ts`: fragment from M1 | `flow(textOf<"url">, (text: string) => encodeURIComponent(text).replaceAll("%3A", ":"))` | relative x:y resolution changes origin |
| M31 | `src/format/render.ts`: `.join(separator)` | `.join(emptyText)` | append joins texts |
| M32 | same | `.join(separator + separator)` | append joins texts |
| M33 | `src/format/posix-render.ts`: `(spelling, textOf)` | `(spelling, (name) => encodeURIComponent(textOf(name)))` | POSIX existing render examples |
| M34 | `src/format/win32-render.ts`: `(spelling, textOf)` | `(spelling, (name) => encodeURIComponent(textOf(name)))` | Windows existing render/roundtrip examples |
| M35 | `src/format/render.ts`: `endpointOf(path) === directory` | `endpointOf(path) === "trailingSlash"` | native roots and directories |
| M36 | `src/format/parse.ts`: `text.endsWith(separator) ? directory : file` | `text.endsWith(separator) ? file : directory` | native exact reader tests |
| M37 | `src/format/url-encoding.ts`: `text.replace(escapedScalar, emptyText)` | `text.replace(/\.+$/u, "$&").replace(escapedScalar, emptyText)` | smaller dot scan growth |
| M38 | `src/format/parse.ts`: `pieces.map(grammar.readName)` | `pieces.map((piece, position) => grammar.readName(pieces.join(grammar.spelling.separator).split(grammar.spelling.separator)[position] ?? piece, position))` | smaller many-name growth |
| M39 | `src/domain/invalid-path.ts`: `(T extends "url" ? InvalidEncoding : never)` | `InvalidEncoding` | written native failure unions |
| M40 | `src/domain/target.ts`: `export type Endpoint<T extends Target> = DirectoryEndpoint<T> \| FileEndpoint<T>` | `export type Endpoint<T extends Target> = string` | exact bad/corrected typed call diagnostics |
| M41 | `src/format/url-render.ts`: `export const render = /* @__PURE__ */ renderWith<"url">(\n  spelling, /* @__PURE__ */ flow(textOf<"url">, encodeURIComponent),\n)` | `export const render = (path: AnyPath<"url"> \| AnyPath<"posix"> \| AnyPath<"win32">): string => String(path)` (add `import type { AnyPath } from "../domain/path.ts"`) | cross-target render misuse |
| M42 | `src/domain/invalid-path.ts`: `InvalidEncoding: { position: number }` | `InvalidEncoding: { position: number; text?: string }` | exact URL failure union |
| M43 | `src/format/url-render.ts`: fragment from M1 | `flow(textOf<"url">, (text: string) => encodeURIComponent(decodeURIComponent(encodeURIComponent(text))))` | URL render bundle excludes decoder |
| M44 | `src/format/url-parse.ts`: `readNameWith(decodeStrict)` | `readNameWith((text, position) => text === "" ? decodeLenient(text, position) : decodeStrict(text, position))` (import decodeLenient) | strict bundle excludes lenientRaw |
| M45 | `src/format/parse.ts`: `pieces.map(grammar.readName)` | `pieces.map((piece, position) => grammar.readName(encodeURIComponent(decodeURIComponent(encodeURIComponent(piece))) === "" ? "" : piece, position))` | native reader bundle excludes URI built-ins |
| M46 | `src/format/posix-syntax.ts`: `{ ...vocabulary, separator, emptyDirectory }` | `{ ...vocabulary, separator, emptyDirectory, urlEnd: "trailingSlash" }` | native spelling bundle excludes URL vocabulary |
| M47 | `tools/gates/blank-lines.test.ts`: `["src", "test", "tools/gates"]` | `["test", "tools/gates"]` | fixture reports src |
| M48 | same | `["src", "tools/gates"]` | fixture reports test |
| M49 | same | `["src", "test"]` | fixture reports ordinary gate and JS |
| M50 | same file: `assert.ok(files.length > 0, "no source or gate files found")` | `assert.ok(files.length >= 0, "no source or gate files found")` | empty list refusal |
| M51 | same file: `next === undefined \|\| blank(next)` | `next !== undefined && blank(next)` | fixture reports trailing blank |
| M52 | `tools/gates/child-result.ts`: `child.stderr.split("\n").includes("child assertion")` | `child.stderr.includes("AssertionError [ERR_ASSERTION]")` | other exception mentioning assertion |
| M53 | same file: `throw new Error("child signal " + child.signal + "\n" + child.stderr)` | `assert.fail("child signal " + child.signal + "\n" + child.stderr)` | signal is an Error, separate from AssertionError |
| M54 | `src/format/parse.ts`: return from M13 | `return pipe(text, grammar.locate, flatMap(checkAnchor), flatMap((located: Located<T, typeof anchor>) => pipe(names(located), flatMap(() => pipe(checkEndpoint(succeed(located)), flatMap(names))))))` (import succeed) | endpoint fault precedes bad name |
| M55 | same file: `pieces.map(grammar.readName)` | `pieces.map(grammar.readName).reverse()` | first bad name before second |
| M56 | `src/format/url-lenient.ts`: `readName: /* @__PURE__ */ readNameWith(decodeLenient)` | `readName: (piece, position) => readNameWith(decodeLenient)(piece, position + 1)` | position after dropped dot |
| M57 | `src/format/posix-syntax.ts`: `export const spelling = { ...vocabulary, separator, emptyDirectory }` | `const spellings = { posix: { ...vocabulary, separator, emptyDirectory }, url: { separator: "/", emptyDirectory: "./", directory: "trailingSlash", file: "noTrailingSlash" }, win32: { separator: "\\\\", emptyDirectory: ".\\\\", directory: "dir", file: "file" } }; export const spelling = spellings.posix` | native bundle excludes URL and Windows words |
| M58 | Coupled change: `src/format/url-render.ts`: `flow(textOf<"url">, encodeURIComponent)`; `src/format/url-encoding.ts`: `encodeURIComponent(decoded) === text` | renderer: `flow(textOf<"url">, (text: string) => encodeURIComponent(text).replaceAll("A", "%41"))`; reader: `encodeURIComponent(decoded).replaceAll("A", "%41") === text` | hand-written A?B#C and independent grammar |

The M13, M27, M40, M41 and M54 replacements involve type or import
adjustments as specified. M10 specifically needs its first example to be
well-formed to observe wrong decoding rather than an exception. The order
mutations cover pairs that produce distinct errors on the same input.

## UTF-8 mutations

All rows replace the indicated fragment in `src/format/url-encoding.ts`.
The guard is "UTF-8 readers agree with fatal TextDecoder at byte boundaries"
in `test/facade/url-utf8.test.ts`. Each replacement is a separate mutation.
Where a range is shared by several rows, the continuation mutation tests
all those rows in one run. The explicit bytes in the last column identify
the expected witness. The same bytes are tested in uppercase, lowercase
and alternating letter case using the independent oracle for every form.

| ID | Old | New | Witness |
| --- | --- | --- | --- |
| U1 | `"%[0-7]" + hex` | `"(?:%[0-7]" + hex + "\|%80)"` | 80 |
| U2 | same | `"(?:%[0-6]" + hex + "\|%7[0-9A-E])"` | 7F |
| U3 | same | `"(?:%0[1-9A-F]\|%[1-7]" + hex + ")"` | 00 |
| U4 | `%C[2-9A-F]` | `%C[1-9A-F]` | C1 80 |
| U5 | same | `%C[3-9A-F]` | C2 80 |
| U6 | `\|%D" + hex` | `\|%D" + hex + "\|%E0"` | E0 80 |
| U7 | same | `\|%D[0-9A-E]"` | DF 80 |
| U8 | `"%[89AB]" + hex` | `"(?:%7F\|%[89AB]" + hex + ")"` | C2 7F |
| U9 | same | `"(?:%8[1-9A-F]\|%[9AB]" + hex + ")"` | C2 80 |
| U10 | same | `"(?:%[89AB]" + hex + "\|%C0)"` | C2 C0 |
| U11 | same | `"(?:%[89A]" + hex + "\|%B[0-9A-E])"` | C2 BF |
| U12 | `"%E0%[AB]" + hex` | `"%E0(?:%9F\|%[AB]" + hex + ")"` | E0 9F 80 |
| U13 | same | `"%E0(?:%A[1-9A-F]\|%B" + hex + ")"` | E0 A0 80 |
| U14 | same | `"%E0(?:%[AB]" + hex + "\|%C0)"` | E0 C0 80 |
| U15 | same | `"%E0(?:%A" + hex + "\|%B[0-9A-E])"` | E0 BF 80 |
| U16 | `"%E[1-9ABC]"` | `"%E[0-9ABC]"` | E0 80 80 |
| U17 | same | `"%E[2-9ABC]"` | E1 80 80 |
| U18 | same | `"%E[1-9ABCD]"` | ED A0 80 |
| U19 | same | `"%E[1-9AB]"` | EC 80 80 |
| U20 | `"%ED%[89]" + hex` | `"%ED(?:%[89]" + hex + "\|%A0)"` | ED A0 80 |
| U21 | same | `"%ED(?:%8" + hex + "\|%9[0-9A-E])"` | ED 9F 80 |
| U22 | same | `"%ED(?:%7F\|%[89]" + hex + ")"` | ED 7F 80 |
| U23 | same | `"%ED(?:%8[1-9A-F]\|%9" + hex + ")"` | ED 80 80 |
| U24 | `"%E[EF]"` | `"%E[DEF]"` | ED A0 80 |
| U25 | same | `"%EF"` | EE 80 80 |
| U26 | same | `"%EE"` | EF 80 80 |
| U27 | `"%F0%[9AB]" + hex` | `"%F0(?:%8F\|%[9AB]" + hex + ")"` | F0 8F 80 80 |
| U28 | same | `"%F0(?:%9[1-9A-F]\|%[AB]" + hex + ")"` | F0 90 80 80 |
| U29 | same | `"%F0(?:%[9AB]" + hex + "\|%C0)"` | F0 C0 80 80 |
| U30 | same | `"%F0(?:%[9A]" + hex + "\|%B[0-9A-E])"` | F0 BF 80 80 |
| U31 | `"%F[1-3]"` | `"%F[0-3]"` | F0 80 80 80 |
| U32 | same | `"%F[2-3]"` | F1 80 80 80 |
| U33 | same | `"%F[1-4]"` | F4 90 80 80 |
| U34 | same | `"%F[1-2]"` | F3 80 80 80 |
| U35 | `"%F4%8" + hex` | `"%F4(?:%8" + hex + "\|%90)"` | F4 90 80 80 |
| U36 | same | `"%F4%8[0-9A-E]"` | F4 8F 80 80 |
| U37 | same | `"%F4(?:%7F\|%8" + hex + ")"` | F4 7F 80 80 |
| U38 | same | `"%F4%8[1-9A-F]"` | F4 80 80 80 |
| U39 | same | `"%F[45]%8" + hex` | F5 80 80 80 |
| U40 | same | `"%F5%8" + hex` | F4 80 80 80 |
| U41 | `"%E0%[AB]" + hex + continuation,` | remove this array element | E0 A0 80 |
| U42 | `"%ED%[89]" + hex + continuation,` | remove this array element | ED 80 80 |
| U43 | `"%F0%[9AB]" + hex + continuation + continuation,` | remove this array element | F0 90 80 80 |
| U44 | `"%E[EF]"` | `"(?:%E[EF]\|%F0)"` | F0 80 80, or F0 90 80 80 |
| U45 | `const hex = "[0-9A-F]"` and `"giu"` | `const hex = "[0-9A-Fa-f]"` and `"gu"` | EE 80 80 in lowercase or mixed case |

The singleton first-byte ranges E0, ED, F0 and F4 have no narrower
nonempty first-byte range. Removing each complete alternative tests that
its accepted sequences are needed. Widening E0 into E1 or ED into EC/EE
would add only sequences already accepted by the adjacent row. Widening
F0 into F1 likewise adds a subset of the F1–F3 row. The mutations at
adjacent unrestricted ranges instead expose their restricted neighbors.
The upper first-byte neighbor of EF uses a different width (F0), so U24
and U26 cover the boundary at the shorter row and U27–U30 cover F0.

## Correction guards and proposed mutations

All mutations below are proposed for the coordinator. M7, M8, M10,
M13–M15, M27–M28 and M54–M56 above use the refactored source fragments.
M42's original optional-field edit is unchanged. M11's original edit is
also unchanged; `returns` in `test/facade/returns.ts` now guards the calls
in the examples, independent grammar, Unicode property, UTF-8 boundaries
and isolated cost process. A thrown URIError is an assertion failure.

| ID | File and old text | Replacement | Guard |
| --- | --- | --- | --- |
| C1 | `tools/gates/exact.ts`: entire definition of Exact | `export type Exact<A, B> = 0 extends (1 & A) ? false : [A] extends [B] ? [B] extends [A] ? true : false : false` | "Exact distinguishes modifiers and extra optional fields", optional and readonly controls |
| C2 | `src/domain/flow.ts`: `step(middle)` | `(step(middle), step(middle))` | "pipe and apply call every step once in order" |
| C3 | `src/domain/flow.ts`: `return steps.reduce(runStep, value)` | `return (steps.length === 4 ? steps.slice(0, 3) : steps).reduce(runStep, value)` | "pipe and apply agree with Effect", four-step control |
| C4 | `src/domain/flow.ts`, apply: `change(value)` | `(change(value), change(value))` | same callback-order guard |
| C5 | `src/domain/option.ts`, flatten: `pipe(option, flatMap(keepOption<A>))` | `none()` | "flatten agrees with Effect on both layers of absence" |
| C6 | `src/domain/result.ts`, liftPredicate: `predicate(value) ? succeed(value) : fail(orFailWith(value))` | `predicate(value) ? fail(orFailWith(value)) : succeed(value)` | "Result liftPredicate agrees with Effect" |
| C7 | `src/domain/type-classes.ts`, apFrom: `const transform = (fn: (value: A) => B) => pipe(argument, map(fn))\n    return pipe(change, flatMap<X, (value: A) => B, B>(transform))` | `const transform = (value: A) => pipe(change, map((fn: (value: A) => B) => fn(value))); return pipe(argument, flatMap<X, A, B>(transform))` | "derived ap agrees with Effect's map and flatMap", both failures must give fn |
| C8 | `tools/gates/lint-config.js`: `  ban("CallExpression > CallExpression.callee", "Use pipe to apply a curried function."),` | remove this one line | "lint profile fixtures and corrected twins", curried-call fixture in every source layer |
| C9 | `src/domain/flow.ts`: `return steps.reduce(runStep, value)` | `return (steps.length === 2 ? [...steps].reverse() : steps).reduce(runStep, value)` | "pipe and apply call every step once in order" (two-step control), and Effect comparison |

The mutations awaiting coordinator execution include the original suite,
with M13, M14 and M54 restated for the four-step pipeline, C2, C3 and C9
restated for its reduction, and U45 and C1–C9 as correction guards.

The curried-call ban uses the AST callee position, so a call used as an
argument (e.g. `pipe(value, map(f))`) is permitted. The source scan and
the test fixture scan otherwise retain their established scope. The typed
Exact helper first expands record intersections without removing readonly
or optional modifiers, then compares the generic conditional types. The
prior comparison used mutual assignability, which permits omitted optional
fields and disregards readonly. The actual module namespace type has
ordinary property types in TypeScript, so the namespace assertions model
these explicitly. The independently declared constructor interfaces and
failure types retain their readonly fields in the Exact assertions.

## Terminology in source

| Term | Explanation |
| --- | --- |
| POSIX, root, NUL, dot names, absolute and relative | `src/domain/posix.ts` |
| Drive, share, UNC, named pipe, mailslot | `src/domain/win32.ts` and share TSDoc |
| Device name and exact Windows name restrictions | `src/domain/win32-names.ts` |
| Canonical spelling, authority, percent-encoding | `src/domain/url.ts` |
| UTF-8 continuation byte and scalar | `src/format/url-encoding.ts` |
| UTF-16 unit and surrogate pair | `src/domain/invalid-segment.ts`, `src/domain/segment-rules.ts` |
| Native target, anchor, endpoint | `src/domain/target.ts` |
| Seal and admit | `src/domain/segment.ts` |
| Higher-kinded type, type lambda, type constructor, type parameter, context | `src/domain/type-lambda.ts` |
| Functor, applicative, monad, type class, laws, semigroup, monoid, action and category | `src/domain/type-classes.ts` |
| Success and absence skipping steps | `src/domain/result.ts`, `src/domain/option.ts` |
| Widening starts and paths, exact targets | `src/domain/start.ts`, `src/domain/path.ts`, `src/domain/segment.ts`; `tools/gates/variance.test.ts` checks the assignments |

## Proofs from the implementation

**UTF-8 and safety of decoding.** Each alternative in escapedScalar begins
with a percent followed by exactly two ASCII hex digits. The first branch
matches 00–7F. The second concatenates C2–CF or D0–DF with a continuation.
Each of the next four alternatives begins E0, E1–EC, ED or EE–EF and has
two later bytes. E0 restricts its second byte to A0–BF and ED to 80–9F.
Each of the last three begins F0, F1–F3 or F4 and has three later bytes.
F0 restricts its second to 90–BF and F4 to 80–8F. All other later bytes
are exactly 80–BF. These are precisely Unicode 17.0 table 3-7's nine
rows. Hex A–F admits ASCII lowercase via the i flag. None of those
letters has a non-ASCII Unicode simple case-fold equivalent.

Global replacement removes complete disjoint matches, each with length 3,
6, 9 or 12. No match can start within another escape since hex digits do
not contain percent. Every percent must have belonged to a removed match
for the remaining text to pass the negative raw character class. Conversely,
any concatenation of admitted raw characters and escaped scalar sequences
is entirely removed except for those raw characters. This proves both
directions. An unmatched byte cannot become valid on deletion of adjacent
bytes because the residue is checked for all percent signs. The scanner
does not decode or repair the residue. The original text is passed once
to decodeURIComponent only after validation, so there are no invalid
escapes, overlong sequences, isolated surrogates or out-of-range scalars
that could cause URIError. Its decoded length cannot exceed input length.

**Safety of encoding.** Domain's firstFault refuses unpaired surrogate
units, and the sealed Segment does not change its text. Every remaining
sequence of UTF-16 units represents Unicode scalars and encodeURIComponent
can encode them. The input domain excludes a rendered result beyond
JavaScript's string capacity. The strict reader's internal re-encoding
cannot grow beyond its input length either. The literal characters it
admits are precisely the encodeURIComponent unescaped set, and each
escaped scalar's canonical output has at most its original encoded length.

**Inversion and injectivity.** The root and separator are literal slash.
Encoded names contain no literal slash and no empty name. Dot names are
excluded at admission. A relative empty directory has the unique text
./, distinct from every nonempty path; absolute empty has /. A final
slash uniquely records the directory endpoint, and an initial slash
uniquely records the absolute anchor. parseWith checks these before
splitting, and textsIn removes the final separator and the exceptional
empty relative marker. Each encoded name recovers its original scalar
sequence by one decode and is already canonical, hence passes strict
spelling and Domain rules. makePath retains its start, end and ordered
names. Conversely every successful strict parse re-encodes each name to
its input spelling and retains the unique root and endpoint markers.
Thus both inverses hold, and applying parse to equal rendered texts
recovers equal observable path parts. Distinct paths render distinctly.
Lenient admission produces the same path carrier, so rendering then
strict or lenient reading is idempotent. The initial dot removal is
intentionally one prefix operation on the raw input.

**Composition.** Domain compose concatenates the two segment sequences,
keeps the base start and takes the child's endpoint. renderWith maps
each segment independently, joins with the target separator, and adds
the directory terminator. For a nonempty relative child the separator
between base and child is exactly the base's terminal separator, except
when the base is the empty relative word whose ./ is removed by the
text composition convention. An empty relative child contributes no
names or change of end. Both empty yields ./; an absolute empty base
contributes its root separator. Therefore text composition agrees with
rendering append for every admitted operand.

**Stack and growth.** escapedScalar contains a fixed number of alternatives
of bounded width. The engine tests at most a constant number of units
at each candidate position, consumes a positive number on each match,
and global replacement advances iteratively. There is no repeated
alternation or input-dependent recursive subpattern. Negative raw
character checks use a single character class. The existing Domain rules
use bounded-width searches for surrogate and forbidden characters,
plus equality checks for empty and dot names. All other steps in the
shared parser and renderer are fixed-depth calls to native split, slice,
map, filter, replace and join or to the existing constant-depth Result
combinators. The remaining work is linearly bounded by the sum of UTF-16
units and the number of names. Each split yields at most one more name
than the number of separators. Each per-name intermediate covers only
that name and a constant number of scans or allocations. Result.all and
makePath each make a constant number of passes over the name sequence.
renderWith makes one array of encoded names and a single join, and each
scalar expands to at most twelve ASCII UTF-16 units. Thus both peak
auxiliary storage and time are O(names + UTF-16 units), and call-stack
depth is independent of those quantities. This argument assumes native
string operations' linear scans and the input domain's memory limits.

## Out-of-scope text affected by the rulings

`vision.md` already describes the three targets, the distinct URL endpoint
types and encoding boundary, and the strict/tolerant distinction. P05
does not replace any of its sentences.

`docs/research.md` §3's sentence "Inspect raw pathname for root/endpoint
and delimiters, split on literal slash, decode each segment exactly once
via decodeURIComponent, then validate the decoded value." now needs the
UTF-8 check before decoding and the strict canonical spelling comparison
before decoded name admission. Its sentence "Strict canonical import
additionally compares the re-encoded spelling." remains true but needs
the precedence specified above. Its sentence "In particular, decoding
unreserved percent escapes yields aliases that a lenient parser could
canonicalize." becomes a settled behavior, with the other literal
punctuation and single leading-dot spellings in the task. Section 2.6's
"Malformed or disallowed inputs fail before normalization." applies to
successful normalization, with one preliminary leading-dot removal
permitted before checking the URL text. Section 5's error table
describes InvalidEncoding as "malformed percent triplet, invalid UTF-8,
rejected decoded component". Under P05 it instead covers the first two
and a refused spelling, with a decoded component fault represented by
InvalidName. Section 5's "The URL renderer uses URL." is replaced by the
shared per-component encodeURIComponent renderer. Section 7's item
"Restricted HTTP(S) pathname
carrier, its renderer/parser and an explicit function binding a rooted
pathname to a validated origin." is split at the origin binding, which is
outside P05. The illustrative API declares parsePath, importPath, render,
parseOrigin and toUrl. The first three are now target namespace members
and the last two remain outside this task. Research remains historical.

## Correction handoff

The files below were changed during the correction of tree
09d0c61c2b0c25ff943562c911fe532fa9b5a892.

| Files | Change |
| --- | --- |
| `src/domain/flow.ts` | Internal pipe with one to four steps using reduce, and apply |
| `src/domain/option.ts`, `src/domain/result.ts` | Flatten, predicate-only Result.liftPredicate, filterOrFail by direct composition, and pipe application |
| `src/domain/type-classes.ts`, `src/domain/type-lambda.ts` | Derive ap and explain the context interfaces and higher-kinded type encoding |
| `src/domain/option-instances.ts`, `src/domain/result-instances.ts` | Use the shared ap derivation |
| `src/domain/segment-rules.ts`, `src/domain/segment.ts`, `src/domain/segments.ts` | Use apply and pipe, document name validation |
| `src/domain/start.ts` | Server-first share creation, start variance and root grammar documentation |
| `src/domain/path.ts` | Explain path variance and joining |
| `src/domain/target.ts`, `src/domain/invalid-segment.ts` | Explain target terms and index units |
| `src/domain/posix.ts`, `src/domain/win32.ts`, `src/domain/url.ts` | Use named constructors, explain platform vocabulary |
| `src/domain/win32-names.ts` | Exact Windows name rule documentation |
| `src/format/parse.ts` | Pipe the shared reader and reuse invalidTextAt |
| `src/format/posix-parse.ts`, `src/format/win32-parse.ts`, `src/format/url-parse.ts` | Direct reader definitions, pipe and grammar documentation |
| `src/format/posix-lenient.ts`, `src/format/win32-lenient.ts`, `src/format/url-lenient.ts` | Pipe and document accepted spelling changes |
| `src/format/url-encoding.ts`, `src/format/url-render.ts` | Pipe strict encoding validation and document encoding grammar |
| `src/format/render.ts`, `src/format/win32-syntax.ts` | Clarify spelling rules |
| `test/facade/functional-helpers.test.ts` | Compare new helpers with Effect, including four-step pipe, check callback order and ap failure order |
| `test/facade/returns.ts`, `test/facade/url-text.test.ts`, `test/facade/url-grammar.test.ts`, `test/facade/url-utf8.test.ts`, `tools/gates/url-cost.fixtures.ts` | Shared return assertion and UTF-8 case coverage |
| `tools/gates/exact.ts`, `tools/gates/exact.test.ts` | Shared structure comparison and modifier controls |
| `tools/gates/facade-types.test.ts`, `tools/gates/path-types.test.ts`, `tools/gates/win32-types.test.ts`, `tools/gates/type-lambda.test.ts` | Use shared Exact and compile type-lambda examples |
| `tools/gates/variance.test.ts` | Compile widening and refusal examples |
| `tools/gates/lint-config.js`, `tools/gates/lint-syntax-rows.fixtures.ts`, `tools/gates/lint-diagnostics.fixtures.ts` | Ban a call in callee position, with exact diagnostics |
| `tools/gates/tree-shaking.test.ts` | Restore reader markers and control pipe and apFrom |
| `docs/architecture.md`, `docs/p05-audit.md` | Correct validation order, update proposed mutations and explain the correction |

### Commands

The previous handoff records fourteen earlier `bun run check` exit codes
(1, 1, 2, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 0). Its other shell
commands and exit statuses are unavailable in this fresh session.

Each correction check used exactly `bun run check`.

| Invocation | Exit code | Outcome |
| --- | --- | --- |
| 1 | 2 | New helper tests referred to missing exports |
| 2 | 1 | Pipe tuple indexing, unnamed number and line-width lint diagnostics |
| 3 | 1 | Two trailing blank lines after removal of old ap helpers |
| 4 | 0 | Functional refactor, 676 tests |
| 5 | 1 | Two URL test line-width diagnostics |
| 6 | 1 | URL namespace marker line width |
| 7 | 1 | URL namespace marker file length |
| 8 | 1 | Result flatMap comment line width |
| 9 | 1 | Module namespace modifier mismatch under the stronger Exact |
| 10 | 0 | Type, URL and documentation checks, 679 tests |
| 11 | 2 | Overloaded liftPredicate prevented generic flow inference |
| 12 | 0 | Specialize predicate form of liftPredicate, 682 tests |
| 13 | 1 | A type indexing expression split before its bracket in a compiler fixture |
| 14 | 1 | Instance bundle marker line width |

The resumed correction applies the tree supplied in R26. Its commands and
exit statuses are recorded separately below. Commands that only read files
or inspect the tree returned normally. The first status inspection emitted
Xcode filesystem-event and cache-directory warnings but completed.

| Command | Exit code |
| --- | --- |
| `git status --short; git rev-parse HEAD; git diff --binary 09d0c61c2b0c25ff943562c911fe532fa9b5a892 f0be4ccce85551ba467f7c4382d7ec9107c2b8a2 \| git apply` | 0 |
| `cat AGENTS.md docs/architecture.md; rg -n 'Later decisions' docs/research.md; rg --files -g '*p04*' -g '*p05*'; cat .claude/skills/{readable-functional-code,test-first,exact-and-total,decision-core-architecture}/SKILL.md .claude/skills/readable-functional-code/typescript.md` | 0 |
| `cat src/domain/{flow,result,start,type-lambda,type-classes}.ts; rg -n 'pipe\(' src; cat docs/p05-audit.md` | 0 |
| `cat test/facade/functional-helpers.test.ts; rg -n 'pipe\(' src; sed -n '562,760p' docs/research.md; cat /Users/ethan/Desktop/projects/hodos/docs/code-style.md` | 0 |
| `bun run check` (four-step test before implementation) | 2 |
| `cat src/format/{parse,win32-parse,url-encoding}.ts; cat src/domain/option.ts; rg -n 'pipe\|twoRemainingSteps\|liftPredicate' tools/gates/tree-shaking.test.ts docs/p05-audit.md; cat tools/gates/variance.test.ts tools/gates/type-lambda.test.ts; git status --short` | 0 |
| `bun run check` (four-step implementation and predicate-only signature) | 0 |
| `cat src/domain/{posix,win32,url,win32-names,segment-rules,segment,path,target,invalid-segment}.ts; cat src/format/{posix-parse,posix-lenient,win32-lenient,win32-syntax,url-parse,url-lenient,url-render,url-syntax,render}.ts` | 0 |
| `cat test/facade/returns.ts test/facade/url-utf8.test.ts; rg -n 'url\.\|returns\(' test/facade/url-{text,grammar}.test.ts tools/gates/url-cost.fixtures.ts; cat tools/gates/exact.ts tools/gates/exact.test.ts; sed -n '60,145p' tools/gates/tree-shaking.test.ts; cat src/domain/{option-instances,result-instances}.ts; cat src/format/{posix-syntax,posix-render,win32-render}.ts` | 0 |
| `sed -n '1,73p;140,250p' tools/gates/tree-shaking.test.ts; cat src/domain/invalid-path.ts; rg -n 'ruling\|canonical\|admit\|seal\|nonseparator\|lawful' src \| head -100; sed -n '1,110p' docs/p05-audit.md` | 0 |
| `cat docs/plans/2026-12-22-p04-windows-task.md docs/plans/2026-12-22-p04-session-record.md` | 0 |
| `bun run check` (comment review) | 0 |
| `cat .claude/skills/readable-functional-code/SKILL.md` | 0 |
| `git diff --stat 09d0c61c2b0c25ff943562c911fe532fa9b5a892 f0be4ccce85551ba467f7c4382d7ec9107c2b8a2; git diff 09d0c61c2b0c25ff943562c911fe532fa9b5a892 f0be4ccce85551ba467f7c4382d7ec9107c2b8a2 -- src` | 0 |
| `cat .claude/skills/test-first/SKILL.md` | 0 |
| `cat .claude/skills/exact-and-total/SKILL.md` | 0 |
| `cat .claude/skills/decision-core-architecture/SKILL.md` | 0 |
| `rg -n '^.{81,}$' src/domain/type-{classes,lambda}.ts; git diff --check` | 0 |
| `bun run check` (final source and comment verification) | 0 |
| `cat test/facade/url-grammar.test.ts test/facade/url-text.test.ts tools/gates/url-cost.fixtures.ts; cat src/domain/segments.ts; cat tools/gates/lint-syntax-rows.fixtures.ts tools/gates/lint-diagnostics.fixtures.ts` | 0 |
| `rg -n '\bapply\b\|\bpipe\(' src; rg -n 'ruling\|finding\|task' src; cat tools/gates/{facade-types,path-types,win32-types}.test.ts` | 0 (second search returned 1, no matches) |
| `git diff --check` | 0 |
| `cat .claude/skills/test-first/writing-good-tests.md` | 0 |
| `bun run check` (clarified rule and law comments) | 0 |
| `git diff 09d0c61c2b0c25ff943562c911fe532fa9b5a892 f0be4ccce85551ba467f7c4382d7ec9107c2b8a2 -- src \| rg '^\+(/\*\* .+\*/\| \* .+)'` | 0 |
| `bun run check` (final formatting of source TSDoc) | 0 |
| `git diff --check` | 0 |

The resumed test-first run reported TS2554 on both four-step calls because
the previous overloads accepted only three steps. The reduction with four
typed steps resolves this. The next check passed all 682 tests. The later
line-width inspection identified an 81-column optional free-copy URL; the
permanent DOI remains in the comment. The existing limits are unchanged.
The final run passed all 682 tests, including type, lint, recursion, bundle,
long-input and cost checks. The final `git diff --check` also returned 0.

The resumed source changes are the four-step reduction, predicate-only
Result helper and direct `filterOrFail`, the input-first pipeline in
`start.ts` and `parse.ts`, and comment edits. Calls to `capture`, `shareStart`,
`decode` and `decodeWith` remain initial values because they take multiple
arguments. The initial native method calls in `firstSomeOf`, `admitNames`
and `locateShare` use their receivers and arguments together.

The type guard weakness came from testing only assignability and lacking
negative controls for optional and readonly fields. The URL return guards
were incomplete because the tests compared outcomes after calling the
readers, assuming the calls returned. The UTF-8 tests generated only
uppercase escapes at range edges. The namespace bundle case omitted its
positive reader-fault control when adding the readers. These causes are
addressed by the shared Exact, shared returns assertion, three spelling
forms at every byte edge, and restored namespace keeps respectively.

The initial helper implementation had disallowed tuple indexing and an
unnamed case value, caught by the source lint. Tuple destructuring and a
named number replaced them. The blank-line gate caught trailing blank
lines left by removing helpers. The lint also caught widths and a file
length, which were corrected without changing the limits. The stronger
Exact exposed the module namespace type's ordinary property modifiers;
the fixtures model that type explicitly. The compiler fixture indexing
expression was moved onto one line.

No mutations were executed in this correction. The coordinator owns the
mutation runs and fresh export. External sources named in the owner's
brief were opened by the coordinator; the correction did not reopen
them because the sandbox has no network. Other bundlers and platforms
were not examined.

### Questions

R26 settles the earlier liftPredicate overload question. The Result helper
has the predicate form used by the library, so `filterOrFail` is a direct
composition with `flatMap`. The compiler fixture checks the retained input
type for this form. No new product questions have arisen.

## Second correction of a692d3ed78ecb9c2fcc1c73ed20dfa6572b021e2

Review mxzifuu1-z3vd5h prompted the following changes.

| Finding | Changed file | Correction and evidence |
| --- | --- | --- |
| F1 | `src/domain/type-classes.ts` | Give the definition of a context its own sentence and paragraph, before defining a type class. |
| F2 | `src/domain/type-classes.ts` | Describe `of` and `ap` for Option and Result, including absence and function-first failure. Name the four laws and retain the paper. Checked against `option-instances.ts`, `result-instances.ts`, `apFrom`, and the value, law and traversal tests in `instances.test.ts`. |
| F3 | `src/domain/type-lambda.ts` | Identify fp-ts, explain its global name lookup and why Hodos avoids shipping the registry, and name `Kind` explicitly. |
| F4 | `src/domain/path.ts` | Replace the vague final sentence with the actual same-target comparison permitted by `equals`. |
| F5 | `src/domain/url.ts` | Explain that `%3F` represents a question mark inside a name without introducing a query. The hand-written `/A%3FB%23C` example and standard URL tests cover this. |
| F6 | `src/format/url-encoding.ts` | Explain overlong encoding using `%C0%AF`, explain the remaining percent signs in plain words and link the Unicode table. |
| F7 | `src/format/win32-parse.ts` | Convert the optional regex match to a Result and run `admitMatch` on success via `flatMap`. Retain `fail` for the drive and other root checks. Remove `rootFailure` and the `match` import. Existing grammar and exact-fault assertions exercise both outcomes. |
| F8 | `README.md` | State the strict spelling rule, needless escapes, case mixtures, literal punctuation and the precise condition for dropping `./`. The UTF-8 boundary test checks all single bytes, including `%21`, `%24`, `%3A` and `%41`, and mixed-case multi-byte sequences. |
| F9 | `src/domain/start.ts`, `src/domain/path.ts`, `tools/gates/variance.test.ts` | Put each assignment in a TypeScript fence beside its variance claim. Include the same-target positive assignment in the compiler fixture alongside its existing widening and refusal cases. |
| Handoff | `docs/p05-audit.md` | Record the correction, verification commands and proposed guards. |

The previous review did not check the explanations against the intended
reader of the comment, the precise grammar, or the compiler fixture.
The lint checks shape and width, and the tests check behavior. Clarity
and accuracy of prose remain review obligations under the owner's code
style. The examples now come from actual compiler and behavior fixtures.
The optional-match pattern in F7 escaped review under the code-style rule
to reduce an operation to the existing combinator. The curried-call ban
checks a different syntax pattern. `fromOption` calls its failure function
only on absence, and `flatMap` passes that failure through, so a missing
share match still gives `InvalidRoot`. A match still reaches `admitMatch`.

### Proposed additional mutations

No earlier P05 mutation fragment changes. The extra positive assignment
in the variance fixture checks the same contract as the existing test.
These mutations exercise the refactored Windows root conversion.

| ID | File and old text | Replacement | Guard |
| --- | --- | --- | --- |
| C10 | `src/format/win32-parse.ts`, locateShare: `fromOption(invalidRoot), flatMap(admitMatch)` | `fromOption((): InvalidPath<Windows> => ({ _tag: "WrongAnchor", expected: "rel" })), flatMap(admitMatch)` | `test/facade/win32-text.test.ts`, "both readers refuse a bad Windows text for the exact reason", incomplete share root |
| C11 | same fragment | `fromOption(invalidRoot), flatMap(() => fail(invalidRoot()))` | `test/facade/win32-grammar.test.ts`, "both Windows readers agree with independent grammar and precedence", legal share root |

The coordinator owns mutation execution and fresh-export verification.
External links were checked by the coordinator as recorded in the owner
rulings. This correction did not reopen them. Other platforms and bundlers
were outside the review. No new product questions arose.

### Commands in the second correction

| Command | Exit code |
| --- | --- |
| `cat AGENTS.md docs/architecture.md; rg -n 'Later decisions' docs/research.md; rg --files \| rg 'p04-(task\|session-record)\|p05-audit\|variance.test\|type-classes.ts\|type-lambda.ts\|win32-parse.ts\|url-encoding.ts\|domain/(path\|start\|url).ts'` | 0 |
| `sed -n '562,$p' docs/research.md; rg --files docs/plans \| rg 'p04'; cat docs/plans/2026-12-22-p04-session-record.md; cat .claude/skills/{readable-functional-code,test-first,exact-and-total,decision-core-architecture}/SKILL.md; cat .claude/skills/readable-functional-code/typescript.md` | 0 |
| `cat .claude/skills/readable-functional-code/SKILL.md .claude/skills/readable-functional-code/typescript.md` | 0 |
| `cat .claude/skills/test-first/SKILL.md .claude/skills/exact-and-total/SKILL.md` | 0 |
| `cat .claude/skills/decision-core-architecture/SKILL.md docs/plans/2026-12-22-p04-windows-task.md` | 0 |
| `cat src/domain/{type-classes,type-lambda,path,start,url}.ts src/format/{url-encoding,win32-parse}.ts tools/gates/variance.test.ts README.md; rg -n 'apFrom\|\bof:\|locateShare\|rootFailure\|variance\|win32-parse\|Commands\|correction' docs/p05-audit.md src test tools/gates` | 0 |
| `cat src/domain/{type-classes,type-lambda,path,start,segment,result-instances,option-instances}.ts; rg -n 'fromOption\|export const fail' src/domain/result.ts; rg -n 'optionMonad\|resultMonad\|\.of\(\|\.ap\(\|apFrom' src test tools/gates; cat /Users/ethan/Desktop/projects/hodos/docs/code-style.md` | 0 |
| `cat src/domain/result.ts test/facade/instances.test.ts; rg -n 'win32-parse\|rootFailure\|shareThenRest\|locateShare\|variance\|Path<\|Start<' docs/p05-audit.md; sed -n '373,480p' docs/p05-audit.md; rg -n 'share\|InvalidRoot' test/facade/win32-text.test.ts` | 0 |
| `bun run check` (baseline before Windows refactor and variance fixture edit) | 0 |
| `cat test/facade/url-text.test.ts; sed -n '1,250p' docs/p05-audit.md; cat tools/gates/variance.test.ts` | 0 |
| `cat .claude/skills/test-first/writing-good-tests.md` | 0 |
| `cat tools/gates/compiler-fixture.ts; rg -n 'root\|share' test/facade/win32-{grammar,text}.test.ts` | 0 |
| `rg -n '^.{81,}$' src/domain/{type-classes,type-lambda,path,start,url}.ts src/format/{url-encoding,win32-parse}.ts tools/gates/variance.test.ts; rg -n 'rootFailure\|locateShare\|shareThenRest\|match\(\{ onNone: rootFailure' docs/p0{4,5}-audit.md; cat src/domain/{type-classes,type-lambda,path,start,url}.ts src/format/{url-encoding,win32-parse}.ts tools/gates/variance.test.ts README.md` | 0 (width search found no matches) |
| `bun run check` (corrected source, variance examples and README) | 0 |
| `sed -n '115,190p' test/facade/win32-text.test.ts; sed -n '85,155p' test/facade/win32-grammar.test.ts; rg -n 'WrongAnchor\|InvalidRoot' src/domain/invalid-path.ts; rg -n '^.{81,}$' src/domain/{type-classes,type-lambda,path,start,url}.ts src/format/{url-encoding,win32-parse}.ts tools/gates/variance.test.ts` | 1 (final width search found no matches) |
| `cat test/facade/url-utf8.test.ts; cat src/domain/invalid-path.ts; rg -n 'equals\(' test/facade \| head -40` | 0 |

Both checks passed all 682 tests. The final check included the same-target
assignment, the two widening assignments on Start, the two on Path and
the diagnostic for widening the Path target. It also passed the bundle
checks and Windows grammar and root-fault tests. All edits were made with
`apply_patch`. No new behavior was introduced, and the existing tests
were used for the behavior-preserving refactor. No commit was made.
