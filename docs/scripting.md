# Write game logic in OIL

A Studio script defines what happens when the game starts and what changes on every tick. The same script can run in Studio and in the exported player.

## Start and step

Open **OIL** in a blank 2D project. Replace the starter code with this script, then choose **Check**, **Save OIL** and **Play**. The box spins and moves left or right. Hold Run to move faster.

```oil
fn on_start() -> unit needs { native } {
    let box = create(1, PLAYER, ORIGIN, ORIGIN, ORIGIN);
    set(VARIABLES, 0)
}

fn on_step() -> unit needs { native } {
    let box = player();
    let speed: i16 = if held(RUN) { 110 } else { 55 };
    shift(box, X, direction(LEFT, RIGHT, speed));
    turn(box, ROTATE_Z, 2);
    if pressed(JUMP) {
        bump(VARIABLES, 1);
        points(1);
        sound(10)
    }
}
```

- **on_start** runs once for each new playtest or restart. Create objects and initialize state here.
- **on_step** runs at 60 ticks per second. At 55 mm per tick, the box moves 3.3 metres in one second.
- **needs { native }** declares access to operations such as reading and writing workspace cells. The kit supplies the entry point and the game clock.

## Read input

`held(RUN)` stays true while the control is held. `pressed(JUMP)` is true on the transition to pressed. Hold Jump in the example to see why only one point is awarded. Release and press again to score a second point.

The script reads actions. Keyboard, mouse, touch and controller input all reach those same actions. See [input and controls](input.md) for bindings.

## Keep state between ticks

A `let` binding belongs to one call. Use the 496 workspace cells from `VARIABLES` through `VARIABLES + 495` for state that must survive into the next tick.

| Operation | Effect |
| --- | --- |
| `set(VARIABLES, 0)` | Start a counter at zero |
| `bump(VARIABLES, 1)` | Increment it with saturating addition |
| `cell(VARIABLES)` | Read an unsigned 64-bit word |
| `set_signed(VARIABLES + 1, -75)` | Store a signed value in a second cell |
| `cell_i64(VARIABLES + 1)` | Read the second cell as a signed 64-bit word |

Each game instance has private memory. Stop the playtest and the instance is discarded. Use **Save** for your editable project. Saving a project does not capture an in-progress run.

## Signed motion in OIL 0.4.1

`shift(player(), X, -75)` moves 75 mm to the left. Its step is an `i32`. The launch helper also accepts a signed step, so `launch(-180, false)` gives a platform character a downward impulse.

A positive literal can take its type from a function parameter. For a named speed, declare a signed type, such as `let speed: i16 = 75;`. The compiler must be able to prove that the speed passed to `direction` is nonnegative.

When a script needs to do arithmetic on an arbitrary signed cell, give the compiler an overflow bound. For example, `signed32(VARIABLES)` reads the value and clamps it to the signed 32-bit range. Adding two such values fits in an `i64`.

> **Updating an older script** — Replace `cell(VY) <= REST` with `cell_i64(VY) <= 0` to detect when the player has stopped rising. Remove the old 1,024 offset from custom velocity calculations. Existing scene data and exported games need no conversion.

## Find a compiler error

**Check** compiles without starting the game. Inspect the reported line, then the line above it for a missing delimiter or semicolon. Calls that produce a handle, such as `create`, need a binding even if no later line uses it.

Keep exactly one `on_start` and one `on_step`. Studio already supplies `main`, the kit constants and helper functions. For the complete language, visit the [OIL project](https://nearbycoder.github.io/oil/).
