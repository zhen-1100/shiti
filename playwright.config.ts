import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  outputDir: '.local/test-results',
  webServer: {
    command: process.env.TEST_DIST
      ? 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5183 --strictPort'
      : 'npm run dev -- --host 127.0.0.1 --port 5183 --strictPort',
    url: 'http://127.0.0.1:5183',
  },
  use: {
    baseURL: 'http://127.0.0.1:5183',
    channel: process.env.TEST_BROWSER || undefined,
    viewport: { width: 390, height: 844 },
    locale: 'zh-CN',
  },
})
