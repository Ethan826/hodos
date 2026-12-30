# U02 session record

Task: [U02](2026-12-27-u02-upload-signs-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches.

| Step | Client | Result |
| --- | --- | --- |
| Task review my5f949u-hxgflm | Claude, $2.16 | Twelve findings. Two were gaps in the spike: `%7eroot` passed, and `™` counted as two characters in a short name |
| Implement my5oiakc-s79ldl, launch 1 | Codex | The whole task, from the spike. It closed four more gaps, such as `GIT～1•TXT`, where a page also supplies the dot |
| Review my5p2ens-22gkkb, launch 2 | Claude, $1.36 | Five findings. The major one was three missing tests |
| Correction my5p80lc-hko98d, launch 3 | Codex | All five |
| Review my5pglxm-jqxlto, launch 4 | Claude, $0.95 | One finding, a comment that left out two characters. The owner overruled it for the session. It is fixed in a commit of its own |

## Results

- The final tree passed the local check: 2,212 tests, none skipped. The speed tests, real Windows and Node 22 have not run on it yet.
- Windows Server 2025 and Windows 11 on ARM gave the same answers for every character from U+0080 to U+FFFF, except surrogates, on 137 code pages (run 52062204432). `tools/gates/code-page-signs.txt` has those that become `~`, `-`, `%`, a hexadecimal digit or `u`.
- The coordinator compared 400,000 generated names with the spike and with 1.1.0. No name that either refused is accepted, and no name that 1.1.0 refused has another failure.
- The coordinator broke the rules on purpose in 108 ways. A test failed for 106. The other two change no answer.
- A check of an ASCII name takes about 2 microseconds, as in 1.1.0. `議事録：最終版.docx` takes 12 where it took 2, and 120 times `é` takes 69 where it took 6.

## What went wrong, and why

- 1.1.0 accepts `a%2ƒb`, which becomes `a%2fb`. The probe of 2026-12-26 asked Windows only about `/`, `\`, `.` and `:`, and no test decoded a name after converting it. The gate now asks for every character that a rule depends on, and a new test runs names through normalizing, converting and decoding.
- The first chain test looked only for new separators. Nineteen of 91 planted defects got through, and it is stricter since.
- The chain test did not contain the characters of the four gaps that Codex found. It does now, and finds each of the four by itself.

## Limits that stay

- A name such as `còn.txt` can become the name of a Windows device. The owner keeps it accepted, because the word is common in Vietnamese.
- A program that splits `ñ` into `n` and an accent, and then converts the name, can make `Nin~1.txt` of `Niñ1.txt`. The usual spelling stays accepted.
- `uploadSegment` refuses harmless names such as `1～3.pdf`, `─ notes.txt` and `～メモ～.txt`.

## Account of session my5oh4h4-2ynq44

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my5oiakc-s79ldl), 25 paths
2. correction 1 (op my5p80lc-hko98d), 18 paths
