# OIL 0.4.1 source pin

Slick uses the [OIL 0.4.1 sources](https://github.com/nearbycoder/oil/tree/7189b22fe68e30addb504f85f376efbdb45e35ec/bootstrap) at `7189b22fe68e30addb504f85f376efbdb45e35ec`. The [MIT license](LICENSE) travels with the source and the offline HTML.

| Local file | Path inside the upstream bootstrap directory |
| --- | --- |
| `SHA256SUMS` | `SHA256SUMS` |
| `wasm/{source,binary,compile}.oil` | `targets/wasm/` |
| `wasm/entry.oil`, `host.mjs` | `examples/wasm-compiler/` |
| `clock.oil`, `input.oil` | `lib/game/` |
| `json/*.oil` | `lib/json/` |
| `codec/*.oil` | `lib/codec/` |

## Reproduce the compiler

Run `./slick bootstrap` from the project root. The launcher verifies a platform seed, then builds the native Wasm compiler and [Slick packer](../pack.oil). The packer's `--compiler` command replaces the file-oriented entry points with the upstream memory-only entry point. The native compiler builds that source into `.cache/slick-compiler.wasm`.

The 64,471-byte module has SHA-256 `c0da2e161ddcf16a32d27ac486d46498b00bea197708ad22507e49be29f022e1`. Studio embeds this module to compile OIL locally. A playable export embeds the compiled game and omits this module.

On Windows, `slick.cmd` uses the corresponding [published Windows seed](https://github.com/nearbycoder/oil/tree/28e617d3b205e0c1fa292f9c52aae04d29167ec7) with SHA-256 `14dd9e313037774487196f83102922789add01a49980343ac82d8490e8b34291`. The [Windows adapter](../windows.oil) removes file exports and renames a JSON reader local in a temporary native build input. The Wasm compiler always reads the original engine sources.

## Compare a release

With a checkout containing a trusted candidate revision, run the following from Slick. The comparison builds an isolated archive of the revision. It does not switch branches or edit the pin.

```sh
npm ci
tests/compare-oil.sh /path/to/oil v0.4.1
```

This optional test uses the upstream compiler build script and Chrome. It checks the seed hashes, key map contracts, native and Wasm compilation, both course replays, pixels and accessibility trees. The source-map test compares plain and mapped binaries and resolves program counters to the packer, player, renderer, game and editor. It uses the Linux seed directly or rebuilds the compiler with maps on Apple silicon. Run `tests/maps.sh /path/to/oil` for just that probe. A separate diagnostic records how both parsers handle [a parameter named run](../../tests/syntax.oil).

The comparison writes artifacts under `.cache/comparison/<full revision>/`. The report records compiler, engine and script hashes, both course replays and six visual checks. The screenshots and accessibility trees cover both courses, Studio, the project menu and Comet Courier before and after collecting a star. The host subdirectory contains the mapped binaries, maps and source line listings. You can also keep just those files by passing a second argument to `tests/maps.sh`.

Compare the output before changing the revision, vendored files and expected digests together.
