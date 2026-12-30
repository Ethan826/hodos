# P03 audit handoff

> Changed on 2026-12-25 by [E03](plans/2026-12-25-e03-growth-tests-task.md). The growth tests no longer use doubling sizes. They compare a size with one 16 times
> larger, and refuse more than 100 times the CPU time of one run or 9 times the peak memory.

> On 2026-12-23 the tests of each rule moved from `test/facade` to the layer that
> holds the rule: `test/domain`, `test/features` or `test/format`. This audit names
> them where they were. The commit that moved them lists where each one went.

## Evidence limits

The audit covered the supplied Part A source and tests, the supplied Part B
worktree, the older facade suites and the two named gate suites. The source
review preceded inspection of the facade test assertions. The audit used
case analysis of the implementations, independent input examples, the pinned
Effect source, the installed TypeScript compiler and Bun's actual output.

In the first audit session (mxz61fwz-cl3cdg), the memory-monitor preflight
`ps -axo pgid=,rss=` returned `zsh:1: operation not permitted: ps`. That session
saved the supplied runner in `$TMPDIR/limited.mjs` and ran no mutants because
it could not measure memory. Its ordinary check results and pre-fix assertion
failures are recorded below.

Under P03b ruling 15, the coordinator ran all 36 proposed mutants on
2026-12-22 outside the sandbox, one at a time on a copy of the audited code,
with limits of 45 seconds and 1,536 MiB. All 36 failed an assertion. The
unchanged code passed the same tests. On the first run, two entries exceeded
the memory limit, including the unchanged code, because each ran every test
file at once. Those entries were rerun in smaller groups. Their final results
are included in the reported outcomes. Ruling 15 provides the aggregate
results and does not identify the other memory-limited entry or supply the
individual command lines, exit codes or assertion messages. The author of the
P03b follow-up read the code and guards and relies on the coordinator for
mutation execution. The independent review is mxz7btrt-4grs1m.

## Defects and corrections

| Defect and input | Actual pre-fix result | Correction and root cause |
| --- | --- | --- |
| Import and retain `posix.segment` alone, or `url.segment` alone, in a Bun bundle. | `a bundle of posix.segment alone leaves out the rest` failed an assertion with unexpected `\p{ASCII}`. The URL counterpart failed with unexpected `[/\0]`. Expected unwanted markers `[]` in both cases. | The rule lookup indexed a shared record using the target. Bun kept both patterns. Existing bundle guards checked error tags, paths and endpoint words, but omitted the other target's distinctive pattern. Pass the selected target rule into admission, then reuse that exact admission function for `directoryFrom` and POSIX parsing. The enhanced bundle tests passed after the change. |
| Ruling 2, `firstSomeOf([none()])`. Native `find` returns `undefined`. | The native absence was consumed directly by `?? none()` in `option.ts`. The new `native absence in the core is read only in fromNullishOr` assertion failed with `["src/domain/option.ts:66"]` instead of `[]`. The observable result was already `None`. | Route the native result through `fromNullishOr` and eliminate the resulting option. Both helper parity and the structural test pass. The earlier tests compared returned values and the lint gate did not enforce this particular source constraint. The new syntax-tree test scans core files for written `undefined` and nullish coalescing outside the conversion. |
| `flatMap(next)(read)` with `read: Result<number, "read">` and `next: (value: number) => Result<string, "next">`. | The compile fixture failed an assertion, reporting TS2345 at line 5 and TS2322 at line 8 instead of an empty diagnostic list. The helper required the same failure type for both steps, although Effect unions the two types and the architecture requires open error rows. | Give `flatMap` a second failure type and return `Result<B, E \| F>`. Keep the fixed error type of the Result applicative by explicitly typing its named application helper. The compile fixture and the law suite pass. Earlier Effect comparisons used only one failure type. |

The syntax-tree absence test covers explicit uses of `undefined` and `??`.
Other ways to hide absence, such as a new computed property access or a
partial native operation, still require source review.

