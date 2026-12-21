// Dev helper: four gameplay stills (phone upright, wide screen) at 2x density for judging the look.
// Usage: node tools/capture/look-check.ts <tag> [order,ms order,ms …] (vite on 5191)
import { chromium } from '@playwright/test'
const [tag, ...shots] = process.argv.slice(2)
const plan = (shots.length ? shots : ['5,1500', '27,2600', '60,3000', '100,4000']).map((s) => s.split(',').map(Number))
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const out: string[] = []
for (const [i, [n, t]] of plan.entries()) {
  const [w, h] = i < 2 ? [390, 844] : [960, 540]
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => console.log('err', String(e)))
  await p.goto('http://127.0.0.1:5191/?test')
  await p.waitForSelector('[data-testid="title"]', { timeout: 60000 })
  await p.evaluate((n) => { const c = (window as any).cut; c.capture(); c.autoplay(n) }, n)
  await p.evaluate((ms) => { const c = (window as any).cut; c.advance(ms - 100); for (let i = 0; i < 6; i++) c.advance(16.7) }, t)
  const f = `/tmp/look-${tag}-${i}.jpg`
  await p.screenshot({ path: f, type: 'jpeg', quality: 80 })
  out.push(f)
  await p.close()
}
await b.close()
console.log(out.join(' '))
