// Dev helper: screenshots of the title and a few moments of a level. Usage: node tools/capture/look.ts <url> <outDir> <w>x<h> [level]
import { chromium } from '@playwright/test'
const [url, out, size, levelArg = '3'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const touch = width < height
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch })
const errors: string[] = []
p.on('pageerror', (e) => errors.push(String(e)))
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await p.goto(`${url}?test`)
await p.waitForSelector('[data-testid="title"]', { timeout: 60000 })
await p.waitForTimeout(2500)
await p.screenshot({ path: `${out}/title.png` })
const n = Number(levelArg)
await p.evaluate((n) => (window as any).cut.start(n), n)
await p.waitForTimeout(800)
await p.screenshot({ path: `${out}/start.png` })
await p.evaluate((n) => (window as any).cut.autoplay(n), n)
for (let shot = 0; shot < 4; shot++) {
  await p.waitForFunction((target) => ((window as any).cut.state()?.flips ?? 0) >= target, 2 + shot * 2, { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(250)
  await p.screenshot({ path: `${out}/mid${shot}.png` })
}
await p.waitForFunction(() => (window as any).cut.state()?.over, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(3500)
await p.screenshot({ path: `${out}/result.png` })
console.log(JSON.stringify(await p.evaluate(() => (window as any).cut.state())))
console.log(errors.join('\n'))
await b.close()