Other corrections made during the audit include naming the empty string
and name-sequence identities in the POSIX format and constructors, naming
the Option and Result applicative callbacks, correcting the description of
the linear passes in `Result.all`, and recording the JavaScript string-size
limit in the renderer's TSDoc. These are readability and documentation
corrections. No behavioral red/green history is claimed for them.

## Promise table

The inputs and guard names below identify the ordinary test evidence from
the first audit. The last column identifies the weaker implementations.
Each has the final status **failed an assertion**, as reported by the
coordinator under P03b ruling 15. The unchanged implementation passed.

| Promise | Input and reasoning tried | Guard and ordinary result | Mutant (coordinator: failed an assertion) |
| --- | --- | --- | --- |
| Parse of render recovers all four kinds, tags and names. | Root `/`, empty `./`, all anchor/endpoint combinations with pairs of names including `é`, decomposed `é`, percent text, backslash and newline. A slash cannot occur within an admitted name, so stripping exactly the outside separators recovers names in order. | `parse reads back what render writes, names included` in `posix-text.test.ts`. PASS. | Drop the leading separator on nameless absolute paths. |
| Hand-written canonical spelling for each kind. | Root, empty, `a/b/`, `a/b`, `/a/b/`, `/a/b`, `a\\b`, `...`, `-rf`, `/ `. | `render writes each kind of POSIX path`. PASS. | Change both parser and renderer to use `.` for the relative empty directory. |
| Render of accepted strict text equals that text. | All short texts over `a,b,.,/` through length 6, plus `a`, newline, slash, NUL, both lone surrogate halves and dot through length 4. All four requested shapes. | `parse accepts exactly the texts of the grammar, unchanged`. PASS. | Join repeated separators within strict parsing. |
| Strict parser accepts every grammar text. | Independent four regular expressions, excluding NUL, unpaired surrogates, empty components and exact dot names. Valid roots, empty relative dir and nonempty file and directory sequences. | Same grammar test compares success to independent acceptance and requires over 1,000 accepted cases. PASS. | Reject valid names containing a dot or space, or reject a root-only directory. |
| Strict parser refuses all other texts in ruling 11 order. | `//a/\0/`, `/a/\0/`, `a/\0/`, `/./`, `a/./`, `a/\0\ud800/..`, empty strings, all shape combinations. Independent sequential fault oracle for all words of length 0–5 over the seven-character alphabet. | `both readers refuse a bad text for the exact reason`, `lenient reading follows exactly the three respellings` (strict fault oracle), and `parse accepts exactly the texts of the grammar, unchanged`. PASS. | Admit `/./` as root, or reject it as EmptySegment or at position 1. Reorder root, shape and name tests. |
| Lenient accepts exactly the allowed aliases. | `src//`, `.//a`, `.//`, `././`, `./.`, missing slash, repeated internal slashes, leading dot. Independent string-operation oracle tests all requests on words through length 5, including malformed units. | `only parseLenient accepts the listed spellings`, `lenient reading follows exactly the three respellings`. PASS. | Delegate directly to strict parse. |
| Lenient refuses the rest. | `././a`, `a/./`, `./../a`, `a//../b` at position 1, `//`, `///`, empty, files with terminal slash. | `parseLenient drops one leading dot and no more`, `both readers refuse a bad text for the exact reason`, and independent lenient oracle. PASS. | Resolve dot/parent steps with Node normalization, or remove `./` before collapsing slash runs so `.//a` becomes absolute. |
| Lenient result is canonical and rereads to the same path. | For every accepted short lenient text, render and strictly parse using the original requested shape, then compare all parts including ordered names. | `lenient reading follows exactly the three respellings`; `what parseLenient accepts, Node normalizes to the same text`. PASS. | Return a path with a fabricated empty or dot component. |
| Distinct paths render distinctly. | Distinct anchors, endpoints and names including Unicode forms, spaces, backslash and dots. Check pairwise distinctness via sets of observed parts and rendered texts. Delimiters separate names because admission rejects them. | `distinct anchors, endpoints and names render distinctly` in `posix-oracle.test.ts`. PASS. | Drop terminal directory separators. |
| Append agrees with text combination and Node join. | Empty/root base, empty suffix, files, ordinary directories, multiple names, literal backslash, newline, Unicode and space. | `rendering a joined path joins the rendered paths`; `nonempty append agrees with Node's POSIX join`. PASS. | Keep `./` between base and suffix or drop an endpoint separator. |
| Public functions are total in the input domain. | Dense and sparse arrays at 200,000 slots, long append and equality, strict/lenient read of 200,000 names, single long name through 4 Mi UTF-16 units and a lone surrogate at its end. | `directoryFrom takes 200,000 texts`, `directoryFrom counts holes in 200,000 slots`, `appends and compares 200,000-name paths`, `a path of 200,000 names is written and read back`, and subprocess cost assertions. PASS. Following the P03b test correction below, the long calls are in `doesNotThrow` or a child exit-status assertion. | Spread the list as call arguments, or decode a lone surrogate with a throwing decoder. |
| Time and memory scale with names plus UTF-16 units. | Fresh processes at 25k, 50k, 100k names and 1, 2, 4 Mi UTF-16 units. Measure CPU microseconds and peak RSS in KiB. Source uses a constant number of scans over names and text, with no per-name array copy. Regex quantifiers have no nested ambiguous repetitions. | `text costs grow with the number of names`; `text costs grow with the number of UTF-16 units`. PASS. Measurements compare doubling sizes, with fixed CPU slack and RSS allowance for collector/allocator costs. | Copy an accumulated list on every name, or use a backtracking pattern over a long name. |
| Segment keeps accepted text and reports first offending unit. | Independent numeric UTF-16 oracle over short strings and code point boundaries, emoji, adjacent lone surrogates, all C0/DEL and C1 boundaries, dot names, literal percent, composed/decomposed Unicode. POSIX and decoded URL. | `admission of every short string`, `admission at code point boundaries`, `preserves accepted texts exactly` for both targets. PASS. | Normalize accepted Unicode or increment reported UTF-16 index by one. |
| Directory from texts gives first failure, counts holes, preserves input. | `["srv","a/b","..",""]`, empty input, repeated names, caller splice after construction, holes before failures including 200,000 slots, both targets. | `directoryFrom gives only the first failure`, `skips holes and counts them`, `leaves the caller's array alone`, `counts holes in 200,000 slots` and independent agreement with segment. PASS. | Pick last failure, compact holes before reporting, freeze input. |
| Helpers agree with Effect and callbacks execute only on matching branches. | Both tags, all lists up to length 4 of distinguishable success/failure values, zero, false, empty string, NaN, null, undefined, callback event sequences, flow subtraction and label. Also distinct failure types of Result flatMap. | All `effect-names.test.ts` tests and `Result.flatMap preserves both possible failure types`. PASS for receiver-independent functions, the contract under P03b ruling 14. | Drop zero in `fromNullishOr`, eagerly call `onNone` for Some, or call a flow stage twice. |
| Instances follow every law and independent meaning. | Option and Result successes/failures with distinct errors, independent function values, applicative function/argument failure priority, monoid distinct words, all four category outer shapes, action on root and nonempty absolute directories. | `Option obeys the functor, applicative and monad laws`, Result counterpart, `Option and Result instances act on the specified values`, `the first present value is a monoid`, `all agrees with a traverse by the applicative of Result`, both targets' monoid/action/category tests. PASS. | Action returns its subject, monoid keeps first operand, category reverses names, applicative picks the argument failure first. |
| Lambda infers instance and no module augmentation. | Compile inference of OptionLambda/ResultLambda through TypeClass, concrete Kind slots, map preserving literal error type. Read the type lambda, classes and instance module syntax trees for ambient modules. | `type classes infer their lambda and Kind keeps both slots`; `the lambda and instances use no module augmentation`. PASS. | Make Kind always never, or add a declared module to an instance file. |
| Public exports and types are exact. | Enumerate runtime names and namespace symbols, enumerate facade compiler exports, constructors/inspectors signatures, both reader generics and each of the four concrete reader result types. Invalid targets, anchor/endpoint, forged paths, wrong argument types, cross-target/absolute append. | `the public runtime surface is exact`, `the facade exports exactly the approved values and types`, `constructors and inspectors have their exact public signatures`, and both tests in `path-types.test.ts`. PASS. | Widen the reader result to any POSIX path or add an exported instance type. |
| Single-function Bun bundles omit uncalled rules/readers. | Each member of each namespace, every top-level function, each namespace as a whole, and entire facade. Look for distinct target patterns, path symbols, reader tags and repeated-separator regex. | `tree-shaking.test.ts`. Two new assertions failed against actual original code as described above and passed after correction. Other ordinary bundle assertions PASS. | Restore the shared record and target-indexed lookup. This is also the actual defect observed before the fix. |

