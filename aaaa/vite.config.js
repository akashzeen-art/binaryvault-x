import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { journeyEventMiddleware } from "./server/journeyProxy.mjs";

const journeyProxyPlugin = () => ({
  name: "journey-event-proxy",
  configureServer(server) {
    server.middlewares.use(journeyEventMiddleware());
  },
  configurePreviewServer(server) {
    server.middlewares.use(journeyEventMiddleware());
  },
});

export default defineConfig({
  plugins: [
    journeyProxyPlugin(),
    react({
      include: "**/*.{jsx,js}",
    }),
  ],
  esbuild: {
    loader: "jsx",
    include: /src\/.*\.jsx?$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        ".js": "jsx",
      },
    },
  },
  server: {
    port: 3000,
    open: true,
    proxy: {
      "/api": {
        target: "https://bypass365.com",
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
