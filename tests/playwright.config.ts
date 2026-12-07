import { existsSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// Playwright는 이 파일을 CommonJS로 바꿔 읽으므로 import.meta 대신 __dirname을 쓴다.
const envFile = path.resolve(__dirname, '..', '.env.test.local')
if (existsSync(envFile)) process.loadEnvFile(envFile)

export default defineConfig({
  testDir: './e2e',
  outputDir: '../test-results',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