The cost guard measures representative input sizes and total process RSS,
including fixed process overhead, rather than exact allocation counts. No
asymptotic conclusion is based solely on the measured ratios. The source
review establishes a bounded number of passes and no growing call stack.
The coordinator reports that the proposed cost mutants failed assertions.
The aggregate results do not give the individual observed costs or indicate
which assertion in the cost tests failed.

The first audit's final check observations follow. CPU is in microseconds
and RSS is in KiB.

| Workload | Size | CPU | Peak RSS |
| --- | ---: | ---: | ---: |
| Names | 25,000 | 203,676 | 173,008 |
| Names | 50,000 | 259,444 | 208,048 |
| Names | 100,000 | 475,883 | 238,912 |
| UTF-16 units | 1,048,576 | 44,700 | 105,824 |
| UTF-16 units | 2,097,152 | 58,416 | 113,104 |
| UTF-16 units | 4,194,304 | 114,786 | 128,384 |

## Replaced research passages

`docs/research.md` was left intact. The following passages are superseded or
qualified by P03's owner rulings, for POSIX text and the current facade.

- Line 176, “Malformed or disallowed inputs fail before normalization.” Ruling
  8 first performs only the three admitted lexical respellings, followed by
  strict reading with ruling 11 precedence.
- Line 208, “For the POSIX adapter use `path.posix.join` on the root and
  sequence (or the sequence alone).” Ruling 6 requires direct joining of
  validated names, and tests use Node as the reference. The later sentence
  permitting direct delimiter joining only as an implementation option is
  also superseded for POSIX.
