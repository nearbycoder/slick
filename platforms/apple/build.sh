#!/usr/bin/env bash
set -euo pipefail
os=$1 page=$2
work=$(mktemp -d .cache/apple.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
app="$work/Slick.app"
args=()
if [[ $os == macos ]]; then
  sdk=macosx
  target="${SLICK_ARCH:-$(uname -m)}-apple-macos13.0"
  base="$app/Contents"
  bin="$base/MacOS"
  res="$base/Resources"
  mkdir -p "$bin" "$res" "$work/Slick.iconset"
  if [[ ${SLICK_VERIFY:-0} == 1 ]]; then args+=(-D VERIFY tests/AppleVerify.swift); fi
  for size in 16 32 128 256 512; do
    for scale in 1 2; do
      pixels=$((size * scale))
      suffix=""
      if [[ $scale == 2 ]]; then suffix="@2x"; fi
      sips -s format png -z "$pixels" "$pixels" assets/icon.svg --out "$work/Slick.iconset/icon_${size}x${size}$suffix.png" >/dev/null
    done
  done
  iconutil -c icns "$work/Slick.iconset" -o "$res/Slick.icns"
  extra='<key>CFBundleIconFile</key><string>Slick.icns</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSPrincipalClass</key><string>NSApplication</string>'
else
  sdk=iphoneos
  target=arm64-apple-ios17.0
  if [[ $os == ios ]]; then sdk=iphonesimulator; target="${SLICK_ARCH:-$(uname -m)}-apple-ios17.0-simulator"; fi
  base="$app" res="$app" bin="$app"
  mkdir -p "$app"
  for scale in 2 3; do
    pixels=$((60 * scale))
    sips -s format png -z "$pixels" "$pixels" assets/icon.svg --out "$app/Icon60@${scale}x.png" >/dev/null
  done
  extra='<key>CFBundleIcons</key><dict><key>CFBundlePrimaryIcon</key><dict><key>CFBundleIconFiles</key><array><string>Icon60</string></array></dict></dict>
  <key>LSRequiresIPhoneOS</key><true/>
  <key>MinimumOSVersion</key><string>17.0</string>
  <key>UIDeviceFamily</key><array><integer>1</integer><integer>2</integer></array>
  <key>UIApplicationSceneManifest</key><dict><key>UIApplicationSupportsMultipleScenes</key><false/></dict>
  <key>UILaunchScreen</key><dict/>
  <key>UISupportedInterfaceOrientations</key><array><string>UIInterfaceOrientationPortrait</string><string>UIInterfaceOrientationLandscapeLeft</string><string>UIInterfaceOrientationLandscapeRight</string><string>UIInterfaceOrientationPortraitUpsideDown</string></array>'
fi
cat > "$base/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Slick</string>
  <key>CFBundleDisplayName</key><string>Slick</string>
  <key>CFBundleExecutable</key><string>Slick</string>
  <key>CFBundleIdentifier</key><string>dev.nearby.slick</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1</string>
  <key>CFBundleVersion</key><string>1</string>
  $extra
</dict></plist>
PLIST
plutil -replace CFBundleIdentifier -string "${SLICK_ID:-dev.nearby.slick}" "$base/Info.plist"
plutil -replace CFBundleName -string "${SLICK_NAME:-Slick}" "$base/Info.plist"
plutil -replace CFBundleDisplayName -string "${SLICK_NAME:-Slick}" "$base/Info.plist"
cp "$page" "$res/index.html"
xcrun --sdk "$sdk" swiftc -parse-as-library -Osize -target "$target" -sdk "$(xcrun --sdk "$sdk" --show-sdk-path)" \
  -module-name Slick platforms/apple/Slick.swift ${args[@]+"${args[@]}"} -o "$bin/Slick"
plutil -lint "$base/Info.plist"
if [[ $os != ios-device ]]; then
  codesign --force --sign - --timestamp=none "$app"
  codesign --verify --strict "$app"
fi
dest="dist/$os"
if [[ ${SLICK_VERIFY:-0} == 1 ]]; then dest=".cache/verify-$os"; fi
mkdir -p "$dest"
if [[ -d $dest/Slick.app ]]; then mv "$dest/Slick.app" "$work/previous.app"; fi
mv "$app" "$dest/Slick.app"
if [[ ${SLICK_VERIFY:-0} != 1 ]]; then
  case "$os" in
    macos) archive=Slick-macOS.zip ;;
    ios) archive=Slick-iOS-Simulator.zip ;;
    ios-device) archive=Slick-iOS-Device-unsigned.zip ;;
  esac
  ditto -c -k --keepParent "$dest/Slick.app" "$work/$archive"
  mv "$work/$archive" "dist/$archive"
fi
echo "Built $dest/Slick.app"
