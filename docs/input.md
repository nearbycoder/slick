# Input and controls

Slick maps keyboards, mice, touch screens and controllers to shared actions. Write the game rule once and let the player choose how to control it.

## Default bindings

These bindings apply in the two platform courses. A Studio script can give the same actions different meanings.

| Action | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Move | Arrows or WASD | Left stick or D-pad | Drag the stick |
| Jump | Space, Z or left click | A | Up arrow |
| Run | Shift or middle click | X or RT | Double chevron |
| Orbit in 3D | Q, E or right drag | Right stick or LB and RB | Drag the open view |
| Tilt and recenter | Wheel and C | Right stick and B | Drag and center button |
| Pause | P or Esc | Start | Pause button |
| Switch courses | 1 and 2 | Y | 2D and 3D buttons |
| Open controls | H | Back | Controller icon |

In the courses, press **R** to restart, **M** to mute, **F** for full screen where supported, or **3** for Studio. During a Studio playtest, Esc stops the test and P pauses it.

## Choose the prompts

Open the controller icon. **Auto** follows the most recently used device. **Keyboard & mouse**, **Controller** and **Touch** keep a specific set of prompts visible. Other connected devices still work.

Press a button on a connected controller while the game has focus. Slick reads the standard browser gamepad layout and applies a stick dead zone. If the active controller disconnects, you can keep playing with another input device.

## Respond to actions

Make a blank 2D project and try this script. Move left or right to slide the box. A single press of Jump rotates it a quarter turn and plays a click. Holding the button leaves it at that angle.

```oil
fn on_start() -> unit needs { native } {
    let box = create(1, PLAYER, ORIGIN, ORIGIN, ORIGIN);
}

fn on_step() -> unit needs { native } {
    let box = player();
    shift(box, X, direction(LEFT, RIGHT, 65));
    if pressed(JUMP) {
        turn(box, ROTATE_Z, 90);
        sound(9)
    }
}
```

`direction` cancels opposite directions. Use `held(RUN)` to change a speed continuously. Use `pressed(JUMP)` for a single event. Slick buffers a short tap until a simulation step can consume it.

## Change a binding in source

[Device input](../host/input.js) collects physical events. [OIL bindings](../engine/devices.oil) turn controller masks and axes into actions. [Control prompts](../host/prompts.js) describe the mappings shown on screen. Update the matching prompts when you change a binding.

Run `./slick check` after changing controls. The [browser tests](../tests/visual.mjs) also exercise controller disconnects, touch and keyboard play.
