import { svelte } from "@sveltejs/vite-plugin-svelte";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

// The whole game is one HTML file with no server, so it runs from GitHub Pages, any static host, or a file on disk.
export default defineConfig({
  base: "./",
  plugins: [svelte(), viteSingleFile()],
  server: { fs: { allow: [".."] } },
  test: { include: ["test/*.test.ts"] },
});
