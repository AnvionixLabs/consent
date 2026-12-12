// The live demo (GitHub Pages): a static page that imports the package from source. Not part of
// the npm package (`files` ships only dist). Build: `pnpm demo:build` → demo/dist.
import { defineConfig } from "vite"

export default defineConfig({
  base: "./",
  build: { outDir: "dist", emptyOutDir: true },
})
