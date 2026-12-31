import { describe, it, expect, beforeEach } from "vite-plus/test";
import { addToCache, clearCache, getCached } from "../src/ai/cache.js";

describe("transposition cache", () => {
  beforeEach(() => clearCache());

  it("returns undefined for a missing key and the score for a stored one", () => {
    expect(getCached(1, 2, 3)).toBeUndefined();
    addToCache(1, 2, 3, -0.5);
    expect(getCached(1, 2, 3)).toBe(-0.5);
  });

  it("tells keys apart by each of their three parts", () => {
    addToCache(1, 2, 3, 10);
    expect(getCached(2, 1, 3)).toBeUndefined();
    expect(getCached(1, 3, 3)).toBeUndefined();
    expect(getCached(1, 2, 4)).toBeUndefined();
  });

  it("stores the empty board and a score of zero", () => {
    addToCache(0, 0, 2, 0);
    expect(getCached(0, 0, 2)).toBe(0);
  });

  it("keeps every score while it grows", () => {
    const total = 20000;
    const key = (i) => [Math.imul(i, 0x01000193), -i, (i % 16) + 1];
    for (let i = 0; i < total; i++) addToCache(...key(i), i);
    let wrong = 0;
    for (let i = 0; i < total; i++) if (getCached(...key(i)) !== i) wrong++;
    expect(wrong).toBe(0);
  });

  it("is empty after a clear", () => {
    addToCache(5, 6, 7, 8);
    clearCache();
    expect(getCached(5, 6, 7)).toBeUndefined();
  });
});
