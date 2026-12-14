#!/usr/bin/env bash
set -euo pipefail
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}
if [[ ! -d $sdk/platforms && -d .cache/android/SDK ]]; then sdk="$PWD/.cache/android/SDK"; fi
if [[ ! -d ${JAVA_HOME:-}/bin || ! -x ${JAVA_HOME:-}/bin/javac ]]; then
  if [[ -x .cache/android/OpenJDK/bin/javac ]]; then export JAVA_HOME="$PWD/.cache/android/OpenJDK"; fi
fi
if [[ -n ${JAVA_HOME:-} ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
tools="$sdk/build-tools/${ANDROID_BUILD_TOOLS:-36.0.0}"
android="$sdk/platforms/android-${ANDROID_API:-36}/android.jar"
if [[ ! -f $android || ! -x $tools/aapt2 ]]; then
  echo "Set ANDROID_HOME to an Android SDK with platform and build-tools 36." >&2
  exit 2
fi
work=$(mktemp -d .cache/android-build.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/"{assets,classes,dex,res/values} dist/android
cp "$1" "$work/assets/index.html"
cp -R platforms/android/res/. "$work/res/"
name=$(printf '%s' "${SLICK_NAME:-Slick}" | sed 's/\&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g; s/\\/\\\\/g; s/"/\\"/g')
printf '<resources><string name="app_name" formatted="false">"%s"</string></resources>\n' "$name" > "$work/res/values/name.xml"
"$tools/aapt2" compile --dir "$work/res" -o "$work/resources.zip"
"$tools/aapt2" link -I "$android" --manifest platforms/android/AndroidManifest.xml \
  --rename-manifest-package "${SLICK_ID:-dev.nearby.slick}" \
  -A "$work/assets" -o "$work/app.apk" "$work/resources.zip"
javac -encoding UTF-8 --release 11 -classpath "$android" -d "$work/classes" platforms/android/MainActivity.java
"$tools/d8" --min-api 28 --lib "$android" --output "$work/dex" "$work/classes/dev/nearby/slick/"*.class
(cd "$work/dex" && zip -q -0 ../app.apk classes.dex)
"$tools/zipalign" -f -p 4 "$work/app.apk" "$work/aligned.apk"
# A local development identity only. Distribution signing is separate.
store=.cache/slick-debug.jks
if [[ ! -f $store ]]; then
  keytool -genkeypair -keystore "$store" -storepass android -keypass android -alias slickdebug \
    -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Slick Development' >/dev/null
fi
"$tools/apksigner" sign --ks "$store" --ks-key-alias slickdebug --ks-pass pass:android \
  --out "$work/Slick.apk" "$work/aligned.apk"
"$tools/apksigner" verify "$work/Slick.apk"
mv "$work/Slick.apk" dist/android/Slick.apk
echo "Built dist/android/Slick.apk (local development signing)"
