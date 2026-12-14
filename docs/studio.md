# Making a game in Studio

Open Slick and press **3**. Use the project picker above the Library to switch between Beat’s Big Hop, Comet Courier and your own projects. Each has its own asset catalog, sounds, scene and OIL script.

## Work with assets

- Click an asset to add an instance. Drag in the viewport to move it. In 3D, dragging a model moves it on a horizontal plane at its current height. Set the Y value in the Inspector to raise it.
- Drag empty space to orbit. Scroll or pinch to zoom. Click an axis for a fixed view. Press F to frame the scene. Toggle the grid, animation and turntable independently.
- Use the Scene list to select or hide an object. The Inspector edits its role, translation, rotation and uniform scale. You can adjust the direction and strength of the light in 3D.
- Use Cmd or Ctrl with Z for undo, Shift + Z for redo, D to duplicate and S to save. Delete or Backspace removes the selection. A scene keeps 48 history states. Loading a project or importing a new catalog starts a new history.
- **Game background** chooses Midnight, the animated Starfield, Daylight or an imported image. It appears during Play. Asset exports retain transparent backgrounds.
- Use **Listen** to preview a sound. **WAV** writes mono, 16-bit PCM at 24 kHz. Imported audio is decoded by the device and downmixed for export.

All pickers support up and down, Home, End, typing to search, Enter and Esc. Only one opens at a time. An open picker follows its button as the panel scrolls and closes when the button leaves the visible panel.

### Import and export

Use **Import assets** or drop files on Studio. Images include PNG, JPEG, SVG, WebP, GIF, BMP and AVIF where the device supports them. A flat image is also available as a textured quad in 3D. Mesh imports get a 2D thumbnail. Use self-contained GLB or glTF 2.0 with uncompressed triangle meshes and embedded buffers and textures. OBJ supports geometry. A file ending in `.oil` replaces the current game script.

The mesh reader imports a static scene. It does not reconstruct animation rigs, morph animations, external material files, Draco or meshopt data. Use Blender to bake or simplify the model first if necessary. The import limits are 24 MiB per file, 16 megapixels per image, 350,000 vertices and 600,000 triangles per mesh file. A catalog holds up to 384 visual assets. A scene holds 96 instances.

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

Choose **OIL**, paste this example into a new project and press **Check**, then **Save OIL** and **Play**. Use the arrow keys or the left stick to move the box into the ball.

```oil
fn on_start() -> unit needs { native } {
    let box = create(1, PLAYER, ORIGIN, ORIGIN, ORIGIN);
    let ball = create(2, PICKUP, 52200, ORIGIN, ORIGIN);
}

fn on_step() -> unit needs { native } {
    let box = player();
    shift(box, X, direction(LEFT, RIGHT, 75));
    shift(box, Y, direction(DOWN, UP, 75));
    let ball = find(PICKUP);
    if ball != 0 && near(box, ball, 800) {
        hide(ball);
        points(1);
        sound(10);
        finish(true)
    }
}
```

The kit supplies `main`, inputs and timing. Define `on_start` and `on_step` once each. The first runs when the game starts. The second runs at 60 fixed ticks per second. The worker compiles an independent OIL module and returns snapshots to the renderer. Press P to pause, R to restart or Esc to stop a Studio test. Restarting uses the original project. A standalone game uses Esc to pause.

| OIL expression | Meaning |
| --- | --- |
| `cell(STAGE)`, `entity(i)` | Object count and handle for zero-based scene index `i` |
| `player()`, `find(PICKUP)` | Player handle or first visible object matching a role. Zero means absent. If the scene has no explicit Player, its first object becomes the default |
| `create(asset, role, x, y, z)` | Spawn by one-based Library ID. Returns a handle or zero when no slot or asset is available |
| `role(id)`, `visible(id)`, `hide(id)`, `show(id)` | Query or change object state |
| `get(id, X)`, `put(id, SCALE, 1500)` | Read a field or set it, here to 1.5 times normal size |
| `direction(LEFT, RIGHT, 75)`, `shift(id, X, delta)` | Produce a signed step and move within the scene bounds. A negative delta moves in the opposite direction |
| `turn(id, ROTATE_Z, 2)` | Rotate two degrees about Z per tick |
| `held(RUN)`, `pressed(JUMP)` | Sustained input and a newly pressed action. The engine preserves brief taps between frames |
| `near(a, b, radius)` | Test visible object origins in 2D or 3D |
| `follow(id, 6350)` | Follow an actor with a view extent in millimetres |
| `platform_start(id)`, `platform_step(id)` | Optional platform movement, jumping and collisions with Platform roles. Includes a base floor at the starting height |
| `cell_i64(VY)`, `launch(250, false)` | Read vertical speed in millimetres per tick or launch the player upward at a fixed speed |
| `sound(n)`, `points(n)`, `finish(won)` | Play the nth sound, add points and finish with a win or loss |
| `set(BACKDROP, STARS)` | Set the sky to `MIDNIGHT`, `STARS`, `DAYLIGHT` or an imported image ID plus two |

### Signed motion in OIL 0.4.1

You can now write `shift(player(), X, -75)` to move 75 mm to the left. The step is an `i32`. The `launch` function also accepts an `i32`, so `launch(-180, false)` gives the character a downward impulse. If you store a positive speed for `direction`, give it a signed type, for example `let speed: i16 = 75;`. The compiler checks that the speed is nonnegative.

For scripts saved with the older kit, replace `cell(VY) <= REST` with `cell_i64(VY) <= 0` to check whether the player has stopped rising. Use `cell_i64(VX)` and `cell_i64(VZ)` for the other axes. Remove the old 1,024 bias from custom velocity calculations. Existing scene data and exported games need no conversion.

The X, Y and Z positions are in millimetres. The Inspector displays metres relative to `ORIGIN`, which is 50,000 on each axis. Scene coordinates range from 30,000 to 70,000, corresponding to −20 through +20 metres. Y points up. Angles use integer degrees 0 through 359. Scale ranges from 100 to 5,000 with 1,000 representing normal size. The project stores each layer as `[asset, x, y, z, rx, ry, rz, scale, hidden, role]`. Asset and sound IDs count from one in catalog order.

Roles are `DECORATION`, `PLAYER`, `SOLID` (Platform), `PICKUP`, `HAZARD`, `GOAL` and `SPRING`, numbered 0 through 6. A role is metadata. The script decides what touching each object does. The built-in platform helper expects Jump and Land in sound slots 1 and 2. Reserve cells 3,600 through 4,095 for your own game variables, starting at `VARIABLES`.

Read [the starter](../engine/kit/starter.oil) for platform input and role handling, [Comet Courier](../examples/comet/game.oil) for a free-moving game and [the kit](../engine/kit/game.oil) for the implementation.