- Line 219, the sentence beginning “The importer with explicit anchor and
  endpoint may accept an absent directory terminator…” is made exact for
  POSIX by ruling 8, including the one leading `./` and the allowed empty
  directory aliases. The sentence requiring validation before any
  normalization is qualified by the same specified respelling sequence.
- Line 263, the round-trip proof's dependence on platform renderer behavior
  is unnecessary for POSIX's direct delimiter renderer. The proof's grammar
  and endpoint argument still applies.
- Line 442, “Explicitly use Node's posix/win32 renderers for target-independent
  construction, or supply named, tested Effect render adapters for each
  target.” The POSIX implementation uses direct joining, verified against
  Node. The Windows and URL portions are outside P03.
- Lines 454–456, the suggested `InvalidSegment`, `InvalidRoot` and
  `InvalidPath` details. Current errors use the owner-approved tagged reason
  and UTF-16 index, `InvalidRoot`, `WrongAnchor`, `WrongEndpoint` and
  `InvalidName` with name position and reason. Input text is omitted except
  for the fixed dot token. Ruling 11 fixes error precedence.
- Line 581, “`posix` and `url` are marked pure.” Rulings 5 and 13 replace the
  single constructor-object calls with module namespaces and pure member
  initialization. The bundle promise is about Bun with this repository's
  manifest and includes the functions called by an imported function.

