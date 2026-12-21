// Coins, stars, unlocked orders and knives. Pure: the storage layer reads and writes it as JSON.
import { COINS } from './config.ts'

export type KnifeId =
  | 'chef' | 'cleaver' | 'butter' | 'spatula' | 'mint' | 'cake' | 'pizza' | 'ruby' | 'fork' | 'cheese' | 'gold' | 'night'

export interface KnifeLook {
  id: KnifeId
  price: number
  /** Kenney model, its tint, and the colour of the swoosh. */
  model: 'cooking-knife' | 'cooking-knife-chopping' | 'utensil-knife' | 'cooking-spatula' | 'cake-slicer' | 'pizza-cutter' | 'cooking-fork' | 'cheese-slicer'
  blade: string
  trail: string
  /** Extra coins for every served dish, in per cent: the reason to save up for the dearer knives. */
  bonus: number
}

export const KNIVES: readonly KnifeLook[] = [
  { id: 'chef', price: 0, model: 'cooking-knife', blade: '#ffffff', trail: '#ffffff', bonus: 0 },
  { id: 'cleaver', price: 150, model: 'cooking-knife-chopping', blade: '#ffffff', trail: '#fff3c4', bonus: 5 },
  { id: 'butter', price: 250, model: 'utensil-knife', blade: '#ffffff', trail: '#fff8e0', bonus: 5 },
  { id: 'spatula', price: 350, model: 'cooking-spatula', blade: '#ffffff', trail: '#ffe0b0', bonus: 10 },
  { id: 'mint', price: 450, model: 'cooking-knife', blade: '#b8ffe0', trail: '#8ff5cf', bonus: 10 },
  { id: 'cake', price: 600, model: 'cake-slicer', blade: '#ffe0f0', trail: '#ffb3d9', bonus: 15 },
  { id: 'pizza', price: 800, model: 'pizza-cutter', blade: '#ffffff', trail: '#ffcf8a', bonus: 15 },
  { id: 'ruby', price: 1000, model: 'cooking-knife-chopping', blade: '#ff9aa8', trail: '#ff7a8a', bonus: 20 },
  { id: 'fork', price: 1250, model: 'cooking-fork', blade: '#ffffff', trail: '#d0e8ff', bonus: 20 },
  { id: 'cheese', price: 1500, model: 'cheese-slicer', blade: '#fff1a8', trail: '#ffe066', bonus: 25 },
  { id: 'gold', price: 2000, model: 'cooking-knife', blade: '#ffd34d', trail: '#ffd34d', bonus: 30 },
  { id: 'night', price: 2600, model: 'cooking-knife-chopping', blade: '#7f92c0', trail: '#8fb4ff', bonus: 40 },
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
}

export function freshProgress(): Progress {
  return { version: 1, coins: 0, stars: {}, open: 1, knives: ['chef'], knife: 'chef', settings: { sound: true, music: true, shake: true, lang: 'auto' } }
}

export interface Outcome {
  progress: Progress
  coins: number
  firstClear: boolean
  newBest: boolean
}

/** Applies a finished order. Any served dish with at least one star opens the next order. */
export function complete(progress: Progress, n: number, stars: number, perfects: number, total: number): Outcome {
  const bonus = KNIVES.find((k) => k.id === progress.knife)?.bonus ?? 0
  const id = `o${n}`
  const before = progress.stars[id] ?? 0
  const firstClear = stars > 0 && before === 0
  const base = stars > 0 ? stars * COINS.perStar + perfects * COINS.perfect + (firstClear ? COINS.firstClear : 0) : 0
  const coins = Math.round(base * (1 + bonus / 100))
  const next: Progress = {
    ...progress,
    coins: progress.coins + coins,
    stars: stars > before ? { ...progress.stars, [id]: stars } : progress.stars,
    open: stars > 0 ? Math.min(total, Math.max(progress.open, n + 1)) : progress.open,
  }
  return { progress: next, coins, firstClear, newBest: stars > before }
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
  }
}
