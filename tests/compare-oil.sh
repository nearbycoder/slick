#!/usr/bin/env bash
# Compare a pinned Git revision in an OIL checkout without editing that
# checkout, Slick's vendored compiler or published snapshots.
set -euo pipefail
if (($# < 1)); then echo "Usage: tests/compare-oil.sh OIL_CHECKOUT [REVISION]" >&2; exit 2; fi
root=$(cd "$1" && pwd)
if ! revision=$(git -C "$root" rev-parse --verify --quiet --end-of-options "${2:-HEAD}^{commit}"); then
  echo "Revision ${2:-HEAD} is missing from $root. Supply a checkout containing the candidate commit or tag." >&2
  exit 2
fi
cd "$(dirname "$0")/.."
unset OIL_SEED OIL_ROOT
case "$(uname -sm)" in
  'Darwin arm64') host=macos-arm64 ;;
  'Linux x86_64') host=linux-x64 ;;
  'Linux aarch64') host=linux-arm64 ;;
  *) exit 2 ;;
esac
./slick check
report=".cache/comparison/$revision"
mkdir -p "$report"
work=$(mktemp -d .cache/compare.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
git -C "$root" archive "$revision" -- bootstrap | tar -xf - -C "$work"
candidate="$work/bootstrap"
if command -v sha256sum >/dev/null; then hash=(sha256sum); else hash=(shasum -a 256); fi
(cd "$candidate" && "${hash[@]}" -c SHA256SUMS)
echo "Comparing $revision with the Slick pin"
"$candidate/examples/wasm-compiler/build.sh" "$work/build"
compiler="$work/build/oil-wasm"
seed="$candidate/seeds/oil-$host"
lib="$candidate/lib"
"$seed" build "$lib/collections/arena.oil" "$lib/keymap/keymap.oil" \
  "$lib/keymap/tests/"{contracts,model}.oil -o "$work/keymap"
"$work/keymap"
echo "Native OIL keymap contracts passed"
tests/maps.sh "$work" "$report/$host" | tee "$report/maps.txt"
# The native and Wasm parsers can disagree on a parameter named run.
# Record both diagnostics without blocking the rest of the comparison.
for parser in native wasm; do
  if [[ $parser == native ]]; then driver=("$seed" build); else driver=("$compiler" --runtime --locations); fi
  if "${driver[@]}" tests/syntax.oil -o "$work/syntax-$parser" >"$report/$parser.txt" 2>&1; then
    echo "Accepted 'if run' in $parser" | tee "$report/$parser.txt"
  else
    echo "Rejected 'if run' in $parser"
    cat "$report/$parser.txt"
  fi
done
pack=".cache/slick-$host/pack"
sources=()
while IFS= read -r file; do sources+=("$file"); done < <("$pack")
"$compiler" --runtime --locations "${sources[@]}" -o "$work/candidate.wasm"
"$pack" "$work/candidate.wasm" "$work/candidate.html" "$work/build/compiler.wasm" assets/art/*.svg
tests/check.sh "$seed" "$compiler" "$work" "$pack"
cp "$work/candidate.wasm" "$work/candidate.html" "$report/"
cp "$work/build/compiler.wasm" "$report/compiler.wasm"
node tests/compare.mjs "$report"
