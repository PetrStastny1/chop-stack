// Dev helper: stills of an autoplayed order at given times, menus hidden, for choosing cover and video moments.
// Usage: node tools/capture/probe.ts <url> <outDir> <w>x<h> <order> <ms,ms,...>
import { chromium } from '@playwright/test'
const [url, out, size, order, times, framing] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width, height } })
await p.goto(`${url}?test`)
await p.waitForSelector('[data-testid="title"]', { timeout: 60000 })
await p.evaluate(([n, f]) => {
  const cut = (window as any).cut
  cut.capture()
  cut.autoplay(n)
  cut.clean()
  if (f) cut.framing(f)
}, [Number(order), framing ? JSON.parse(framing) : null] as const)
let at = 0
for (const t of times.split(',').map(Number)) {
  // One long step, then a few drawn frames so the swoosh and juice look as they do in play.
  await p.evaluate((ms) => {
    const cut = (window as any).cut
    cut.advance(Math.max(16, ms - 100))
    for (let i = 0; i < 6; i++) cut.advance(1000 / 60)
  }, t - at)
  at = t
  await p.screenshot({ path: `${out}/probe-${order}-${t}.jpg`, quality: 80 })
}
await b.close()
