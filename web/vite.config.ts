import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { clientBundleBoundary } from "../scripts/client-bundle.ts";
export default defineConfig({
  root: "web",
  plugins: [react(), clientBundleBoundary()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:" + (process.env.PORT || "3001") },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    manifest: true,
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          // The protocol schema is a coherent large unit. Keep it in a separate
          // cached chunk reached only by chain/RPC functionality, never entry.
          if (
            id.includes("/@stellar/stellar-sdk/lib/esm/xdr/") &&
            !id.endsWith("/xdr/values/bigint-parts.js")
          )
            return "stellar-xdr";
        },
      },
    },
  },
});
