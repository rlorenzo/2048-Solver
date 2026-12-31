// fallow-ignore-file unused-file -- run by hand, see blood/README.md
// Benchmark control, not used by the app.
//
// The app's engine builds a string for every cache lookup and allocates a new
// typed array for every move. The Blood port does neither, so part of any
// speed gap comes from those choices and not from the language. This is the
// same search in plain JavaScript without them: a board is four plain row
// numbers, and the cache is an open-addressing table with integer keys.

import { bitMove, DIR } from "../../src/ai/bitboard.js";

const ROWS = 65536;
const LEFT = new Uint16Array(ROWS);
const RIGHT = new Uint16Array(ROWS);
const SCORE = new Float64Array(ROWS);
for (let r = 0; r < ROWS; r++) {
  const board = Uint16Array.of(r, 0, 0, 0);
  LEFT[r] = bitMove(board, DIR.LEFT).board[0];
  RIGHT[r] = bitMove(board, DIR.RIGHT).board[0];
  SCORE[r] = lineScore([r & 0xf, (r >> 4) & 0xf, (r >> 8) & 0xf, r >> 12]);
}

// Same formula as computeLineScore() in src/ai/heuristics.js, which is private.
function lineScore(cells) {
  let empty = 0;
  let merges = 0;
  let sum = 0;
  let prev = 0;
  let run = 0;
  let left = 0;
  let right = 0;
  // fallow-ignore-next-line complexity
  cells.forEach((cell, i) => {
    if (cell === 0) {
      empty++;
    } else {
      sum += Math.pow(cell, 3.5);
      if (cell === prev) {
        run++;
      } else if (run > 0) {
        merges += 1 + run;
        run = 0;
      }
      prev = cell;
    }
    if (i > 0) {
      const step = cells[i - 1] ** 4 - cell ** 4;
      if (step > 0) left += step;
      else right -= step;
    }
  });
  if (run > 0) merges += 1 + run;
  return 200000 + 270 * empty + 700 * merges - 47 * Math.min(left, right) - 11 * sum;
}

function column(a, b, c, d, shift) {
  return (
    ((a >> shift) & 0xf) |
    (((b >> shift) & 0xf) << 4) |
    (((c >> shift) & 0xf) << 8) |
    (((d >> shift) & 0xf) << 12)
  );
}

function evaluate(a, b, c, d) {
  return (
    SCORE[a] +
    SCORE[b] +
    SCORE[c] +
    SCORE[d] +
    SCORE[column(a, b, c, d, 0)] +
    SCORE[column(a, b, c, d, 4)] +
    SCORE[column(a, b, c, d, 8)] +
    SCORE[column(a, b, c, d, 12)]
  );
}

// fallow-ignore-next-line complexity
function countEmpty(a, b, c, d) {
  let n = 0;
  for (let s = 0; s < 16; s += 4) {
    if (((a >> s) & 0xf) === 0) n++;
    if (((b >> s) & 0xf) === 0) n++;
    if (((c >> s) & 0xf) === 0) n++;
    if (((d >> s) & 0xf) === 0) n++;
  }
  return n;
}

// --- Cache

let capacity = 0;
let count = 0;
let lows;
let highs;
let steps; // 0 marks a free slot, since a cached node always has depth >= 1
let values;

function allocate(size) {
  capacity = size;
  lows = new Int32Array(size);
  highs = new Int32Array(size);
  steps = new Uint8Array(size);
  values = new Float64Array(size);
}
allocate(1 << 12);

// fallow-ignore-next-line complexity
function slotFor(lo, hi, step) {
  let h = Math.imul(lo ^ Math.imul(step, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15) ^ hi, 0xc2b2ae35);
  let slot = (h ^ (h >>> 13)) & (capacity - 1);
  while (steps[slot] !== 0 && (lows[slot] !== lo || highs[slot] !== hi || steps[slot] !== step)) {
    slot = (slot + 1) & (capacity - 1);
  }
  return slot;
}

function put(lo, hi, step, value) {
  const slot = slotFor(lo, hi, step);
  lows[slot] = lo;
  highs[slot] = hi;
  steps[slot] = step;
  values[slot] = value;
}

function store(lo, hi, step, value) {
  if (count * 4 >= capacity * 3) {
    const old = { lows, highs, steps, values };
    allocate(capacity * 2);
    old.steps.forEach((s, i) => s && put(old.lows[i], old.highs[i], s, old.values[i]));
  }
  put(lo, hi, step, value);
  count++;
}

