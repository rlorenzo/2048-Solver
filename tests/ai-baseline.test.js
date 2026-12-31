import { describe, it, expect } from "vite-plus/test";
import { fromBytes } from "../src/ai/bitboard.js";
import { bestMove } from "../src/ai/expectimax.js";
import baseline from "./fixtures/ai-baseline.json";

describe("JavaScript engine baseline", () => {
  it("still picks the recorded moves, scores and depths", () => {
    for (const { name, board, depth, expected } of baseline) {
      const { dir, scores, depth: searched } = bestMove(fromBytes(board), depth);
      const actual = {
        dir,
        depth: searched,
        scores: scores.map((s) => (s === -Infinity ? null : s)),
      };
      expect(actual, `${name} at depth ${depth}`).toEqual(expected);
    }
  });
});