Both specified passages of `docs/architecture.md` were corrected.

## Files changed in the first audit session

| File | Reason |
| --- | --- |
| `docs/architecture.md` | Direct POSIX rendering and namespace/Bun bundle wording. |
| `src/domain/segment-rules.ts` | Separate POSIX and URL refusal patterns so the unused rule can be eliminated. |
| `src/domain/segment.ts` | Accept selected target pattern at construction. |
| `src/domain/segments.ts` | Reuse target admission function for array validation while counting holes. |
| `src/domain/constructors.ts` | Thread selected segment function into `directoryFromIn`; name the empty segment sequence. |
| `src/domain/posix.ts`, `src/domain/url.ts` | Select their own patterns and share admission with directory construction. |
| `src/domain/option.ts` | Read native absence through `fromNullishOr`. |
| `src/domain/result.ts` | Preserve both failure types; correct the `all` docstring. |
| `src/domain/result-instances.ts` | Maintain the fixed error type in applicative application using a named callback. |
| `src/domain/option-instances.ts` | Name the applicative callback. |
| `src/format/posix-parse.ts` | Reuse POSIX admission function and name empty text and names. |
| `src/format/posix-lenient.ts`, `src/format/posix-render.ts`, `src/format/posix-syntax.ts` | Name the empty textual identities and clarify renderer size limit. |
| `test/facade/posix-text.test.ts` | Broaden grammar alphabet, exact fault precedence and aliases; move long case intact. |
| `test/facade/posix-lenient.test.ts` | Independent exhaustive short-word respelling and fault ordering oracle; canonical rereading. |
| `test/facade/posix-long.test.ts` | Relocate long round-trip and wrap in `doesNotThrow`. |
| `test/facade/directory-from.test.ts` | Assertion-safe long success checks, 200,000-slot sparse cases. |
| `test/facade/equality.test.ts` | Move long path construction inside existing `doesNotThrow`. |
| `test/facade/effect-names.test.ts` | Compare callback order/count and present nullish payloads with Effect. |
| `test/facade/laws.ts`, `test/facade/instances.test.ts` | Full applicative laws and independent category and instance meanings. |
| `tools/gates/posix-oracle.test.ts` | Rendering injectivity and Node join equivalence. |
| `tools/gates/posix-cost.fixtures.ts`, `tools/gates/posix-cost.test.ts` | Fresh sequential child measurements for doubling sizes, long name and many names. |
| `tools/gates/core-absence.test.ts` | Structural test for ruling 2, with observed red before the fix. |
| `tools/gates/facade-types.test.ts` | Exact public value/type surface and generic signatures. |
| `tools/gates/type-lambda.test.ts` | Inference, Kind, module augmentation and distinct Result error types. |
| `tools/gates/tree-shaking.test.ts` | Distinct pattern assertions and additional single-member cases, with observed red before the bundle fix. |
| `docs/p03-audit.md` | This handoff. |

The coordinator's incoming changes to `README.md`, `src/facade/index.ts`,
`src/domain/invalid-path.ts`, `src/facade/posix.ts`, `src/facade/url.ts`,
`test/facade/opacity.test.ts`, `tools/gates/path-types.test.ts` and
`tools/gates/readme-example.test.ts` remain as supplied. The files listed
above that were already uncommitted were edited in place, without reverting
the incoming Part B. No existing behavior assertion was removed. The long
round-trip assertions were moved intact, and the long `directoryFrom`
failure message was made bounded. No public name changed.

