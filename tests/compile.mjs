import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { compile } from "../tools/oil/host.mjs";

const bytes = readFileSync(new URL("../.cache/slick-compiler.wasm", import.meta.url));
if (createHash("sha256").update(bytes).digest("hex") !== "c0da2e161ddcf16a32d27ac486d46498b00bea197708ad22507e49be29f022e1") {
  throw new Error("Invalid Oil compiler. See tools/oil/README.md to reproduce it.");
}
const compiler = new WebAssembly.Module(bytes);

export function buildOil(paths) {
  const inputs = paths.map(path => ({ path, data: readFileSync(path) }));
  const source = Buffer.concat(inputs.flatMap(({data}) => [data, Buffer.from("\n")]));
  try {
    const start = performance.now();
    const wasm = compile(compiler, source);
    return { wasm, size: source.length, ms: performance.now() - start };
  } catch (e) {
    if (e.offset === undefined) throw e;
    let offset = e.offset;
    for (const { path, data } of inputs) {
      if (offset <= data.length) {
        const prefix = data.subarray(0, offset).toString().split("\n");
        const line = prefix.length;
        const col = prefix.at(-1).length;
        const content = data.toString().split("\n")[line - 1];
        throw new SyntaxError(`${path}:${line}:${col + 1}  ${e.message.replace(/ \d+$/, "")}\n${content}\n${" ".repeat(col)}^`);
      }
      offset -= data.length + 1;
    }
    throw e;
  }
}
