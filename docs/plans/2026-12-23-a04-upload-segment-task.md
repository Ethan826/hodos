# A04: a stricter check for names from strangers

Approved by the owner on 2026-12-23, with its README section. Terms: one Codex task review, then at most
seven paid launches and two corrections, with each round tested through the temporary branch `probe/a04`. The
owner reads the change to `src` before the first paid review. If everything passes and no finding needs a
decision of the owner, the approval also covers closing, landing, pushing `main` and deleting that branch.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md` and
[the design](2026-12-23-a04-upload-segment-design.md) first. Load the skills `readable-functional-code`
(with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture` from
`.claude/skills`.

## Problem

`segment` accepts every name that a system can store. For a name that a stranger chose, such as that of an
uploaded file, that is too much: `.htaccess`, `-rf`, `a%2fb` and names with invisible characters pass.

## Task

Add `uploadSegment` and `safeUploadSegment` to `posix`, `win32` and `url`, with the rules of the design, in its
order. Add the README section below. Nothing that the library accepts or refuses today changes.

```ts
readonly uploadSegment: (text: string) => Segment<T>
readonly safeUploadSegment: (text: string) =>
  SafeResult<Segment<T>, InvalidUploadSegment>
```

## Rulings (settled)

1. (Owner, 2026-12-22) The name is `uploadSegment`, and the failure type `InvalidUploadSegment`. A checked name
   has no type of its own.
2. (Owner, 2026-12-22) A look-alike is refused only if it can become a folder separator or a dot name. The yen
   and won signs, every leading dot and Japanese variant selectors are refused. The limit is 255 bytes in UTF-8.
3. (Owner, 2026-12-23) A first character that NFKC turns into one dot is refused.
4. (Owner, 2026-12-23) An escape of `%`, of a digit or of a letter from A to F is refused.
5. (Owner, 2026-12-22, for A03) The function throws, and its safe form returns a `SafeResult`. Failures have
   `code`. The thrown error and its message are those of the other functions.
6. (Coordinator) The length is checked first, and no other rule runs on a text that is too long. NFKC takes
   quadratic time. `firstFault` runs every rule and then takes the first fault, so a place at the head of its list
   is not enough.
7. (Coordinator) The rules are the same on all three targets, and `win32.segment` and this check share one
   function for the Windows rules.
8. (Coordinator) `refuseMatch`, and the part of `admit` that seals a name, take the type of the reason as a
   parameter. No other behavior of `segment-rules.ts`, `segment.ts` and `win32-names.ts` changes.
9. (Coordinator) `Constructors` has 30 lines, which is the limit, so the two signatures go in an interface that it
   extends. One `switch` over all fifteen reasons is over the limit of eight branches: split it by kind of reason.
10. (Coordinator) `index` counts UTF-16 units of the text that was given. A fault found in the NFKC form is
    `LookAlikeName` and has no index.
11. (Coordinator) The comments give the rules with their reasons and sources, in the style of `docs/code-style.md`.
    The comment on `safeUploadSegment` says what the check refuses, whom that costs, and what it does not stop.
    It is the same on all three targets.
12. (Coordinator) The core has no `TextEncoder`. Bytes are counted from the string units, with two for each half of a
    surrogate pair, also when it stands alone.
13. (Owner, 2026-12-22, for A03) `DotSegment` holds `.` or `..`, here too. No other text of the caller is in a failure (F1).
14. (Coordinator) The promise on escapes is about ASCII. Escapes of other characters pass, as the design says (F2). Its exact
    terms for the first character, short names, scripts and emoji are those of the trial (F9).
15. (Coordinator) Rules 8 and 9 use one pattern for escapes (F10).
16. (Coordinator) The coordinator opened every source of the design on 2026-12-23. Comments may cite them for what the design
    says, without opening them again (F12).

## Input domain

Every text, including empty text, unpaired surrogates and text of any length. Values made with a cast stay
outside the promise.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| Every name of [the list](2026-12-23-a04-names.md) gets its exact answer, on all three targets | Any rule is weakened, or two rules change places. The coordinator repeats the 56 changes of the trial that an answer can show (F5) |
| Each name of the attack table has a fourth answer, for this check, written by hand and compared exactly. The test also states that 96 of 119 are refused | The same |
| A text that is too long is refused before any other rule runs | The length moves into the list with the other rules. The test runs `safeUploadSegment` in a process of its own on 300,000 alternating accents (U+0301, U+0316), under the 12 seconds that the cost tests allow. NFKC took 3 seconds for 100,000 and grows with the square, so the change goes past the limit. That a cheap rule does not run early shows in no answer: the reviewer reads the code for it (F4) |
| An accepted name is a valid name of `segment` on every target, with the same text | The Windows rules are left out. The text is normalized: the list has names in decomposed form |
| No accepted name gives a separator, a colon, an ASCII control character or a new dot, however often its ASCII escapes (`%00` to `%7F`) are decoded | The escape of `%` is accepted. The test tries every string of up to five of `0 2 3 5 6 % c e f` after an `a`, with a decoder of its own that repeats until nothing changes. `a%252f` is one of them (F3) |
| No accepted character gives a separator or a dot name by NFC, NFD, NFKC or NFKD | U+FF0F passes. The test tries every Unicode character, alone, before a no-break space and before `a` |
| The throwing form throws the failure that the safe form returns, and no text is in it | The `cause` is left out. The text is added to the failure |
| A reason without a code does not compile | A reason is added to the core's type |
| `parse` and `segment` of each target do not bundle the rules of this check, and `uploadSegment` does | `segment` uses them. The test looks for text that only this check has, such as `LookAlikeName`, in a gate test of its own, because `tree-shaking.test.ts` has 242 lines (F6) |
| `segment` answers as before | It uses the rules of this check: `.htaccess` is refused |
| The README example prints what the page says | A printed line is changed |

