import { readFileSync } from "node:fs";
import { describe, it, expect, beforeAll } from "vite-plus/test";
import { fromBytes } from "../src/ai/bitboard.js";
import { bestMove } from "../src/ai/expectimax.js";
import { loadBloodEngine } from "../src/ai/blood/engine.js";
import baseline from "./fixtures/ai-baseline.json";
import { expectSameResult } from "./helpers/ai-results.js";

const wasm = readFileSync("src/ai/blood/engine.wasm");

describe("Blood engine", () => {
  let blood;
  beforeAll(async () => {
    blood = await loadBloodEngine(wasm);
  });

  it("needs nothing from the page", () => {
    expect(WebAssembly.Module.imports(new WebAssembly.Module(wasm))).toEqual([]);
  });

  // Exact on every machine: neither the module nor the recording depends on Math.pow().
  it("returns exactly the recorded JavaScript moves, scores and depths", () => {
    for (const { name, board, depth, expected } of baseline) {
      const { dir, scores, depth: searched } = blood.bestMove(Uint8Array.from(board), depth);
      const actual = {
        dir,
        depth: searched,
        scores: scores.map((s) => (s === -Infinity ? null : s)),
      };
      expect(actual, `${name} at depth ${depth}`).toEqual(expected);
    }
  });

  it("agrees with the live JavaScript engine on the deepest search", () => {
    const board = Uint8Array.of(8, 7, 6, 5, 4, 3, 2, 1, 1, 2, 3, 0, 0, 0, 1, 0);
    expectSameResult(blood.bestMove(board, 8), bestMove(fromBytes(board), 8), "depth 8");
  });

  it("does not carry anything over from an earlier search", () => {
    const board = Uint8Array.of(1, 2, 0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const first = blood.bestMove(board, 4);
    blood.bestMove(Uint8Array.of(7, 6, 5, 4, 3, 4, 3, 2, 2, 3, 2, 1, 0, 0, 0, 0), 5);
    expect(blood.bestMove(board, 4)).toEqual(first);
    // A board with missing cells must not show cells of the previous one.
    const none = new Uint8Array(0);
    expectSameResult(blood.bestMove(none, 2), bestMove(fromBytes(none), 2), "no cells");
  });
});
