import { defineConfig } from "vite-plus";

export default defineConfig({
  base: "/2048-Solver/",
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        privacy: "privacy.html",
      },
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  // Recorded engine answers, one case per line.
  fmt: { ignorePatterns: ["tests/fixtures/**"] },
  lint: { options: { typeAware: true, typeCheck: true } },
});
