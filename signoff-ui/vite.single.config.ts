import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The build for one self-contained file: one script, one stylesheet, the fonts inside the stylesheet.
// scripts/single.mjs then puts script and styles into the HTML. The normal build (vite.config.ts) is untouched.
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist-single",
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { inlineDynamicImports: true } },
  },
});
