// Dev helper: four gameplay stills (phone upright, wide screen) at 2x density for judging the look. Usage: node tools/capture/look-check.ts <tag> (vite on 5191)
import { chromium } from '@playwright/test'
const [tag] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const shots: string[] = []
for (const [w, h, n, t] of [[390, 844, 5, 1200], [390, 844, 27, 2300], [960, 540, 8, 1500], [960, 540, 26, 2600]] as const) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => console.log('err', String(e)))
  await p.goto('http://127.0.0.1:5191/?test')
  await p.waitForSelector('[data-testid="title"]', { timeout: 60000 })
  await p.evaluate((n) => { const c = (window as any).cut; c.capture(); c.autoplay(n) }, n)
  await p.evaluate((ms) => { const c = (window as any).cut; c.advance(ms - 100); for (let i = 0; i < 6; i++) c.advance(16.7) }, t)
  const f = `/tmp/cto-look-${tag}-${w}-${n}.jpg`
  await p.screenshot({ path: f, type: 'jpeg', quality: 80 })
  shots.push(f)
  await p.close()
}
await b.close()
console.log(shots.join(' '))
