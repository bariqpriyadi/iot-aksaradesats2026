#!/usr/bin/env bash
# Create annotated git tags for versions that do not have one yet:
#  1. commits listed in scripts/version-tags.txt (history before the convention)
#  2. every commit whose subject starts with "vX.Y.Z:"
# Run by .github/workflows/tag.yml; safe to run again (existing tags are kept).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git fetch --tags --quiet origin || true

made=0
tag() { # <commit> <tag> <message>
  if git rev-parse -q --verify "refs/tags/$2" >/dev/null; then return; fi
  git tag -a "$2" "$1" -m "$3"
  echo "tag $2 → $(git rev-parse --short "$1")"
  made=$((made + 1))
}

while read -r sha ver msg; do
  [[ -z "$sha" || "$sha" == \#* ]] && continue
  git cat-file -e "$sha^{commit}" 2>/dev/null && tag "$sha" "$ver" "$ver: $msg"
done < scripts/version-tags.txt

while IFS=$'\t' read -r sha subject; do
  if [[ "$subject" =~ ^(v[0-9]+\.[0-9]+\.[0-9]+): ]]; then
    tag "$sha" "${BASH_REMATCH[1]}" "$subject"
  fi
done < <(git log --format=$'%H\t%s' --reverse)

echo "$made tag baru"
