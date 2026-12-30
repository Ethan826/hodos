# G02b session record

Task: [G02b](2026-12-27-g02b-values-claims-disk-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches, and one launch more after launch 1.

| Step | Client | Result |
| --- | --- | --- |
| Task review my6dyfa1-e1nvjz | Claude, $1.54 | Eight findings, no blocker. `combineAll(new String(""))` still gave the empty directory, and no test checked the order or the fixed seed |
| Implement my6e6g23-t8jycf, launch 1 | Codex | The whole task, and then "Work incomplete", because one disk test failed in its sandbox. The owner approved a back-up, and the work came back as a logged change |
| Implement my6eokv6-rlique, launch 2 | Codex | One loophole in the claims gate, and comments |
| Review my6f2agh-yyxqf7, launch 3 | Claude, $1.44 | Six minor findings. Five were taken. The sixth was wrong, because `fc.sample` of fast-check 5.0.1 returns a promise |
| Correction my6f7cla-s0st10, launch 4 | Codex | All five |
| Review my6fm2rg-gyblhu, launch 5 | Claude, $0.98 | Five small points on the gates. The owner overruled them for the session. They are fixed in a commit of their own |

## Results

- The tree of the last correction passed the local check with 2,335 tests, none skipped, and all ten jobs on GitHub (run 52181808006), the speed tests and the random run included.
- The coordinator planted 11 defects in each of three trees. All were caught.
- The disk test creates 226 files on Linux and 220 on Windows. No accepted name was refused, changed or put in another place. macOS refuses a name with a character that Unicode has not assigned.
- `combineAll` looks for empty places now. For 1,000 paths it takes about 85 microseconds, where it took 23.

## What went wrong, and why

- macOS refuses the name `n\u0378z` with `EILSEQ`. A sandbox that denies everything first answers `EPERM` before the disk does. Nobody had tried the test in such a sandbox before the launch. The coordinator tries tests that depend on the system there now.
- The spike of issue 60 was made beside this session. An older list of attacks still said that the name is accepted, and the first test run had left that file out. All prepared changes now go through one local check together.

## Account of session my6e68go-dbljuq

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my6e6g23-t8jycf), 33 paths
2. back-up to the start, 33 paths
3. logged change with the work of launch 1 (op my6eo8zs-ll9wov), 33 paths
4. implementer (op my6eokv6-rlique), 7 paths
5. correction 1 (op my6f7cla-s0st10), 6 paths
