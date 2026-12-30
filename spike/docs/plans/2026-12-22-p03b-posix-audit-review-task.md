# P03b: finish and review the audit of POSIX text

Status: approved by the owner on 2026-12-22.

This session continues [P03](2026-12-22-p03-posix-as-implemented-task.md). Read
that task first. Its input domain, rulings 1 to 13, promises and rules all
apply here, and so do the owner's answers in it.

## Read this first: the worktree holds two layers of work

Both are uncommitted, and no independent reviewer has read either.

| Layer | Author |
| --- | --- |
| The core helpers on `main`, and POSIX text (parts A and B of P03) | The coordinator, outside Tarlatan |
| The audit: corrections of three defects, added tests, and `docs/p03-audit.md` | Codex, in session mxz61fwz-cl3cdg |

That session's one attempt ended as incomplete, for two reasons. It asked a
question that ruling 14 answers, and its sandbox could not run mutants, which
the coordinator has since run (ruling 15). The session was closed as abandoned
and its work kept.

## Task

1. Apply ruling 14.
2. Bring `docs/p03-audit.md` up to date with rulings 14 and 15. Record results
   as they are, and who ran them.
3. Change nothing else, unless a check fails or you find a defect while doing
   this. Then correct it as P03 says, and list it in the handoff.

## Rulings (settled)

14. Owner, 2026-12-22: `flow` does not pass on a receiver (`this`), as Effect's
    does. The helper is internal and joins functions that do not use one. Say
    this in its TSDoc and leave the code as it is. Ruling 3 of P03 has this one
    exception.
15. Coordinator, 2026-12-22: the mutants that the audit proposed were run
    outside the sandbox, one at a time, on a copy of the audited code, under
    limits of 45 seconds and 1,536 MiB. All 36 failed an assertion. The
    unchanged code passed the same tests. On the first run two entries passed
    the memory limit, the unchanged code among them, because each ran every
    test file at once. They were run again in smaller groups.
16. Coordinator, 2026-12-22: if a question comes up, answer it by the stricter
    reading, finish the task, and put the question in the handoff under
    "Questions". Report the work as incomplete only when it cannot be finished.

## For the reviewer

Read both layers whole: every file in the two tables of P03 and every
uncommitted file here. Judge the code, the tests, the TSDoc and the claims in
`docs/p03-audit.md` for yourself. The coordinator wrote the first layer and has
an interest in it, so do not take its word, or the audit's, for anything that
you can check.

## Done when

- `bun run check` passes. It ran 415 tests before this session.
- The handoff lists each file changed and why, each command with its exit code,
  and any question.

Closing, landing and pushing come back to the owner.
