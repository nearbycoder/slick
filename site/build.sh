#!/usr/bin/env bash
# Assemble Pages in a clean directory. Never publish unrelated local exports.
set -euo pipefail
cd "$(dirname "$0")/.."
scratch=$1
compiler=$2
pack=$3
lab=$4
docs=$5
out="$scratch/pages"
mkdir -p "$out"/{play,comet,lab/art,images}
cp site/{site.css,site.js,scenes.js} "$out/"
# Keep the displayed code and the source checked by the compiler identical.
while IFS= read -r line; do
  if [[ $line == *'<!--jump-->'* ]]; then
    printf '%s' "${line%%<!--jump-->*}"
    sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' site/jump.oil
    printf '%s\n' "${line#*<!--jump-->}"
  else
    printf '%s\n' "$line"
  fi
done < site/index.html > "$out/index.html"
cp site/images/* "$out/images/"
cp assets/icon.svg "$out/"
cp assets/font/nunito.woff2 "$out/"
cp assets/font/LICENSE "$out/font-license.txt"
cp tools/oil/LICENSE "$out/oil-license.txt"
cp dist/index.html "$out/Slick.html"

# Published games install as apps. The offline player and Studio exports
# are single files, so their pages stay free of links to a manifest.
installable() {
  local page=$1 dest=$2
  sed "/^<title>/r site/$dest/head.html" "$page" > "$out/$dest/index.html"
  cp -R site/"$dest"/* "$out/$dest/"
  rm "$out/$dest/head.html"
}
installable dist/index.html play

# Compile the second game without replacing the developer's dist/game.html.
"$pack" --project "$scratch/game.oil" "$scratch/scene.json" < examples/comet/project.json
kit=()
while IFS= read -r file; do
  kit+=("$file")
  cat "$file" >> "$out/lab/kit.oil"
  printf '\n' >> "$out/lab/kit.oil"
done < <("$pack" --kit)
"$compiler" --runtime --locations "${kit[@]}" "$scratch/game.oil" -o "$scratch/comet.wasm"
"$pack" dist/slick.wasm "$scratch/comet.html" --game "$scratch/comet.wasm" assets/art/*.svg < "$scratch/scene.json"
installable "$scratch/comet.html" comet

# Validate the example with the same kit that the page compiles in the browser.
"$compiler" --runtime --locations "${kit[@]}" site/jump.oil -o "$scratch/jump.wasm"
cp "$lab" "$out/lab/compiler.wasm"
cp tools/oil/host.mjs "$out/lab/"
cp host/{canvas,runtime,webgl,gltf}.js "$out/lab/"
sources=()
while IFS= read -r file; do
  if [[ $file != examples/beat/main.oil ]]; then sources+=("$file"); fi
done < <("$pack")
"$compiler" --runtime --locations "${sources[@]}" site/art/jump.oil -o "$out/lab/scene.wasm"
"$compiler" --runtime --locations "${sources[@]}" site/art/island.oil -o "$out/lab/island.wasm"
for file in assets/art/1{0,1,2}*.svg assets/art/130*.svg; do
  name=${file##*/}
  cp "$file" "$out/lab/art/${name%%-*}.svg"
done
./slick audio > /dev/null
cp dist/audio/jump.wav "$out/lab/"

# Render the guides and compile the OIL blocks as Studio scripts.
scripts="$scratch/guide-scripts"
mkdir -p "$out/docs" "$scripts"
cp site/docs/{docs.js,docs.css} "$out/docs/"
index="$out/docs/search.json"
printf '[' > "$index"
separator=
for file in docs/*.md; do
  if [[ $file == docs/README.md ]]; then continue; fi
  page=${file##*/}
  page=${page%.md}
  dest="$out/docs"
  if [[ $page != index ]]; then dest="$dest/$page"; fi
  mkdir -p "$dest"
  "$docs" --html "$page" "$file" > "$dest/index.html"
  printf '%s' "$separator" >> "$index"
  "$docs" --search "$page" "$file" >> "$index"
  separator=,
  "$docs" --script "$page" "$file" > "$scripts/$page.oil"
  if [[ -s $scripts/$page.oil ]]; then
    "$compiler" --runtime --locations "${kit[@]}" "$scripts/$page.oil" -o "$scripts/$page.wasm"
  fi
done
printf ']\n' >> "$index"
build_tutorial() {
  local guide=$1 path=$2 id=$3 title=$4 dimension=$5
  local dest="$out/docs/$path" source="$scripts/$guide" check="$scripts/$id"
  local project="$dest/${title// /-}.slick.json"
  mkdir -p "$dest/play"
  "$docs" --project "$id" "$source.oil" "$title" "$dimension" > "$project"
  "$pack" --project "$check.oil" "$check.json" < "$project"
  cmp "$source.oil" "$check.oil"
  "$pack" dist/slick.wasm "$dest/play/index.html" --game "$source.wasm" assets/art/*.svg < "$check.json"
}
build_tutorial first-game first-game first-pickup "First Pickup" 2
build_tutorial platformers platformers/2d ledge-hop-2d "Ledge Hop 2D" 2
build_tutorial platformers platformers/3d ledge-hop-3d "Ledge Hop 3D" 3
touch "$out/.nojekyll"
if [[ -d dist/site ]]; then mv dist/site "$scratch/previous-site"; fi
mv "$out" dist/site
echo "Built dist/site for GitHub Pages"
