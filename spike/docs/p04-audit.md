# P04 Windows paths audit and implementer handoff

> Changed on 2026-12-25 by [E03](plans/2026-12-25-e03-growth-tests-task.md). The growth tests no longer use doubling sizes. They compare a size with one 16 times
> larger, and refuse more than 100 times the CPU time of one run or 9 times the peak memory.

> On 2026-12-23 the tests of each rule moved from `test/facade` to the layer that
> holds the rule: `test/domain`, `test/features` or `test/format`. This audit names
> them where they were. The commit that moved them lists where each one went.

Task P04, approved 2026-12-22. Reviewed proposal `b567c08` against
`84a0af5` and against the P03 landing `347071d`. The rulings in P04
govern the implementation.

## Evidence and status

The normal check exercises the existing P03 tests, the new Windows tests,
the exact TypeScript contracts, the Bun bundle tests, the import and lint
gates, and the recursion audit. The first complete run passed 601 tests.
Subsequent runs extended the guards. The second correction passed all 616
tests (201 more than the 415-test baseline), with 64 files in the layer and
source lint inventory, 34 gate test/fixture files and 41 source files in the
recursion audit. The latter has zero approvals. Check results and cost
observations are recorded below.

The coordinator ran the original 92 mutants independently on a copy of the
implemented tree, with 45-second and 1,536-MiB limits (R13). The unchanged
code passed the same test groups first. The coordinator checked every
replacement matched exactly once, scoping the two ambiguous replacements to
`filterOrFail`. M08a's nine forbidden characters and 32 control units were
tested individually.

After correction 1 the coordinator repeated the run under the same limits
(R15). It included all 92 original mutants with M04c and M05a–b restated,
M22e–g, and the combined spelling table that confirmed R14 F1. The
unchanged tree passed the same test groups first.

After correction 2 the coordinator ran the whole list again under the same
limits (R17): the 96 of R15 and the new M20c–e and M22h–j. The unchanged
tree passed the same test groups first. M20c–e fail in a child process, so
their output was read. Each is an `AssertionError` in its named workload, at
lines 128, 92 and 111 of `tools/gates/win32-cost.fixtures.ts`.

| Outcome | R13 | R15 | R17 |
| --- | ---: | ---: | ---: |
| Failed an assertion in the named guard | 92 | 96 | 102 |
| Crashed | 0 | 0 | 0 |
| Ran out of time | 0 | 0 | 0 |
| Ran out of memory | 0 | 0 | 0 |
| Survived | 0 | 0 | 0 |

R14 accepts three review findings from mxz9p24t-f862a7. The first
correction adds M22e–g and restates M04c and M05a–b after the syntax
refactor. R16 accepts four findings from mxza75q9-izgujm. The second
correction and its evidence are recorded below.

### Pending mutation verification

No replacement is waiting. R17 covers all of them. The coordinator added
R17 here when landing, after review mxzaq5z7-jtabxg found it missing. No
implementation or correction session ran mutants or read process-group
memory in the sandbox.

I added `win32-rulings.test.ts` first, before the production changes. The
first permitted check failed at test compilation on the missing `win32`
export. That is a missing-feature red, rather than an assertion failure on
the historical draft. It includes the leading slash, ASCII-only channel,
server precedence, UTF-16 and lenient-root regressions. The
`filter-or-fail.test.ts` guard preceded that helper's implementation. Its
first check failed to compile because the helper was absent, alongside
expected test-shape errors from the path representation change. Several
other guards, including the internal root type test and the strengthened
bundle tests, were completed after the corresponding port. R13 records the
assertion failures against the proposed mutants. No red-on-draft assertion
was observed in the implementation session.

## Differences from the historical draft

| Draft location and counterexample | Port and reason |
| --- | --- |
| `src/format/win32-parse.ts`, `noRoot` accepted leading `/` as relative. `/docs` and `//server/docs` could receive a wrong-anchor, wrong-endpoint or name error. | A leading slash is an invalid root on the strict entry point, regardless of requested anchor and end (R11). A slash later in a relative or rooted name remains a forbidden character. |
| `src/domain/win32-roots.ts`, `channel` used Unicode insensitive matching, so `mailſlot` was equivalent to `mailslot`. | The whole-word share exclusion in `start.ts` spells only ASCII case alternatives. `mailſlot`, `pipes`, `mailslot1` and `pipe.txt` are admitted (R12). |
| `shareRoot` evaluated both `admitServer` and `admitShare` before `all` selected the first error. | `shareStart` sequences share admission after successful server admission via `flatMap`. Invalid server plus invalid share yields one `InvalidServer`, with no share evaluation and no input text in the failure (R11). A valid server with invalid share yields only `InvalidShareName` with its nested name fault. |
| `src/domain/path.ts`, a freely supplied array of root words and independent target and anchor permitted `makePath` of an absolute Windows path with no root, or a relative path with a drive root. `rootIn` accepted any word list. | `Start<T,A>` is opaque and sealed. Its constructor is module-private, and all exported constructors make a legal start. The path derives its target and anchor from the start. `rootIn` accepts only an admitted absolute start. The internal type guard tests the mismatch, and the runtime tests observe root words directly (R3). `RootedConstructors` is restricted to POSIX and URL, the two single-root targets. |
| `src/domain/result.ts`, `filterOrFail` called a nullary callback, and its original and new errors had to share one type. | The data-last predicate form calls the callback with the refused value, preserves existing failures and accepted successes, and returns the union of independent error types (R4). Effect callbacks and their call counts are tested. |
| `src/format/posix-parse.ts` and `win32-parse.ts` defaulted missing regex captures to empty strings. | POSIX uses the explicit separator prefix. The drive locator reads the letter and required separator. The share locator converts native capture absence via `fromNullishOr` and refuses a missing capture as `InvalidRoot`. No fabricated default root or name is possible (P03). The valid regex capture grammar already ensured these captures, so there is no public accepted-text change from this correction. |
| `src/domain/segment-rules.ts` and the new target names modules used the draft's target/rule records, differing from the P03 corrected admission boundary. The draft also regressed the P03 bundle guards. | The P03 passed-in forbidden pattern and target-specific admission function remain. Windows supplies its extra faults to the same common rules in order. The reader and constructors call that same name admission. POSIX and URL retain their distinctive patterns and pure namespace initialization (P03, R9). |
| `src/format/parse.ts` and `render.ts` received generic root words and constructed a path from the caller's anchor and an independently located root. | The common reader now receives an admitted start, checks its anchor with a refinement, checks endpoint, then admits names. The common renderer joins sealed root words, names and directory end. The P03 POSIX behavior and POSIX assertions are preserved. The shared spelling and empty identities are named. |
| `src/features/from-win32.ts` constructed its own empty root word array next to the relative anchor. | Conversion now constructs the sealed relative POSIX start. The subset proof and name-preserving behavior are the same. |
| Draft tests changed the POSIX and URL admitted-name property alphabet from standalone space to space-prefixed text, added only one drive and share to many laws, compared roots by joining with an arbitrary delimiter, and omitted one direction of some cross-target errors and prior bundle guards. | P03 inputs, original assertions and both prior target directions survive. Windows gets its own legal generator, independent root fields, seven roots for the laws, both call forms, all six cross-target directions, and the existing bundle markers plus Windows-specific markers. The independent short grammar returns precise failures. Device tests enumerate every case mixture. |

The draft's respelling order, empty-input behavior, reserved device list,
trailing-run start index, UTF-16 precedence, case preservation, canonical
drive spelling, relative conversion and lexical rejection of traversal
otherwise agree with the rulings. These were ported or retained in the
shared implementation and checked with the guards below.

The P03 root causes matter here. A shared indexed table retained rules of
unrelated targets despite the earlier bundle tests passing. The guards now
look for each target's distinctive rule text and uncalled root readers.
The draft's root representation could encode a contradictory path because
the compile fixtures checked only callers of the facade. An internal
compile fixture now checks the construction boundary as well. The
Unicode share failure was missed because the draft's test set contained
only ASCII channel variants. The leading slash failure was missed because
the draft's refusal table even expected the wrong anchor for a slash
share. The guards now include independent character and root grammars.
Callback shape and error-channel union were missing from the draft helper
comparison, which now checks both.

## Promise-by-promise audit

Paths in the guard column are relative to `test/facade/` unless prefixed
`gates/`, which means `tools/gates/`. Inputs are fixed regressions or
enumerated/generated by the indicated tests. Mutation IDs refer to exact
replacements in the next section. See Evidence and status for mutation
outcomes and Pending mutation verification for outstanding replacements.

