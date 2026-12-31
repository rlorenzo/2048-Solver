// Expectimax search on the bitboard. Max node iterates over 4 directions;
// chance node iterates over empty cells × {2,4}. Transposition table keyed
// by (board, depth, node kind), see cache.js.
//
// Boards travel through the search as four plain row numbers (r0 to r3, top
// to bottom) instead of arrays, so no node allocates anything.
//
// Note on caching: the table is keyed only by (board, depth). To keep that
// correct we do NOT prune by cumulative probability along the path — if we
// did, two calls that reach the same (board, depth) via different path
// probabilities would compute and then cache different answers. Depth is the
// sole budget; that's sufficient given our adaptive-depth bounds.

import { columnAt, countEmpty, DIR, ROW_LEFT, ROW_RIGHT } from "./bitboard.js";
import { addToCache, clearCache, getCached } from "./cache.js";
import { evaluateRows } from "./heuristics.js";

export function adaptiveDepth(board, userDepth) {
  if (userDepth !== "auto") return userDepth;
  const empties = countEmpty(board);
  // Deeper when danger is higher, shallower when early game.
  if (empties <= 3) return 8;
  if (empties <= 6) return 7;
  return 6;
}

export function bestMove(board, userDepth = "auto") {
  clearCache();
  const depth = adaptiveDepth(board, userDepth);

  let bestScore = -Infinity;
  let bestDir = -1;
  const scores = [0, 0, 0, 0];

  for (let d = 0; d < 4; d++) {
    const s = moveScore(board[0], board[1], board[2], board[3], d, depth);
    scores[d] = s;
    if (s > bestScore) {
      bestScore = s;
      bestDir = d;
    }
  }

  return { dir: bestDir, scores, depth };
}

// Expected score after moving in `dir`, or -Infinity if nothing would move.
function moveScore(r0, r1, r2, r3, dir, depth) {
  switch (dir) {
    case DIR.LEFT:
      return slideRows(ROW_LEFT, r0, r1, r2, r3, depth);
    case DIR.RIGHT:
      return slideRows(ROW_RIGHT, r0, r1, r2, r3, depth);
    case DIR.UP:
      return slideColumns(ROW_LEFT, r0, r1, r2, r3, depth);
    default:
      return slideColumns(ROW_RIGHT, r0, r1, r2, r3, depth);
  }
}

function slideRows(table, r0, r1, r2, r3, depth) {
  const n0 = table[r0];
  const n1 = table[r1];
  const n2 = table[r2];
  const n3 = table[r3];
  if (n0 === r0 && n1 === r1 && n2 === r2 && n3 === r3) return -Infinity;
  return chanceNode(n0, n1, n2, n3, depth - 1);
}

// Slides the columns as if they were rows, then turns them back into rows.
function slideColumns(table, r0, r1, r2, r3, depth) {
  const c0 = columnAt(r0, r1, r2, r3, 0);
  const c1 = columnAt(r0, r1, r2, r3, 4);
  const c2 = columnAt(r0, r1, r2, r3, 8);
  const c3 = columnAt(r0, r1, r2, r3, 12);
  const n0 = table[c0];
  const n1 = table[c1];
  const n2 = table[c2];
  const n3 = table[c3];
  if (n0 === c0 && n1 === c1 && n2 === c2 && n3 === c3) return -Infinity;
  return chanceNode(
    columnAt(n0, n1, n2, n3, 0),
    columnAt(n0, n1, n2, n3, 4),
    columnAt(n0, n1, n2, n3, 8),
    columnAt(n0, n1, n2, n3, 12),
    depth - 1,
  );
}

function maxNode(r0, r1, r2, r3, depth) {
  if (depth <= 0) return evaluateRows(r0, r1, r2, r3);

  const low = r0 | (r1 << 16);
  const high = r2 | (r3 << 16);
  const step = depth * 2;
  const hit = getCached(low, high, step);
  if (hit !== undefined) return hit;

  let best = -Infinity;
  for (let d = 0; d < 4; d++) {
    const s = moveScore(r0, r1, r2, r3, d, depth);
    if (s > best) best = s;
  }
  if (best === -Infinity) best = evaluateRows(r0, r1, r2, r3);
  addToCache(low, high, step, best);
  return best;
}

// Number of empty cells in one row.
function emptyInRow(r) {
  return (
    ((r & 0xf) === 0 ? 1 : 0) +
    ((r & 0xf0) === 0 ? 1 : 0) +
    ((r & 0xf00) === 0 ? 1 : 0) +
    ((r & 0xf000) === 0 ? 1 : 0)
  );
}

function chanceNode(r0, r1, r2, r3, depth) {
  if (depth <= 0) return evaluateRows(r0, r1, r2, r3);

  const low = r0 | (r1 << 16);
  const high = r2 | (r3 << 16);
  const step = depth * 2 + 1;
  const hit = getCached(low, high, step);
  if (hit !== undefined) return hit;

  const empties = emptyInRow(r0) + emptyInRow(r1) + emptyInRow(r2) + emptyInRow(r3);
  if (empties === 0) return maxNode(r0, r1, r2, r3, depth);

  const perCell = 1 / empties;
  let sum = 0;
  for (let pos = 0; pos < 16; pos++) {
    const row = pos >> 2;
    const shift = 4 * (pos & 3);
    const cells = row === 0 ? r0 : row === 1 ? r1 : row === 2 ? r2 : r3;
    if (((cells >> shift) & 0xf) !== 0) continue;
    // Tile value 2 (exp=1), probability 0.9; tile value 4 (exp=2), probability 0.1
    sum += 0.9 * perCell * spawnScore(r0, r1, r2, r3, row, 1 << shift, depth);
    sum += 0.1 * perCell * spawnScore(r0, r1, r2, r3, row, 2 << shift, depth);
  }

  addToCache(low, high, step, sum);
  return sum;
}

// Score of the board once `tile` (already shifted into place) appears in `row`.
function spawnScore(r0, r1, r2, r3, row, tile, depth) {
  switch (row) {
    case 0:
      return maxNode(r0 | tile, r1, r2, r3, depth - 1);
    case 1:
      return maxNode(r0, r1 | tile, r2, r3, depth - 1);
    case 2:
      return maxNode(r0, r1, r2 | tile, r3, depth - 1);
    default:
      return maxNode(r0, r1, r2, r3 | tile, depth - 1);
  }
}
