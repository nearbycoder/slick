# Slick on GitHub Pages

[The website](https://nearbycoder.github.io/slick/) serves the documentation, a playable tutorial, three demos, Studio and a browser example of the OIL compiler. Its assets and links are relative to the project path.

## Build locally

From the repository root on Apple silicon or Linux, run `./slick site`. The output in `dist/site/` is a static website. Serve that directory over HTTP with the usual MIME types for JavaScript modules and WebAssembly. The packaged player at `dist/index.html` also opens directly from disk.

| Address | Contents |
| --- | --- |
| [Homepage](https://nearbycoder.github.io/slick/) | Engine overview, asset exports, demos and setup instructions |
| [Docs](https://nearbycoder.github.io/slick/docs/) | Guides with section search, source links and a game API reference |
| [Your first game](https://nearbycoder.github.io/slick/docs/first-game/) | Play First Pickup, download the project and recreate it in Studio |
| [2D and 3D platformers](https://nearbycoder.github.io/slick/docs/platformers/) | Play or download Ledge Hop in both dimensions using a single script |
| [Clover Run](https://nearbycoder.github.io/slick/play/) | Full player starting in 2D |
| [Windmill Heights](https://nearbycoder.github.io/slick/play/#3d) | Full player starting in 3D |
| [Studio](https://nearbycoder.github.io/slick/play/#studio) | Editor with the OIL compiler |
| [Comet Courier](https://nearbycoder.github.io/slick/comet/) | Standalone game built from its [project manifest](../examples/comet/project.json) |
| [Jump example](https://nearbycoder.github.io/slick/#engine) | Editable launch speed and measured peak height |

## Maintain the docs

Edit the Markdown in [docs](../docs/README.md). The groups and links in that index determine the sidebar and reading order. Add one file per guide, using a lowercase filename with hyphens. Start it with a level-one heading, a blank line and a plain-text summary. Link between guides with relative Markdown links such as `[Local setup](setup.md)`.

The [OIL renderer](docs/render.oil) turns repository Markdown into static HTML, a page outline and a section search index. It handles level-two and level-three headings, paragraphs, bold text, inline code, links, images, flat lists, notes, tables and fenced code. Keep each list item, table row and note on one line. The browser loads the search index the first time someone presses `/`, Ctrl+K or Command+K, or clicks Search docs.

Each guide can contain a complete Studio script in an `oil` fence. The build compiles it with the game kit. For [First Pickup](../docs/first-game.md) and [Ledge Hop](../docs/platformers.md), the renderer inserts that source into the [project template](docs/example.json). A single edit updates the displayed code, downloadable project and standalone player.

## Where the examples come from

- [island.oil](art/island.oil) composes the cover with the sprites and models from Beat’s two courses. The page loads pre-rendered WebP images for a fast first paint. The 3D cover uses a Cycles render of Slick’s GLB. The download button runs the scene locally and exports a transparent PNG or a GLB with the same geometry and materials. Import either file with **Import assets** in Studio.
- [jump.oil](jump.oil) is a Studio script. The build checks it with the native compiler and inserts the source into the page. **Run** compiles the displayed text with the embedded OIL compiler and the same kit as Studio. The player simulation supplies the heights to [the renderer](art/jump.oil) at 60 steps per second. The audio comes from `./slick audio`.
- [build.sh](build.sh) stages only the website, games, browser bindings, artwork, font and required notices. It leaves a local `dist/game.html` untouched. The OIL symbol is adapted from the [OIL project](https://nearbycoder.github.io/oil/) under its [MIT license](../tools/oil/LICENSE).

## Check and publish

For browser tests, install Node.js 20 or newer and Chrome, then run `npm ci` and `npm run test:site`. Set `CHROME_PATH` if Chrome is installed outside its usual location. The local test serves files through Playwright request interception under the real Pages path. It checks links, section anchors, layouts, search, clipboard actions and the OIL examples, including a complete run of First Pickup in the standalone player and in Studio.

After committing and pushing the source, run `./site/publish.sh` to publish the current build. The script creates a temporary Git index, commits the contents of `dist/site/` to the history of `gh-pages` and pushes to `origin`. It leaves the working branch and staging area intact. A build that matches the published files skips the push.

GitHub Pages uses the root of the `gh-pages` branch. Once the deployment finishes, run `node tests/site.mjs --live` to test the public URLs and compare the downloaded player to your local build.
