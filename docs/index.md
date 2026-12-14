# Slick documentation

Build a game in your browser with Slick Studio, write its rules in OIL, and share a single playable file.

[Make your first game](first-game.md) [Open Studio](https://nearbycoder.github.io/slick/play/#studio)

## Choose a starting point

- [Build a game](first-game.md) — Move a box, collect a ball, play a note and finish the level. Start with a blank project or download the finished example.
- [Explore the editor](studio.md) — Bring in sprites, 3D models and audio. Arrange a scene and export its artwork.
- [Work locally](setup.md) — Clone the engine, compile the examples and keep building offline.
- [Read the API](api.md) — Look up an OIL function, its inputs, and what it changes.

## Learn from the demos

Use the same controls in two platformers. Then see how a different OIL script turns the same engine into a top-down game.

| Game | What to try |
| --- | --- |
| [Clover Run](https://nearbycoder.github.io/slick/play/) | Hold Jump to reach a higher ledge. Land on an enemy to bounce. |
| [Windmill Heights](https://nearbycoder.github.io/slick/play/#3d) | Orbit the camera, aim for the landing shadow, then jump to the next island. |
| [Comet Courier](https://nearbycoder.github.io/slick/comet/) | Collect three stars and steer through the portal. Open the Comet Courier project in Studio to change the rules. |

## How the pieces fit

**Studio** holds a project’s artwork, scene, sounds and script. Play tests a temporary copy, so restarting the game leaves the scene you designed intact.

**OIL** runs the rules at 60 ticks per second. Studio compiles the script into WebAssembly locally. Try changing the launch speed in the [interactive jump example](https://nearbycoder.github.io/slick/#engine).

**The player** draws sprites with Canvas or meshes with WebGL 2. It reads device input and plays audio through browser APIs. You can ship it as [one HTML file or a native package](platforms.md).

> Use **Save** to keep the editable project. Use **Export → Playable game** for a file people can play without Studio.