The incoming Part B had already replaced assertions whose expectations were
specific to Part A. For `posix` and `url`, `Object.isFrozen(constructors)`
was expected to be `true` for the previous frozen records. On a module
namespace with exports it is `false`. Its export descriptors have
`writable: true`, while its special property-setting operation refuses
assignment. The current tests assert that setting `segment` or adding a
property returns `false`. The old namespace-symbol expectation `[]` is now
`[Symbol.toStringTag]`, and the POSIX names include `parse`, `parseLenient`
and `render`. The README example previously printed `["srv","data.txt"]`
and now prints `/srv/data.txt` through `posix.render`. These corrections
follow the namespace and rendering rulings. The P03b follow-up author checked
their current expectations in the full suite.

## First audit commands and outcomes

All test executions were through the authorized `bun run check` command.
The following are the check runs in order, including failures during the
work.

| Run | Exit | Outcome |
| --- | --- | --- |
| 1 | 1 | 385 tests, 383 passed and two bundle assertions failed on the other target's pattern. |
| 2 | 1 | Gate-test lint reported an 83-column title in `type-lambda.test.ts:9`. Shortened it. |
| 3 | 0 | 407 passed after the bundle correction and initial guard additions. |
| 4 | 1 | 410 tests, 409 passed and one ruling-2 assertion failed on `option.ts:66`. |
| 5 | 1 | Test lint reported 82 columns at `instances.test.ts:97` and required `startsWith` at `posix-lenient.test.ts:35`. Corrected both. |
| 6 | 1 | 411 tests, 410 passed and the distinct Result failure type assertion failed with TS2345 and TS2322. The core-absence guard passed. |
| 7 | 2 | TS2322 in `result-instances.ts:15` after widening flatMap. Explicitly typed the application helper with the monad's fixed error type. |
| 8 | 0 | 413 passed with all three demonstrated defects corrected. |
| 9 | 0 | 415 passed including the two additional large sparse-array cases. |
| 10 | 0 | 415 passed after the final identity and callback naming changes, with 43 source/test layer files, 198 edges, 30 gate test/fixture files and 29 source files in the recursion audit. |

Read-only shell commands used `cat`, `sed`, `tail`, `wc -l`, `rg`, `rg --files`,
`git status --short` and `git diff` (including `--stat`) to inspect the named
files, skills, source, tests, dependency implementation, and worktree. Those
completed with exit 0 except a misspelled search using `.ts` instead of
`.test.ts` (rg exit 2), line-width searches with no matching lines (rg exit
1), and one `cat` of the nonexistent `append-laws.test.ts` (the following
reads in that command completed, and `append-laws.ts` was separately read).
The first git status emitted Xcode filesystem-event and cache-directory
warnings and still completed. The `ps` preflight was denied as quoted above.
The pipeline's `head` exited normally, so its exit code 0 does not show that
`ps` succeeded. No dependencies were installed and nothing was committed.

## Ruling 14 and receiver behavior

Effect 4's `flow` uses `ab.apply(this, arguments)` in its two-step case.
Hodos's two-step arrow calls `first(...input)` and does not preserve a
dynamic receiver. Source inspection identifies the counterexample
`effectFlow(String.prototype.concat, wrap).call("a", "b")`, where `wrap`
is a pure string transformation. Effect passes `"ab"` to the second step.
Hodos's receiver-independent invocation would throw. The core's actual
callbacks are receiver-independent pure functions, and the function is
internal. The owner settled the question on 2026-12-22 in P03b ruling 14.
The two-step helper joins functions that use no receiver and does not forward
`this`. Its TSDoc now records this exception to P03 ruling 3. The implementation
and receiver-independent Effect comparisons are retained.

## P03b follow-up scope

The P03b follow-up author read the Part A files, the uncommitted Part B and
the audit changes, including the TSDoc, target-rule wiring, Result error
union, grammar and fault oracles, and cost workload and thresholds. The
strict reader checks the reserved root, anchor and endpoint in that order,
then splits exactly at separators and uses the same name admission as the
constructors. The name rule order and UTF-16 indices agree with the numeric
admission oracle. The lenient reader applies the three transformations in
order, and every result of a successful reading has a canonical spelling.
The array admission indexes the original array before removing its holes.
The path construction and composition copy and freeze the resulting dense
name arrays. The derived costs are linear in the number of array slots
(including holes) and total UTF-16 length, with bounded stack depth. The
cost fixtures measure representative sizes and allow fixed overhead and
collection costs.

