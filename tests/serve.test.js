import { describe, it, expect, afterEach, vi } from "vite-plus/test";
import { serveSearches } from "../src/ai/serve.js";

// Stands in for a worker's global scope and returns the reply to one message.
async function ask(search, data) {
  let listener;
  const replies = [];
  vi.stubGlobal("self", {
    addEventListener: (_type, fn) => (listener = fn),
    postMessage: (message) => replies.push(message),
  });
  serveSearches(search);
  await listener({ data });
  expect(replies).toHaveLength(1);
  return replies[0];
}

const found = { dir: 2, scores: [1, 2, 3, 4], depth: 5 };

describe("serveSearches", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns the search result with the caller's routing fields", async () => {
    const reply = await ask(() => found, { id: 7, board: [1], depth: 5, type: "hint", epoch: 3 });
    expect(reply).toMatchObject({ ...found, id: 7, type: "hint", epoch: 3 });
    expect(reply.ms).toBeGreaterThanOrEqual(0);
  });

  it("keeps auto and limits every other depth to 0 through 8", async () => {
    const depths = ["auto", 99, -4, 3.9, Number.NaN, undefined];
    const used = [];
    const search = (_board, depth) => {
      used.push(depth);
      return found;
    };
    for (const depth of depths) await ask(search, { board: [], depth });
    expect(used).toEqual(["auto", 8, 0, 3, 0, 0]);
  });

  it("waits for an engine that is still loading", async () => {
    const loading = new Promise((resolve) => setTimeout(() => resolve(() => found), 5));
    expect(await ask(loading, { id: 1, board: [], depth: 1 })).toMatchObject(found);
  });

  it("answers with an error when the engine fails to load or search", async () => {
    const failed = Promise.reject(new Error("no module"));
    expect(await ask(failed, { id: 2 })).toMatchObject({ id: 2, dir: -1, error: "no module" });
    const broken = () => {
      throw new Error("bad search");
    };
    expect(await ask(broken, { id: 3 })).toMatchObject({ id: 3, dir: -1, error: "bad search" });
  });
});
