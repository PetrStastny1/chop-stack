// Coins, stars, unlocked orders and knives. Pure: the storage layer reads and writes it as JSON.
import { COINS } from './config.ts'

export type KnifeId =
  | 'chef' | 'cleaver' | 'butter' | 'spatula' | 'mint' | 'cake' | 'pizza' | 'ruby' | 'emerald' | 'cheese' | 'gold' | 'night'

export interface KnifeLook {
  id: KnifeId
  price: number
  /** Kenney model, its tint, and the colour of the swoosh. */
  model: 'cooking-knife' | 'cooking-knife-chopping' | 'utensil-knife' | 'cooking-spatula' | 'cake-slicer' | 'pizza-cutter' | 'cheese-slicer'
  blade: string
  trail: string
  /** Extra coins for every served dish, in per cent: the reason to save up for the dearer knives. */
  bonus: number
  /** How much wider the perfect (centre) cut is, in per cent: the knife's feel in play. */
  sharp: number
  /** Handle colour of the hand-built knives. */
  handle: string
}

export const KNIVES: readonly KnifeLook[] = [
  { id: 'chef', price: 0, model: 'cooking-knife', blade: '#ffffff', trail: '#ffffff', bonus: 0, sharp: 0, handle: '#8a4b2a' },
  { id: 'cleaver', price: 150, model: 'cooking-knife-chopping', blade: '#ffffff', trail: '#fff3c4', bonus: 5, sharp: 0, handle: '#3b2418' },
  { id: 'butter', price: 250, model: 'utensil-knife', blade: '#ffffff', trail: '#fff8e0', bonus: 5, sharp: 10, handle: '#8a4b2a' },
  { id: 'spatula', price: 350, model: 'cooking-spatula', blade: '#ffffff', trail: '#ffe0b0', bonus: 10, sharp: 10, handle: '#8a4b2a' },
  { id: 'mint', price: 450, model: 'cooking-knife', blade: '#b8ffe0', trail: '#8ff5cf', bonus: 10, sharp: 20, handle: '#2e6b58' },
  { id: 'cake', price: 600, model: 'cake-slicer', blade: '#ffe0f0', trail: '#ffb3d9', bonus: 15, sharp: 20, handle: '#8a4b2a' },
  { id: 'pizza', price: 800, model: 'pizza-cutter', blade: '#ffffff', trail: '#ffcf8a', bonus: 15, sharp: 25, handle: '#8a4b2a' },
  { id: 'ruby', price: 1000, model: 'cooking-knife-chopping', blade: '#ff9aa8', trail: '#ff7a8a', bonus: 20, sharp: 30, handle: '#5a1a24' },
  { id: 'emerald', price: 1250, model: 'cooking-knife-chopping', blade: '#7fe0a8', trail: '#7fe0a8', bonus: 20, sharp: 35, handle: '#1f4a33' },
  { id: 'cheese', price: 1500, model: 'cheese-slicer', blade: '#fff1a8', trail: '#ffe066', bonus: 25, sharp: 40, handle: '#8a4b2a' },
  { id: 'gold', price: 2000, model: 'cooking-knife', blade: '#ffd34d', trail: '#ffd34d', bonus: 30, sharp: 50, handle: '#2a1a12' },
  { id: 'night', price: 2600, model: 'cooking-knife-chopping', blade: '#7f92c0', trail: '#8fb4ff', bonus: 40, sharp: 60, handle: '#161b2a' },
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
