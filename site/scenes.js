import { compile } from "./lab/host.mjs";
import { Oil, decode, field } from "./lab/runtime.js";
import { CanvasRenderer } from "./lab/canvas.js";

async function load(path) {
  const response = await fetch(new URL("./lab/" + path, import.meta.url));
  if (!response.ok) throw Error("Could not load " + path);
  return response;
}

function sprites(last) {
  const images = {};
  for (let i = 100; i <= last; i++) images[i] = new URL("./lab/art/" + i + ".svg", import.meta.url).href;
  return decode(images);
}

// Render the OIL scene through the exporters used by Studio. Both downloads
// are standalone assets, independent of the pre-rendered cover images.
export async function island(flat) {
  const oil = new Oil(await WebAssembly.compileStreaming(load("island.wasm")));
  oil.call(4, flat ? 2 : 3);
  if (!flat) {
    const {glb} = await import("./lab/gltf.js");
    return new Blob([glb(oil, [])], {type:"model/gltf-binary"});
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1640;
  canvas.height = 1340;
  const view = new CanvasRenderer(canvas, await sprites(130));
  view.render(oil, {x:50000, y:51240, height:7500});
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}

export async function prepare(canvas) {
  const [compiler, kit, scene, art] = await Promise.all([
    WebAssembly.compileStreaming(load("compiler.wasm")),
    load("kit.oil").then(r => r.text()),
    WebAssembly.compileStreaming(load("scene.wasm")),
    sprites(121)
  ]);
  const view = new CanvasRenderer(canvas, art);
  const drawing = new Oil(scene);
  function paint(height, tick) {
    drawing.call(4, height, tick);
    view.render(drawing, { x: 50000, y: 53000, height: 8640 });
  }
  paint(0, 0);

  return async function run(source, label, audio) {
    const binary = compile(compiler, new TextEncoder().encode(kit + source + "\n"));
    const game = new Oil(await WebAssembly.compile(binary));
    // One player in a 2D Studio project. See studio/layout.oil for the format.
    const stage = [1, 1, 2, 323, 1000, 0, 0, 0, 1, 50000, 50000, 50000, 0, 0, 0, 1000, 0, 1];
    game.words.set(stage.map(BigInt), 4096);
    game.call(1);
    if (game.read(field.sounds) && game.read(256) === 1) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }

    // Sample the actual fixed-step solver, including gravity and landing.
    const heights = [0];
    for (let i = 0; i < 120; i++) {
      game.call(2, 16666667, 0, 0, 0, 0, 1001, 1001);
      heights.push(game.read(field.y) - 50000);
      if (game.read(field.support)) break;
    }
    const peak = Math.max(...heights);
    label.textContent = "Peak " + (peak / 1000).toFixed(2) + " m";
    const start = performance.now();
    await new Promise(resolve => {
      function frame(now) {
        const tick = Math.max(0, Math.floor((now - start) * 60 / 1000));
        if (tick < heights.length) {
          paint(heights[tick], tick);
          requestAnimationFrame(frame);
        } else {
          paint(0, heights.length);
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  };
}
