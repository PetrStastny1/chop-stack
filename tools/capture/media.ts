// Store media from the real game on the dev server: three covers (game name only) and two silent 30 fps videos.
// The page's clock is stopped and stepped frame by frame (cut.capture / cut.advance), so swiftshader is fast enough.
// Usage: npx vite --port 5191 (another shell), then node tools/capture/media.ts http://127.0.0.1:5191 submission
import { chromium, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'

const [base = 'http://127.0.0.1:5191', outDir = 'submission'] = process.argv.slice(2)
const covers = `${outDir}/covers`
const videos = `${outDir}/video`
mkdirSync(covers, { recursive: true })
mkdirSync(videos, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

type Framing = { span: number; ahead: number; height: number } | null
const SAVE = JSON.stringify({ coins: 0, open: 120, knives: ['chef'], knife: 'chef', settings: { sound: false, music: false, shake: true, lang: 'en' } })

async function openGame(w: number, h: number, scale = 1): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: w < h, isMobile: false })
  page.on('pageerror', (e) => console.error('pageerror', String(e)))
  await page.addInitScript((d) => localStorage.setItem('cut-to-order.save.v1', d), SAVE)
  await page.goto(`${base}/?test`)
  await page.waitForSelector('[data-testid="title"]', { timeout: 60000 })
  await page.waitForTimeout(500)
  return page
}

async function startOrder(page: Page, n: number, framing: Framing, clean: boolean): Promise<void> {
  await page.evaluate(
    ([n, f, clean]) => {
      const cut = (window as any).cut
      cut.capture()
      cut.autoplay(n)
      cut.framing(f)
      if (clean) cut.clean()
    },
    [n, framing, clean] as const,
  )
}

const advance = (page: Page, ms: number) =>
  page.evaluate((ms) => {
    const cut = (window as any).cut
    if (ms > 120) cut.advance(ms - 100)
    for (let i = 0; i < Math.min(6, Math.round(ms / (1000 / 60))); i++) cut.advance(1000 / 60)
  }, ms)

// ONLY=video skips the covers.
// ---------- Covers: a cut in the fruit bar (red "don't cut" badge beside it), the name over the wall ----------
for (const [name, w, h, framing, size] of [
  ['cover-1920x1080', 1920, 1080, { span: 3.6, ahead: 0.6, height: 0.62 }, 210],
  ['cover-800x1200', 800, 1200, { span: 2.6, ahead: 0.5, height: 0.9 }, 150],
  ['cover-800x800', 800, 800, { span: 2.8, ahead: 0.55, height: 0.8 }, 128],
] as const) {
  if (process.env.ONLY === 'video') break
  const page = await openGame(w, h)
  await startOrder(page, 5, framing, true)
  await advance(page, 1200)
  await page.evaluate((size) => {
    document.getElementById('screen')!.innerHTML = `<main class="screen title-screen" style="background:linear-gradient(180deg, rgba(255,244,226,.55), rgba(255,244,226,0) 38%);justify-content:flex-start;padding-top:${Math.round(size * 0.22)}px"><div class="logo" style="animation:none"><h1 style="font-size:${size}px;-webkit-text-stroke:${Math.round(size / 30)}px #fff">Cut to<span>Order</span></h1></div></main>`
  }, size)
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${covers}/${name}.png` })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${covers}/${name}.png`, '-q:v', '2', `${covers}/${name}.jpg`])
  await page.close()
}

// ---------- Videos: whole orders with the ticket, 30 fps, no menus ----------
/** Orders shown in turn: each from its first tap to a moment after the knife sticks into the end block. */
const SEGMENTS: { n: number; seconds: number }[] = [
  { n: 5, seconds: 6.4 },
  { n: 27, seconds: 7.2 },
  { n: 8, seconds: 4.4 },
]

/** Filmed at half the size and twice the pixel density, so the ticket and HUD read as they do on a real screen. */
async function film(w: number, h: number, tag: string): Promise<void> {
  const dir = `/tmp/cto-frames-${tag}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  let frame = 0
  for (const seg of SEGMENTS) {
    const page = await openGame(w / 2, h / 2, 2)
    await startOrder(page, seg.n, null, false)
    // The result card would come up after the serve: drop it from the shot (the clip ends on the served dish).
    await page.evaluate(() => {
      new MutationObserver(() => document.querySelector('[data-testid="result"]')?.closest('[data-layer]')?.remove()).observe(document.getElementById('screen')!, { childList: true, subtree: true })
    })
    for (let i = 0; i < seg.seconds * 30; i++) {
      await page.evaluate(() => (window as any).cut.advance(1000 / 30))
      await page.screenshot({ path: `${dir}/f${String(frame++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 })
    }
    await page.close()
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/f%05d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${videos}/cut-to-order-${tag}.mp4`])
}

await film(1920, 1080, 'landscape-1920x1080')
await film(1080, 1620, 'portrait-1080x1620')
await browser.close()
console.log('media done')