// --- Search

// fallow-ignore-next-line complexity
export function bestMove(board, userDepth = "auto") {
  steps.fill(0);
  count = 0;
  const [a, b, c, d] = board;
  const empties = countEmpty(a, b, c, d);
  const auto = empties <= 3 ? 8 : empties <= 6 ? 7 : 6;
  const depth = userDepth === "auto" ? auto : userDepth;
  let best = -Infinity;
  let dir = -1;
  const scores = [-Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 4; i++) {
    scores[i] = afterMove(a, b, c, d, i, depth);
    if (scores[i] > best) {
      best = scores[i];
      dir = i;
    }
  }
  return { dir, scores, depth };
}

// Score of moving in `dir`, or -Infinity when nothing moves.
// fallow-ignore-next-line complexity
function afterMove(a, b, c, d, dir, depth) {
  if (dir === DIR.LEFT || dir === DIR.RIGHT) {
    const table = dir === DIR.LEFT ? LEFT : RIGHT;
    const w = table[a];
    const x = table[b];
    const y = table[c];
    const z = table[d];
    if (w === a && x === b && y === c && z === d) return -Infinity;
    return chanceNode(w, x, y, z, depth - 1);
  }
  const table = dir === DIR.UP ? LEFT : RIGHT;
  const p = column(a, b, c, d, 0);
  const q = column(a, b, c, d, 4);
  const r = column(a, b, c, d, 8);
  const s = column(a, b, c, d, 12);
  const w = table[p];
  const x = table[q];
  const y = table[r];
  const z = table[s];
  if (w === p && x === q && y === r && z === s) return -Infinity;
  return chanceNode(
    column(w, x, y, z, 0),
    column(w, x, y, z, 4),
    column(w, x, y, z, 8),
    column(w, x, y, z, 12),
    depth - 1,
  );
}

// fallow-ignore-next-line complexity
function maxNode(a, b, c, d, depth) {
  if (depth <= 0) return evaluate(a, b, c, d);
  const lo = a | (b << 16);
  const hi = c | (d << 16);
  const slot = slotFor(lo, hi, depth * 2);
  if (steps[slot] !== 0) return values[slot];
  let best = -Infinity;
  for (let i = 0; i < 4; i++) {
    const s = afterMove(a, b, c, d, i, depth);
    if (s > best) best = s;
  }
  if (best === -Infinity) best = evaluate(a, b, c, d);
  store(lo, hi, depth * 2, best);
  return best;
}

// fallow-ignore-next-line complexity
function chanceNode(a, b, c, d, depth) {
  if (depth <= 0) return evaluate(a, b, c, d);
  const lo = a | (b << 16);
  const hi = c | (d << 16);
  const slot = slotFor(lo, hi, depth * 2 + 1);
  if (steps[slot] !== 0) return values[slot];
  const empties = countEmpty(a, b, c, d);
  if (empties === 0) return maxNode(a, b, c, d, depth);
  const two = 0.9 * (1 / empties);
  const four = 0.1 * (1 / empties);
  let sum = 0;
  for (let s = 0; s < 16; s += 4) {
    if (((a >> s) & 0xf) !== 0) continue;
    sum += two * maxNode(a | (1 << s), b, c, d, depth - 1);
    sum += four * maxNode(a | (2 << s), b, c, d, depth - 1);
  }
  for (let s = 0; s < 16; s += 4) {
    if (((b >> s) & 0xf) !== 0) continue;
    sum += two * maxNode(a, b | (1 << s), c, d, depth - 1);
    sum += four * maxNode(a, b | (2 << s), c, d, depth - 1);
  }
  for (let s = 0; s < 16; s += 4) {
    if (((c >> s) & 0xf) !== 0) continue;
    sum += two * maxNode(a, b, c | (1 << s), d, depth - 1);
    sum += four * maxNode(a, b, c | (2 << s), d, depth - 1);
  }
  for (let s = 0; s < 16; s += 4) {
    if (((d >> s) & 0xf) !== 0) continue;
    sum += two * maxNode(a, b, c, d | (1 << s), depth - 1);
    sum += four * maxNode(a, b, c, d | (2 << s), depth - 1);
  }
  store(lo, hi, depth * 2 + 1, sum);
  return sum;
}
