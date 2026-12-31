// Transposition table for the search: (board, step) -> score.
//
// An open-addressing hash table in typed arrays. A Map would need the 64-bit
// board turned into a string or BigInt key on every lookup, which used to
// cost more than the search itself.
//
// A board is passed as two 32-bit halves. `step` tells apart the kinds of
// node cached for one board and must be 1 to 255, since 0 marks a free slot.

const INITIAL_CAPACITY = 1 << 12; // must be a power of two

function createArrays(capacity) {
  return {
    lows: new Int32Array(capacity),
    highs: new Int32Array(capacity),
    steps: new Uint8Array(capacity),
    values: new Float64Array(capacity),
  };
}

let { lows, highs, steps, values } = createArrays(INITIAL_CAPACITY);
let mask = INITIAL_CAPACITY - 1;
let count = 0;

// The slot holding this key, or the free slot where it belongs.
function findSlot(low, high, step) {
  let hash = Math.imul(low ^ Math.imul(step, 0x9e3779b1), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 15) ^ high, 0xc2b2ae35);
  let slot = (hash ^ (hash >>> 13)) & mask;
  while (
    steps[slot] !== 0 &&
    (lows[slot] !== low || highs[slot] !== high || steps[slot] !== step)
  ) {
    slot = (slot + 1) & mask;
  }
  return slot;
}

function write(low, high, step, value) {
  const slot = findSlot(low, high, step);
  lows[slot] = low;
  highs[slot] = high;
  steps[slot] = step;
  values[slot] = value;
}

function grow() {
  const old = { lows, highs, steps, values };
  const capacity = old.steps.length * 2;
  ({ lows, highs, steps, values } = createArrays(capacity));
  mask = capacity - 1;
  for (let i = 0; i < old.steps.length; i++) {
    if (old.steps[i] !== 0) write(old.lows[i], old.highs[i], old.steps[i], old.values[i]);
  }
}

// Empties the table but keeps its size, so later searches rarely have to grow it.
export function clearCache() {
  steps.fill(0);
  count = 0;
}

// The cached score, or undefined.
export function getCached(low, high, step) {
  const slot = findSlot(low, high, step);
  return steps[slot] === 0 ? undefined : values[slot];
}

// Adds a score for a key that is not in the table yet.
export function addToCache(low, high, step, value) {
  // Stay at most 3/4 full, so probes stay short.
  if ((count + 1) * 4 > steps.length * 3) grow();
  write(low, high, step, value);
  count++;
}
