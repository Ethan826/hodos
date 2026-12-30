# Prose gate

`bun run prose` runs `tell_lint.py` over the repository's Markdown files and
fails when the linter reports a blocking finding. `bun run check` includes it.
It needs Python 3.9 or later.

`tell_lint.py` and `tell_rules.json` are copied unchanged from
`skills/humanized-prose-review/scripts/` in the Skills repository, at commit
`35cfb445a118f46c4f16a5627df216293b014813`. Do not edit the copies. To update
them, copy both files from one commit and change the commit above.

`check.sh` does not cover:

- `.claude/skills`, which contains copies from the Skills repository
- `docs/plans`, which contains the tasks and records of past sessions
- `docs/research.md` and the three audits in `docs`, which were written before
  the gate and have findings.
