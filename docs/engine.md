# Engine internals

Follow a game from its OIL source files through a fixed simulation step to the pixels and sound the player receives.

The first place to change the game is [examples/beat](../examples/beat/). The level definitions are in [levels.oil](../examples/beat/levels.oil) and the rules are in [game.oil](../examples/beat/game.oil). Both courses use the same [platform movement](../engine/platform.oil), [collision queries](../engine/scene.oil), [input actions](../engine/devices.oil) and [fixed clock](../engine/core.oil). Studio scripts use the smaller [game kit](../engine/kit/game.oil).

## Build and play

1. The launcher selects a verified native seed. It compiles the OIL Wasm generator and [native packer](../tools/pack.oil). The packer reads ordered source lists from [slick.json](../slick.json). The compiler used inside Studio is itself built from OIL.
2. The compiler emits a self-contained module. The page embeds its Wasm bytecode, vector artwork, shaders, font, CSS, browser bindings and notices. The Studio edition also embeds its source kit, example projects and compiler.
3. The browser creates a separate OIL instance for each course as needed. A shared device adapter handles keys, pointers, touch and controller slots. OIL converts standardized controller bits and stick positions into game actions. Each frame includes button state, taps, pointer deltas, analog axes and elapsed nanoseconds.
4. The OIL clock accumulates time for 60 steps per second, capped at eight catch-up steps. It preserves fractional time and input edges between steps. Replaying the [two input traces](../tests/replays/) exercises actual movement, springs, pickups and the finish trigger.
5. The game builds an ordered display list. A Canvas binding plays the 2D commands. The 3D path generates meshes and instance data in OIL and uploads them through WebGL 2. The audio binding consumes sound IDs from a queue and plays synthesized or imported buffers through Web Audio.

The browser bindings are ordinary JavaScript and the GPU programs are GLSL ES 3.0. There is no external rendering framework. The native app shells provide a window, a system web view and platform file handling. Gameplay and Studio scripting stay in OIL across targets.

## Signed movement

The [platform controller](../engine/platform.oil) stores velocity in signed millimetres per tick. The same 60 Hz solver drives both courses and Studio’s platform helper. In the air, gravity takes 10 mm/tick off the upward velocity each step. Once the character is descending, gravity takes 13 mm/tick off each step until the velocity reaches −385 mm/tick. Landing sets it to zero.

OIL 0.4.1 added [signed workspace reads and writes](https://github.com/nearbycoder/oil/blob/v0.4.1/docs/releases/v0.4.1.md). A fresh read has the full signed 64-bit range. [Slick narrows it](../engine/core.oil) before adding a delta, so the compiler can check the intermediate sum. Scene coordinates, the project file format and the packed GPU records keep their previous layout.

## 3D renderer

[mesh.oil](../engine/gpu/mesh.oil) generates indexed positions, normals and UVs. [math.oil](../engine/gpu/math.oil) implements fixed-point vector math, camera and light bases, and ray intersection for dragging. [batch.oil](../engine/gpu/batch.oil) resolves nested model transforms and groups instances by shape. [visibility.oil](../engine/gpu/visibility.oil) caches the static world, rejects off-camera objects and selects lower-detail geometry with distance. The editor keeps the full mesh set for exports.

[WebGL bindings](../host/webgl.js) allocate buffers, upload the OIL data, bind textures, run an orthographic shadow pass, and issue instanced draws. The shaders handle lighting, sky, water and picking. The player reduces resolution under sustained frame pressure. The editor uses an offscreen color ID pass for 3D selection. GLB export reads the same geometry and transforms as the renderer.

## Sound

[The synthesizer](../engine/synth.oil) and [score](../examples/beat/music.oil) render nine effects, eight pitched notes and two looping tracks. OIL generates mono signed 16-bit samples at 24 kHz. The audio runtime renders lazily and caches clips. The [offline writer](../tools/audio.oil) uses the same sample generator and creates a WAV header for each file. Tests compare every sample between the native and Wasm versions.

## Runtime boundary

The compiler's runtime workspace starts at byte 131,072 of linear memory. Each cell is a 64-bit word. `cell` and `cell_i64` read the same bits as unsigned and signed values respectively. OIL uses the low signed 32 bits for local drawing offsets and packs pairs of signed 32-bit values into GPU records. Positions use millimetres, rotation uses degrees and matrix coefficients use a scale of 100,000. The native and Wasm builds share the same integer operations.

| Cells | Purpose |
| --- | --- |
| 0–31 | Request code and arguments |
| 32–127 | Clock, controls, physics, camera and active game state |
| 128–175 | Editor settings, framing, compass, GPU counters and picking |
| 256–287 | Per-frame sound queue |
| 512–3,583 | Platform physics objects |
| 3,600–4,095 | Free variables in a Studio game instance |
| 4,096–5,063 | Scene header and up to 96 layers |
| 5,120–6,087 | Incoming scene for validation |
| 6,144–8,063 | Library metadata for up to 384 assets |
| 8,192 onward | Draw commands, synthesis scratch, editor history and GPU records in separate ranges |

See [engine/layout.oil](../engine/layout.oil), [studio/layout.oil](../studio/layout.oil) and [engine/gpu/layout.oil](../engine/gpu/layout.oil) for offsets. The [browser runtime](../host/runtime.js) writes the request and arguments and calls the exported `main`. Requests 1 through 9 cover game setup, stepping, pause, rendering, the static world, audio, mesh generation, batching and picking. Requests 10 through 29 dispatch to [the Studio editor](../studio/editor.oil).

Studio runs a project's compiled Wasm in a worker with a private memory and no imported functions. The worker gets a scene copy and catalog. It sends back the scene, camera, result, points and sound IDs. The renderer validates the incoming stage before replacing its play copy. The editable document and history remain separate. A compile request has a six-second limit and individual frame requests have a two-second limit.

## Adding files

Append an OIL file to the relevant `sources` or `kit` array in the manifest. Declare constants before functions and avoid collisions between top-level names. The Wasm compiler's runtime source budget is 262,144 bytes including separators. The packer handles static browser bindings with one-line named imports and unique top-level identifiers. It strips those import lines and the `export` prefix, then encloses the ordered files in one function. Run the browser tests after changing a binding or its order.
