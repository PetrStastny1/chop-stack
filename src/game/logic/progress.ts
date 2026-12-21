// Coins, stars, unlocked orders and knives. Pure: the storage layer reads and writes it as JSON.
import { COINS } from './config.ts'

export type KnifeId =
  | 'chef' | 'santoku' | 'cleaver' | 'bread' | 'mint' | 'candy' | 'butcher' | 'ruby' | 'emerald' | 'damascus' | 'gold' | 'night'

/** Blade shapes of the hand-built knives (render3d/knifeModel.ts). */
export type KnifeShape = 'chef' | 'santoku' | 'cleaver' | 'bread' | 'nakiri' | 'fillet' | 'butcher' | 'gyuto'

export interface KnifeLook {
  id: KnifeId
  price: number
  shape: KnifeShape
  /** Polished steel, a Damascus pattern, gold, or a lacquered colour (the blade colour). */
  finish: 'steel' | 'damascus' | 'gold' | 'colour'
  blade: string
  /** The edge stripe and the swoosh. */
  trail: string
  /** Extra coins for every served dish, in per cent: the reason to save up for the dearer knives. */
  bonus: number
  /** How much wider the perfect (centre) cut is, in per cent: the knife's feel in play. */
  sharp: number
  handle: string
}

export const KNIVES: readonly KnifeLook[] = [
  { id: 'chef', price: 0, shape: 'chef', finish: 'steel', blade: '#ffffff', trail: '#ffffff', handle: '#8a4b2a', bonus: 0, sharp: 0 },
  { id: 'santoku', price: 150, shape: 'santoku', finish: 'steel', blade: '#ffffff', trail: '#3fd0c9', handle: '#1d1d22', bonus: 5, sharp: 0 },
  { id: 'cleaver', price: 250, shape: 'cleaver', finish: 'steel', blade: '#ffffff', trail: '#ffb43c', handle: '#3b2418', bonus: 5, sharp: 10 },
  { id: 'bread', price: 350, shape: 'bread', finish: 'steel', blade: '#ffffff', trail: '#ff8a3c', handle: '#c98a4b', bonus: 10, sharp: 10 },
  { id: 'mint', price: 450, shape: 'nakiri', finish: 'colour', blade: '#5fe0b0', trail: '#ffffff', handle: '#1f6b52', bonus: 10, sharp: 20 },
  { id: 'candy', price: 600, shape: 'fillet', finish: 'colour', blade: '#3fb0ff', trail: '#ff4fd8', handle: '#e03aa8', bonus: 15, sharp: 20 },
  { id: 'butcher', price: 800, shape: 'butcher', finish: 'steel', blade: '#ffffff', trail: '#ff4a4a', handle: '#22201f', bonus: 15, sharp: 25 },
  { id: 'ruby', price: 1000, shape: 'chef', finish: 'colour', blade: '#ff4d6d', trail: '#ffd0d8', handle: '#5a1a24', bonus: 20, sharp: 30 },
  { id: 'emerald', price: 1250, shape: 'cleaver', finish: 'colour', blade: '#1fcf7a', trail: '#d8ffe9', handle: '#123d2a', bonus: 20, sharp: 35 },
  { id: 'damascus', price: 1500, shape: 'gyuto', finish: 'damascus', blade: '#ffffff', trail: '#b07cff', handle: '#6b2f2a', bonus: 25, sharp: 40 },
  { id: 'gold', price: 2000, shape: 'santoku', finish: 'gold', blade: '#ffc93c', trail: '#fff3b0', handle: '#2a1a12', bonus: 30, sharp: 50 },
  { id: 'night', price: 2600, shape: 'nakiri', finish: 'colour', blade: '#2b3352', trail: '#4fd2ff', handle: '#0f1220', bonus: 40, sharp: 60 },
]

export interface Settings {
  sound: boolean
  music: boolean
  shake: boolean
  lang: 'auto' | 'en' | 'cs'
}

export interface Progress {
  version: 1
  coins: number
  /** Best stars per order id ("o12"). */
  stars: Record<string, number>
  /** Highest order the player may play (1-based). */
  open: number
  knives: KnifeId[]
  knife: KnifeId
  settings: Settings
  /** Daily special: the last day (days since 1970, UTC) it was served and the run of days in a row. */
  daily: { day: number; streak: number }
}

export function freshProgress(): Progress {
  return { version: 1, coins: 0, stars: {}, open: 1, knives: ['chef'], knife: 'chef', settings: { sound: true, music: true, shake: true, lang: 'auto' }, daily: { day: -1, streak: 0 } }
}

export interface Outcome {
  progress: Progress
  coins: number
  firstClear: boolean
  newBest: boolean
}

