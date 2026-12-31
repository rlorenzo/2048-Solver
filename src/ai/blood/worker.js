// The same AI worker as ../worker.js, running the Blood build of the engine.
// Used only when the page is opened with ?engine=blood.
import { serveSearches } from "../serve.js";
import { loadBloodEngine } from "./engine.js";

async function load() {
  const response = await fetch(new URL("./engine.wasm", import.meta.url));
  if (!response.ok) throw new Error(`Blood engine did not load (HTTP ${response.status})`);
  const { bestMove } = await loadBloodEngine(await response.arrayBuffer());
  return bestMove;
}

const engine = load();
// A failed load is reported in each reply; this only keeps it from also being
// logged as an unhandled rejection before the first request arrives.
engine.catch(() => {});
serveSearches(engine);
