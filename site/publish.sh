#!/usr/bin/env bash
# Publish only the compiled site. Keep the source branch and its index intact.
set -euo pipefail
cd "$(dirname "$0")/.."
./slick site
head=$(git rev-parse --short HEAD)
repo=$(git rev-parse --absolute-git-dir)
temp=$(mktemp -d "$PWD/.cache/pages.XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
tree=$(
  cd dist/site
  export GIT_INDEX_FILE="$temp/index" GIT_DIR="$repo" GIT_WORK_TREE="$PWD"
  git read-tree --empty
  git add -f --all -- .
  git write-tree
)

branch=refs/heads/gh-pages
args=("$tree" -m "Publish Slick from $head")
remote=$(git ls-remote --heads origin "$branch")
if [[ -n $remote ]]; then
  git fetch --quiet --no-tags origin "$branch"
  parent=$(git rev-parse FETCH_HEAD)
  if [[ $tree == "$(git rev-parse "$parent^{tree}")" ]]; then
    echo "The published site is up to date."
    exit 0
  fi
  args+=(-p "$parent")
fi
commit=$(git commit-tree "${args[@]}")
git push origin "$commit:$branch"