/** Coins for an order: its points times the board the knife ended in. */
export const orderCoins = (points: number, board: number) => Math.round((points * Math.max(1, board)) / COINS.pointsPerCoin)

/** Applies a finished order. Any order finished with at least one star opens the next one. */
export function complete(progress: Progress, n: number, stars: number, points: number, board: number, total: number): Outcome {
  const bonus = KNIVES.find((k) => k.id === progress.knife)?.bonus ?? 0
  const id = `o${n}`
  const before = progress.stars[id] ?? 0
  const firstClear = stars > 0 && before === 0
  const base = stars > 0 ? orderCoins(points, board) + (firstClear ? COINS.firstClear : 0) : 0
  const coins = Math.round(base * (1 + bonus / 100))
  const next: Progress = {
    ...progress,
    coins: progress.coins + coins,
    stars: stars > before ? { ...progress.stars, [id]: stars } : progress.stars,
    open: stars > 0 ? Math.min(total, Math.max(progress.open, n + 1)) : progress.open,
  }
  return { progress: next, coins, firstClear, newBest: stars > before }
}

/** Days since 1970 in UTC: the same daily special for everyone on one calendar day. */
export const dayNumber = (ms: number) => Math.floor(ms / 86_400_000)

export const dailyIndex = (day: number, count: number) => ((day % count) + count) % count

/** The streak the player has today: it survives a day only if yesterday's special was served. */
export function dailyStreak(progress: Progress, day: number): number {
  const { day: last, streak } = progress.daily
  return last === day || last === day - 1 ? streak : 0
}

/** Coins for today's special: 40, plus 10 for every day of the streak before today (up to +60). */
export const dailyCoins = (streakBefore: number) => COINS.daily + 10 * Math.min(6, streakBefore)

/** Applies a finished daily special. The first served one each day pays the daily coins and grows the streak;
 * replays pay nothing. Campaign stars and unlocks stay as they are. */
export function completeDaily(progress: Progress, day: number, stars: number): Outcome {
  if (stars === 0 || progress.daily.day === day) return { progress, coins: 0, firstClear: false, newBest: false }
  const before = dailyStreak(progress, day)
  const bonus = KNIVES.find((k) => k.id === progress.knife)?.bonus ?? 0
  const coins = Math.round(dailyCoins(before) * (1 + bonus / 100))
  return { progress: { ...progress, coins: progress.coins + coins, daily: { day, streak: before + 1 } }, coins, firstClear: true, newBest: true }
}

/** The perfect zone the equipped knife gives (config PERFECT_ZONE widened by its sharpness). */
export function perfectZone(progress: Progress, base: number): number {
  return base * (1 + (KNIVES.find((k) => k.id === progress.knife)?.sharp ?? 0) / 100)
}

export function totalStars(progress: Progress): number {
  return Object.values(progress.stars).reduce((a, b) => a + b, 0)
}

export function buyKnife(progress: Progress, id: KnifeId): Progress | null {
  const knife = KNIVES.find((k) => k.id === id)
  if (!knife || progress.knives.includes(id) || progress.coins < knife.price) return null
  return { ...progress, coins: progress.coins - knife.price, knives: [...progress.knives, id], knife: id }
}

/** Reads a stored save; anything broken or unknown falls back to the fresh values field by field. */
export function readProgress(raw: unknown): Progress {
  const base = freshProgress()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Progress>
  const knives = Array.isArray(r.knives) ? r.knives.filter((k): k is KnifeId => KNIVES.some((x) => x.id === k)) : base.knives
  if (!knives.includes('chef')) knives.unshift('chef')
  const stars: Record<string, number> = {}
  if (r.stars && typeof r.stars === 'object') for (const [k, v] of Object.entries(r.stars)) if (/^o\d+$/.test(k) && typeof v === 'number' && v >= 0 && v <= 3) stars[k] = v
  const s = (r.settings ?? {}) as Partial<Settings>
  return {
    version: 1,
    coins: typeof r.coins === 'number' && r.coins >= 0 ? Math.floor(r.coins) : 0,
    stars,
    open: typeof r.open === 'number' && r.open >= 1 ? Math.floor(r.open) : 1,
    knives,
    knife: knives.includes(r.knife as KnifeId) ? (r.knife as KnifeId) : 'chef',
    settings: {
      sound: s.sound !== false,
      music: s.music !== false,
      shake: s.shake !== false,
      lang: s.lang === 'en' || s.lang === 'cs' ? s.lang : 'auto',
    },
    daily:
      r.daily && Number.isInteger(r.daily.day) && Number.isInteger(r.daily.streak) && r.daily.streak >= 0
        ? { day: r.daily.day, streak: r.daily.streak }
        : base.daily,
  }
}
