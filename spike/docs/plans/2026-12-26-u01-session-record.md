# U01 session record

Task: [U01](2026-12-27-u01-upload-names-task.md), with a spike as a patch. On 2026-12-26 the owner approved one task review and four launches.

| Step | Client | Result |
| --- | --- | --- |
| Task review my5b9gv4-nohd96 | Claude, $1.29 | Thirteen findings. One was a gap in the spike: `Ｓ` (U+FF33) with a separate caron passed, and normalization makes `Š` of it |
| Implement my5bkyl5-kwlf9l, launch 1 | Codex | The whole task, from the spike |
| Review my5c8a3y-cid9u3, launch 2 | Claude, $1.36 | Five findings on readability, and no fault in behavior |
| Correction my5ceohr-hfar1a, launch 3 | Codex | All five |
| Review my5ck8zz-6ep10y, launch 4 | Claude, $0.88 | One finding, a false sentence in the public comments. The owner overruled it for the session. It is fixed in a commit of its own |

## Results

- GitHub run 52055065510 passed the tree of launch 1 on all eight jobs. The final tree passed the local check: 2,201 tests.
- Windows Server 2025 and Windows 11 on ARM gave the same replacements for every character from U+0080 to U+FFFF, except surrogates, on 137 code pages (run 52049408622). The table in `test/facade/code-pages.fixtures.ts` has those that become a separator, a dot or a colon.
- The coordinator compared 637,420 names with the spike and with 1.0.1. The answers equal those of the spike. No name that 1.0.1 refused is accepted or has another failure.
- The coordinator broke the rules on purpose in 31 ways. An assertion failed each time.

## What went wrong, and why

- 1.0.1 accepts `´`, which becomes `/` on the code page for Greek. Its list of look-alikes was written by hand, and its tests used the same list. An agent that compared the README with Microsoft's tables found it. The tests now use what Windows itself answers.
- The first probe on Windows gave false answers, because .NET converted each character before Windows saw it. The second one checks three known characters first and stops if they arrive changed.
- The first rules missed names that are normalized before they are converted. Two deliberate defects that no test caught showed it. The review of the task found one more case, a letter with a separate accent.
- The false sentence of the last review was the coordinator's. Codex had to copy it word for word, so nobody else checked it before the review.

## Limits that stay

- A name can still become a path to a subfolder, as `aŠb.pdf` does on page 860. It stays below its folder.
- `uploadSegment` refuses harmless names such as `Škoda.pdf`, because Hodos cannot see what a program does with a name later.
- Page 932 writes some Japanese characters as two bytes, of which the second is the byte of `\`. A program that reads such a name byte by byte can see a separator. Hodos accepts these names.
- The table is what two versions of Windows answered on one day. The test on real Windows fails if an answer changes.

## Account of session my5bkkxy-trqdm9

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my5bkyl5-kwlf9l), 24 paths
2. correction 1 (op my5ceohr-hfar1a), 18 paths
