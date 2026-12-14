# 2D and 3D platformers

Use one OIL script for a side-scrolling jump and a 3D jump with a free camera. The platform controller handles gravity, input, landing and camera movement.

[Play in 2D](https://nearbycoder.github.io/slick/docs/platformers/2d/play/) [Play in 3D](https://nearbycoder.github.io/slick/docs/platformers/3d/play/)

## Build a 2D jump

Open [Studio](https://nearbycoder.github.io/slick/play/#studio), create a blank **2D** project and replace the starter script with this example. The default Library contains a box, a ball and a cylinder in that order.

> To start with a working copy, download [Ledge Hop 2D](https://nearbycoder.github.io/slick/docs/platformers/2d/Ledge-Hop-2D.slick.json) or [Ledge Hop 3D](https://nearbycoder.github.io/slick/docs/platformers/3d/Ledge-Hop-3D.slick.json) and open it with the folder button in Studio.

```oil
fn on_start() -> unit needs { native } {
    set(BACKDROP, DAYLIGHT);
    let hero = create(1, PLAYER, ORIGIN, ORIGIN, ORIGIN);
    let x = if spatial() { 52400 } else { 54500 };
    let z = if spatial() { 48300 } else { ORIGIN };
    let ledge = create(1, SOLID, x, ORIGIN, z);
    put(ledge, SCALE, 1500);
    let prize = create(2, PICKUP, x, 51500, z);
    platform_start(hero)
}

fn on_step() -> unit needs { native } {
    let hero = player();
    platform_step(hero);
    let prize = find(PICKUP);
    if prize != 0 && near(hero, prize, 750) {
        hide(prize);
        points(1);
        sound(10);
        finish(true)
    }
}
```

Choose **Check**, **Save OIL** and **Play**. Hold Right and Jump together from the starting position. On a keyboard, use Right Arrow and Space. Aim for the ball above the raised box. The ball disappears and the game ends when the player gets within 750 mm.

## Switch to 3D

Stop the playtest and use the **3D** button inside the Studio viewport. Play the same project again. The script checks `spatial()` and puts the ledge and ball 2.4 metres to the right and 1.7 metres into the scene.

From the initial camera position, hold Up and Right and jump toward the ball. Use Q and E or the right stick to orbit. Press C or B on a controller to recenter. Moving the camera also changes which world direction counts as forward.

| Behavior | 2D | 3D |
| --- | --- | --- |
| Walking | X axis | X and Z relative to the camera |
| Jumping | Positive Y | Positive Y |
| Pickup distance | X and Y | X, Y and Z |
| Platform depth | Spans the scene | Uses the scaled asset width |

## Change the jump

The controller saves velocity in signed millimetres per tick. Gravity subtracts 10 each tick during ascent and 13 during descent. Falling speed stops at −385. Jumping from the ground starts at 254 in 2D or 221 in 3D. Letting go early shortens the ascent.

Use `launch(320, false)` for a spring that always gives the full impulse. Test `cell_i64(VY) <= 0` so the spring fires only when the player is stationary or falling. The [interactive example](https://nearbycoder.github.io/slick/#engine) lets you change the speed and measure the peak.

## Design with Studio assets

Use the **Platform** role for a ledge and the **Player** role for the character. For a hand-built scene, replace the creation code with `platform_start(player())`. Keep the call to `platform_step` in the update function.

The helper creates a floor at the player’s starting height and snapshots visible platforms at startup. It uses their dimensions and scale, so moving a visual layer after startup leaves that collision surface in place. For moving lifts, see [the engine’s scene code](../engine/scene.oil).

## Study the full courses

- [Clover Run](https://nearbycoder.github.io/slick/play/) uses [sprite drawing](../examples/beat/sprites.oil) and [layered scenery](../examples/beat/meadow.oil).
- [Windmill Heights](https://nearbycoder.github.io/slick/play/#3d) uses [models](../examples/beat/models.oil), [camera and lighting](../examples/beat/heights.oil) and Slick’s WebGL 2 renderer.
- Both courses share [movement](../engine/platform.oil), [game rules](../examples/beat/game.oil) and [level definitions](../examples/beat/levels.oil). The Beat project in Studio is a separate sandbox that uses the same assets.
