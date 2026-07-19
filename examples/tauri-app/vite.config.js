import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

const host = process.env.TAURI_DEV_HOST

export default defineConfig({
  plugins: [solid()],
  clearScreen: false,
  server: {
    host: host || false,
    port: 1430,
    strictPort: true,
    hmr: host ? { protocol: 'ws', host, port: 1431 } : undefined,
  },
})
