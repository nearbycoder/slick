#!/usr/bin/env bash
# Check the actual shipped payloads after ./slick package all.
set -euo pipefail
cd "$(dirname "$0")/.."
reference=${1:-dist/index.html}
compare_zip() {
  unzip -p "$1" "$2" | cmp - "$reference"
  echo "Verified $1"
}
for kind in macos ios; do codesign --verify --strict "dist/$kind/Slick.app"; done
compare_zip dist/Slick-macOS.zip Slick.app/Contents/Resources/index.html
compare_zip dist/Slick-iOS-Simulator.zip Slick.app/index.html
compare_zip dist/Slick-iOS-Device-unsigned.zip Slick.app/index.html
compare_zip dist/Slick-Windows.zip index.html
compare_zip dist/android/Slick.apk assets/index.html
for suffix in "" "-arm64"; do
  file="dist/Slick-Linux$suffix.tar.gz"
  binary="dist/linux$suffix/Slick"
  tar -xOzf "$file" index.html | cmp - "$reference"
  tar -xOzf "$file" Slick | cmp - "$binary"
  arch=x86-64
  if [[ -n $suffix ]]; then arch=aarch64; fi
  [[ $(file "$binary") == *"$arch"* ]] || { echo "Expected $arch in $file" >&2; exit 1; }
  echo "Verified $file"
done
file dist/{macos/Slick.app/Contents/MacOS/Slick,ios/Slick.app/Slick,ios-device/Slick.app/Slick,windows/Slick.exe,linux/Slick,linux-arm64/Slick}
