import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Fixed port, local only. 8765 is taken by the teammate's prototype.
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5190, strictPort: true },
  preview: { host: "127.0.0.1", port: 5191, strictPort: true },
});
