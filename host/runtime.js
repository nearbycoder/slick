// The Oil runtime exports only memory and main. Each word has eight bytes.
// Drawing reads the low signed half to preserve negative local coordinates.
export const $ = selector => document.querySelector(selector);
export const field = Object.freeze({
  mode: 32, tick: 34, pause: 36, sounds: 40, count: 41, draws: 42,
  x: 48, y: 49, z: 50, support: 54, yaw: 67, width: 70, height: 71,
  eye: 72, target: 75, fov: 78, hearts: 80, notes: 81, total: 82,
  status: 83, checkpoint: 87, fade: 89, time: 90, started: 91, flash: 92
});
export const button = Object.freeze({
  left: 1, right: 2, up: 4, down: 8, jump: 16, run: 32, orbitL: 64, orbitR: 128, center: 256
});
export class Oil {
  constructor(module) {
    this.exports = new WebAssembly.Instance(module).exports;
    const { memory, main } = this.exports;
    this.memory = memory;
    this.main = main;
    this.words = new BigUint64Array(memory.buffer, 131072);
    this.low = new Int32Array(memory.buffer, 131072);
  }
  read(cell) { return this.low[cell * 2]; }
  call(op, ...args) {
    this.words[0] = BigInt(op);
    for (let i = 0; i < args.length; i++) this.words[i + 1] = BigInt(args[i]);
    this.main();
  }
  commands(visit) {
    const length = this.read(field.draws);
    for (let i = 0; i < length; i++) {
      const at = 16384 + 24 * i;
      const a = this.low;
      visit(a[at], a[at+2], a[at+4], a[at+6], a[at+8], a[at+10], a[at+12],
        a[at+14], a[at+16], a[at+18], a[at+20], a[at+22]);
    }
  }
}
export function oilModule(base64) {
  const data = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  return WebAssembly.compile(data);
}
export async function decode(images) {
  const art = new Map();
  await Promise.all(Object.entries(images).map(async ([file, src]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const id = parseInt(file, 10);
    if (art.has(id) || !Number.isInteger(id)) throw new Error("Duplicate or invalid sprite " + file);
    art.set(id, img);
  }));
  return art;
}
export function fit(canvas, cap = 2) {
  const {clientWidth: width, clientHeight: height} = canvas;
  const scale = Math.min(devicePixelRatio || 1, cap, Math.sqrt(4_300_000 / Math.max(1,width*height)));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (w !== canvas.width || h !== canvas.height) {
    canvas.width = w;
    canvas.height = h;
    return true;
  }
  return false;
}
