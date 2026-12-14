#!/usr/bin/env bash
set -euo pipefail
mkdir -p .cache/webview2 dist/windows
version=1.0.4370.26
sha=1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4
if [[ ! -f .cache/webview2.zip ]]; then
  curl -fsSL --retry 3 "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -o .cache/webview2.zip
fi
if command -v sha256sum >/dev/null; then hash=(sha256sum); else hash=(shasum -a 256); fi
printf '%s  %s\n' "$sha" .cache/webview2.zip | "${hash[@]}" -c - >/dev/null
unzip -qo .cache/webview2.zip build/native/include/WebView2.h build/native/x64/WebView2Loader.dll LICENSE.txt -d .cache/webview2
zig cc -target x86_64-windows-gnu -std=gnu11 -Os -s -municode -Wl,--subsystem,windows -Iplatforms/windows \
  -isystem .cache/webview2/build/native/include platforms/windows/main.c \
  -lshlwapi -lshell32 -lole32 -luser32 -luuid -o dist/windows/Slick.exe
cp "$1" dist/windows/index.html
cp .cache/webview2/build/native/x64/WebView2Loader.dll dist/windows/
cp .cache/webview2/LICENSE.txt dist/windows/WebView2-LICENSE.txt
(cd dist/windows && zip -q -9 ../Slick-Windows.zip Slick.exe index.html WebView2Loader.dll WebView2-LICENSE.txt)
file dist/windows/Slick.exe
