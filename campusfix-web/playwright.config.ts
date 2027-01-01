import { defineConfig, devices } from '@playwright/test'

// These tests create and change records, so they need a throwaway database.
// See README.md for how to make one.
const db = process.env.E2E_ODOO_DB
if (!db || db === 'campus') throw new Error('Set E2E_ODOO_DB to a throwaway Odoo database (never "campus").')
const port = 5199
// Set this to test an already running site, such as the production build
const site = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 2,
  reporter: 'list',
  outputDir: 'node_modules/.playwright',
  use: { ...devices['Desktop Chrome'], channel: 'chrome', baseURL: site ?? `http://localhost:${port}`, screenshot: 'only-on-failure' },
  webServer: site ? undefined : {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    env: { VITE_ODOO_DB: db, ODOO_URL: process.env.E2E_ODOO_URL ?? 'http://127.0.0.1:8899' },
  },
})
