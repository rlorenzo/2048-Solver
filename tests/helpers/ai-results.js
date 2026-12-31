import { expect } from "vite-plus/test";

// JavaScript engines may round Math.pow() differently in the last bit, so the
// same search can end a few billionths apart. Scores run into the millions.
const SCORE_TOLERANCE = 1e-6;

// Same move, same depth, same blocked directions, and scores equal up to
// rounding. Recorded results hold null where a direction cannot move.
export function expectSameResult(actual, expected, label) {
  expect({ dir: actual.dir, depth: actual.depth }, label).toEqual({
    dir: expected.dir,
    depth: expected.depth,
  });
  actual.scores.forEach((score, d) => {
    const want = expected.scores[d] ?? -Infinity;
    const same = score === want || Math.abs(score - want) < SCORE_TOLERANCE;
    expect(same, `${label}, direction ${d}: ${score} instead of ${want}`).toBe(true);
  });
}