No Windows or URL text parser/renderer, filesystem I/O,
other bundler, forged values, out-of-memory behavior, strings beyond the JS
limit, TypeScript 7 TSDoc gate or fresh export was examined. The finite
enumerations do not enumerate every possible JavaScript string. Callback
comparison is limited to the implemented helper forms (ordinary arrays,
two-step flow and the refinement form of liftPredicate).

## P03b changes

| File | Reason |
| --- | --- |
| `src/domain/flow.ts` | Document the settled receiver rule. |
| `src/domain/type-classes.ts` | Correct the Functor TSDoc. `map` transforms held values and does not require in-place mutation. |
| `src/format/posix-render.ts` | Cite P03's input domain and F5 for the string-size limit. Ruling 5 actually concerns namespaces. |
| `src/format/posix-lenient.ts` | Document the three respellings in their actual order, including trailing repeated separators and the condition on the leading dot. |
| `test/facade/directory-from.test.ts` | Keep the long refusal inside `doesNotThrow` and compare the large sparse-array result by its small tag record and a bounded boolean name comparison. |
| `docs/p03-audit.md` | Incorporate rulings 14 and 15, the P03b follow-up, and its check results. |

The sparse-array check previously passed its entire returned word to
`deepEqual`. A defect that fills the holes could produce 200,000 names
instead of two and cause a large diagnostic. The revised assertion checks
the same tags and the same name sequence through `sameTexts`, which checks
length and each text without printing the array. The long refusal call
previously sat outside `doesNotThrow`, so an exception there would fail by
throwing rather than by assertion. It now uses the same assertion wrapper
as the long success call. The first audit had checked the success value
and the normal two-name sparse result, missing the failure paths of its
own assertions. The coordinator's mutation evidence applies to the tests
before these assertion safety corrections. No new behavior test or production
implementation change has been made.

The TSDoc inaccuracies passed the earlier checks because the owner deferred
the TSDoc gate and because even that gate would only establish presence.
The P03b follow-up author checked the comments against the actual code and
rulings.

## Questions

- Does helper parity extend to sparse arrays of `Option` or `Result`?
  P03 explicitly promises holes in arrays of texts. The internal callers of
  `firstSomeOf` and `all` supply dense arrays, and the Effect comparisons
  use dense arrays. Effect's implementations also expect each iterated
  entry to be an option or result. In P03b the stricter reading of the
  published parity evidence is limited to dense arrays of actual values.
  A hole in a separate internal helper input could throw. No public path
  construction or reader sends such an array to those helpers.

## P03b commands and outcomes

The P03b follow-up author ran `bun run check` once, with exit code 0. All 415
tests passed, with zero failed, cancelled, skipped or todo tests. The baseline,
TypeScript compilations, vendor and skills locks, layer gate, both lint
gates and recursion audit passed. The layer gate scanned 43 files and
198 edges, gate-test lint scanned 30 files, and the recursion audit scanned
29 source files with zero approvals. This check ran after all TypeScript
edits in P03b.

The P03b cost observations are below. CPU is in microseconds and RSS is
in KiB.

| Workload | Size | CPU | Peak RSS |
| --- | ---: | ---: | ---: |
| Names | 25,000 | 218,635 | 155,872 |
| Names | 50,000 | 250,515 | 206,912 |
| Names | 100,000 | 487,632 | 241,616 |
| UTF-16 units | 1,048,576 | 47,227 | 104,208 |
| UTF-16 units | 2,097,152 | 54,886 | 111,248 |
| UTF-16 units | 4,194,304 | 116,651 | 126,080 |

Shell invocations, in order, are identified below by command
and the files or search they examined. Repeated reads recovered output
that was truncated by the tool's display limit.

