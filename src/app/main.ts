// Chop Stack: the browser layer. Fixed-step game loop, input, screens, saving and the portal SDK.
import { Group, SRGBColorSpace, WebGLRenderer } from 'three'
import { DISHES, INGREDIENTS, SLABS } from '../content/food.ts'
import dailyJson from '../content/daily.json'
import levelsJson from '../content/levels.json'
import { Sound } from '../game/feedback/audio.ts'
import { PERFECT_ZONE, STEP } from '../game/logic/config.ts'
import { buyKnife, complete, completeDaily, dailyCoins, dailyIndex, dailyStreak, dayNumber, KNIVES, perfectZone, type KnifeId, type Progress } from '../game/logic/progress.ts'
import { sliceable, startRun, step, tap, type Knife, type Level, type RunEvent, type RunState } from '../game/logic/run.ts'
import { loadAssets, type Assets } from '../game/render3d/assets.ts'
import { Kitchen, type ChaseView } from '../game/render3d/kitchen.ts'
import { knifeObject } from '../game/render3d/knifeModel.ts'
import { renderThumbs } from '../game/render3d/thumbs.ts'
import { loadProgress, saveProgress } from '../game/storage/save.ts'
import { language, setLanguage, t } from '../i18n/index.ts'
import { createPlatform } from '../platform/index.ts'
import '../styles/main.css'
import { Hud } from '../ui/hud.ts'
import { kitchensScreen, knivesScreen, pauseSheet, resultSheet, settingsSheet, titleScreen, type DailyModel } from '../ui/screens.ts'

type Stored = Level & { demo: number[] }
const LEVELS = levelsJson as unknown as Stored[]
const DAILY = dailyJson as unknown as Stored[]

const platform = createPlatform()
const sound = new Sound()
const screenEl = document.getElementById('screen')!
const hudEl = document.getElementById('hud')!
const canvas = document.getElementById('world') as HTMLCanvasElement

let progress: Progress = loadProgress()
let assets: Assets
let kitchen: Kitchen
let renderer: WebGLRenderer
let thumbs = new Map<string, string>()
let knifeThumbs = new Map<string, string>()
let hud: Hud

type Mode = 'title' | 'play' | 'over' | 'menu'
let mode: Mode = 'title'
let run: RunState | null = null
let previous: Knife | null = null
let demo: { taps: Set<number>; frame: number } | null = null
/** Test hook: replays a level's stored taps at their exact steps (screenshots, e2e). */
let autoplay: { taps: Set<number>; frame: number } | null = null
/** The day of the daily special being played, or null in the campaign. */
let dailyDay: number | null = null
/** Coins of the last result, which a rewarded ad can pay once more. */
let lastReward = 0
let paused = false
let acc = 0
let last = 0
let started = false
/** A short hit-stop after a perfect cut: the run waits, the picture keeps moving. */
let freeze = 0
const flashEl = document.getElementById('flash')!

function flash(kind: 'good' | 'bad'): void {
  if (!progress.settings.shake) return
  flashEl.className = ''
  void flashEl.offsetWidth
  flashEl.className = kind
}

function persist(): void {
  saveProgress(progress)
}

function applyLanguage(): void {
  setLanguage(progress.settings.lang === 'auto' ? (platform.locale() ?? navigator.language) : progress.settings.lang)
}

// ---------- Runs ----------

function today(): number {
  return dayNumber(Date.now())
}

function dailyModel(): DailyModel {
  const day = today()
  const streak = dailyStreak(progress, day)
  return { done: progress.daily.day === day, streak, coins: dailyCoins(streak) }
}

function startLevel(n: number): void {
  dailyDay = null
  playLevel(LEVELS[Math.max(0, Math.min(LEVELS.length - 1, n - 1))])
}

function startDaily(): void {
  const day = today()
  playLevel(DAILY[dailyIndex(day, DAILY.length)])
  dailyDay = day
  hud.setHint(t('dailyHint'), 'tap')
}

