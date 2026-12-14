#!/usr/bin/env bash
# Exercise native compiler maps using the actual packer and engine.
set -euo pipefail
root=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."
mkdir -p .cache
work=$(mktemp -d .cache/maps.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
case "$(uname -sm)" in
  'Darwin arm64') host=macos-arm64 ;;
  'Linux x86_64') host=linux-x64 ;;
  'Linux aarch64') host=linux-arm64 ;;
  *) echo "Need Apple silicon, Linux ARM64 or Linux x64." >&2; exit 2 ;;
esac
compiler="$root/bootstrap/seeds/oil-$host"
if [[ $host == macos-arm64 ]]; then
  "$root/bootstrap/targets/macos/rebuild.sh" --maps "$work/compiler"
  compiler="$work/compiler/oil-macos"
fi
"$root/bootstrap/tools/oaddr/build.sh" "$work/oaddr" "$host"

check_image() {
  local id=$1
  shift
  "$compiler" build "$@" -o "$work/$id-plain"
  "$compiler" build --map "$work/$id.map" "$@" -o "$work/$id"
  cmp "$work/$id" "$work/$id-plain"
  "$work/oaddr" --image "$work/$id" --lines "$work/$id.map" >"$work/$id.lines"
}
check_location() {
  local id=$1 name=$2 path=$3 pc line
  pc=$(awk -v fn="$name" '$3==fn {print $1;exit}' "$work/$id.lines")
  line=$(awk -v fn="$name" 'index($0,"fn "fn"(")==1 {print NR;exit}' "$path")
  if [[ -z $pc || -z $line ]]; then
    echo "Missing $name in $path or the $id map" >&2; exit 1
  fi
  "$work/oaddr" --image "$work/$id" "$work/$id.map" "$pc" | tee "$work/resolved"
  grep -Fq "$path:$line:" "$work/resolved"
}
check_image pack tools/oil/json/{strings,parse,navigation}.oil tools/oil/codec/{common,base64}.oil tools/pack.oil
check_location pack split_project tools/pack.oil
"$work/pack" >"$work/sources"
grep -Fxq engine/layout.oil "$work/sources"
sources=()
while IFS= read -r file; do
  if [[ $file != examples/beat/main.oil ]]; then sources+=("$file"); fi
done <"$work/sources"
check_image engine "${sources[@]}" tests/check.oil
check_location engine launch engine/platform.oil
check_location engine batches engine/gpu/batch.oil
check_location engine update_game examples/beat/game.oil
check_location engine studio_request studio/editor.oil
"$work/engine"
if [[ -n ${2:-} ]]; then
  mkdir -p "$2"
  cp "$work"/{pack,engine}{,.map,.lines} "$2/"
fi
echo "Mapped and plain $host builds match. Packer, engine, game and Studio addresses resolve."
