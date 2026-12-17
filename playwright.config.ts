import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

function detectCachedChromium(): string | undefined {
  const localAppData = process.env.LOCALAPPDATA
  if (!localAppData) return undefined
  const root = join(localAppData, 'ms-playwright')
  if (!existsSync(root)) return undefined
  const candidates = readdirSync(root)
    .filter((name) => name.startsWith('chromium-'))
    .sort()
    .reverse()
    .flatMap((directory) => [
      join(root, directory, 'chrome-win64', 'chrome.exe'),
      join(root, directory, 'chrome-win', 'chrome.exe'),
    ])
  return candidates.find((candidate) => existsSync(candidate))
}

const cachedChromium = detectCachedChromium()

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    viewport: { width: 1440, height: 960 },
    locale: 'zh-CN',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: cachedChromium ? { executablePath: cachedChromium } : undefined,
      },
    },
  ],
  webServer: {
    command: 'pnpm dev --host 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000/api/health',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
