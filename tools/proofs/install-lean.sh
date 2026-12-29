#!/bin/sh
# Unpacks the Linux release of the Lean version in proofs/zipper/lean-toolchain
# and puts it on the path of a GitHub job. It checks the digest also when the
# archive comes from the cache.
# Usage: sh tools/proofs/install-lean.sh FOLDER SHA256
set -eu
folder=$1
digest=$2
toolchain=$(cat "$(dirname -- "$0")/../../proofs/zipper/lean-toolchain")
version=${toolchain#leanprover/lean4:v}
archive=$folder/lean.tar.zst
if [ ! -f "$archive" ]; then
  curl --fail --silent --show-error --location --retry 3 --output "$archive" \
    "https://github.com/leanprover/lean4/releases/download/v$version/lean-$version-linux.tar.zst"
fi
printf '%s  %s\n' "$digest" "$archive" | sha256sum --check --strict
mkdir -p "$folder/lean"
tar --extract --zstd --file "$archive" --directory "$folder/lean" --strip-components 1
test -x "$folder/lean/bin/lean"
printf '%s\n' "$folder/lean/bin" >>"$GITHUB_PATH"
