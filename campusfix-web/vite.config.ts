import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // The browser only ever talks to this server, which passes Odoo calls on.
  // One address means the login cookie works and no CORS setup is needed.
  const target = env.ODOO_URL || 'http://127.0.0.1:8069'
  const proxy = {
    '/web/': { target, changeOrigin: true },
    '/campusfix/api/': { target, changeOrigin: true },
  }
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy, allowedHosts: ['.trycloudflare.com'] },
    test: { include: ['src/**/*.test.ts'] },
  }
})