function playLevel(level: Stored): void {
  autoplay = null
  run = startRun(level, perfectZone(progress, PERFECT_ZONE))
  previous = { ...run.knife }
  demo = null
  paused = false
  started = false
  acc = 0
  mode = 'play'
  kitchen.setup(run)
  screenEl.innerHTML = ''
  hud.show(run, progress.coins)
  // Orders 1–2 teach the tap; the first pan and the first sink say how to get over them.
  const firstPan = level.items.some((i) => i.kind === 'pan') && !LEVELS.slice(0, level.n - 1).some((l) => l.items.some((i) => i.kind === 'pan'))
  const firstSink = level.gaps.length > 0 && !LEVELS.slice(0, level.n - 1).some((l) => l.gaps.length > 0)
  hud.setHint(level.n <= 2 ? t('tapToFlip') : firstSink ? t('hintSink') : firstPan ? t('hintPan') : null, 'tap')
}

function startDemo(): void {
  const level = LEVELS[6]
  run = startRun(level)
  previous = { ...run.knife }
  demo = { taps: new Set(level.demo), frame: 0 }
  kitchen.setup(run)
}

function onEvents(events: RunEvent[]): void {
  if (!run) return
  const pops = kitchen.react(run, events)
  if (demo) return
  for (const p of pops) {
    const text = p.text === 'clang' ? t('clang') : p.text.startsWith('combo') ? `${t('combo')} ${p.text.slice(6)}` : p.text
    hud.pop(p.x, p.y, text, p.kind)
  }
  for (const e of events) {
    if (e.type === 'flip') {
      sound.flip()
      if (!started) {
        started = true
        platform.gameplayStart()
      }
      if (run.flips >= 3 && (run.level.n <= 2 || run.knife.x > 6)) hud.setHint(null)
    } else if (e.type === 'cut') {
      const item = run.level.items[e.index]
      const texture = item.kind === 'slab' ? SLABS[item.slab!].texture : INGREDIENTS[item.ingredient!].texture
      sound.chop(texture, e.perfect, Math.min(4, e.combo))
      if (e.perfect) {
        freeze = 0.05
        flash('good')
      }
      if (navigator.vibrate && progress.settings.shake) navigator.vibrate(e.perfect ? 14 : 8)
    } else if (e.type === 'combo') {
      sound.tick()
    } else if (e.type === 'comboLost') {
      hud.shake()
    } else if (e.type === 'stick') {
      sound.stick()
    } else if (e.type === 'bounce') {
      if (e.metal) {
        sound.clank()
        flash('bad')
        if (navigator.vibrate && progress.settings.shake) navigator.vibrate([20, 40, 30])
      }
    } else if (e.type === 'fell') {
      sound.ruined()
      flash('bad')
      finishRun()
    } else if (e.type === 'served') {
      sound.serve(e.stars)
      finishRun()
    }
  }
  hud.update(run)
}

function finishRun(): void {
  if (!run) return
  mode = 'over'
  platform.gameplayStop()
  hud.setHint(null)
  const done = run
  const day = dailyDay
  const streakBefore = day === null ? 0 : dailyStreak(progress, day)
  const starsBefore = day === null ? (progress.stars[`o${done.level.n}`] ?? 0) : 3
  const outcome = day === null ? complete(progress, done.level.n, done.stars, done.points, done.board, LEVELS.length) : completeDaily(progress, day, done.stars)
  progress = outcome.progress
  lastReward = outcome.coins
  persist()
  // A real moment of joy only: an order's first three stars (CrazyGames asks for happytime to stay rare).
  if (done.stars >= 3 && starsBefore < 3) platform.happytime()
  setTimeout(
    () => {
      if (run !== done) return
      hud.hide()
      screenEl.innerHTML = resultSheet(
        {
          n: done.level.n,
          stars: done.stars,
          fell: done.over === 'fell',
          points: done.points,
          board: done.board,
          slices: done.slices,
          total: sliceable(done.level),
          bestCombo: done.bestCombo,
          coins: outcome.coins,
          firstClear: outcome.firstClear,
          hasNext: day === null && done.level.n < LEVELS.length,
          daily: day === null ? undefined : { streak: streakBefore + (outcome.coins > 0 ? 1 : 0), paid: outcome.coins > 0 },
          canDouble: platform.adsEnabled,
        },
      )
      for (let i = 0; i < Math.min(8, outcome.coins / 5); i++) setTimeout(() => sound.coin(), 500 + i * 60)
    },
    done.over === 'fell' ? 1100 : 1400,
  )
}

