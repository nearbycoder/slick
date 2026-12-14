#!/usr/bin/env bash
set -euo pipefail
seed="$1" compiler="$2" scratch="$3" pack="$4"
kit=()
while IFS= read -r file; do kit+=("$file"); done < <("$pack" --kit)
while IFS= read -r file; do
  "$compiler" --runtime --locations "${kit[@]}" "$file" > "$scratch/script.wasm"
  echo "Compiled $file"
done < <("$pack" --scripts)
sources=()
while IFS= read -r file; do
  if [[ $file != examples/beat/main.oil ]]; then sources+=("$file"); fi
done < <("$pack")
"$seed" build "${sources[@]}" tests/check.oil -o "$scratch/check"
"$scratch/check"
