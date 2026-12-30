#!/usr/bin/env bash
# Prose gate: runs tell_lint.py over the Markdown files that Git tracks or has
# not ignored, except the folders and files listed below. A blocking finding
# fails the check. With arguments, it checks exactly those files instead.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "$#" -eq 0 ]; then
  # Give an exported tree the same Git ignore and pathspec handling.
  if ! git rev-parse --git-dir >/dev/null 2>&1; then
    temporary_git=$(mktemp -d "${TMPDIR:-/tmp}/hodos-prose-git.XXXXXXXX")
    trap 'rm -rf -- "$temporary_git"' EXIT
    git init --bare --quiet --template= "$temporary_git"
    export GIT_DIR="$temporary_git" GIT_WORK_TREE="$PWD"
  fi

  files=()
  while IFS= read -r -d '' file; do files+=("$file"); done < <(
    git ls-files -z --cached --others --exclude-standard -- '*.md' \
      ':!.claude/skills/**' ':!docs/plans/**' \
      ':!docs/research.md' ':!docs/p03-audit.md' \
      ':!docs/p04-audit.md' ':!docs/p05-audit.md')
  if [ -z "${files[0]+found}" ]; then
    echo "prose: no Markdown files found" >&2
    exit 2
  fi
  set -- "${files[@]}"
fi

status=0
for file in "$@"; do
  python3 tools/prose/tell_lint.py "$file" || status=1
done
echo "prose: checked $# file(s)"
exit "$status"
