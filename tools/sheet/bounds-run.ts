import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e)))
await p.goto('http://localhost:43911/bounds.html'); await p.waitForFunction(() => document.title === 'done', null, { timeout: 60000 })
const out = await p.evaluate(() => (window as any).out)
for (const [k, [a, z]] of Object.entries(out) as any) console.log(k.padEnd(24), z.map((v: number, i: number) => (v - a[i]).toFixed(3)).join(' '), ' min', a.map((v: number) => v.toFixed(2)).join(' '))
await b.close()
