# Evidence for the first path-code slice

Status: requirements, recorded 2026-12-21 at the owner's request. This is
an input to the slice's task file, which is still to be written. T01a and
T01b come first. The laws and proofs are in [research](../research.md),
sections 2, 3 and 6.

## Owner decision: one target, known at compile time

On 2026-12-21 the owner approved refusing undecided targets. A public
constructor or parser that takes a target refuses, at compile time, a
target whose type is a union. The caller branches on the platform first.
[Research](../research.md) records it under "Later decisions".

Why: in the candidate API the target type `T` can itself be the union
`"posix" | "win32"`. This compiles there, and may append a Windows path to
a POSIX one:

```ts
declare const here: "posix" | "win32"
declare const there: "posix" | "win32"
append(relativeDirectory(here, []), relativeDirectory(there, []))
```

The invariant witness and `NoInfer` catch two different literal targets.
They do not catch two values of the same union type. The harm is real:
`a\..\..\secret` is one legal POSIX name, and
`path.win32.join("C:\\root\\sub", "a\\..\\..\\secret")` is
`C:\root\secret`.

A runtime check was rejected because `append` could then fail, against
accepted decision 1.

A prototype refused a union argument and accepted a literal. It intersects
the parameter with a conditional type that is `never` for a union. It was
tried on a direct call only. The slice must also show that the library's
own generic functions can call the constructor without a cast.

## What was broken, and what must catch it

Two wrong versions of append passed associativity, identity, the action
law and the round trip, at 2,000 runs each (fast-check 5.0.1, Node
26.6.0). Both are real monoids, so the laws alone cannot reject them.

| Attack | Observed | Required evidence |
| --- | --- | --- |
| Append with its operands swapped | Passed all four laws | Compare with plain list concatenation |
| Append that keeps the first nonempty word and drops the other | Passed all four laws | The same comparison |
| A validator that wrongly accepts `foo.`, `foo` with a trailing space, `NUL.txt` or `COM¹` on Windows | The round trip passed | A reference list written independently of the validator. Generators never filter with it |
| 200,000 segments | Spreading them into a call threw `RangeError` | A long-path test for every operation, beyond the exhaustive short ones |
| An unpaired surrogate | `encodeURIComponent` threw `URIError` | Reject it at admission; test each position |
| An empty first URL segment | `new URL("//evil.example/x", "https://good.example")` has host `evil.example` | Reject empty segments; assert that rendering never changes the origin |
| The caller mutates the array it passed in | Not reached: no implementation exists | The immutability property in research section 6 |
| A union-typed target | Compiled | The decision above, with a compile-time test |
| `fc.assert` without `await` | Its test was reported `ok`. The run failed only through an unhandled rejection | Await every property. A must-fail lint fixture shows a dropped promise is reported |

## Rules for the slice

1. Write each law once, as a function that takes an implementation. Run it
   on POSIX, Windows and URL paths, and later on the Effect `Combiner` and
   `Reducer` adapters, which must also agree with the core.
2. Every law suite includes the comparison with list concatenation. No
   suite rests on algebraic laws alone.
3. Keep the wrong implementations in the test suite as controls. Each must
   fail by an assertion, and the test names the property that caught it.
   Include both append mutants above and the faults that research section 6
   lists.
4. Check every string up to a stated length over a small alphabet of risky
   characters, against an independent acceptance rule.
5. Put compile-time misuse cases in separate files that the ordinary
   compilation excludes. A test runs the compiler on them and compares the
   exact error codes and lines. Research section 6 proposes
   `@ts-expect-error`, which the T01b lint profile bans.
6. Add `fast-check`, and the import rules for tests, to the T01a gate in
   this slice. Until then the gate refuses every file under `test`.
7. The written proofs are the universal argument for the monoid and the
   action. Machine-checked proofs are not planned. If one is wanted later,
   the parse and render round trip is the first candidate.

## What the library cannot see

The public documentation must say that a valid path gives no protection
against:

- symbolic links that leave a directory;
- file systems that ignore case or Unicode normalization, where two
  different paths name one file;
- a server or proxy that decodes a URL more than once;
- values forged with a cast, `any` or untyped JavaScript.
