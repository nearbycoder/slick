# Set up Slick locally

A local checkout lets you change the engine or either platform course, build offline games and package them for desktop and mobile.

## Choose your workflow

For a new game with its own scene and script, [open Studio](https://nearbycoder.github.io/slick/play/#studio) in a current browser. For source-level changes, use Git and a supported machine below. Both paths use the same OIL 0.4.1 compiler sources.

| Host | What you need |
| --- | --- |
| macOS on Apple silicon | Git, Bash, curl and shasum |
| Linux x64 or ARM64 | Git, Bash, curl and sha256sum. Install xdg-open to use the run command. |
| Windows x64 | Git, Command Prompt or PowerShell, curl.exe and certutil.exe |

## macOS and Linux

```sh
git clone https://github.com/nearbycoder/slick.git
cd slick
./slick run
```

## Windows

Run these commands in PowerShell. In Command Prompt, you can omit the leading `.\` before `slick.cmd`.

```PowerShell
git clone https://github.com/nearbycoder/slick.git
cd slick
.\slick.cmd run
```

## Check your build

The first build downloads the OIL compiler for your machine, verifies its SHA-256 digest and builds the local tools. Later builds reuse the cache. The engine and player build without Node.js or a development server.

The player opens in Clover Run. Press **2** to switch to Windmill Heights or **3** to open Studio. You can also open `dist/index.html` directly. For the 3D view, use a browser with WebGL 2.

```sh
./slick check
./slick game examples/comet/project.json
```

The checks replay both courses. Each should collect all 32 notes and reach the bell. Open `dist/game.html` to try the standalone Comet Courier build. These commands also work on Windows with `.\slick.cmd` in place of `./slick`.

## Work offline

After the first build, keep the `.cache` directory. For a disconnected first build, copy the matching compiler from the [pinned OIL revision](../tools/oil/README.md) and set `OIL_SEED` to the binary’s path. The Bash launcher also accepts `OIL_ROOT` pointing at a matching OIL checkout.

## Find the right files

| Change | Start here |
| --- | --- |
| Course geometry or pickups | [Beat level definitions](../examples/beat/levels.oil) |
| Jumps, gravity and collisions | [Platform controller](../engine/platform.oil) |
| Rules for a Studio project | [Starter script](../engine/kit/starter.oil) or [Comet Courier](../examples/comet/game.oil) |
| Which files compile together | [Slick manifest](../slick.json) |
| Available builds and checks | [Command line](cli.md) |
