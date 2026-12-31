import { describe, it } from "vite-plus/test";
import { fromBytes } from "../src/ai/bitboard.js";
import { bestMove } from "../src/ai/expectimax.js";
import baseline from "./fixtures/ai-baseline.json";
import { expectSameResult } from "./helpers/ai-results.js";

describe("JavaScript engine baseline", () => {
  it("still gives the recorded moves, scores and depths", () => {
    for (const { name, board, depth, expected } of baseline) {
      expectSameResult(bestMove(fromBytes(board), depth), expected, `${name} at depth ${depth}`);
    }
  });
});
