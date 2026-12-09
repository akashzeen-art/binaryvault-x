import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { journeyEventMiddleware } from './server/journeyProxy.mjs'

const journeyProxyPlugin = () => ({
  name: 'journey-event-proxy',
  configureServer(server) {
    server.middlewares.use(journeyEventMiddleware())
  },
  configurePreviewServer(server) {
    server.middlewares.use(journeyEventMiddleware())
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [journeyProxyPlugin(), react()],
  server: {
    port: 5173,
    proxy: {
      // Journey events are handled first by journeyProxy (adds X-API-Key)
      '/api': {
        target: 'https://binary.vault-x.world',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: 'https://binary.vault-x.world',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
