#!/usr/bin/env bash
# Prose gate: runs tell_lint.py over the Markdown files that Git tracks or has
# not ignored, except the folders and files listed below. A blocking finding
# fails the check. With arguments, it checks exactly those files instead.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "$#" -eq 0 ]; then
  files=()
  while IFS= read -r -d '' file; do files+=("$file"); done < <(
    git ls-files -z --cached --others --exclude-standard -- '*.md' \
      ':!.claude/skills/**' ':!docs/plans/**' \
      ':!docs/research.md' ':!docs/p03-audit.md' \
      ':!docs/p04-audit.md' ':!docs/p05-audit.md')
  [ "${#files[@]}" -gt 0 ] || { echo "prose: no Markdown files found" >&2; exit 2; }
  set -- "${files[@]}"
fi

status=0
for file in "$@"; do
  python3 tools/prose/tell_lint.py "$file" || status=1
done
echo "prose: checked $# file(s)"
exit "$status"
