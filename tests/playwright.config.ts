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
  // 배포 주소의 서버 함수는 처음 불릴 때(콜드 스타트) 5초를 넘길 수 있다(2026-12-08 첫 시험에서 응시 시작 응답이 5초 넘게 걸림)
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
