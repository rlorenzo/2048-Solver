// fallow-ignore-file unused-file -- run by hand, see blood/README.md
// Records what the JavaScript engine answers for a fixed set of boards, so
// any other engine (and any later edit to this one) can be held to the same
// moves and scores. Run only when the JavaScript engine changes on purpose:
//   node bench/ai/make-baseline.mjs
// Use the Node version pinned in package.json: Math.pow() rounds differently
// between versions, which moves scores in their last digits.

import { writeFileSync } from "node:fs";
import { bestMove } from "../../src/ai/expectimax.js";
import { fromBytes } from "../../src/ai/bitboard.js";
import { EDGE_POSITIONS, gamePositions, randomPositions } from "./positions.js";

const everywhere = [0, 1, 2, 3, 4, 5];
const positions = [
  ...EDGE_POSITIONS.map((p) => ({ ...p, depths: [...everywhere, "auto"] })),
  ...gamePositions(8).map((p) => ({ ...p, depths: [...everywhere, "auto"] })),
  ...randomPositions(150).map((p) => ({ ...p, depths: [0, 1, 3] })),
];

const cases = [];
for (const { name, board, depths } of positions) {
  for (const depth of depths) {
    const r = bestMove(fromBytes(board), depth);
    // JSON has no -Infinity, which marks a direction that cannot move.
    const scores = r.scores.map((s) => (s === -Infinity ? null : s));
    cases.push({ name, board, depth, expected: { dir: r.dir, depth: r.depth, scores } });
  }
}

const lines = cases.map((c) => `  ${JSON.stringify(c)}`).join(",\n");
writeFileSync(
  new URL("../../tests/fixtures/ai-baseline.json", import.meta.url),
  `[\n${lines}\n]\n`,
);
console.log(`${cases.length} cases from ${positions.length} boards`);
