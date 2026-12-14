<img src="assets/icon.svg" width="64" height="64" alt="Slick">

# Slick

[**Visit Slick**](https://nearbycoder.github.io/slick/) · [**Documentation**](https://nearbycoder.github.io/slick/docs/) · [**Play the demos**](https://nearbycoder.github.io/slick/#demos) · [**Open Studio**](https://nearbycoder.github.io/slick/play/#studio) · [**Try OIL**](https://nearbycoder.github.io/slick/#engine)

Slick is a small game engine and asset editor built around [OIL](https://nearbycoder.github.io/oil/). Its offline player includes two platform courses starring Beat, a jumping beet. Try **Clover Run** in 2D, then switch to **Windmill Heights** for a 3D course with a free camera. Both courses have 32 notes, moving platforms, springs, a checkpoint and a goal bell.

## Learn Slick

[Make your first game](https://nearbycoder.github.io/slick/docs/first-game/) in the browser, then [turn a 2D jump into a 3D platformer](https://nearbycoder.github.io/slick/docs/platformers/). The [game API](https://nearbycoder.github.io/slick/docs/api/) covers the functions and constants available to your OIL script. Press `/` to search the docs, or [read the Markdown guides](docs/README.md) offline.

## Run it

On Apple silicon or Linux x64 and ARM64, run the following from the project directory.

```sh
./slick run
```

On Windows x64, use `slick.cmd run` in Command Prompt or `.\slick.cmd run` in PowerShell. To build without opening the player, replace `run` with `build`. You can then open **dist/index.html** directly. Add `#3d` or `#studio` to its URL to start in a particular workspace.

The first build downloads the matching OIL 0.4.1 compiler seed and checks its SHA-256. Set `OIL_SEED` to a matching local binary for an offline first build. The Bash launcher also accepts `OIL_ROOT` pointing to the pinned OIL checkout. Later builds use the cached tools. The normal build and player need no Node installation, package manager or HTTP server.

| Command | Result |
| --- | --- |
| `./slick build` | Engine Wasm and the self-contained HTML with Studio |
| `./slick game examples/comet/project.json` | Compile one game to `dist/game.html`, without the Studio compiler |
| `./slick oil` | Engine Wasm only |
| `./slick audio` | 19 mono 24 kHz WAV files in `dist/audio` |
| `./slick check` | Compile Studio scripts and run native controls, geometry, editing and gameplay tests |
| `./slick bootstrap` | Rebuild the native tools and Studio compiler |
| `./slick site` | Build the [GitHub Pages site](site/README.md), searchable guides, playable tutorial, demos and interactive OIL example |
| `./slick package TARGET [HTML]` | Build a desktop or mobile player for a supplied game or for the bundled demos |

The first six commands are also available through `slick.cmd`. On Windows, rerun `slick.cmd bootstrap` after changing build tools. See [platform builds](docs/platforms.md) for SDKs, signing, packaging, and optional browser tests.

## Play

Open [Clover Run](https://nearbycoder.github.io/slick/play/), [Windmill Heights](https://nearbycoder.github.io/slick/play/#3d) or [Comet Courier](https://nearbycoder.github.io/slick/comet/) in your browser. From the [homepage](https://nearbycoder.github.io/slick/), switch between 2D and 3D and use the download button to import the island into your own project as a transparent PNG or GLB.

Click or press a key to unlock audio. Hold Jump for a higher leap, land on a bug to bounce and touch a checkpoint to refill your hearts. Switching between 2D and 3D preserves each course's progress.

| Action | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Move | Arrows or WASD | Left stick or D-pad | Stick |
| Jump | Space, Z or left click | A | Up-arrow button |
| Run | Shift or middle click | X or RT | Double-chevron button |
| Orbit the 3D camera | Q, E or right drag | Right stick or LB and RB | Drag the open view |
| Tilt and recenter | Wheel and C | Right stick and B | Drag and center button |
| Pause | P or Esc | Start | Pause button |
| Switch course | 1 or 2 | Y | 2D or 3D |
| Show controls | H | Back | Controller icon |

Use R to restart, M to mute, F for full screen where supported, and 3 for Studio. Choose **Auto**, **Keyboard & mouse**, **Controller** or **Touch** in Controls. The setting changes the prompts. Input from each connected device stays available.

## Make a game

1. Open **Studio**. Select **Comet Courier** from the project menu for a different game. Move the skiff in any direction, collect the three stars, avoid the rocks and reach the portal.
2. Select **New**, name the game and choose 2D or 3D. Press **Play** on the empty scene to try the [starter script](engine/kit/starter.oil). It creates three objects during play. Stop to return to your unchanged scene.
3. Add library assets or import your own. Select an object to set its role and transform. Choose a game background in the Inspector. On a phone, use **Library**, **View** and **Edit**.
4. Open **OIL** to edit a script. **Check** compiles it locally and reports the time, byte count or source location. **Save OIL** keeps the text. **Play** runs a private copy.
5. **Save** writes a portable project with its assets, audio and editable source. **Export → Playable game** writes a single offline HTML with the game already compiled.

The [Studio guide](docs/studio.md) covers the scene editor, file formats, limits and rendering workflow. See [scripting](docs/scripting.md) and [input](docs/input.md) to add game rules. The two full platform courses are authored in [OIL source](examples/beat/levels.oil). The Beat project in Studio is a sandbox for composing new scenes with their artwork.

## How it works

OIL owns the fixed-step simulation, input actions, collisions, cameras, draw lists, mesh generation, transforms, culling, instancing data, synthesis, scene validation and history. It also builds the browser compiler, packs the HTML and renders the audio bank. The 3D path uses Slick's own [OIL rendering code and GLSL](engine/gpu/) with WebGL 2.

Browser bindings in [host](host/) connect OIL to Canvas 2D, WebGL, Web Audio, workers, editing controls, storage and file codecs. Desktop and mobile builds use native WebView shells. See [engine internals](docs/engine.md), [compiler provenance](tools/oil/README.md), [OIL's MIT license](tools/oil/LICENSE) and [Nunito's font license](assets/font/LICENSE).
