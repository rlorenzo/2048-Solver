// fallow-ignore-file unused-file -- run by hand, see blood/README.md
// Deterministic board positions shared by the baseline fixture and the
// benchmark. Everything is derived from fixed seeds, so every engine always
// sees exactly the same boards.

import { canMove, initialBoard, move, spawn } from "../../src/game/board.js";
import { mulberry32 } from "../../src/game/rng.js";
import { bestMove } from "../../src/ai/expectimax.js";
import { fromBytes } from "../../src/ai/bitboard.js";

const GAME_SEEDS = [1, 7, 42, 2048, 31337, 99991];
const PLAY_DEPTH = 4;

// Play one full game with the JavaScript engine at a shallow depth and return
// every position it passed through.
function playGame(seed) {
  const rng = mulberry32(seed);
  let { board } = initialBoard(rng);
  const seen = [board];
  while (canMove(board)) {
    const { dir } = bestMove(fromBytes(board), PLAY_DEPTH);
    board = spawn(move(board, dir).board, rng).board;
    seen.push(board);
  }
  return seen;
}

// `perGame` evenly spaced positions from each seeded game, first and last
// included, so openings, crowded midgames and lost boards are all covered.
export function gamePositions(perGame) {
  const out = [];
  for (const seed of GAME_SEEDS) {
    const seen = playGame(seed);
    for (let i = 0; i < perGame; i++) {
      const at = Math.round((i * (seen.length - 1)) / (perGame - 1));
      out.push({ name: `seed ${seed}, move ${at}`, board: Array.from(seen[at]) });
    }
  }
  return out;
}

// Boards no normal game reaches, including tiles above the 4-bit limit.
export function randomPositions(count, seed = 0xb100d) {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, (_, n) => ({
    name: `random ${n}`,
    board: Array.from({ length: 16 }, () => (rng() < 0.35 ? 0 : 1 + Math.floor(rng() * 17))),
  }));
}

export const EDGE_POSITIONS = [
  { name: "empty", board: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { name: "single tile", board: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { name: "sealed, no moves", board: [2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2] },
  { name: "full, one merge", board: [1, 1, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8] },
  { name: "saturated merge", board: [15, 15, 0, 0, 1, 2, 3, 4, 0, 0, 0, 0, 5, 6, 7, 8] },
  { name: "above the 4-bit limit", board: [16, 17, 0, 0, 255, 2, 3, 4, 0, 0, 0, 0, 5, 6, 7, 8] },
  { name: "left and right tie", board: [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] },
];
