# Command line

Run Slick from the repository root. The launcher compiles the tools on first use and caches them for later builds.

## Build and run

```sh
./slick run
./slick build
./slick oil
```

| Command | Result |
| --- | --- |
| `./slick run` | Build the full player and open it in the default browser |
| `./slick build` | Write `dist/index.html` and `dist/slick.wasm` |
| `./slick oil` | Compile only the engine module |
| `./slick game PROJECT` | Compile a Studio project or source manifest into `dist/game.html` |
| `./slick audio` | Render the 19 built-in WAV files into `dist/audio/` |
| `./slick check` | Compile Studio examples and run native tests and course replays |
| `./slick bootstrap` | Rebuild the compiler, packer and the compiler embedded in Studio |
| `./slick help` | List available commands |

On Windows, use `.\slick.cmd` in PowerShell or `slick.cmd` in Command Prompt. For example, `.\slick.cmd game examples/comet/project.json` builds Comet Courier.

## Build one game

```sh
./slick game examples/comet/project.json
```

A source project refers to an OIL file by path from the repository root. A `.slick.json` saved by Studio carries the script and imported assets inside the file. Both produce a playable HTML file. Copy `dist/game.html` somewhere else before building a second game if you want to keep both.

## Package a player

These commands use Bash and the target’s build tools. See [platform builds](platforms.md) for prerequisites, signing and output names.

```sh
./slick package linux dist/game.html
./slick package macos dist/game.html
```

The first argument can be `macos`, `ios`, `ios-device`, `android`, `windows`, `linux`, `linux-arm64` or `all`. Omit the HTML path to build and package the full Studio player.

## Configure a build

| Variable | Use |
| --- | --- |
| `OIL_SEED` | Path to a matching compiler binary for an offline first build |
| `OIL_ROOT` | Matching OIL checkout for Bash builds |
| `SLICK_NAME` and `SLICK_ID` | Display name and reverse-domain identifier for Apple and Android |
| `SLICK_ARCH` | Architecture override for Apple or Linux builds |
| `ANDROID_HOME` or `ANDROID_SDK_ROOT` | Android SDK directory |
| `JAVA_HOME` | JDK directory for Android |

## Build the website

```sh
./slick site
```

The Bash launcher builds the site in `dist/site/`. It compiles the OIL documentation renderer, checks the example scripts and packages the tutorial game. Serve the folder over HTTP for module loading. See [the website guide](../site/README.md) for local browser tests and publication.