// ---------- Screens ----------

function showTitle(): void {
  mode = 'title'
  paused = false
  platform.gameplayStop()
  hud.hide()
  screenEl.innerHTML = titleScreen(progress, dailyModel())
  startDemo()
}

function showKitchens(): void {
  mode = 'menu'
  platform.gameplayStop()
  hud.hide()
  screenEl.innerHTML = kitchensScreen(progress, thumbs)
  screenEl.querySelector('.node.current')?.scrollIntoView({ block: 'center' })
}

function showKnives(): void {
  mode = 'menu'
  hud.hide()
  screenEl.innerHTML = knivesScreen(progress, knifeThumbs)
}

function pause(): void {
  if (mode !== 'play' || paused) return
  paused = true
  platform.gameplayStop()
  screenEl.innerHTML = pauseSheet(progress)
}

function resume(): void {
  if (!paused) return
  paused = false
  screenEl.innerHTML = ''
  last = performance.now()
  if (started) platform.gameplayStart()
}

function refreshSettings(): void {
  const layer = screenEl.querySelector('[data-layer]')
  if (!layer) return
  // Re-draw in the new language: the pause sheet alone, or the title with its settings sheet on top.
  if (paused) screenEl.innerHTML = pauseSheet(progress)
  else if (mode === 'title') screenEl.innerHTML = titleScreen(progress, dailyModel()) + settingsSheet(progress)
  else layer.outerHTML = settingsSheet(progress)
}

async function next(n: number): Promise<void> {
  await platform.midgame({ started: () => sound.setAdMute(true), ended: () => sound.setAdMute(false) })
  startLevel(n)
}

screenEl.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-set]')
  if (!target) {
    // Tapping the dark veil around a sheet closes settings or resumes.
    if ((event.target as HTMLElement).matches('[data-layer]')) {
      if (paused) resume()
      else if (mode !== 'over') screenEl.querySelector('[data-layer]')?.remove()
    }
    return
  }
  sound.unlock()
  sound.click()
  if (target.dataset.set) {
    const key = target.dataset.set as 'sound' | 'music' | 'shake' | 'lang'
    const value = target.dataset.value!
    if (key === 'lang') progress = { ...progress, settings: { ...progress.settings, lang: value as Progress['settings']['lang'] } }
    else progress = { ...progress, settings: { ...progress.settings, [key]: value === 'on' } }
    persist()
    applyLanguage()
    sound.setEnabled(progress.settings.sound, progress.settings.music)
    kitchen.shakeScale = progress.settings.shake ? 1 : 0
    refreshSettings()
    return
  }
  const action = target.dataset.action
  const current = run?.level.n ?? progress.open
  switch (action) {
    case 'play':
      startLevel(Math.min(progress.open, LEVELS.length))
      break
    case 'daily':
      startDaily()
      break
    case 'double': {
      const coins = lastReward
      lastReward = 0
      target.remove()
      if (coins <= 0) break
      void platform.rewarded({ started: () => sound.setAdMute(true), ended: () => sound.setAdMute(false) }).then((watched) => {
        if (!watched) return
        progress = { ...progress, coins: progress.coins + coins }
        persist()
        const shown = screenEl.querySelector('[data-reward]')
        if (shown) shown.textContent = String(coins * 2)
        for (let i = 0; i < 6; i++) sound.coin(i)
      })
      break
    }
    case 'kitchens':
      paused = false
      showKitchens()
      break
    case 'knives':
      showKnives()
      break
    case 'settings':
      screenEl.insertAdjacentHTML('beforeend', settingsSheet(progress))
      break
    case 'close':
      if (paused) resume()
      else screenEl.querySelector('[data-layer]')?.remove()
      break
    case 'home':
      showTitle()
      break
    case 'open':
      startLevel(Number(target.dataset.n))
      break
    case 'restart':
    case 'retry':
      if (dailyDay !== null && run) {
        const day = dailyDay
        playLevel(run.level as Stored)
        dailyDay = day
      } else startLevel(current)
      break
    case 'next':
      void next(current + 1)
      break
    case 'buy': {
      const bought = buyKnife(progress, target.dataset.knife as KnifeId)
      if (bought) {
        progress = bought
        persist()
        kitchen.setKnife(KNIVES.find((k) => k.id === progress.knife)!)
        for (let i = 0; i < 6; i++) sound.coin(i)
      }
      showKnives()
      break
    }
    case 'equip':
      progress = { ...progress, knife: target.dataset.knife as KnifeId }
      persist()
      kitchen.setKnife(KNIVES.find((k) => k.id === progress.knife)!)
      showKnives()
      break
  }
})

