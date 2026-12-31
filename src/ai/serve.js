// Answers the UI's search requests inside a Web Worker. Each engine has its
// own small worker file that calls this with a search function.
//
// `search` is a function (bytes, depth) => { dir, scores, depth }, or a
// promise of one for engines that load asynchronously. Everything is wrapped
// in try/catch so a load, conversion or search failure always sends a
// response rather than silently terminating the worker.

const MAX_SEARCH_DEPTH = 8;

function sanitizeDepth(depth) {
  if (depth === "auto") return depth;
  if (typeof depth !== "number" || !Number.isFinite(depth)) return 0;
  return Math.max(0, Math.min(Math.trunc(depth), MAX_SEARCH_DEPTH));
}

export function serveSearches(search) {
  self.addEventListener("message", async (e) => {
    const id = e?.data?.id;
    // Pass through type and epoch fields unchanged for caller routing.
    const type = e?.data?.type;
    const epoch = e?.data?.epoch;
    try {
      const run = await search;
      const { board, depth } = e.data;
      const bytes = new Uint8Array(board);
      const safeDepth = sanitizeDepth(depth);
      const t0 = performance.now();
      const result = run(bytes, safeDepth);
      const ms = performance.now() - t0;
      self.postMessage({ id, ...result, ms, type, epoch });
    } catch (err) {
      self.postMessage({
        id,
        dir: -1,
        scores: [0, 0, 0, 0],
        depth: 0,
        error: err instanceof Error ? err.message : String(err),
        type,
        epoch,
      });
    }
  });
}