| Command | Exit |
| --- | ---: |
| `pwd && git status --short && rg --files` with task, skill and architecture filename filters, piped to `head` | 0 |
| `cat` of the P03 and P03b plans and `docs/p03-audit.md` | 0 |
| `cat` of the four skills, `typescript.md` and `docs/architecture.md`, then `rg` for Later decisions and `sed` of `docs/research.md` | 0 |
| `cat` of `typescript.md` and the test-first skill | 0 |
| `cat` of the exact-and-total and decision-core-architecture skills | 0 |
| `rg --files src test/facade tools/gates` piped to `sort`, then `cat src/domain/*.ts src/facade/*.ts src/format/*.ts` | 0 |
| `cat` of `result.ts`, `result-instances.ts`, `append.ts`, `docs/architecture.md` and `README.md` | 0 |
| `cat` of the eight older facade test and fixture files (admission, append-laws, append, constructors, directory-from, equality, fixtures, opacity) | 0 |
| `cat` of `effect-names.test.ts`, `instances.test.ts`, `laws.ts` | 0 |
| `cat` of all three POSIX facade text test files | 0 |
| Repeat `cat` of the eight older facade test and fixture files | 0 |
| Repeat `cat` of `effect-names.test.ts`, `instances.test.ts`, `laws.ts` | 0 |
| `cat` of the nine gate test/fixture files for absence, facade types, path types, README, type lambda, tree-shaking, cost and oracle | 0 |
| `rg` for helper declarations in installed Effect source, then `rg` for compose-published-primitives and verify-before-claiming in the skill directories | 1 (second search found no matching skill; the trailing `git diff --stat` did not run) |
| `sed` of Effect Option and Result source, `rg` for flow, `git diff --stat`, `rg` of P03 plan/audit references piped to `tail` | 0 |
| `sed` of skill review sections and Effect flow, then `cat package.json` | 0 |
| `git diff -- README.md docs/architecture.md src/domain src/facade test/facade tools/gates/path-types.test.ts tools/gates/readme-example.test.ts tools/gates/tree-shaking.test.ts` | 0 |
| `cat .claude/skills/test-first/writing-good-tests.md` | 0 |
| `bun run check` | 0 |
| `sed` of the superseded research passages, `rg` of audit status wording, `git status --short` | 0 |
| `sed -n '156,182p' docs/p03-audit.md` and `sed -n '218,290p' docs/p03-audit.md` | 0 |
| `git diff -- src/domain/flow.ts src/domain/type-classes.ts test/facade/directory-from.test.ts`, `cat` of both changed Format files and `sed` of the revised audit | 0 |

The initial git status emitted Xcode filesystem-event and cache-directory
warnings but completed. No tool call was denied during P03b. All edits were
made with `apply_patch`. One patch failed to match the wrapped line in the
audit and was reapplied with the corrected context. The P03b implementer
session mxz72zqm-kwscmp ran no mutants. No packages were installed or
changes committed. The
coordinator's final fresh-export check, closing and landing remain with the
owner and coordinator.

## Independent review corrections

Review mxz7btrt-4grs1m found that the P03b implementation was described as a
review and that the POSIX and URL constructor modules interleaved constants
and functions. The corrector clarified the authorship and moved the empty
and root values before the functions, with purity marks on both calls in
each empty value's initializer. The Part A module-order check also found
symbol declarations before types in `segment.ts` and `type-lambda.ts`.
Both declarations now follow the types. Rule 8 has no automated gate,
and the P03b implementer's manual inspection missed the order.

The correction was made in session mxz72zqm-kwscmp. No list of the
correction's commands was kept.

The corrector ran `bun run check` with exit code 0 and all 415 tests passed,
including every bundle test. No mutants were required by the owner's ruling.
The older `src/domain/path.ts` also places its private symbol before its
types. It is outside the Part A and Part B file lists and remains open for
the owner to address.
