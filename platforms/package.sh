#!/usr/bin/env bash
# All shells load the same offline page. An exported Studio game works too.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
target=${1:-all}
page=${2:-dist/index.html}
if [[ ! -f $page ]]; then echo "Missing HTML input: $page" >&2; exit 2; fi
mkdir -p dist .cache
case "$target" in
  all) for os in macos ios ios-device android linux linux-arm64 windows; do "$0" "$os" "$page"; done ;;
  macos|ios|ios-device) platforms/apple/build.sh "$target" "$page" ;;
  linux|windows|android) "platforms/$target/build.sh" "$page" ;;
  linux-arm64) SLICK_ARCH=aarch64 platforms/linux/build.sh "$page" ;;
  *) echo 'Expected macos, ios, ios-device, android, linux, linux-arm64, windows or all.' >&2; exit 2 ;;
esac
