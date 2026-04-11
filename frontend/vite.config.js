import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiProxyTarget =
  process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000'

const hmrClientPort = process.env.VITE_HMR_CLIENT_PORT
  ? Number(process.env.VITE_HMR_CLIENT_PORT)
  : undefined
const hmrHost = process.env.VITE_HMR_HOST || undefined

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      // React Fast Refresh (горячая подмена компонентов без полной перезагрузки)
      fastRefresh: true,
    }),
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    // HMR по WebSocket; при открытии с другого хоста/порта клиент подстроится
    hmr: {
      overlay: true,
      ...(hmrClientPort
        ? {
            clientPort: hmrClientPort,
            ...(hmrHost ? { host: hmrHost } : {}),
          }
        : {}),
    },
    // На Windows / bind-mount Docker иногда не ловятся события ФС — тогда: VITE_USE_POLLING=1 pnpm dev
    watch: {
      usePolling: process.env.VITE_USE_POLLING === '1' || process.env.VITE_USE_POLLING === 'true',
      interval: 300,
    },
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
  },
})
