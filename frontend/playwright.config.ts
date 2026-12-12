import { defineConfig, devices } from '@playwright/test'

// Needs the API on 127.0.0.1:8000 with the seed loaded (see README); this starts the frontend.
export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts', // not *.test.ts, so Vitest leaves it alone
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
})
