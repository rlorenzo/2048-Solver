// fallow-ignore-file unused-file -- run by hand, see blood/README.md
// Compares the AI engines on the same boards at the same depths.
//   node bench/ai/run.mjs [--samples 11] [--json out.json]
//
// Every engine must return the same moves, and scores equal up to rounding,
// before anything is timed. Engines take turns within each round, so a slow spell on the machine
// hits all of them, and each figure is the median over the rounds.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { parseArgs } from "node:util";
import { fromBytes } from "../../src/ai/bitboard.js";
import { bestMove } from "../../src/ai/expectimax.js";
import { loadBloodEngine } from "../../src/ai/blood/engine.js";
import { bestMove as tunedBestMove } from "./js-tuned.js";
import { gamePositions } from "./positions.js";

const { values: args } = parseArgs({
  options: { samples: { type: "string", default: "11" }, json: { type: "string" } },
});
const samples = Number(args.samples);
const WARMUP_ROUNDS = 3;
const DEPTHS = [3, 5, 6, 7, 8, "auto"];
const WASM = new URL("../../src/ai/blood/engine.wasm", import.meta.url);

const engines = {
  js: (board, depth) => bestMove(fromBytes(board), depth),
  "js, tuned": (board, depth) => tunedBestMove(fromBytes(board), depth),
};
if (existsSync(WASM)) {
  const blood = await loadBloodEngine(readFileSync(WASM));
  engines.blood = (board, depth) => blood.bestMove(board, depth);
}
const names = Object.keys(engines);
const boards = gamePositions(8).map((p) => Uint8Array.from(p.board));

const median = (xs) => {
  const s = xs.toSorted((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// Math.pow() may differ in its last bit between Node versions; see blood/README.md.
const sameResult = (a, b) =>
  a.dir === b.dir &&
  a.depth === b.depth &&
  a.scores.every((s, d) => s === b.scores[d] || Math.abs(s - b.scores[d]) < 1e-6);

for (const depth of DEPTHS) {
  for (const board of boards) {
    const want = engines.js(board, depth);
    for (const name of names) {
      if (!sameResult(engines[name](board, depth), want)) {
        throw new Error(`${name} disagrees with js at depth ${depth} on [${board.join(",")}]`);
      }
    }
  }
}

// One pass over every board, in milliseconds.
function pass(engine, depth, repeat) {
  const t0 = performance.now();
  for (let i = 0; i < repeat; i++) for (const board of boards) engine(board, depth);
  return (performance.now() - t0) / repeat;
}

const rows = [];
for (const depth of DEPTHS) {
  // Repeat short passes until one sample lasts about 20 ms, well above timer noise.
  const repeat = Math.max(1, Math.ceil(20 / pass(engines.js, depth, 1)));
  const times = Object.fromEntries(names.map((n) => [n, []]));
  for (let round = 0; round < WARMUP_ROUNDS + samples; round++) {
    const order = round % 2 ? names.toReversed() : names;
    for (const name of order) {
      const ms = pass(engines[name], depth, repeat);
      if (round >= WARMUP_ROUNDS) times[name].push(ms);
    }
  }
  const row = { depth };
  for (const name of names) {
    row[name] = {
      medianMsPerMove: median(times[name]) / boards.length,
      minMsPerMove: Math.min(...times[name]) / boards.length,
      maxMsPerMove: Math.max(...times[name]) / boards.length,
    };
  }
  rows.push(row);
}

console.log(`Node ${process.version}, V8 ${process.versions.v8}, ${cpus()[0].model}`);
console.log(`${boards.length} boards, median of ${samples} rounds, all engines agree\n`);
console.log(`| Depth | ${names.map((n) => `${n} (ms per move)`).join(" | ")} |`);
console.log(`| --- | ${names.map(() => "---:").join(" | ")} |`);
for (const row of rows) {
  const cells = names.map((n) => {
    const ms = row[n].medianMsPerMove;
    const ratio = row.js.medianMsPerMove / ms;
    return n === "js" ? ms.toFixed(3) : `${ms.toFixed(3)} (${ratio.toFixed(2)}x)`;
  });
  console.log(`| ${row.depth} | ${cells.join(" | ")} |`);
}
if (args.json) writeFileSync(args.json, `${JSON.stringify(rows, null, 2)}\n`);
