// AI Web Worker: receives a Uint8Array(16) board from the UI, converts it to
// the bitboard representation, runs expectimax and returns the best move.
import { bestMove } from "./expectimax.js";
import { fromBytes } from "./bitboard.js";
import { serveSearches } from "./serve.js";

serveSearches((bytes, depth) => bestMove(fromBytes(bytes), depth));
