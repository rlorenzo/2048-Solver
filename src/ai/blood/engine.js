// Loads the WebAssembly build of blood/engine.blood and wraps it in the same
// bestMove(board, depth) shape as ../expectimax.js. It takes the UI's
// Uint8Array(16) board directly, since the module packs its own bitboard.

const BOARD_BYTES = 16;
const SCORE_COUNT = 4;

export async function loadBloodEngine(wasmBytes) {
  const { instance } = await WebAssembly.instantiate(wasmBytes, {});
  const wasm = instance.exports;
  // Runs the module's start-up code, when the linker emitted any.
  wasm.__wasm_call_ctors?.();

  const boardPtr = wasm.blood_alloc(BOARD_BYTES, 16) >>> 0;
  const scoresPtr = wasm.blood_alloc(SCORE_COUNT * 8, 16) >>> 0;
  const handle = wasm.solver_new();
  if (boardPtr === 0 || scoresPtr === 0 || handle === 0n) {
    throw new Error("Blood engine ran out of memory while starting");
  }

  function bestMove(board, userDepth = "auto") {
    // Views are made per call: a search can grow the memory, which detaches old ones.
    // Missing cells count as empty, as they do in fromBytes().
    const cells = new Uint8Array(wasm.memory.buffer, boardPtr, BOARD_BYTES);
    for (let i = 0; i < BOARD_BYTES; i++) cells[i] = board[i] ?? 0;
    const depth =
      userDepth === "auto" ? wasm.solver_adaptive_depth(boardPtr, BOARD_BYTES) : userDepth;
    const dir = wasm.solver_best_move(handle, boardPtr, BOARD_BYTES, depth, scoresPtr, SCORE_COUNT);
    if (dir < -1) throw new Error(`Blood engine refused the search (code ${dir})`);
    const scores = Array.from(new Float64Array(wasm.memory.buffer, scoresPtr, SCORE_COUNT));
    return { dir, scores, depth };
  }

  return { bestMove };
}
