# Move search in Blood (trial)

`engine.blood` is a port of `src/ai/bitboard.js`, `heuristics.js` and `expectimax.js` to
[Blood](https://blood-lang.org), built to WebAssembly. The site still uses the JavaScript engine.
Open the app with `?engine=blood` to use this one instead.

The built module is committed as `src/ai/blood/engine.wasm`, so nobody needs the Blood compiler to
work on the app, run its tests or build the site.

## Build

Needs Blood 0.0.28, Clang 16 or newer and `wasm-ld`. Blood is pre-alpha and later versions may not
compile this code.

```sh
cd blood
blood check && blood lint && blood test
blood build solver.ai --emit cdylib --target wasm32-unknown-unknown -o ../src/ai/blood/engine.wasm
```

## Same moves

`tests/fixtures/ai-baseline.json` holds 835 answers from the JavaScript engine on 205 boards.
`tests/blood-engine.test.js` checks that Blood returns the same move, depth and scores, to the last
bit. The one constant that needed care is `x ** 3.5`, stored as the exact values V8 gives.

## Benchmarks

`node bench/ai/run.mjs`, on 48 boards from six seeded games. Median milliseconds per move over 9
rounds, and how many times faster than the app's engine:

| Depth | App's engine | Tuned JavaScript |        Blood |
| ----- | -----------: | ---------------: | -----------: |
| 3     |        0.043 |     0.009 (4.6x) | 0.010 (4.2x) |
| 5     |        0.813 |     0.157 (5.2x) | 0.143 (5.7x) |
| 6     |        1.965 |     0.433 (4.5x) | 0.322 (6.1x) |
| 7     |       13.876 |     1.912 (7.3x) | 1.756 (7.9x) |
| 8     |       32.560 |     5.495 (5.9x) | 3.599 (9.0x) |
| auto  |       13.341 |     2.066 (6.5x) | 1.557 (8.6x) |

Measured 2026-12-30 on Node 22.24.0 (V8 12.4) and a virtual machine with an Intel Xeon at 2.10 GHz.
Not measured in a browser. "auto" picks depth 6, 7 or 8 from the number of empty cells, and all
three engines pick the same one.

**The comparison is not only about the language.** All three run the same algorithm and cache the
same positions, but the app's engine builds a text key for every cache lookup and allocates an
array for every move. Blood does neither. `bench/ai/js-tuned.js` is plain JavaScript without those
two costs, and it closes most of the gap: on auto, Blood is 1.3x faster than it. Blood also keeps
its cache memory between searches, as the tuned version does, while the app's engine starts a new
one each time.

| Download, whole worker    |      Raw |     gzip |
| ------------------------- | -------: | -------: |
| JavaScript                |  3,860 B |  1,639 B |
| Blood, loader plus module | 35,743 B | 14,958 B |

Building with `--opt z` brings the module from 14,173 B to 12,301 B gzipped. JavaScript sizes are
from esbuild's minifier.
