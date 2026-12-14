# Game API

Studio supplies these functions to every project. Use them inside the two callbacks in your OIL script. All distances are in millimetres and one update is 1/60 of a second.

## Callbacks and timing

| Name | Behavior |
| --- | --- |
| `on_start()` | Define this callback to initialize the project. It runs once per play or restart. |
| `on_step()` | Define this callback for each fixed simulation tick. |
| `cell(TICK)` | Number of elapsed ticks. The first update sees 1. |
| `spatial()` | True in a 3D project. Use it to choose a movement axis or layout. |
| `cell(STAGE)` | Number of scene layers, including hidden objects. |

Both callbacks return `unit` and declare `needs { native }`. See a [complete script](scripting.md#start-and-step).

## Objects and handles

A handle identifies a layer in the running game. A Library ID identifies the asset used to draw a layer. Keep these numbers separate.

| Call | Result |
| --- | --- |
| `entity(i)` | Handle for a zero-based scene index. Iterate over `range(cell(STAGE))`. |
| `create(asset, kind, x, y, z)` | Append a visible layer at scale 1,000 and return its handle. Asset IDs start at 1. Returns 0 if the ID is invalid or all 96 slots are occupied. |
| `player()` | The player handle. At startup Slick selects the first visible Player, falling back to the first layer if one exists. A later `create` with role `PLAYER` sets the player handle. |
| `find(kind)` | First visible matching handle or 0. Check the result before reading fields. |
| `role(id)` | The layer’s role constant. |
| `visible(id)` | True for an existing visible layer. |
| `hide(id)` and `show(id)` | Change visibility. Hiding an object keeps its slot and its handle. |

### Role constants

| Role | Inspector label and behavior |
| --- | --- |
| `DECORATION` | Decoration. Visual by default. |
| `PLAYER` | Player. Identifies the controlled layer. |
| `SOLID` | Platform. The platform helper reads its width, height and scale at startup. |
| `PICKUP` | Pickup. Add a collection rule with `near`, `hide` and `points`. |
| `HAZARD` | Hazard. The script decides how to respond to contact. |
| `GOAL` | Goal. Call `finish(true)` when the win condition is met. |
| `SPRING` | Spring. Combine a contact test with `launch`. |

The [starter script](../engine/kit/starter.oil) shows role-driven behavior. Assigning a role gives the script a way to identify the layer.

## Fields and transforms

Read a field with `get(id, field)` and assign an absolute value with `put(id, field, value)`. For example, `put(player(), SCALE, 1500)` enlarges the player to 1.5 times the original size.

| Field | Units and limits |
| --- | --- |
| `X`, `Y`, `Z` | 30,000 through 70,000. `ORIGIN` is 50,000, displayed as 0 metres. Positive Y points up. |
| `ROTATE_X`, `ROTATE_Y`, `ROTATE_Z` | Integer degrees from 0 through 359. |
| `SCALE` | Uniform scale from 100 through 5,000. A value of 1,000 is normal size. |
| `INVISIBLE` | 0 for visible, 1 for hidden. Prefer `show` and `hide`. |
| `ROLE` | A role from the table above. |

Use `shift(id, axis, delta)` for relative movement. It applies a signed step and clamps at the scene edges. `turn(id, axis, degrees)` adds an unsigned angle and wraps at 360. To rotate backwards by two degrees, use `turn(id, ROTATE_Z, 358)`.

## Input and contact

| Call | Behavior |
| --- | --- |
| `held(action)` | True while the action is down. |
| `pressed(action)` | True on a new press, including taps buffered between updates. |
| `direction(low, high, speed)` | Returns negative speed for the low action and positive speed for the high action. Returns zero when both or neither are held. Speed must be nonnegative. |
| `near(a, b, radius)` | Tests the distance between two visible origins. Includes Z only in 3D. |

Use `LEFT`, `RIGHT`, `UP`, `DOWN`, `JUMP` and `RUN` for the standard actions. See [device bindings](input.md#default-bindings).

## Platform controller

| Call or cell | Behavior |
| --- | --- |
| `platform_start(id)` | Call once after placing the player and all platforms. Creates the initial floor and enables camera follow. |
| `platform_step(id)` | Call each tick to handle input, motion and landing, then update the layer position and 3D heading. |
| `launch(strength, variable)` | Start a vertical impulse in signed mm/tick. Pass `true` to shorten ascent when Jump is released. |
| `cell_i64(VX)`, `cell_i64(VY)`, `cell_i64(VZ)` | Signed platform velocities. A stationary axis reads zero. |
| `cell(SUPPORT)` | Zero in the air, otherwise the supporting physics surface handle. |

Move a platform character through the controller. It owns the player position while active. For free movement with `shift`, see [Comet Courier](../examples/comet/game.oil).

## Camera and background

- `follow(id, size)` tracks an object with a view extent clamped to 1,000–40,000 mm. The platform helper starts at 6,350.
- `set(BACKDROP, STARS)` selects the starfield. Other presets are `MIDNIGHT` and `DAYLIGHT`. An imported image uses its one-based Library ID plus 2.
- `TURN_L`, `TURN_R`, `LOOK_UP`, `LOOK_DOWN` and `RECENTER` control the 3D camera through the platform helper.

## Score, audio and result

| Call | Behavior |
| --- | --- |
| `sound(n)` | Queue audio slot n. IDs start at 1 in the current project. See [sound and music](audio.md). |
| `points(n)` | Add a nonnegative amount to the score. Read the total with `cell(POINTS)`. |
| `finish(true)` | End the run with a win and stop subsequent updates. |
| `finish(false)` | End the run with a loss. |

For state between ticks, use [the script workspace](scripting.md#keep-state-between-ticks). See the [kit implementation](../engine/kit/game.oil) and its [constants](../engine/kit/layout.oil).
