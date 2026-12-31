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
blood check && blood lint && blood lint --dead && blood test
blood build solver.ai --emit cdylib --target wasm32-unknown-unknown -o ../src/ai/blood/engine.wasm
```

## Same moves

`tests/fixtures/ai-baseline.json` holds 835 answers from the JavaScript engine on 205 boards,
recorded on Node 24. `tests/blood-engine.test.js` checks that Blood returns the same move, depth and
scores.

Scores use `x ** 3.5`, and JavaScript leaves the last bit of `Math.pow()` open: Node 22 and Node 24
differ. The Blood engine stores the Node 24 values, so its scores never vary. The JavaScript engine's
can differ by less than a millionth of a point in another browser, which the tests allow for.

## Benchmarks

`node bench/ai/run.mjs`, on 48 boards from six seeded games. Median milliseconds per move over 9
rounds, and how many times faster than the app's engine:

| Depth | App's engine | Tuned JavaScript |        Blood |
| ----- | -----------: | ---------------: | -----------: |
| 3     |        0.041 |     0.009 (4.4x) | 0.010 (4.2x) |
| 5     |        0.779 |     0.155 (5.0x) | 0.140 (5.6x) |
| 6     |        1.794 |     0.424 (4.2x) | 0.305 (5.9x) |
| 7     |       13.138 |     1.924 (6.8x) | 1.749 (7.5x) |
| 8     |       30.752 |     5.805 (5.3x) | 3.795 (8.1x) |
| auto  |       13.050 |     2.203 (5.9x) | 1.699 (7.7x) |

Measured 2026-12-30 on Node 24.24.0 (V8 13.6) and a virtual machine with an Intel Xeon at 2.10 GHz.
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
| JavaScript                |  4,002 B |  1,634 B |
| Blood, loader plus module | 35,771 B | 14,969 B |

Sizes are from `vp build` and `gzip -9`. Building the module with `--opt z` brings it from 14,172 B
to about 12,300 B gzipped; its speed was not measured.
