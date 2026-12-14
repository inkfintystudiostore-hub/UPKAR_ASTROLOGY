import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:17420",
        changeOrigin: true,
      },
    },
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: ["es2021", "chrome105", "safari13"],
    minify: "esbuild",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/scheduler")) {
            return "vendor-react";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "vendor-icons";
          }
          if (
            id.includes("src/components/tabs/PredictionsTab") ||
            id.includes("src/components/tabs/StrengthsTab") ||
            id.includes("src/components/tabs/TransitsTab") ||
            id.includes("src/components/tabs/LalKitabTab") ||
            id.includes("src/components/PrintReportModal")
          ) {
            return "pro-modules";
          }
        },
      },
    },
  },
});
