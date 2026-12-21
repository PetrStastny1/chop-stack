import { chromium } from '@playwright/test'
const [names, out] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1280, height: 1600 } })
p.on('pageerror', (e) => console.log(String(e)))
await p.goto(`http://localhost:43911/?n=${names}`)
await p.waitForFunction(() => document.title === 'done', null, { timeout: 120000 })
await p.locator('canvas').screenshot({ path: out })
await b.close()
