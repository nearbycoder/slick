# Troubleshooting

Start with the part that failed. Keep a saved copy of your project before changing its assets, scripts or browser storage.

## The player will not open

Open `dist/index.html` directly after `./slick build`. To use the hosted version, open [Clover Run](https://nearbycoder.github.io/slick/play/) in its own tab. A browser with WebAssembly is required. For a static copy of the entire website, serve the directory over HTTP so JavaScript modules and Wasm files load correctly.

## The 3D view is blank

First open [Windmill Heights](https://nearbycoder.github.io/slick/play/#3d). Check that WebGL 2 and hardware acceleration are available in the browser or system web view. If the course works and your scene is blank, check the Scene list for hidden objects. Press F inside Studio to frame the visible scene.

## I cannot move or hear the game

Select the game once to give it focus and enable audio. Check the pause overlay and speaker button. In a platform course, use **H** to inspect controls. If a controller has just connected, press a face button with the game in focus.

During a Studio playtest the game needs a player and an update rule. Try [First Pickup](first-game.md) in a new blank project to check that the device and the runtime work.

## My OIL script fails to compile

- Use **OIL → Check** and inspect the first reported line. A missing semicolon often causes an error on the following line.
- Define one `on_start` and one `on_step`. Leave `main` to the kit.
- For an older script that uses `REST`, see [signed motion in OIL 0.4.1](scripting.md#signed-motion-in-oil-0-4-1).
- If a direction speed has an unsigned type, give its binding a signed annotation. A speed of 75 can be written as `let speed: i16 = 75;`.

## My project or model will not import

Use the folder button for a saved `.slick.json` project. Use **Import assets** for an image, model, sound or OIL script. A playable HTML build contains compiled code. Keep the original project to continue editing.

For GLB and glTF, embed the buffers and textures and use uncompressed triangles. For OBJ, export geometry. Check the [import limits](studio.md#import-and-export) if a large asset fails. The [homepage island](https://nearbycoder.github.io/slick/) is a known working GLB or PNG to test with.

## The compiler download failed

Check your platform against [local setup](setup.md). Make sure the build can reach the pinned OIL files. If the checksum fails, obtain the matching binary from the [pinned sources](../tools/oil/README.md), set `OIL_SEED` to its path and run `./slick bootstrap` again. On Windows, run `.\slick.cmd bootstrap` from PowerShell.

## A package works on one machine only

Extract the entire archive and keep the launcher with the HTML and libraries. Windows uses WebView2, while Linux looks for GTK and WebKitGTK. An iOS Simulator archive targets a simulator. Physical iOS devices require a signed device build. Check the [platform requirements](platforms.md#build-a-player) for your target.