| Promise, in task order | Inputs and independent observation | Guard | Mutants |
| --- | --- | --- | --- |
| 1. Hand-written renderings | Empty `.\`, relative file and directory, C and Z alone, server/docs alone, both ends under drive and share, spaces and case. | `win32-text.test.ts`, “render writes each kind of Windows path”; `win32-total.test.ts`, every drive letter | M01 |
| 2. Both round trips through root and names | Seven different root spellings, repeated names, both endpoints, independently authored accepted texts. Observed `rootOf`, anchor, endpoint, target and ordered texts separately. | `win32-roundtrip.test.ts`, “root spellings are distinct and survive composition and reading”; `win32-grammar.test.ts` | M02, M14 |
| 3. Distinct renderings | Drives C/Z, server/Server/backup, docs/Docs/data, relative a/A, file and directory endpoints. Pairwise expected equality from the independently listed values. | `win32-roundtrip.test.ts`, same test | M03, M13 |
| 4. Strict grammar and exact failure precedence | Every word through four pieces of an eight-piece alphabet with five root prefixes, plus adversarial roots and names. Independent splitting and validation in `strict`; invalid-root before anchor before endpoint before name. Explicit `C:`, `c:\`, `/docs`, `//server/docs`, device roots, empty, bad root plus wrong anchor/end, surrogate plus forbidden and trailing plus reserved. | `win32-grammar.test.ts`, “both Windows readers agree with independent grammar and precedence”; `win32-rulings.test.ts`; `win32-text.test.ts` | M04a–d |
| 5. Lenient grammar and exact refusals | Same enumerated texts using independent character-based spelling in `lenientText`. Repeated separators, drive aliases, missing directory ends, `C:`, `.\C:\`, `.\\server\docs`, `a\..\b`, second leading dot and empty text. Refusal positions count collapsed separators. | `win32-grammar.test.ts`; `win32-rulings.test.ts`, “lenient reading cannot create a root from a leading dot”; `win32-text.test.ts` | M05a–e |
| 6. Canonical lenient results | For every accepted enumerated lenient input compare direct parts with the independently respelled strict reading, then read the rendered spelling. | `win32-grammar.test.ts` | M06 |
| 7. Node normalization | Every word through five pieces of `a`, dot, both separators and small-drive token, with no root, drive and shares. On accepted inputs capitalize Node's drive letter and add a directory separator if missing. Node resolves parent names, so this test does not guard their refusal. The separate grammar guard does. | `gates/win32-oracle.test.ts`, “what win32.parseLenient accepts, Node spells the same way” | M07 |
| 8. Segment preservation and fault index | Every UTF-16 unit alone, before and after a letter, every short string through four pieces including surrogates and separators, every forbidden character after a paired emoji, Unicode spelling and common fault precedence. Oracle uses numeric code points, direct character checks and an independent device list. | `win32-admission.test.ts`, “Windows segment agrees with independent UTF-16 admission”; `win32-rulings.test.ts` | M08a–c |
| 9. Devices in every case and spelling | Independent list of all 30 devices, all ASCII case mixtures, alone, extensions, spaces before first dot, multiple extensions, legal prefix/suffix neighbors, COM0/COM10/CONIFER. | `win32-admission.test.ts`, “every device spelling is refused in every mixture of case” and admission oracle | M09a–d |
| 10. Trailing dot/space start | `a. . `, `😀. . `, long alternating dot-space runs, names with internal dot or space. Start index counts UTF-16 units. | `win32-admission.test.ts`; `win32-rulings.test.ts`; `gates/win32-cost.test.ts` runs workload | M10 |
| 11. Share grammar and spelling | Up to three server alphabet pieces with punctuation, digits, case, accented letters and spaces. Crossed with valid/invalid names, channel case mixtures and suffixes, `mailſlot`, dual faults. Observed root words and explicit rendered UNC text. | `win32-admission.test.ts`, “share agrees with an independent server and name grammar” and ASCII channel case test; `win32-rulings.test.ts` | M11a–d |
| 12. directoryFrom first fault, holes and array ownership | Original P03 suite for Windows, including 200,000 slots, final fault, empty and sparse input; independent first trailing fault at position 3 before device fault at 5, holes at 0/2/4. | `directory-from.test.ts`; `win32-admission.test.ts`, “directoryFrom reports the first independent fault across holes” | M12a–c |
| 13. Equality across roots | Independent words for seven distinct roots and same/different root pairs, identical names and same drive twice. Relative and absolute, endpoint, order, case and Unicode differences. | `equality.test.ts`, “Windows equality compares each root field and case”; `win32-roundtrip.test.ts`; `win32-text.test.ts` | M13a–b |
| 14. Append preserves roots and joins texts | Empty relative base and child, name base, all listed drive/share roots with file and directory children. Compare joined text and direct root words. | `win32-roundtrip.test.ts`, “rendering append joins the texts, with an empty word as identity”; `append.test.ts` concatenation and outer parts | M14a–b |
| 15. All P03 laws on Windows | Both styles, deterministic and fast-check words including repeats, non-ASCII and leading spaces, from seven roots. Independent construction of prefixes and remainders. Monoid, absolute action and category for all roots. Wrong swapped and first-nonempty controls exercise guard assertions. | `append.test.ts`; `append-laws.ts`; `instances.test.ts`; `constructors.test.ts` | M14, M15a–b |
| 16. Windows names subset of POSIX | Entire UTF-16 unit range alone and beside a letter on each side; all short combinations from two special-character alphabets. | `from-win32.test.ts`, “every valid Windows name is a valid POSIX name” | M16 |
| 17. Conversion and homomorphism | Empty, repeated words in original order, paired Unicode forms, punctuation, file and directory, all pairs of fixture words and both ends. Direct POSIX parts and rendering. | `from-win32.test.ts`, two conversion tests | M17a–b |
| 18. Agreement with Effect | Successful positive, refused zero and an existing numeric failure. Compare values, callback traces and separate numeric/string error channels. Existing P03 helper tests still run. | `filter-or-fail.test.ts`; `gates/win32-types.test.ts` exact union | M18a–c |
| 19. Totality | Every capital drive, dense and sparse 200,000-slot arrays, long append and comparison, 200,000-name strict/lenient reading, converted files and roots, final faulty name, long name and server/share through 4 Mi UTF-16 units per field. Long calls checked by `doesNotThrow` or child exit status, and long values compared using lengths and boolean checks. | `win32-total.test.ts`; `directory-from.test.ts`; `equality.test.ts`; `win32-text.test.ts`; cost fixtures | M19 |
| 20. Linear growth | Fresh child processes at doubling name counts and UTF-16 sizes. Strict/lenient names with final fault, holes, append, equals, conversion, large valid and invalid shares (including a final server fault), both readers over long roots and alternating dot/space runs, lenient slash runs and strict backslash runs (first empty name). Append, equality and conversion also exercise long admitted names and share roots. Smaller doubling workloads isolate an expensive scan or copy before timeout. | `gates/win32-cost.test.ts` and its fixtures; observations below | M20a–e, M13a, M17b |
| 21. Exact public and internal types | All three targets and six directed unequal pairs, all append forms and equality, wrong anchor/end and raw strings, drive letters, absent Windows root, both readers/anchors/endpoints, exact conversion, fault channels, facade signatures, invalid internal roots and exact diagnostic lines. | `gates/path-types.test.ts`; `gates/facade-types.test.ts`; `gates/win32-types.test.ts`; `opacity.test.ts` | M21a–d |
| 22. Bundle isolation | Single namespace and member bundles, general functions, all-facade bundle. Check distinct POSIX pattern, URL pattern, Windows device/terminal/channel fault markers, reader tags, repeated-separator pattern, root constructor/locator markers, path symbols, endpoints, instances and quoted native spelling literals. Every excluded marker must have a positive control, including instance markers in a separate bundle. | `gates/tree-shaking.test.ts` | M22a–j |

## Proposed mutants

Run each replacement independently, in a copy, using the indicated test
file. For a selected cost test, use its test name so the small doubling
guard runs within the coordinator's limits. The mutants intentionally
violate the implementation rules and must never be kept in production.
Some runtime mutants would fail TypeScript compilation as well. The
specified runtime guard exercises the mutated value through Node's type
stripping. For compile-time promises, run the compiler-fixture test itself.

### M01–M07

| ID | File | Exact text to replace | Replacement | Guard file |
| --- | --- | --- | --- | --- |
| M01 | `src/format/render.ts` | `const end = endpointOf(path) === "dir" ? afterDirectory : emptyNames` | `const end = emptyNames` | `win32-text.test.ts` |
| M02 | `src/format/win32-parse.ts` | `start: driveStart(letter), rest: text.slice(driveRootLength)` | `start: driveStart("C"), rest: text.slice(driveRootLength)` | `win32-roundtrip.test.ts` |
| M03 | `src/format/render.ts` | `...rootOf(path), ...names, ...end` | `...rootOf(path).map(() => "C:"), ...names, ...end` | `win32-roundtrip.test.ts` |
| M04a | `src/format/win32-parse.ts` | `&& text.charAt(driveRootLength - 1) === spelling.separator` | `\|\| text.charAt(driveRootLength - 1) === spelling.separator` | `win32-rulings.test.ts` |
| M04b | `src/domain/start.ts` | `const driveLetter = /^[A-Z]$/u` | `const driveLetter = /^[A-Za-z]$/u` | `win32-rulings.test.ts` |
| M04c (restated) | `src/format/win32-parse.ts` | `text.startsWith(alternateSeparator)` | `false` | `win32-rulings.test.ts` |
| M04d | `src/format/parse.ts` | Three lines in block A below | Three replacement lines in block A below | `win32-grammar.test.ts` |
| M05a (restated) | `src/format/win32-lenient.ts` | Exact line in block B1 below | Replacement line in block B1 | `win32-text.test.ts` |
| M05b (restated) | same | Exact line in block B2 below | Replacement line in block B2 | `win32-rulings.test.ts` |
| M05c | same | `text.replace(repeatedSeparators, spelling.separator)` | `text.startsWith(".\\\\") ? text.slice(1) : text.replace(repeatedSeparators, spelling.separator)` | `win32-rulings.test.ts` |
| M05d | same | `respell(text)` inside the `parseLenient` function | `respell(text).replace(/a\\\.\.\\/gu, "")` | `win32-grammar.test.ts` |
| M05e | same | `parse(anchor, endpoint, close(endpoint)(respell(text)))` | `parse(anchor, endpoint, text)` | `win32-text.test.ts` |
| M06 | `src/format/parse.ts` | `return text === emptyDirectory ? emptyNames : inShape` | `return text === emptyDirectory ? emptyNames : inShape.slice(1)` | `win32-grammar.test.ts` |
| M07 | `src/format/win32-lenient.ts` | `close(endpoint)(respell(text))` | `close(endpoint)(respell(text).replace(/a\\/u, ""))` | `gates/win32-oracle.test.ts` |

Block A (M04d), existing:

```ts
    const started = flatMap(checkAnchor)(grammar.locate(text))
    const ended = checkEndpoint(started)
    return flatMap(names)(ended)
