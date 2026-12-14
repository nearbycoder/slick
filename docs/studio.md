# Studio and assets

Arrange sprites and models, edit their properties, write game logic and test the result in a temporary copy of your project.

![Slick Studio showing the Library, 3D viewport and Inspector with Beat selected](../site/images/studio.webp)

## Start a project

[Open Studio](https://nearbycoder.github.io/slick/play/#studio) or press **3** in a platform course. Use the project picker above the Library to switch between Beat’s Big Hop, Comet Courier and your own projects. Each has its own asset catalog, sounds, scene and OIL script.

Choose **New**, pick 2D or 3D and enter a name. **Create project** opens a blank scene with a box, ball, cylinder, ten sounds and a starter script. Press **Play** to try the starter or follow [your first game](first-game.md) to replace it.

On a phone, use **Library**, **View** and **Edit** to switch panels. On a wide display the panels sit side by side.

## Work with assets

- Click an asset to add an instance. Drag in the viewport to move it. In 3D, dragging a model moves it on a horizontal plane at its current height. Set the Y value in the Inspector to raise it.
- Drag empty space to orbit. Scroll or pinch to zoom. Click an axis for a fixed view. Press F to frame the scene. Toggle the grid, animation and turntable independently.
- Use the Scene list to select or hide an object. The Inspector edits its role, translation, rotation and uniform scale. You can adjust the direction and strength of the light in 3D.
- Use Cmd or Ctrl with Z for undo, Shift + Z for redo, D to duplicate and S to save. Delete or Backspace removes the selection. A scene keeps 48 history states. Loading a project or importing a new catalog starts a new history.
- **Game background** chooses Midnight, the animated Starfield, Daylight or an imported image. It appears during Play. Asset exports retain transparent backgrounds.
- Use **Listen** to preview a sound. **WAV** writes mono, 16-bit PCM at 24 kHz. Imported audio is decoded by the device and downmixed for export.

All pickers support up and down, Home, End, typing to search, Enter and Esc. Only one opens at a time. An open picker follows its button as the panel scrolls and closes when the button leaves the visible panel.

## Try the island model

1. Open the [Slick homepage](https://nearbycoder.github.io/slick/) and switch the island illustration to **3D**. Use the **GLB** button to download the model.
2. Switch to **2D** and choose **PNG** for the transparent sprite.
3. Return to Studio, choose **Import assets** and select both files. Each appears as a new Library item.
4. Click the model to place it in the scene. Use **3D** in the viewport and press **F** to frame it. Drag empty space to inspect it from another angle.

![Studio showing the downloaded island model and both imported assets in the Library](../site/images/studio-island.webp)

## Import and export

Use **Import assets** or drop files on Studio. Images include PNG, JPEG, SVG, WebP, GIF, BMP and AVIF where the device supports them. A flat image is also available as a textured quad in 3D. Mesh imports get a 2D thumbnail. Use self-contained GLB or glTF 2.0 with uncompressed triangle meshes and embedded buffers and textures. OBJ supports geometry. A file ending in `.oil` replaces the current game script.

The mesh reader imports static scenes. For animation rigs, morph animation, external materials or compressed meshes, bake a pose, embed the materials and export uncompressed geometry before importing. The import limits are 24 MiB per file, 16 megapixels per image, 350,000 vertices and 600,000 triangles per mesh file. A catalog holds up to 384 visual assets. A scene holds 96 instances.

| Output | What it contains |
| --- | --- |
| Save or Project | A version 1 `.slick.json` with game code, scene, light, audio and embedded imported files |
| Playable game | One HTML page including Wasm, its project and the Slick runtime. No game source or Studio compiler is required to run it |
| Transparent image | A PNG of the visible scene at the current pose and angle, 2,048 pixels on its longest side |
| 3D model | A GLB 2.0 snapshot of the visible meshes, materials and transforms. Open it in Blender or reimport it |
| Game code | The editable OIL script. Import it into a project with the appropriate asset and sound IDs |
| Scene in OIL | A `studio_scene()` draw function for the engine's `place_asset` API and current catalog. It omits hidden objects |

Studio remembers projects in local IndexedDB where available. Device storage can be cleared, disabled or limited. Save a project file before moving between devices or builds. Opening a file creates a fresh project ID so the current copy is retained.

## Write game logic

Choose **OIL** to edit the project script. **Check** compiles it locally and reports errors. Choose **Save OIL** to keep changes, then **Play**. Press P to pause, R to restart or Esc to return to the editable scene.

For a script you can run in a blank project, see [writing OIL](scripting.md). The [game API](api.md) documents layer handles, roles, field limits, input, movement and sounds. The [platformer guide](platformers.md) uses a single script in 2D and 3D.

## Understand a saved project

The Inspector displays metres relative to `ORIGIN`, which is 50,000 mm on each axis. The scene covers −20 to +20 metres. Positive Y points upward. Angles are whole degrees. A scale of 1,000 means normal size.

A version 1 project stores each layer as `[asset, x, y, z, rx, ry, rz, scale, hidden, role]`. Asset and sound IDs count from one in catalog order. A game uses a zero-based scene index with `entity(i)` to retrieve a handle. To see a small source project, open [Comet Courier’s manifest](../examples/comet/project.json).
