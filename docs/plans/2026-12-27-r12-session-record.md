# R12 session record

Task: [R12](2026-12-27-r12-writing-reading-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches. All four were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my6l1x3s-6j1g0q | Claude, $1.61 | Five findings, answered in the task |
| Implement my6l8eqe-z7ounw, launch 1 | Codex | The whole task, in 32 files |
| Review my6lmb65-j8m4gf, launch 2 | Claude, $1.26 | Nine findings. The two major ones are one matter: the check of a route was stricter than ruling R3 allows |
| Correction my6ltl2n-h4wbzu, launch 3 | Codex | All nine corrected. Both halves of the values are now checked before any conversion runs |
| Review my6mpmwf-19c7kl, launch 4 | Claude, $1.33 | No wrong behavior. Five findings, one of them major: a missing test. The owner allowed overruling all five (decision 170). They are corrected in session R13, where a review reads them |

## Results

- The final tree 531a1ef5 passed all eight jobs on GitHub (run 52203988213), the speed tests included. The commit has the same tree.
- Both reviews opened all 32 changed files. The coordinator checked this in their logs with `coverage.py`.
- The coordinator planted 29 defects in the tree of each launch that changed files. The tests caught all of them.
- With the code of the later sessions on top, 435 tests and 67 tests of the gates pass.

## What went wrong, and why

- No test noticed a reader that runs the conversions of a program before it knows that the URL belongs to the route, and then drops the result. The coordinator had planted a defect of this kind, but that one also reported another failure, and so the tests caught it. A planted defect has to break one rule and nothing else. The new test counts the calls.

## Account of session my6l7xqu-cg3ih1

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my6l8eqe-z7ounw), 32 paths
2. correction 1 (op my6ltl2n-h4wbzu), 14 paths
