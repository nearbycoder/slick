# Your first game

Make a game called First Pickup. Move a blue box into a red ball to earn a point, play a note and win.

[Play the example](https://nearbycoder.github.io/slick/docs/first-game/play/) [Download the project](https://nearbycoder.github.io/slick/docs/first-game/First-Pickup.slick.json)

## Create a blank scene

1. Open [Slick Studio](https://nearbycoder.github.io/slick/play/#studio). On a phone, select **Library**.
2. Select **New**, enter **First Pickup**, choose **2D** and create the project.
3. Leave the scene empty. The script will create the player and pickup from the first two items in the Library.

> To start with the finished project, download it above and use the folder button to open it in Studio. Skip ahead to [test the game](#test-the-game).

## Add the game rules

Select **OIL**, replace the entire starter script with the code below, then choose **Check**. When the check succeeds, select **Save OIL**.

```oil
fn on_start() -> unit needs { native } {
    set(BACKDROP, STARS);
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

`on_start` runs once. It chooses the starfield and spawns the box at the origin. The ball starts 2,200 mm to its right. The numbers 1 and 2 are Library positions, counting from one.

`on_step` runs 60 times a second. The box moves 75 mm per tick on each active axis. When the centers are within 800 mm, the script hides the ball, awards one point and plays audio slot 10.

## Test the game

Press **Play**. Hold Right or D, or push the touch stick or controller’s left stick to the right. The score should reach 1 and the game should show **You win!**

Stop the playtest. The scene is empty again because the script created both objects inside the running game. Press Play a second time to see them respawn.

## Change one rule

Change the ball’s X coordinate from `52200` to `47800`. Check and save the code again. This time the ball is 2.2 metres to the left. Try reducing both movement speeds from `75` to `40` and compare how long it takes to reach it.

## Save and share

1. Stop playing and select **Save** to download an editable `.slick.json` file.
2. Choose **Export → Playable game** to download the game as HTML.
3. Open the HTML file in a new browser tab. You can share this file on its own.

For gravity, jumping and platforms, continue with [2D and 3D platformers](platformers.md).