// ---------- Input ----------

function playerTap(): void {
  sound.unlock()
  if (mode !== 'play' || paused || !run) return
  tap(run)
}

document.getElementById('stage')!.addEventListener('pointerdown', (event) => {
  if (event.button !== undefined && event.button > 0) return
  playerTap()
})
for (const type of ['touchend', 'click'] as const) document.addEventListener(type, () => sound.unlock(), { capture: true })
addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter' || event.code === 'ArrowUp') {
    if (mode === 'play' && !paused) {
      event.preventDefault()
      if (!event.repeat) playerTap()
    }
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (paused) resume()
    else pause()
  }
  // Keys that would scroll the portal page around the game frame.
  if (['ArrowDown', 'ArrowUp', 'Space', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.code) && !(event.target as HTMLElement).closest?.('button, input, textarea, select, a')) event.preventDefault()
})
addEventListener('contextmenu', (e) => e.preventDefault())
// The wheel must not scroll the portal page; lists and sheets still scroll themselves.
addEventListener('wheel', (e) => (e.target as HTMLElement).closest('.list-screen, .sheet-layer') || e.preventDefault(), { passive: false })
addEventListener('touchmove', (e) => (e.target as HTMLElement).closest('.list-screen, .sheet') || e.preventDefault(), { passive: false })
addEventListener('resize', resize)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') pause()
})

function resize(): void {
  if (!renderer || !kitchen) return
  const w = innerWidth
  const h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h, false)
  kitchen.resize(w, h)
}

// ---------- Loop ----------

function lerpKnife(a: Knife, b: Knife, k: number): Knife {
  return { ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: a.angle + (b.angle - a.angle) * k }
}

/** Store-media capture (`?test` only): the page stops its own clock and frames are stepped by `cut.advance`. */
let manualClock = false
let virtualNow = 0
let skipDraw = false
/** Time of the frames stepped without drawing, handed to the next drawn frame so effects age with the game. */
let undrawn = 0

function frame(now: number): void {
  if (!manualClock) requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!run) return
  if (freeze > 0) freeze -= dt
  else if (!paused) {
    acc += dt
    while (acc >= STEP) {
      acc -= STEP
      previous = { ...run.knife }
      if (demo) {
        if (demo.taps.has(demo.frame)) tap(run)
        demo.frame++
        const events = step(run)
        onEvents(events)
        if (run.over && demo.frame > 0) {
          demo.frame = -90
        }
        if (demo.frame === -1) startDemo()
      } else {
        if (autoplay && mode === 'play') {
          if (autoplay.taps.has(autoplay.frame)) tap(run)
          autoplay.frame++
        }
        onEvents(step(run))
      }
    }
  }
  if (skipDraw) {
    undrawn += dt
    return
  }
  kitchen.render(run, previous ? lerpKnife(previous, run.knife, paused ? 1 : acc / STEP) : run.knife, paused ? 0 : dt + undrawn)
  undrawn = 0
}

