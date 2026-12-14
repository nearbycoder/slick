# Platform builds

Build a self-contained HTML game, then package the same file for macOS, Windows, Linux, iOS or Android.

Use the Bash launcher on Apple silicon, Linux x64 or Linux ARM64. Windows x64 has a [Command Prompt launcher](../slick.cmd) for the compiler, tests, audio and HTML builds. Run commands from the Slick checkout. The first build fetches a checksum-verified [OIL compiler seed](../tools/oil/README.md). To start offline, set `OIL_SEED` to the matching local binary. A warm build reads the cached toolchain and local source files.

## Choose what to ship

- `./slick build` writes `dist/index.html` with the two courses and Studio. Double-click the file to play offline. The separate `dist/slick.wasm` is a copy of the embedded engine.
- `./slick game examples/comet/project.json` uses a source manifest whose script path is relative to the Slick checkout. Edit [Comet Courier](../examples/comet/game.oil) and rebuild to try changes.
- `./slick game /path/to/adventure.slick.json` uses a project saved by Studio. The project file includes its editable OIL script. The CLI accepts up to 30,000,000 bytes, 30,000 JSON tokens, 64 nesting levels and 262,144 bytes of script text. A large project can also be exported directly in Studio.
- Both game commands write `dist/game.html`. This includes the compiled script, project data and runtime. Preserve the original project for future edits. See the [Studio guide](studio.md) for asset limits.

On Windows, replace `./slick` with `slick.cmd`. Use `slick.cmd bootstrap` to regenerate the cached compiler and packer after editing the build tools. Windows needs `curl.exe` and `certutil.exe` on the first build.

## Build a player

The Bash packaging commands use the same self-contained HTML in a system web view. Omit the HTML argument to rebuild and package the full demos. Pass a path to package an existing page, including a Studio export. Use a web view with WebAssembly, Canvas, Web Audio and WebGL 2. Controller support depends on the device's Gamepad API. Tap, click or press a key to enable sound.

```sh
./slick game examples/comet/project.json
./slick package linux dist/game.html
./slick package windows dist/game.html
SLICK_NAME="Comet Courier" SLICK_ID=dev.nearby.slick.comet ./slick package macos dist/game.html
```

Set `SLICK_NAME` and `SLICK_ID` for Apple and Android builds. Use a unique reverse-domain ID per game to give it a separate installation and saved state. Outputs for a target are replaced on the next build. Copy them before packaging a different game. `./slick package all dist/index.html` runs all seven targets on a Mac with the toolchains below.

| Target | Archive in dist | Requirements and signing |
| --- | --- | --- |
| `macos` | `Slick-macOS.zip` | macOS 13+, Xcode and the macOS SDK. Ad hoc signature for local use. The default architecture matches the build Mac. Set `SLICK_ARCH=x86_64` for Intel. |
| `ios` | `Slick-iOS-Simulator.zip` | Xcode with the iOS Simulator SDK. Builds for iOS 17+ on the simulator. |
| `ios-device` | `Slick-iOS-Device-unsigned.zip` | Xcode with the iPhoneOS SDK. ARM64 device bundle for iOS 17+. Supply your own identifier, icons, provisioning and signing to install or distribute it. |
| `android` | `android/Slick.apk` | JDK 17, Android SDK platform 36, build tools 36.0.0 and zip. Installs on API 28+ with a current WebView. Signed with a local development key. |
| `windows` | `Slick-Windows.zip` | Zig, curl, unzip and zip. The script verifies the WebView2 SDK archive and bundles the loader and license. The x64 player uses the installed WebView2 Runtime and falls back to the system HTML handler if unavailable. |
| `linux` | `Slick-Linux.tar.gz` | x64. Build on Linux x64 with a C compiler or cross-compile with Zig. |
| `linux-arm64` | `Slick-Linux-arm64.tar.gz` | ARM64. Build on Linux ARM64 with a C compiler or cross-compile with Zig. |

Keep the files inside the Windows and Linux archives together when extracting. Linux loads GTK 3 and WebKitGTK 4.1 or 4.0 at runtime. It can use `xdg-open` if the web view is unavailable. The cross-compiled Linux binaries target glibc 2.28. Use a recent distribution with WebGL 2 support.

### Apple

```sh
./slick package macos
open dist/macos/Slick.app
./slick package ios dist/index.html
xcrun simctl install booted dist/ios/Slick.app
xcrun simctl launch booted dev.nearby.slick --3d
```

The simulator commands expect a booted iPhone or iPad simulator. Replace `--3d` with `--studio` for the editor, or omit it to play the first course. [Apple's Swift host](../platforms/apple/Slick.swift) uses WKWebView. macOS uses a save panel for exports. iOS opens the share sheet. For public distribution, configure your own signing and release process.

### Android

Set `ANDROID_HOME` or `ANDROID_SDK_ROOT` and `JAVA_HOME` to your installed SDK and JDK. Override the SDK paths' version components with `ANDROID_API` and `ANDROID_BUILD_TOOLS` if needed. The [build script](../platforms/android/build.sh) invokes aapt2, javac, d8, zipalign and apksigner directly.

```sh
./slick package android dist/index.html
adb install -r dist/android/Slick.apk
```

The development key is in `.cache/slick-debug.jks`. Reuse that file for test updates on the same device. Keep your distribution key separate. The app uses Android's document picker to import and export files.

## Verify

```sh
./slick check
./slick audio
```

The native OIL checks compile the example scripts and exercise controls, geometry, project edits and a complete 32-note run through each course. For the optional JavaScript and headless browser tests, use Node 20+ and a local Chrome installation. Set `CHROME_PATH` to use a specific executable.

```sh
npm ci
npm test
npm run test:visual
npm run test:site
```

The visual suite exercises keyboard, mouse, simulated controller, touch, overlay placement, editing, imports, exports and the playable game. It compares the game bytecode from Studio with the native CLI output. Screenshots and test exports go to `.cache/visual/`.

After building every package from the same page on a Mac, run `tests/packages.sh dist/index.html`. It checks the Apple signatures for Mac and simulator, compares the embedded HTML in every package and prints the executable architectures. The following optional Mac check launches a separate test app, reads real canvas pixels from WKWebView and compiles an OIL script in Studio.

```sh
SLICK_VERIFY=1 SLICK_ID=dev.nearby.slick.verify ./slick package macos dist/index.html
.cache/verify-macos/Slick.app/Contents/MacOS/Slick
```

For a compiler change, follow the [release comparison instructions](../tools/oil/README.md). This checks native source maps, Wasm output, simulations, rendered pixels and accessibility trees against a local Git revision.
