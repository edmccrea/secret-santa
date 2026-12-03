import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  // Pre-bundle client deps at startup. Otherwise Vite discovers them mid-session, re-optimises,
  // and open tabs get stuck on "504 Outdated Optimize Dep" until a hard restart.
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "motion/react",
      "canvas-confetti",
      "class-variance-authority",
      "clsx",
      "tailwind-merge",
    ],
  },
});