// ---------- Boot ----------

/** A shop picture of a knife: the flight model tipped forty degrees, blade up and to the right. */
function tiltedKnife(look: (typeof KNIVES)[number]): Group {
  const g = new Group()
  const k = knifeObject(look)
  k.rotation.z = 0.7
  g.add(k)
  return g
}

async function boot(): Promise<void> {
  screenEl.innerHTML = `<div class="loading"><div><div class="spin"></div>${t('loading')}</div></div>`
  await platform.init()
  applyLanguage()
  screenEl.querySelector('.loading > div')!.lastChild!.textContent = t('loading')
  sound.setEnabled(progress.settings.sound, progress.settings.music)
  sound.setPortalMute(platform.forcedMute())
  platform.onForcedMuteChange((m) => sound.setPortalMute(m))
  platform.loadingStart()
  renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = SRGBColorSpace
  assets = await loadAssets()
  const names = [...new Set([...Object.values(INGREDIENTS).map((i) => i.model), ...Object.values(DISHES).map((d) => d.model)])]
  const pictures = renderThumbs(assets, [
    ...names.map((model) => ({ key: model, model })),
    ...KNIVES.map((k) => ({ key: `knife:${k.id}`, model: k.id, size: 280, object: () => tiltedKnife(k) })),
  ])
  thumbs = pictures
  knifeThumbs = new Map(KNIVES.map((k) => [k.id, pictures.get(`knife:${k.id}`) ?? '']))
  kitchen = new Kitchen(renderer, assets)
  kitchen.shakeScale = progress.settings.shake ? 1 : 0
  kitchen.setKnife(KNIVES.find((k) => k.id === progress.knife)!)
  hud = new Hud(hudEl, pause)
  resize()
  showTitle()
  platform.loadingStop()
  last = performance.now()
  requestAnimationFrame(frame)
  void language
}

void boot()

if (import.meta.env.DEV || (import.meta.env.MODE === 'production' && new URLSearchParams(location.search).has('test'))) {
  ;(window as unknown as { cut: unknown }).cut = {
    state: () => (run ? { mode, n: run.level.n, over: run.over, stars: run.stars, points: run.points, slices: run.slices, combo: run.combo, board: run.board, knife: run.knife, flips: run.flips, demo: !!demo } : null),
    level: (n: number) => LEVELS[n - 1],
    start: (n: number) => startLevel(n),
    autoplay: (n: number) => {
      startLevel(n)
      autoplay = { taps: new Set(LEVELS[n - 1].demo), frame: 0 }
    },
    /** Starts today's special and replays its stored taps. */
    autoplayDaily: () => {
      startDaily()
      autoplay = { taps: new Set((run!.level as Stored).demo), frame: 0 }
    },
    progress: () => progress,
    /** Stops the page's own clock; `advance` then steps the game and draws one frame. */
    capture: () => {
      manualClock = true
      virtualNow = last
    },
    /** Steps the game by `ms` in 60 Hz frames and draws only the last one (a GPU stays happy). */
    advance: (ms: number) => {
      const frames = Math.max(1, Math.round(ms / (1000 / 60)))
      for (let i = 0; i < frames; i++) {
        skipDraw = i < frames - 1
        virtualNow = Math.max(virtualNow, last) + ms / frames
        frame(virtualNow)
      }
      skipDraw = false
    },
    framing: (f: ChaseView | null) => {
      kitchen.framing = f
    },
    /** Hides menus and HUD for a clean store picture. */
    clean: () => {
      hud.hide()
      screenEl.innerHTML = ''
    },
  }
}
