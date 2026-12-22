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

## Owner decision: append can be piped

On 2026-12-21 the owner approved both call styles for `append`:

```ts
append(root, tenant)
pipe(root, append(tenant), append(filename))
```

The core exports no `pipe` and paths have no `.pipe()` method. A prototype
with Effect 4.2.1's `pipe` gave the same result type for both styles. The
piped form refused another target, an append after a file, and an absolute
child. The direct form refused another target.

The prototype covered POSIX and Windows only. The slice must check the URL
types, whose endpoints have other names, in both styles. It must also show
that both styles refuse an undecided target.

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

## One structure for every append

The owner approved these additions on 2026-12-21.

For each target, treat paths as the arrows of a small category with three
objects: Start, Directory and File.

| Path | Arrow |
| --- | --- |
| Relative directory | Directory to Directory |
| Relative file | Directory to File |
| Absolute directory | Start to Directory |
| Absolute file | Start to File |

Append is composition, and the empty relative directory is the identity at
Directory. No arrow leaves File and none enters Start, apart from their
identities, which the library does not expose. This is the free category on
a graph: one edge from Start for each root, and for each segment one edge
from Directory to itself and one from Directory to File. The monoid of
relative directories is the arrows from Directory to itself.

One associativity law over every composable triple, and one identity law,
then replace the separate laws for the monoid, the action and the file
append. The category shapes the tests and the explanation. It is not part
of the public API.

## Laws that identify the right append

| Law | Statement | Swapped operands | Drops the second path |
| --- | --- | --- | --- |
| Associativity and identity | as usual | Missed | Missed |
| Fold | `fold(f, a . b) = fold(f, a) * fold(f, b)` for a monoid that does not commute, such as strings | Caught | Caught |
| Strip prefix | `strip(a, a . b) = b`, and if `strip(a, p) = b` then `a . b = p` | Caught | Caught |

The first statement of each law was run on every pair of words up to three
segments long over two names. Folding with length alone misses the swapped
version, so the fold must use a monoid that does not commute.

Portable names convert to POSIX and Windows by such a fold. Test that
converting then appending equals appending then converting, and that the
empty path converts to the empty path.

`strip` lives in the tests only. Making it public is a product decision.

## Both directions of the round trip

- `parse(render(x)) = x` for every path `x`.
- `render(parse(s)) = s` for every string `s` the strict parser accepts.

A parser that accepts `a//b/` passes the first and fails the second. The
tolerant importer satisfies only the first; for it, test that importing
the rendered result changes nothing.

## Rules for the slice

1. Write each law once, as a function that takes an implementation. Run it
   on POSIX, Windows and URL paths, and later on the Effect `Combiner` and
   `Reducer` adapters, which must also agree with the core.
2. Every law suite includes the comparison with list concatenation, the
   fold law and the strip law. No suite rests on associativity and identity
   alone.
3. Keep the wrong implementations in the test suite as controls. Each must
   fail by an assertion, and the test names the property that caught it.
   Include both append mutants above and the faults that research section 6
   lists.
4. Check every string up to a stated length over a small alphabet of risky
   characters, against an independent acceptance rule.
5. Both styles of `append` agree on every generated pair:
   `append(child)(base)` equals `append(base, child)`. Run each misuse case
   in both styles.
6. Put compile-time misuse cases in separate files that the ordinary
   compilation excludes. A test runs the compiler on them and compares the
   exact error codes and lines. Research section 6 proposes
   `@ts-expect-error`, which the T01b lint profile bans.
7. Add `fast-check`, and the import rules for tests, to the T01a gate in
   this slice. Until then the gate refuses every file under `test`.
8. The written proofs are the universal argument for the monoid and the
   action. Machine-checked proofs are not planned. If one is wanted later,
   the parse and render round trip is the first candidate.

## What the library cannot see

The public documentation must say that a valid path gives no protection
against:

- symbolic links that leave a directory;
- file systems that ignore case or Unicode normalization, where two
  different paths name one file;
- a server or proxy that decodes a URL more than once;
- values forged with a cast, `any` or untyped JavaScript, and arrays altered
  to get around their type.