```

Replacement:

```ts
    const ended = checkEndpoint(grammar.locate(text))
    const started = flatMap(checkAnchor)(ended)
    return flatMap(names)(started)
```

Block B1 (M05a), exact existing line:

```ts
  String.raw`(?<=[^\\])(?<!^${drivePrefix})$`, "u",
```

Replacement:

```ts
  String.raw`(?<=[^\\])$`, "u",
```

Block B2 (M05b), exact existing line:

```ts
  String.raw`^\.\\(?=[^])(?!${drivePrefix})`, "u",
```

Replacement:

```ts
  String.raw`^\.\\(?=[^])`, "u",
```

### M08–M12

| ID | File | Exact text to replace | Replacement | Guard file |
| --- | --- | --- | --- | --- |
| M08a | `src/domain/win32-names.ts` | Character class and control negative lookahead as in block C | One of the exact independent variants in block C | `win32-admission.test.ts` |
| M08b | `src/domain/segment-rules.ts` | `const indexOf = ({ index }: RegExpExecArray): number => index` | `const indexOf = ({ index }: RegExpExecArray): number => index + 1` | `win32-admission.test.ts` |
| M08c | `src/domain/segment.ts` | `const name = () => seal(target, text)` | `const name = () => seal(target, text.normalize())` | `win32-admission.test.ts` |
| M09a | `src/domain/win32-names.ts` | `[1-9¹²³]` | `[1-9²³]` | `win32-admission.test.ts`, device spelling test |
| M09b | same | ` *(?:\.\|$)` | `(?:\.\|$)` | same |
| M09c | same | `(?:\.\|$)` | `$` | same |
| M09d | same | `[1-9¹²³]` | `[1-9¹²³][0-9]*` | `win32-admission.test.ts`, UTF-16 admission test |
| M10 | same | `const trailing = /(?<![ .])[ .]+$/u` | `const trailing = /[ .]$/u` | `win32-rulings.test.ts` |
| M11a | `src/domain/start.ts` | `const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u` | `const serverName = /^[A-Za-z0-9.?][A-Za-z0-9._-]*$/u` | `win32-admission.test.ts` |
| M11b | same | Exact channel line in block D | M11b replacement in block D | `win32-rulings.test.ts` |
| M11c | same | Exact channel line in block D | M11c replacement in block D | `win32-rulings.test.ts` |
| M11d | same | `return flatMap(admitName)(admitServer(server))` | `return flatMap(() => flatMap(admitName)(admitServer(server)))(admitShare(name))` | `win32-rulings.test.ts` |
| M12a | `src/domain/result.ts` | `Options.firstSomeOf(results.map(getFailure))` | `Options.firstSomeOf(results.map(getFailure).toReversed())` | `directory-from.test.ts` |
| M12b | `src/domain/segments.ts` | `all(withoutHoles(texts.map(admitEach)))` | `all(withoutHoles(texts).map(admitEach))` | `win32-admission.test.ts`, first fault across holes |
| M12c | same | `return all(withoutHoles(texts.map(admitEach)))` | `return all(withoutHoles(Object.freeze(texts).map(admitEach)))` | `directory-from.test.ts` |

Block C (M08a), exact original pattern:

```ts
const refusedCharacter = /[<>:"/\\|?*]|(?!\u007f)(?=\p{ASCII})\p{Cc}/u
```

Each of the following nine classes is a separate replacement for the exact
class `[<>:"/\\|?*]`, keeping the rest of the line:

```text
[>:"/\\|?*]
[<:"/\\|?*]
[<>"/\\|?*]
[<>:/\\|?*]
[<>:"\\|?*]
[<>:"/|?*]
[<>:"/\\?*]
[<>:"/\\|*]
[<>:"/\\|?]
```

For each ASCII control character, independently replace the exact
`(?!\u007f)` with the line corresponding to its omitted unit:

```text
(?![\u007f\u0000])  (?![\u007f\u0001])  (?![\u007f\u0002])  (?![\u007f\u0003])
(?![\u007f\u0004])  (?![\u007f\u0005])  (?![\u007f\u0006])  (?![\u007f\u0007])
(?![\u007f\u0008])  (?![\u007f\u0009])  (?![\u007f\u000a])  (?![\u007f\u000b])
(?![\u007f\u000c])  (?![\u007f\u000d])  (?![\u007f\u000e])  (?![\u007f\u000f])
(?![\u007f\u0010])  (?![\u007f\u0011])  (?![\u007f\u0012])  (?![\u007f\u0013])
(?![\u007f\u0014])  (?![\u007f\u0015])  (?![\u007f\u0016])  (?![\u007f\u0017])
(?![\u007f\u0018])  (?![\u007f\u0019])  (?![\u007f\u001a])  (?![\u007f\u001b])
(?![\u007f\u001c])  (?![\u007f\u001d])  (?![\u007f\u001e])  (?![\u007f\u001f])
```

Block D (M11b/c), exact existing channel line:

```ts
const channel = /^(?:[pP][iI][pP][eE]|[mM][aA][iI][lL][sS][lL][oO][tT])$/u
```

Replacement for M11b:

```ts
const channel = /^(?:[pP][iI][pP][eE]|[mM][aA][iI][lL][sS][lL][oO][tT])/u
```

Replacement for M11c:

```ts
const channel = /^(?:pipe|mailslot)$/iu
```

### M13–M22

| ID | File | Exact text to replace | Replacement | Guard file |
| --- | --- | --- | --- | --- |
| M13a | `src/domain/path.ts` | `sameTexts(rootOf(left), rootOf(right)) &&` | `true &&` | `equality.test.ts`, Windows equality compares each root field and case |
| M13b | same | `sameTexts(rootOf(left), rootOf(right))` | `sameTexts(rootOf(left).map(word => word.toLowerCase()), rootOf(right).map(word => word.toLowerCase()))` | same |
| M14a | same | `start: startOf(base),` in `compose` | `start: startOf(child),` | `win32-roundtrip.test.ts` |
| M14b | same | `import { startAnchor, startTarget, startWords } from "./start.ts"` and `start: startOf(base),` in `compose` | `import { driveStart, startAnchor, startTarget, startWords } from "./start.ts"` and `start: driveStart("C"),` | `win32-roundtrip.test.ts` |
| M15a | same | `segments: segmentsOf(base).concat(segmentsOf(child)),` | `segments: segmentsOf(child).concat(segmentsOf(base)),` | `append.test.ts`, Windows concatenation and outer parts |
| M15b | same | same | `segments: segmentsOf(base).length === 0 ? segmentsOf(child) : segmentsOf(base),` | `append.test.ts`, Windows concatenation and outer parts |
| M16 | `src/domain/segment-rules.ts` | `export const posixRefusedCharacter = /[/\0]/u` | `export const posixRefusedCharacter = /[/\0a]/u` | `from-win32.test.ts`, Windows name subset |
| M17a | `src/features/from-win32.ts` | `segmentsOf(path).map(toPosix)` | `segmentsOf(path).toReversed().map(toPosix)` | `from-win32.test.ts` |
| M17b | same | `import { toPosix } from "../domain/segment.ts"` and `segmentsOf(path).map(toPosix)` | `import { textOf, toPosix } from "../domain/segment.ts"` and `segmentsOf(path).filter((name, index, names) => names.findIndex(other => textOf(other) === textOf(name)) === index).map(toPosix)` | `from-win32.test.ts`, repeated names |
| M18a | `src/domain/result.ts` | `fail(orFailWith(value.success))` | `fail(orFailWith())` | `filter-or-fail.test.ts` |
| M18b | same | `case "Failure": return result` in `filterOrFail` | `case "Failure": return fail(orFailWith(result.failure))` | same |
| M18c | same | `<F>(result: Result<A, F>): Result<A, E \| F> => {` in `filterOrFail` (literal vertical bar) | `(result: Result<A, E>): Result<A, E> => {` | `gates/win32-types.test.ts` |
| M19 | `src/domain/path.ts` | `Object.freeze(withoutHoles(parts.segments))` | `Object.freeze(Array.of(...withoutHoles(parts.segments)))` | `win32-total.test.ts`, 200,000-name arrays |
| M20a | `src/domain/win32-names.ts` | `const trailing = /(?<![ .])[ .]+$/u` | `const trailing = /[ .]+$/u` | `gates/win32-cost.test.ts`, “Windows scan growth is bounded on short large-run samples” |
| M20b | `src/domain/holes.ts` | `items.filter(isPresent)` | `items.reduce<ReadonlyArray<Item>>((names, item) => [...names, item], [])` | `gates/win32-cost.test.ts`, “Windows list growth is bounded on short many-name samples” |
| M20c | `src/format/parse.ts` | `const words = rest.split(separator)` | `const words = rest.split(separator).filter(word => word.length !== 0)` | `gates/win32-cost.test.ts`, “Windows strictSeparators costs grow with UTF-16 units” |
| M20d | `src/domain/start.ts` | `const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u` | `const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*/u` | `gates/win32-cost.test.ts`, “Windows shares costs grow with UTF-16 units” |
| M20e | `src/format/win32-lenient.ts` | `text.replaceAll(alternateSeparator, spelling.separator)` | `text.replaceAll(alternateSeparator, spelling.separator).replace(/[ .]+$/u, "")` | `gates/win32-cost.test.ts`, “Windows runs costs grow with UTF-16 units” |
| M21a | `src/domain/start.ts` | Entire `DriveLetter` type (block E) | `export type DriveLetter = string` | `gates/path-types.test.ts` |
| M21b | `src/domain/invalid-segment.ts` | `(T extends "win32" ? WindowsFault : never)` | `WindowsFault` | `gates/win32-types.test.ts` |
| M21c | `src/domain/start.ts` | `T extends Exclude<Target, "win32">` in `singleRoot` | `T extends Target` | `gates/win32-types.test.ts`, internal roots |
| M21d | `src/domain/path.ts` | Equality signature in block G | Replacement signature in block G | `gates/path-types.test.ts` |
| M22a | `src/domain/segment-rules.ts` | `const rules = [...rulesOf(refusedCharacter), ...extraRules]` | `const rules = [...rulesOf(refusedCharacter), ...extraRules, refuseMatch<never>(urlRefusedCharacter, forbiddenCharacter)]` | `gates/tree-shaking.test.ts`, posix.segment bundle |
| M22b | same | same | `const rules = [...rulesOf(refusedCharacter), ...extraRules, refuseMatch<never>(posixRefusedCharacter, forbiddenCharacter)]` | `gates/tree-shaking.test.ts`, url.segment bundle |
| M22c | `src/domain/posix.ts` | `import { singleRoot } from "./start.ts"` and `/* @__PURE__ */ admit("posix", posixRefusedCharacter)` | `import { singleRoot, shareStart } from "./start.ts"` and `(text: string) => { shareStart(text, text); return admit("posix", posixRefusedCharacter)(text) }` | `gates/tree-shaking.test.ts`, posix.segment bundle |
| M22d | `src/domain/segment-rules.ts` | `const rules = [...rulesOf(refusedCharacter), ...extraRules]` | Three lines in block F below | `gates/tree-shaking.test.ts`, posix.segment and url.segment bundles |
| M22e | `src/format/render.ts` | Two lines in block H below | Replacement in block H | `gates/tree-shaking.test.ts`, posix.render and win32.render bundles |
| M22f | `src/format/parse.ts` | Two lines in block I below | Replacement in block I | `gates/tree-shaking.test.ts`, posix.parse and win32.parse bundles |
| M22g | `src/format/render.ts` | Return line in block J below | Replacement in block J | `gates/tree-shaking.test.ts`, posix.render and win32.render bundles |
| M22h | `src/format/posix-parse.ts` | Import and parse declaration in block K below | Replacement in block K | `gates/tree-shaking.test.ts`, posix.parse bundle |
| M22i | `tools/gates/tree-shaking.test.ts` | `drops: [...withoutText, ...endpoints, ...paths]` | `drops: [...withoutText, ...endpoints, ...paths, "uncontrolled-marker"]` | `gates/tree-shaking.test.ts`, “every excluded bundle marker has a positive control” |
| M22j | `tools/gates/tree-shaking.test.ts` | `+ "console.log(optionMonad, firstSome(), resultMonad)"` | `+ "console.log(optionMonad, resultMonad)"` | `gates/tree-shaking.test.ts`, “an instance bundle holds the internal markers” |

Block E (M21a), exact existing type:

```ts
export type DriveLetter =
  | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M"
  | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"
```

Block F (M22d), replacement:

```ts
    const patterns = [posixRefusedCharacter, urlRefusedCharacter, refusedCharacter]
    const chosen = patterns.find(pattern => pattern === refusedCharacter) ?? refusedCharacter
    const rules = [...rulesOf(chosen), ...extraRules]
```

This restores a common lookup that retains both target patterns while still
choosing the exact original pattern.

Block G (M21d), exact existing signature:

```ts
export const equals = <T extends Target>(
  left: AnyPath<T>,
  right: AnyPath<NoInfer<T>>,
): boolean =>
```

Replacement:

```ts
export const equals = <T extends Target, U extends Target>(
  left: AnyPath<T>,
  right: AnyPath<U>,
): boolean =>
```

Block H (M22e), exact existing lines in `renderWith`:

```ts
  <T extends NativeTarget>({ separator, emptyDirectory }: Spelling) =>
  (path: AnyPath<T>): string => {
```

Replacement:

```ts
  <T extends NativeTarget>(spelling: Spelling) =>
  (path: AnyPath<T>): string => {
    const spellings = {
      "/": { separator: "/", emptyDirectory: "./" },
      "\\": { separator: "\\", emptyDirectory: ".\\" },
    }
    const { separator, emptyDirectory } =
      spelling.separator === "/" ? spellings["/"] : spellings["\\"]
```

Block I (M22f), exact existing lines in `textsIn`:

```ts
  { separator, emptyDirectory }: Spelling, text: string, rest: string,
): ReadonlyArray<string> => {
```

Replacement:

```ts
  spelling: Spelling, text: string, rest: string,
): ReadonlyArray<string> => {
  const spellings = {
    "/": { separator: "/", emptyDirectory: "./" },
    "\\": { separator: "\\", emptyDirectory: ".\\" },
  }
  const { separator, emptyDirectory } =
    spelling.separator === "/" ? spellings["/"] : spellings["\\"]
```

Block J (M22g), exact existing line in `renderWith`:

```ts
    return text === emptyText ? emptyDirectory : text
```

Replacement:

```ts
    const emptyDirectories = ["./", ".\\"]
    const sameDirectory = (word: string) => word === emptyDirectory
    const chosen = emptyDirectories.find(sameDirectory) ?? emptyDirectory
    return text === emptyText ? chosen : text
```

M22e and M22f preserve the native spelling of each result but retain both
spelling records in each bundle. M22g retains only the foreign empty
directory literal. For each mutant, the named bundle guard should fail
the "holds nothing else" assertion with the foreign spelling in the
actual marker list. The unchanged tree's positive controls verify that
Bun emits the quoted separator and empty-directory literals for each
native reader and renderer.

Block K (M22h), exact existing import and parse declaration (two sites):

```ts
import { spelling } from "./posix-syntax.ts"
```

```ts
export const parse: Reader<Posix> = (anchor, endpoint, text) =>
  parseWith<Posix>({ spelling, segment, locate })(anchor, endpoint, text)
```

Replace those sites with:

```ts
import { spelling } from "./posix-syntax.ts"
import { parse as parseWindows } from "./win32-parse.ts"
```

```ts
export const parse: Reader<Posix> = (anchor, endpoint, text) => {
  const windows = parseWindows(anchor, endpoint, text)
  if ("success" in windows && text.startsWith("\\")) return fail(invalidRoot())
  return parseWith<Posix>({ spelling, segment, locate })(anchor, endpoint, text)
}
```

M22h retains the Windows root locator and its admission policy in POSIX
reading. M22i adds an exclusion with no positive control. M22j removes
the monoid from the instance control entry, so `initialValue` should be
missing from the actual bundle. The latter two target the guard itself.

M20a and M20b deliberately use the smaller doubling samples. A mutated
process that times out or exceeds memory is still a finding under R2,
even if the harness reports its exit-status assertion. M22a and M22b
insert the other target's rule in the common lookup so they must leave a
foreign marker in a single-member bundle. M22c calls foreign validation
from POSIX admission, exercising the Windows-only root and device markers.
M20c removes the empty names that the strict separator workload must
refuse. M20d accepts a server with a final forbidden character. M20e
silently repairs the invalid final dot/space run in lenient reading.

## Complexity and algebra

Root construction is sealed and the root's word count is bounded by four.
Validating a server and share takes a number of operations linear in their
UTF-16 units. The common faults scan a text a constant number of times.
The negative lookbehind on the final dot-space pattern visits only the
start of a contiguous run. The device-name regex has bounded prefix
alternatives, with a single following space run. The share root expression
uses separator-excluding word runs, so backtracking cannot repartition
one word into another. The lenient spelling passes are each linear, and
the separator-run lookbehind ensures a leading run is preserved.

The common reader validates the start once, then the requested shape,
splits the remainder once, admits each name and constructs the immutable
word. It neither spreads the word as call arguments nor recursively
processes it. The array operations visit a bounded number of times per
slot. Holes are skipped while their original index is retained. Rendering
joins the root and name words and final separator in one array join.
Composition concatenates the two words and preserves the base start.
Equality checks fixed root word count, exact root text and exact name
sequence; conversion maps each admitted Windows name to a POSIX name once.
Traversal, arbitrary root inference, OS lookups, case normalization and
Unicode normalization are excluded by the admitted grammar.

Because the starts are immutable and composition keeps the left start,
the P03 free-monoid and right-action proofs apply to each drive and share.
Strict reading strips the unique emitted root and final directory
separator, leaving names that cannot contain the separator. The empty
relative directory is its own spelling; a root alone is distinguished by
its admitted root prefix. Thus reading a rendering returns the same start,
endpoint and word. Rendering that strict reading is the original text.
Applying the reader to an equality of renderings proves injectivity.
Accepted lenient input is first respelled to an accepted canonical text,
so the same argument applies to rereading its rendering. Windows names
refuse every name POSIX refuses, by common faults and the larger Windows
forbidden-character set. Mapping names to POSIX therefore preserves
concatenation, its empty word and both endpoints. The conversion's types
exclude absolute sources.

### Measurements

The implementation's last unchanged-code run of `bun run check` reported these CPU
microseconds and maximum RSS in KiB. Each row uses three fresh children.
The main cost guards use the P03 allowance for fixed work, garbage
collection and allocator costs. Both smaller samples use the same limits.

| Workload | Sizes | CPU, small / medium / large | RSS, small / medium / large |
| --- | --- | --- | --- |
| Windows strict | 25,000 / 50,000 / 100,000 names | 167390 / 210677 / 322625 | 148016 / 153456 / 206624 |
| Windows lenient | same | 108094 / 254085 / 321491 | 144928 / 192976 / 219952 |
| Sparse slots | same | 906 / 2512 / 5684 | 98592 / 95248 / 95552 |
| Append | same | 120244 / 189979 / 259464 | 137968 / 181552 / 227984 |
| Equality | same | 129197 / 203881 / 303543 | 150464 / 205216 / 234768 |
| Conversion | same | 85594 / 160205 / 191332 | 121856 / 138768 / 166464 |
| Shares and their readers | 1,048,576 / 2,097,152 / 4,194,304 units per field | 41030 / 69202 / 111673 | 111136 / 123408 / 144448 |
| Dot, space, separator runs | 1,048,576 / 2,097,152 / 4,194,304 repetitions | 146773 / 258280 / 511506 | 158496 / 205904 / 358400 |
| Smaller scan sample | 8,000 / 16,000 / 32,000 repetitions | 284 / 923 / 1522 | 94432 / 92320 / 95488 |
| Smaller copy sample | 6,000 / 12,000 / 24,000 names | 1597 / 894 / 1175 | 94480 / 95312 / 93264 |
| Existing P03 names | 25,000 / 50,000 / 100,000 names | 160811 / 263023 / 455446 | 157536 / 210896 / 235680 |
| Existing P03 units | 1,048,576 / 2,097,152 / 4,194,304 units | 32110 / 49352 / 105158 | 109360 / 118192 / 131424 |

All of the growth assertions passed. The absolute CPU values, especially for
holes and the smaller samples, vary with fixed startup and collection
work. The finite samples supplement the linear source argument.

## Handoff

### Files changed

| File | Reason |
| --- | --- |
| `README.md` | Describe Windows and relative conversion while preserving the one TypeScript example and its output. |
| `docs/architecture.md` | Describe shared native format, sealed starts, namespaces and conversion. |
| `docs/p03-audit.md` | Name the P03b implementer and correction session, and record that the correction command list was not kept. |
| `docs/p04-audit.md` | This audit, mutation instructions and handoff. |
| `src/domain/constructors.ts` | Target-specific error results, single-root constructor interface, sealed starts in constructors. |
| `src/domain/invalid-path.ts` | Target-specific invalid name context. |
| `src/domain/invalid-segment.ts` | Common and Windows-only fault types and constructors. |
| `src/domain/invalid-text.ts` | Target-specific reason and index constructor. |
| `src/domain/path.ts` | Sealed start storage, root-aware equality and composition, internal root observer, private symbol after types. |
| `src/domain/posix.ts` | Single admitted root, same P03 constructor and pattern injection. |
| `src/domain/result.ts` | Predicate form of Effect's data-last `filterOrFail`. |
| `src/domain/segment-rules.ts` | Generic target-specific extra rules while retaining the P03 shared common rules and isolated patterns. |
| `src/domain/segment.ts` | Pass rules to admission and implement safe Windows-to-POSIX name conversion. |
| `src/domain/segments.ts` | Target-specific failure context and remove final blank line. |
| `src/domain/start.ts` | Sealed relative, single-root, drive and validated share starts and their inspectors. |
| `src/domain/target.ts` | Add Windows and native target vocabulary. |
| `src/domain/url.ts` | Single admitted root, retaining URL name admission. |
| `src/domain/win32-names.ts` | Windows character, final-run and device rules, using common admission. |
| `src/domain/win32.ts` | Windows path constructors using admitted roots and the shared construction workflow. |
| `src/facade/index.ts` | Export the exact additional types and Windows namespace. |
| `src/facade/posix.ts` | Re-export relative conversion. |
| `src/facade/win32.ts` | Windows namespace re-exports. |
| `src/features/from-win32.ts` | Total relative conversion. |
| `src/format/parse.ts` | Shared native strict reader and exact capture handling. |
| `src/format/posix-parse.ts` | Supply the existing POSIX grammar to the shared reader. |
| `src/format/posix-render.ts` | Supply POSIX spelling to the common renderer. |
| `src/format/posix-syntax.ts` | Preserve POSIX spelling and share format identities. |
| `src/format/render.ts` | Shared renderer and named identities. |
| `src/format/respell.ts` | Final directory separator helper used by Windows. |
| `src/format/win32-lenient.ts` | Ruling 10 spelling changes. |
| `src/format/win32-parse.ts` | Canonical root locator and strict Windows grammar. |
| `src/format/win32-render.ts` | Target-specific renderer attachment. |
| `src/format/win32-syntax.ts` | Windows separator and empty-directory spelling. |
| `test/facade/admission.test.ts` | Adapt the existing failure type, preserving POSIX and URL cases. |
| `test/facade/append-laws.ts` | Observe start words, check same root for stripping and build sealed relative remainders. |
| `test/facade/append.test.ts` | Adapt independent construction, preserve P03 property alphabet, exercise all laws and controls for Windows. |
| `test/facade/constructors.test.ts` | Exercise Windows relative constructors and each root with independent root arguments and legal Windows word inputs. |
| `test/facade/directory-from.test.ts` | Extend all original guards to Windows, including sparse arrays and first faults. |
| `test/facade/equality.test.ts` | Observe roots directly and test root distinctions. |
| `test/facade/filter-or-fail.test.ts` | Compare the new helper values and callbacks with Effect. |
| `test/facade/fixtures.ts` | Add direct root observations, independent short-text generation and Windows roots. The POSIX text fixture retains its original shape. |
| `test/facade/from-win32.test.ts` | Conversion exactness, homomorphism and exhaustive unit subset. |
| `test/facade/instances.test.ts` | Root-aware path instances and all Windows roots in the law suite. |
| `test/facade/opacity.test.ts` | Exact expanded facade and namespace keys and frozen starts/root words. |
| `test/facade/win32-admission.test.ts` | Independent name/share oracle guard, all case mixtures and first failure across holes. |
| `test/facade/win32-grammar.test.ts` | Independent strict/lenient grammar, precise errors and rereading. |
| `test/facade/win32-name-oracle.ts` | Numeric and character-based name and share rules, independent device list. |
| `test/facade/win32-roundtrip.test.ts` | Exact root texts and direct root observations, round trips, distinctness, joined rendering. |
| `test/facade/win32-rulings.test.ts` | First regression tests for draft defects and critical cases. |
| `test/facade/win32-text.test.ts` | Port hand renderings, refusal cases and large-reader test with corrected slash fault. |
| `test/facade/win32-total.test.ts` | All drives and explicit totality through the 200,000-name domain. |
| `tools/gates/facade-types.test.ts` | Exact facade names and Windows constructor/reader/conversion signatures. |
| `tools/gates/path-types.test.ts` | Preserve old misuse cases and add all Windows target pairs and result types. |
| `tools/gates/tree-shaking.test.ts` | Retain prior guards, extend member and namespace coverage and foreign root/reader/rule markers. |
| `tools/gates/win32-cost.fixtures.ts` | Child-process Windows cost workloads. |
| `tools/gates/win32-cost.test.ts` | Doubling CPU/RSS evidence using P03 limits. |
| `tools/gates/win32-oracle.test.ts` | Node differential on accepted lenient texts. |
| `tools/gates/win32-types.test.ts` | Fault and conversion exact types, helper error union and internal root construction checks. |

No files require deletion. No packages were installed and no commit was
made.

### Check commands and outcomes

In order, the only command used to run tests was exactly
`bun run check`. Its complete invocation history is below.

| Run | Exit code | Result and correction |
| --- | --- | --- |
| 1 | 2 | First regression tests failed test-project compilation with TS2305, missing `win32` export. Ported the API. |
| 2 | 2 | Source compilation found generic inference errors in the share admission map and shared reader. Supplied the precise text inspector and instantiated the location's anchor and endpoint types. |
| 3 | 2 | Test compilation found old non-generic error types, obsolete `makePath` inputs, references to `Constructors.root`, and the missing `filterOrFail`, plus Effect's overload inference for its comparison. Updated test inputs to admitted starts, made roots explicit, implemented the helper, and fixed the Effect generic arguments. |
| 4 | 2 | Two Windows law suite calls inferred `Target` and were rejected because names are invariant. Fixed the instantiations to `"win32"`. |
| 5 | 1 | Source/test lint found line widths over 80 in `start.ts`, `facade/index.ts`, `format/parse.ts`, `win32-lenient.ts`, `win32-parse.ts`, and the adapted constructor, directory, equality, conversion, instance, opacity, admission, grammar, name-oracle and round-trip tests. Wrapped the offending expressions and imports. |
| 6 | 1 | Two remaining line-width violations in test titles, Windows share and round-trip tests. Shortened those titles. |
| 7 | 0 | All gates passed, 601 tests. |
| 8 | 1 | Lint of the revised drive locator flagged magic number 2. Used the named drive prefix length minus one. |
| 9 | 0 | All gates passed, 604 tests after internal root, bundle and explicit totality guard additions. |
| 10 | 0 | All gates passed, 611 tests after expanded append, controls and cost guards. |
| 11 | 1 | Lint flagged an 81-character title on the new ASCII channel case test. Shortened the title. |
| 12 | 0 | All gates passed, 612 tests, 0 failures. |
| 13 | 0 | All gates passed, 612 tests after readability inspection extracted named branch transformations and removed inline separator replacements. A final named replacement change was made while this check was running. |
| 14 | 0 | All gates passed on the final source, 612 tests, 0 failures. Measurements above. |

The initial compile failures came from unfinished integration and the
missing new API/helper, rather than a failed assertion on the draft's
behavior. The width and magic-number issues were missed by the initial
manual review against the readability skill. The unchanged lint gate
caught them and every offending line was corrected. A final source/test
line-width scan assisted the subsequent review. No check, config,
tolerance or existing assertion was weakened.

### Inspection commands

The following records the other shell commands. A row containing several
paths after `git show` denotes separate `git show b567c08:<path>` calls
for the listed paths. For compound read commands, the shell exit code
is the final command's exit code.

| Command or invocation group | Exit code |
| --- | --- |
| `pwd; git status --short; cat AGENTS.md docs/architecture.md; rg -n 'Later decisions' docs/research.md; rg --files docs \| rg 'p03\|p04'` | 0 |
| `sed -n '562,$p' docs/research.md; cat docs/plans/*p03*.md; cat .claude/skills/{readable-functional-code/SKILL.md,readable-functional-code/typescript.md,test-first/SKILL.md,exact-and-total/SKILL.md,decision-core-architecture/SKILL.md}` | 0 |
| `git diff --stat 84a0af5 b567c08; rg --files src test/facade tools/gates; cat package.json; cat .claude/skills/readable-functional-code/typescript.md` | 0 |
| `cat .claude/skills/readable-functional-code/SKILL.md; cat .claude/skills/test-first/SKILL.md; cat docs/plans/2026-12-22-p03-session-record.md; cat docs/plans/2026-12-22-p03b-posix-audit-review-task.md` | 0 |
| `cat src/domain/{target,invalid-segment,invalid-path,invalid-text,segment-rules,segment,segments,constructors,path,posix,url,result}.ts src/format/*.ts src/features/*.ts src/facade/*.ts` | 0 |
| `git diff 84a0af5 b567c08 -- src; git diff 84a0af5 b567c08 -- README.md vision.md docs/research.md` | 0 |
| `git show` draft paths `src/domain/win32-names.ts`, `src/domain/win32-roots.ts`, `src/domain/win32.ts`, `src/format/parse.ts`, `src/features/from-win32.ts`, followed by `cat tools/gates/{facade-types,path-types,tree-shaking}.test.ts; cat test/facade/fixtures.ts` | 0 |
| `cat .claude/skills/exact-and-total/SKILL.md` | 0 |
| `git show` draft paths `test/facade/win32-text.test.ts`, `tools/gates/win32-oracle.test.ts`, `test/facade/from-win32.test.ts`, followed by `cat test/facade/{admission,directory-from,constructors,append,append-laws,equality,instances,opacity}.test.ts 2>/dev/null` | 1, the append-laws helper has `.ts` rather than `.test.ts`. It was read in the next inspection. |
| `rg -n 'makePath\|InvalidSegment\|InvalidText\|Constructors\|\\.root' test/facade tools/gates/*test.ts \| head -160; sed -n '340,390p' docs/p03-audit.md; cat tools/gates/core-absence.test.ts; cat src/domain/option.ts` | 0 |
| `rg -n 'export (const\|function) filterOrFail' node_modules/effect/src/Result.ts; cat test/facade/append-laws.ts; cat test/facade/constructors.test.ts; cat test/facade/directory-from.test.ts; cat tools/gates/posix-cost{.test,.fixtures}.ts; cat test/facade/effect-names.test.ts` | 0 |
| `sed -n '1541,1588p' node_modules/effect/src/Result.ts; cat src/domain/tagged.ts; cat tsconfig.json; cat tools/gates/lint-config.js \| head -130; cat README.md` | 0 |
| Separate `cat <path>` and `git show b567c08:<path>` reads of `src/domain/invalid-segment.ts`, `src/domain/invalid-text.ts`, `src/domain/invalid-path.ts`, `src/domain/target.ts` for patch construction | 0 each |
| `cat src/format/posix-parse.ts`, `cat src/format/posix-render.ts`, and `git show` of `src/format/win32-lenient.ts` and `src/format/respell.ts` | 0 each |
| Separate `cat <path>` reads for the seven adapted tests `test/facade/append.test.ts`, `append-laws.ts`, `constructors.test.ts`, `directory-from.test.ts`, `equality.test.ts`, `instances.test.ts`, `opacity.test.ts` (all under `test/facade`) | 0 each |
| `cat test/facade/append.test.ts; cat src/domain/target.ts; git status --short; rg -n 'Constructors\|root' test/facade/constructors.test.ts; cat src/format/win32-lenient.ts; cat src/format/posix-syntax.ts` | 0 |
| Separate `git show` reads of `test/facade/win32-text.test.ts`, `test/facade/from-win32.test.ts`, `tools/gates/win32-oracle.test.ts` for test ports | 0 each |
| `wc -l tools/gates/path-types.test.ts test/facade/win32-text.test.ts; rg -n 'server/docs\|shared\|partsOf' test/facade/win32-text.test.ts; rg -n 'portable\|Portable\|Windows\|Win32\|Root' vision.md docs/research.md \| head -80; cat src/domain/invalid-text.ts; cat src/domain/invalid-path.ts` | 0 |
| `rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}; sed -n '65,82p' src/format/win32-parse.ts; sed -n '325,380p' docs/p03-audit.md` | 0 |
| `rg -n 'const workloads\|internal construction\|P03b implementer\|Native rendering\|type WindowsReader\|root spellings are' tools/gates/win32-cost.fixtures.ts tools/gates/win32-types.test.ts docs/p03-audit.md docs/architecture.md tools/gates/facade-types.test.ts test/facade/win32-roundtrip.test.ts` | 0 |
| `git diff 84a0af5 b567c08` | 0 |
| `cat src/domain/holes.ts src/domain/segment-rules.ts src/domain/path.ts src/domain/result.ts src/format/parse.ts src/format/win32-names.ts 2>/dev/null; rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}; tail -5 src/domain/segments.ts; git diff --check` | 0, the cat included a mistaken Format path for the Domain win32-names file (cat exit 1), and the requested Domain file had already been read in the draft inspection. |
| `rg -n 'bundle\|mutant\|cost' docs/p03-audit.md \| head -70; cat tools/gates/compiler-fixture.ts; rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}` | 1, final search found no over-width lines. |
| `rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}` | 1, no matching lines. |
| `git diff 84a0af5 b567c08 -- test/facade/admission.test.ts test/facade/directory-from.test.ts test/facade/constructors.test.ts test/facade/opacity.test.ts test/facade/instances.test.ts test/facade/append.test.ts test/facade/append-laws.ts test/facade/equality.test.ts test/facade/fixtures.ts test/facade/posix-text.test.ts` | 0 |
| `rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}; git status --short; git diff --stat` | 0 |
| `cat .claude/skills/test-first/SKILL.md .claude/skills/test-first/writing-good-tests.md` | 0 |
| `cat .claude/skills/decision-core-architecture/SKILL.md` | 0 |
| `sed -n '135,225p' .claude/skills/exact-and-total/SKILL.md; tail -45 .claude/skills/readable-functional-code/SKILL.md` | 0 |
| `git diff --check; git status --short; rg -n '^\| (M[0-9]\|[0-9]+\. )' docs/p04-audit.md \| tail -25; rg -n '^.{81,}$' src test/facade tools/gates/{win32*,path-types.test.ts,facade-types.test.ts,tree-shaking.test.ts}` | 1, the final width search found no matches and `git diff --check` succeeded. |

The initial git status emitted Xcode filesystem-event and cache-directory
warnings, and still returned its result. No command was denied. All
edits used `apply_patch`. One multi-file patch did not match a wrapped
architecture paragraph, so it was reapplied with corrected context. The
failed searches above were path mistakes or expected empty matches.
`git diff --check` after the final passing check exited 0.

### Questions and decisions

- Effect's predicate and refinement overloads are both available in
  Effect itself. The core exposes the data-last predicate form used by
  the reader, with the same value/callback behavior and independent
  errors. The reader's anchor refinement uses the already-tested
  `liftPredicate` and `fromOption` helpers. No data-first or unused
  refinement overload was added to the internal `filterOrFail`.
- `RootedConstructors` describes targets with a unique root, so the type
  parameter excludes Windows, which has multiple starts.
- Ruling 10 joins the separator run after the initial dot before dropping
  that dot and one separator. The text `.\\server\docs` can consequently
  be relative, and is `WrongAnchor` when an absolute path is requested.
  It cannot become a share.
- Drive-like prefixes use ASCII letters, the vocabulary of drive letters
  in ruling 3 and the draft. A non-ASCII letter followed by colon is
  refused under the forbidden-character rule for a relative name. An
  ASCII letter followed by colon must satisfy the full drive-root grammar.
- The task assigns mutated test execution to the coordinator. See Pending
  mutation verification for the outstanding replacements.

### Superseded research and vision passages

Ruling 13 keeps those files unchanged. The coordinator should update the
following in the separate documentation scope:

- `vision.md` lines 13–14, portable refinement and conversions. Windows
  admission is the subset and `posix.fromWin32` is the relative-path
  conversion.
- `docs/research.md` line 200, the paragraph beginning “A PortableSegment”,
  the candidate API's portable brand and functions around lines 319–332,
  the reference to shipping PortableSegment at line 522, decision 6 at
  line 554, and the reference to portable names in the acceptance
  workflow at line 596. Replace with ruling 9.
- Research line 188–196, the Windows name/root policy table and its proposed
  conservative reserved-name check. Rulings 2–6, 8 and 11 now specify the
  complete forbidden set, UTF-16 fault precedence, required device checks,
  exact server grammar and ASCII-only whole share channels.
- Research line 208 and the design discussion in lines 70 and 75. Native
  presentation now uses the shared direct delimiter renderer, with the
  platform implementations as test oracles.
- Research line 219–233, native tolerant import and Windows root spellings.
  Rulings 7 and 10 give the exact strict and lenient grammar and ordered
  spelling changes. A leading slash is a strict invalid root regardless
  of requested shape. Drive letters are already uppercase in the strict
  language and only the tolerant reader capitalizes them.
- Research candidate types and errors around lines 267–366 and 455.
  The target is `win32`; the actual APIs are namespaces, target-specific
  errors without raw input text, and a sealed root carried by each path.
  The Later decisions already supersede much of the candidate surface.
  Rulings 1–9, 11, 16 and 18 further specify Windows.

### Not examined

No Windows computer or filesystem API was exercised. The Windows tests
are lexical tests on macOS with Node's explicit `path.win32` oracle. URL
text, filesystem effects, forged values, strings exceeding JavaScript's
capacity and out-of-memory operation are outside this task. Only Bun's
bundler was used. Cost measurements are finite observations of CPU and peak
process RSS, with the linear source argument above. No claim of Windows
filesystem compatibility beyond the specified admission rules is made.
The reviewer must read each changed file whole. See Pending mutation
verification for mutation status. The next review and fresh-export check
remain outstanding.

## Corrections after review mxz9p24t-f862a7 (R14)

### F1 — bundle isolation

The reviewer found that the previous keep/drop lists could detect a
foreign validation policy but missed a foreign spelling. The coordinator
confirmed this by adding a combined spelling table in `render.ts` and
looking up its entries in `renderWith`. All 52 tests of tree-shaking,
Windows text and POSIX text passed with that defect.

Every native renderer and reader now keeps its own quoted separator and
empty-directory strings and drops the foreign spelling markers. Windows
readers necessarily contain `"/"` for Windows alternate-separator policy,
so the distinct POSIX marker in their drop lists is `"./"`. A
renderer has no such need, so Windows rendering drops both POSIX
markers. Namespace bundles receive the corresponding guards. URL has no
reader or renderer in scope, and its namespace and members drop both
native spellings, as do all general functions and native members that
only manipulate admitted values. No original marker was removed.
The three additional proposed mutants are M22e, M22f and M22g.

### F2 — TSDoc

The missing comments passed because the task delegates TSDoc checking to
review and the implementation's manual inspection missed declarations.
The correction restored the original Posix comment and documented each
previously undocumented top-level declaration in the changed source
modules individually:

- `src/domain/start.ts` — `emptyWord`, `noWords`, `singleRootWords`.
- `src/format/posix-parse.ts` — `Posix`, `Location`.
- `src/format/win32-parse.ts` — `serverCapture`, `shareCapture`,
  `restCapture`.
- `src/format/posix-syntax.ts` — removed the unused `emptyNames` re-export
  and retained the documented `emptyText` re-export.

The correction also inspected `posix-lenient.ts`, `win32-lenient.ts`,
`win32-syntax.ts` and the shared `respell.ts`. All their retained
top-level declarations had individual TSDoc. Each newly introduced
declaration has its own comment. In the changed gate test, the existing
undocumented declarations were `facadeModule`, `importing`, `faults`,
`endpoints`, `paths`, `windowsRules`, `shareRules`, `readerFaults`,
`posixRule`, `urlRule`, `urlSpecific`, `allRules`, `rootReaders`,
`windowsRoots`, `rootConstructors`, `unrelated`, `admissionRules`,
`constructors`, `constructorCase` and `members`. All now have comments.

### F3 — shared mechanism and syntax policy

The previous inspection checked the individual readers' behavior but
missed duplicated syntax policy and directory closing. The lint and
behavioral gates do not check whether equivalent patterns are defined
once. Both lenient readers now use the existing `closeDirectory` helper.
POSIX restores the named `reservedRoot`. Windows gives the share prefix
and alternate separator names in `win32-syntax.ts`; the strict root
locator uses those and the canonical separator. The lenient reader
replaces the alternate separator using that same named string.

The ASCII letter-and-colon regex source, `drivePrefix`, lives in
`win32-syntax.ts`. The strict drive locator and the lenient leading-dot,
small-drive and open-end patterns all derive from it. Their compiled
patterns have the same matching behavior as before. The small-drive
pattern now tests the full drive prefix followed by a backslash in a
lookahead and matches only the lowercase letter. All added matching
work is bounded by a fixed number of UTF-16 units, and directory closing
and alternate-separator replacement remain linear. The independent POSIX
and Windows grammar, normalization and growth tests passed after this
refactor. M04c and M05a–b are restated above for the new syntax.

### Correction handoff

| Changed file | Reason |
| --- | --- |
| `tools/gates/tree-shaking.test.ts` | F1 keep/drop spelling guards and controls, plus F2 documentation of declarations. |
| `src/domain/start.ts` | F2 comments on root-word identities. |
| `src/format/posix-parse.ts` | F2 comments on types and F3 named reserved root. |
| `src/format/posix-syntax.ts` | F2 remove unused re-export. |
| `src/format/posix-lenient.ts` | F3 reuse shared directory closing. |
| `src/format/win32-parse.ts` | F2 comments on capture positions and F3 named root syntax and shared drive prefix. |
| `src/format/win32-lenient.ts` | F3 derive drive patterns from shared source and use named alternate separator. |
| `src/format/win32-syntax.ts` | F3 authoritative drive prefix and separator literals. |
| `docs/p04-audit.md` | R13 results, findings, correction and mutation instructions. |

| Check | Exit | Outcome |
| --- | ---: | --- |
| `bun run check` | 1 | Gate test lint caught an 81-character line in the new Windows parse control. Wrapped it. |
| `bun run check` | 0 | 612 tests passed with new spelling controls, before the syntax refactor. |
| `bun run check` | 0 | 612 tests passed after the TSDoc and syntax corrections, including all growth and bundle guards. |

The line-width failure escaped the initial manual width review. The
existing gate caught it and the offending line was wrapped before
continuing. The subsequent full check included the width gate. The final
check also scanned 64 layer files and 320 import edges, 34 gate tests
and fixtures, and 41 source files with zero recursion approvals.

Correction inspection commands are listed below in invocation order. Braced
path groups abbreviate the corresponding lists of files. Compound commands
record the final shell exit code.

| Inspection | Exit |
| --- | ---: |
| `git status --short; git rev-parse HEAD; cat AGENTS.md docs/architecture.md; rg -n 'Later decisions' docs/research.md; rg --files docs \| rg 'p03\|p04'` | 0 |
| `cat .claude/skills/{readable-functional-code/SKILL.md,readable-functional-code/typescript.md,test-first/SKILL.md,exact-and-total/SKILL.md,decision-core-architecture/SKILL.md}` | 0 |
| `sed -n '562,$p' docs/research.md; cat docs/plans/2026-12-22-p03{,-session-record}*.md docs/plans/2026-12-22-p03b-posix-audit-review-task.md` | 0 |
| `cat tools/gates/tree-shaking.test.ts src/format/*.ts src/domain/start.ts; cat docs/p04-audit.md` | 0 |
| `cat src/format/win32-parse.ts src/format/win32-syntax.ts src/domain/start.ts; rg -n 'pending\|M0[45]\|M22\|bundle\|mutant' docs/p04-audit.md; cat .claude/skills/readable-functional-code/typescript.md` | 0 |
| `cat .claude/skills/test-first/SKILL.md .claude/skills/test-first/writing-good-tests.md` | 0 |
| `cat .claude/skills/exact-and-total/SKILL.md` | 0 |
| `cat .claude/skills/decision-core-architecture/SKILL.md` | 0 |
| `nl -ba tools/gates/tree-shaking.test.ts \| sed -n '1,210p'; rg -n 'emptyNames\|emptyText\|posix-syntax' src test tools/gates; sed -n '1,160p' docs/p04-audit.md; sed -n '228,310p' docs/p04-audit.md` | 0 |
| `cat docs/plans/2026-12-22-p03-posix-as-implemented-task.md; sed -n '562,$p' docs/research.md; git show 347071d:src/format/posix-parse.ts` | 0 |
| `rg -n 'new RegExp\|String.raw\|replaceAll' src test/facade tools/gates \| head -60; rg -n 'M0[45]\|drivePrefix\|openEnd\|leadingDot\|startsWith\(' docs/p04-audit.md` | 0 |
| `cat src/format/{posix-lenient,posix-parse,posix-syntax,win32-lenient,win32-parse,win32-syntax,respell}.ts; rg -n '^.{81,}$' src/format tools/gates/tree-shaking.test.ts; rg -n 'TSDoc\|pending\|M22\|M04c\|M05a\|M05b' docs/p04-audit.md` | 0 |
| `rg -n 'closeEnd\|openEnd\|leadingDot\|reservedRoot\|posix-syntax\|slashes' docs/p03-audit.md docs/p04-audit.md; cat src/format/win32-lenient.ts; rg -n '^(export )?(const\|type\|interface) ' src/format/{posix-lenient,posix-parse,posix-syntax,win32-lenient,win32-parse,win32-syntax,respell}.ts src/domain/start.ts tools/gates/tree-shaking.test.ts` | 0 |
| `sed -n '1,55p' docs/p04-audit.md; sed -n '126,185p' docs/p04-audit.md; sed -n '270,390p' docs/p04-audit.md; tail -110 docs/p04-audit.md; cat tools/gates/tree-shaking.test.ts` | 0 |
| `rg -n -B 1 '^(export )?(const\|type\|interface\|function\|class) ' src` | 0 |

The last scan included all source modules and confirmed that the remaining
entries without immediate TSDoc were facade re-exports and an unchanged
overload of `append`. The initial status command printed Xcode
filesystem-event and cache-directory warnings but returned successfully.
All edits used `apply_patch`. One audit patch was rejected because its
last context line did not match; the corrected patch applied. No command
was denied.

See Pending mutation verification for mutation status.
Windows filesystem behavior, bundlers other than Bun and
the fresh-export check remain unexamined in this correction. No questions
arose. No file requires deletion, and no installation or commit was made.

## Corrections after review mxza75q9-izgujm (R16)

### F1 — positive controls for all excluded bundle markers

The first correction added positive controls for spelling markers alone.
Root and instance markers were still checked only for absence, so a
marker erased by Bun could never expose an unwanted dependency. The
coordinator confirmed that Bun emits all seven root markers at the
expected sites. The member and namespace tables now require them at
those sites, including `singleRoot` for the POSIX and URL roots,
`driveStart` and `shareStart` for their respective Windows constructors,
the Windows locator markers for both Windows readers, and `hodos/Start`
for each namespace member that handles paths. Each original drop list
is preserved. A separate instance bundle imports both monads and the
first-present monoid and requires `initialValue`, `optionMonad`,
`resultMonad` and `ap:` in Bun's actual output.

The new coverage test collects the keeps and drops across all member,
namespace, general and instance cases. Every drop marker must occur in
the keeps of a tested bundle. The positive controls are assertions on
real emitted output. M22h exercises a Windows reader leak into POSIX,
M22i exercises the coverage test itself, and M22j exercises the instance
bundle's positive assertion. See Pending mutation verification.

### F2 — public TSDoc contracts

The first correction checked presence of documentation, missing the
loss of user-facing contract detail. Both strict readers now specify
that they accept exactly their renderer's output, the requested anchor
and endpoint determine the result type, and failures follow the root,
anchor, endpoint and name order. Both renderers specify canonical
spelling and the JavaScript string-size bound. `win32.segment` explains
admission, case sensitivity and the symbolic-link and filesystem caveats.
`drive`, `share`, `DriveLetter`, `InvalidShare`, `Result` and
`parseLenient` describe their behavior directly, and the append overload
implementation has its own comment.

The inspection followed all re-exports from `src/facade/index.ts`,
`posix.ts`, `url.ts` and `win32.ts` to their declarations and checked
the type/interface documentation as well. The remaining ruling citations
refer to internal helpers or constants. Public declarations have
behavioral TSDoc without task references. The source changes are comments
only.

### F3 — mutation evidence

The R14 correction repeated the pending status in several passages,
which allowed them to become stale when R15 was recorded elsewhere.
Evidence and status now records both coordinator runs and their five
outcome counts. Pending mutation verification is the sole list of
outstanding replacements. Other passages refer to it.

### F4 — cost workloads

The earlier fixtures exercised separator collapse through the lenient
reader, leaving the allocation and admission of strictly split empty
names unmeasured at doubling sizes. The `strictSeparators` workload
supplies `Z:\` followed by a long run of backslashes and `a`. Its exact
failure is `InvalidName`, position 0, reason `EmptySegment`. It runs at
1,048,576, 2,097,152 and 4,194,304 separators using the existing CPU
and RSS bounds. The cost audit also found that the lenient reader's
long trailing-dot/space refusal, share admission's long trailing run and
final server fault, and operations on long admitted name and root texts
were missing from the doubling workloads. `runs` and `shares` now
exercise those failures. `longPaths` appends under a long share root,
compares separately parsed equal paths and roots differing at their
final share unit, and converts a relative directory with a repeated
long name. All long text comparisons are boolean assertions, with small
exact tagged failures. Existing workloads and growth bounds remain.
M20c–e exercise the added refusal guards. M13a and M17b are also expected
to break the long-path equality and conversion assertions respectively.

The final full check measured the following workloads at 1,048,576,
2,097,152 and 4,194,304 units or repetitions. All growth assertions
passed. The strict separator case allocates a split with millions of
empty names, so it has the highest peak RSS of these samples.

| Workload | CPU microseconds, small / medium / large | Peak RSS KiB, small / medium / large |
| --- | --- | --- |
| Shares | 41973 / 67967 / 116911 | 114416 / 128640 / 155488 |
| Runs | 174932 / 306926 / 591596 | 159376 / 223136 / 340896 |
| Strict separators | 707594 / 1254174 / 2399182 | 351712 / 569808 / 888000 |
| Long paths | 163206 / 300655 / 577443 | 125632 / 155120 / 200576 |

### Second correction handoff

| Changed file | Reason |
| --- | --- |
| `tools/gates/tree-shaking.test.ts` | Root marker controls, coverage of every drop marker, and internal instance control bundle. |
| `src/domain/start.ts` | Public `DriveLetter` and `InvalidShare` contracts. |
| `src/domain/result.ts` | Public result shape documentation. |
| `src/domain/win32-names.ts` | Windows name contract and filesystem cautions. |
| `src/domain/win32.ts` | Drive and share admission contracts. |
| `src/features/append.ts` | TSDoc on the overload implementation. |
| `src/format/posix-parse.ts` | Restore strict reader contract. |
| `src/format/posix-render.ts` | Restore canonical spelling and string-size contract. |
| `src/format/posix-lenient.ts` | Describe the lenient reader without internal ruling references. |
| `src/format/win32-parse.ts` | Restore strict reader contract. |
| `src/format/win32-render.ts` | Restore canonical spelling and string-size contract. |
| `src/format/win32-lenient.ts` | Spell out accepted respellings and restrictions. |
| `tools/gates/win32-cost.fixtures.ts` | Strict separator and long path workloads plus missing long-run failure assertions. |
| `tools/gates/win32-cost.test.ts` | Measure the new workloads at doubling sizes. |
| `docs/p04-audit.md` | R15 outcomes, R16 findings, measurements and mutation proposals. |

The first check found one 81-character test declaration. The new
test name was shortened and the width scan repeated. The manual
width review had missed that line; the existing lint gate caught it.
The tests and their assertions were retained.

| Check | Exit | Outcome |
| --- | ---: | --- |
| `bun run check` | 1 | Gate test lint, line 208 of tree-shaking.test.ts, 81 characters. |
| `bun run check` | 0 | 616 tests passed, including coverage and instance checks and new cost workloads. |
| `bun run check` | 0 | 616 tests passed after extending the start controls to all path-handling namespace members and adding the share trailing-run assertion and equal-length root mismatch. All cost observations above are from this run. |

Other inspection commands (path groups abbreviate file lists). Compound
commands report the final shell exit code.

| Inspection | Exit |
| --- | ---: |
| `pwd; rg --files tools/gates src/facade src/format src/domain docs \| sort` | 0 |
| `cat AGENTS.md docs/architecture.md; rg -n 'Later decisions' docs/research.md; cat docs/plans/2026-12-22-p03{,-session-record,-posix-as-implemented-task,b-posix-audit-review-task}.md` | 1, the empty brace alternative referred to a nonexistent file; both P03 tasks and their record were read. |
| `sed -n '562,$p' docs/research.md; cat .claude/skills/{readable-functional-code/SKILL.md,readable-functional-code/typescript.md,test-first/SKILL.md,exact-and-total/SKILL.md,decision-core-architecture/SKILL.md}` | 0 |
| `cat .claude/skills/readable-functional-code/typescript.md .claude/skills/test-first/SKILL.md; cat tools/gates/tree-shaking.test.ts tools/gates/win32-cost{.fixtures,.test}.ts` | 0 |
| `cat src/facade/*.ts; cat src/domain/{constructors,invalid-path,invalid-segment,invalid-text,path,posix,result,segment,start,target,url,win32-names,win32}.ts src/features/*.ts src/format/{posix-parse,posix-render,posix-lenient,win32-parse,win32-render,win32-lenient,win32-syntax,posix-syntax}.ts; cat src/domain/{path,option,result}-instances.ts` | 0 |
| `cat src/domain/{start,target,url}.ts; rg -n 'pending\|await\|coordinator\|M22\|M20\|Commands\|Questions\|cost' docs/p04-audit.md; sed -n '1,110p' docs/p04-audit.md; sed -n '550,830p' docs/p04-audit.md; cat .claude/skills/test-first/writing-good-tests.md` | 0 |
| `sed -n '80,95p' docs/p04-audit.md; sed -n '375,450p' docs/p04-audit.md; sed -n '610,700p' docs/p04-audit.md; cat src/format/parse.ts src/format/render.ts; rg -n 'ruling\|P0[34]\|finding\|task' src` | 0 |
| `sed -n '258,300p' docs/p04-audit.md; sed -n '440,470p' docs/p04-audit.md; sed -n '678,760p' docs/p04-audit.md; rg -n '^.{81,}$' tools/gates/{tree-shaking.test.ts,win32-cost.fixtures.ts,win32-cost.test.ts} src/{format,domain,features}` | 0, found the over-width line. |
| `rg -n '^.{81,}$' tools/gates/{tree-shaking.test.ts,win32-cost.fixtures.ts,win32-cost.test.ts} src/{domain,features,format}` | 1, no matching lines. |
| `cat .claude/skills/readable-functional-code/SKILL.md` | 0 |
| `cat .claude/skills/exact-and-total/SKILL.md` | 0 |
| `cat .claude/skills/decision-core-architecture/SKILL.md` | 0 |
| `rg -n 'pending\|await\|next coordinator\|must run\|612 tests\|last unchanged\|M22h' docs/p04-audit.md; cat src/facade/*.ts; rg -n 'ruling\|P0[34]\|finding\|task' src/domain/{constructors,invalid-path,invalid-segment,invalid-text,path,posix,result,segment,start,target,url,win32-names,win32}.ts src/features/*.ts src/format/{posix-parse,posix-render,posix-lenient,win32-parse,win32-render,win32-lenient}.ts` | 0 |

All edits used `apply_patch`. No command was denied. The Windows computer,
other bundlers, and fresh export were outside this correction's checks.
See Pending mutation verification for mutation status. No questions
arose. No files require deletion, and no packages were installed or
commits made.
