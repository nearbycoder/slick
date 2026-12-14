#!/usr/bin/env bash
set -euo pipefail
arch=${SLICK_ARCH:-x86_64}
case "$arch" in
  x86_64) suffix="" ;;
  aarch64) suffix="-arm64" ;;
  *) echo "Expected x86_64 or aarch64 for Linux." >&2; exit 2 ;;
esac
dest="dist/linux$suffix"
mkdir -p "$dest"
if [[ $(uname -s) == Linux && $arch == "$(uname -m)" ]]; then
  compiler=("${CC:-cc}")
else
  compiler=(zig cc -target "$arch-linux-gnu.2.28")
fi
"${compiler[@]}" -std=gnu11 -Os -Wall -Wextra -s platforms/linux/main.c -ldl -o "$dest/Slick"
cp "$1" "$dest/index.html"
tar -C "$dest" -czf "dist/Slick-Linux$suffix.tar.gz" Slick index.html
file "$dest/Slick"
