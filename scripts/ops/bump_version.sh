#!/bin/bash
# Bump the site version and rebuild what embeds it, so a release never ships a stale index.html.
# Usage: scripts/ops/bump_version.sh 0.1.109
# Updates VERSION and README.md line 5, then runs scripts/build.py (index.html carries the version in
# explorer.js?v=). Add the CHANGELOG.md section and the sub-page ?v= tags yourself.
set -eu
NEW=${1:?usage: bump_version.sh X.Y.Z}
[[ $NEW =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a version: $NEW"; exit 1; }
cd "$(git rev-parse --show-toplevel)"
OLD=$(tr -d '\n' < VERSION)
printf '%s\n' "$NEW" > VERSION
sed -i "5s/$(printf '%s' "$OLD" | sed 's/\./\\./g')/$NEW/" README.md
grep -q "V$NEW" <(sed -n 5p README.md) || { echo "README.md line 5 did not change"; exit 1; }
python3 scripts/build.py >/dev/null
grep -q "explorer.js?v=$NEW" index.html || { echo "index.html was not rebuilt"; exit 1; }
echo "version $OLD -> $NEW; index.html rebuilt"