## What else changes

**README.** In the section "What Hodos does not protect against", begin the sentence on length with "Except in
`uploadSegment`, Hodos sets no limit on length". Replace the sentence "One more function is planned for 1.0. `uploadSegment` will be a stricter check for file
names from strangers." so that the paragraph begins with "Optional entry points for". Add this section after "URL paths":

~~~markdown
## Names from strangers

`segment` accepts ordinary names, and some of those are dangerous when a
stranger chooses them. For the name of an uploaded file, use
`uploadSegment`, or `safeUploadSegment` for a result. Each target has both,
with the same rules:

```ts
import { posix } from "./src/facade/index.ts"

const names = ["Q3 report.pdf", "これは何？.txt", ".htaccess", "a%252fb"]

for (const name of names) {
  const checked = posix.safeUploadSegment(name)
  console.log(checked.success ? "accepted" : `refused: ${checked.error.code}`)
}
```

```text
accepted
accepted
refused: LeadingCharacter
refused: EscapedCharacter
```

It refuses every name that `win32.segment` refuses, and also names that start
with a dot, a dash, `~` or a space, marks that turn the direction of the text,
invisible characters where neither the script nor an emoji needs them,
look-alikes of `/`, `\` and `..`, escapes such as `%2f`, and names over 255
bytes. Letters of every script pass, and so do most emoji.

Some harmless names are refused too: `.gitignore`, `請求¥5000.pdf`, and names
that were escaped before they were sent, such as `50%25%20off.pdf`.

The check does not look at what a file contains, and it accepts `page.php` and
`setup.exe`. `1½ cups.txt` passes, although two old programs in a row can turn
`½` into `1/2`. The safest way is to store an upload under a name that you
generate, and to keep the checked name only to show it.
~~~

**`docs/architecture.md`** if a sentence there is no longer true. **`docs/research.md`** is the coordinator's.

**Existing tests that state the public surface, and change:** `opacity.test.ts`, `facade-types.test.ts`, the roles in
`attack-readers.ts`, and in `tree-shaking.test.ts` the two rows for the whole `posix` and `url` namespaces, which now hold
the Windows rules. In the trial these six tests failed, and the other 931 passed. No other row of `tree-shaking.test.ts` changes.

**The attack table (F7, F8).** `NameAttack` gets the fourth answer, `judgeName` compares it, and `attack-readers.ts` runs both
forms on all three targets, or the test that every reader meets every attack fails. Six rows that this check accepts say that
"the stricter check for names from strangers refuses it": `$MFT`, the fullwidth colon, the ratio sign, the fullwidth device, the
fullwidth quotation mark, and the space that does not break. Give them a reason that is true. The others keep theirs.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `docs/plans`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries, and no change to the lint.
- No test loses a case. Install nothing, make no commit and use no network.

## Done when

The implementer's work is complete when the checks that they can run have passed and the handoff is written. What is left
to the coordinator (the runs on the runners, the mutants) goes under the heading "For the coordinator". The final message has
the words "Work incomplete" only if the implementer stopped before their own work was done.

- `bun run check` passes on macOS with more than 937 tests and none skipped. The coordinator runs it on the four runners.
- For new behavior, the test was seen to fail before the code existed. For behavior that must not change (`segment`, `parse` and their
  bundles) the test passes from the start, and the named change shows that it can fail. The handoff says which is which (F13).
- The handoff lists each file changed and why, each command with its exit code, and any question.

## For the reviewer

Look for a rule that runs on a text that is too long, a comment that promises more than the design's "What it still does not
stop" allows, a rule stated in two places, and a name that the design accepts and the code refuses.

## Task review

Codex reviewed this task on 2026-12-23 (my0z8cy4-pqzvpe) and made 13 findings. The coordinator settled all of them. None
changes what the check accepts or refuses. The table of names grew by 27 rows, each with the trial's answer.
