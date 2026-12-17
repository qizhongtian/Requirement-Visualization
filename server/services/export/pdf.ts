import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ProjectSnapshot } from '../../../shared/types/studio'
import { buildInteractivePrototypeHtml } from './html'

function detectInstalledBrowser(): string | undefined {
  if (process.platform !== 'win32') return undefined
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ]
  const localAppData = process.env.LOCALAPPDATA
  if (localAppData) {
    const browserRoot = join(localAppData, 'ms-playwright')
    if (existsSync(browserRoot)) {
      try {
        const cachedDirs = readdirSync(browserRoot)
          .filter((name) => name.startsWith('chromium-'))
          .sort()
          .reverse()
        for (const directory of cachedDirs) {
          candidates.unshift(
            join(browserRoot, directory, 'chrome-win64', 'chrome.exe'),
            join(browserRoot, directory, 'chrome-win', 'chrome.exe'),
          )
        }
      } catch {
        // Continue with system browser candidates.
      }
    }
  }
  return candidates.find((candidate) => existsSync(candidate))
}

export async function buildProjectPdf(project: ProjectSnapshot): Promise<Buffer> {
  let chromium: typeof import('playwright').chromium
  try {
    const playwright = await import('playwright')
    chromium = playwright.chromium
  } catch {
    throw new Error('PDF_EXPORT_UNAVAILABLE: 未安装 Playwright，请运行 pnpm exec playwright install chromium')
  }

  const config = useRuntimeConfig()
  const executablePath = String(config.playwrightChromiumExecutablePath || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '').trim()
  const resolvedExecutable = executablePath || detectInstalledBrowser()
  let browser
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: resolvedExecutable,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`PDF_EXPORT_LAUNCH_FAILED: 无法启动 Playwright Chromium：${message.slice(0, 220)}`, { cause: error })
  }

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    const html = buildInteractivePrototypeHtml(project, { print: true, includeAnnotations: true })
    await page.setContent(html, { waitUntil: 'load', timeout: 30_000 })
    await page.emulateMedia({ media: 'print' })
    await page.evaluate(() => {
      document.body.classList.add('xp-print')
    })
    const pdf = await page.pdf({
      format: 'A4',
      landscape: true,
      printBackground: true,
      scale: 0.78,
      margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
    })
    return Buffer.from(pdf)
  } finally {
    await browser.close()
  }
}
