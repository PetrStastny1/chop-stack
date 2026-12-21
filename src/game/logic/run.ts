// One order: the knife flips along the counter, cuts what the ticket asks for and drops into the pot.
// Pure and deterministic: no DOM, no clock, no randomness. Advance it with fixed STEP ticks.
import type { DishId, IngredientId, KitchenId } from '../../content/food.ts'
import { INGREDIENTS } from '../../content/food.ts'
import { CUT_REACH, KNIFE, MISTAKES_TO_RUIN, PERFECT_ZONE, POT_REACH, STEP } from './config.ts'

export interface TicketLine {
  ingredient: IngredientId
  count: number
}

/** Something on the counter: food to cut (or to skip) or a metal pan the blade bounces off. */
export interface Placed {
  kind: 'food' | 'pan'
  ingredient?: IngredientId
  /** Centre along the counter. */
  x: number
  w: number
  h: number
}

export interface Level {
  id: string
  /** 1-based position in the campaign. */
  n: number
  kitchen: KitchenId
  dish: DishId
  ticket: readonly TicketLine[]
  items: readonly Placed[]
  /** Centre of the pot at the end of the counter. */
  potX: number
  /** Early levels cannot be ruined: wrong cuts only cost stars. */
  forgiving: boolean
  /**
   * What the counter marks as "don't cut": everything the ticket does not want (the first kitchen teaches the rule),
   * only foreign food (the player counts the ticket lines himself), or nothing (he reads the ticket for all of it).
   */
  marks: 'all' | 'foreign' | 'none'
}

export type Verdict = 'need' | 'extra' | 'foreign'

export type RunEvent =
  | { type: 'flip' }
  | { type: 'cut'; index: number; ingredient: IngredientId; verdict: Verdict; perfect: boolean; at: { x: number; y: number } }
  | { type: 'lineDone'; ingredient: IngredientId }
  | { type: 'ticketDone' }
  | { type: 'stick'; onBoard: boolean }
  | { type: 'bounce'; metal: boolean }
  | { type: 'ruined' }
  | { type: 'served'; stars: number }

export interface Knife {
  x: number
  y: number
  vx: number
  vy: number
  /** Direction of the blade (radians, 0 = pointing forward along the counter). */
  angle: number
  spin: number
  mode: 'stuck' | 'air' | 'pot'
}

export interface RunState {
  level: Level
  knife: Knife
  /** Per item: still whole, or cut. */
  cut: boolean[]
  /** Still needed, per ticket line. */
  left: number[]
  mistakes: number
  perfects: number
  flips: number
  time: number
  over: false | 'served' | 'ruined'
  stars: number
  pendingTaps: number
  /** Share of an item's width that counts as a perfect (centre) cut: the knife's ability widens it. Perfects pay
   * coins and never change stars, so the bot's proofs hold for every knife. */
  perfectZone: number
}

const DOWN = -Math.PI / 2

export function startRun(level: Level, perfectZone = PERFECT_ZONE): RunState {
  return {
    level,
    knife: { x: 0, y: KNIFE.blade - KNIFE.sink, vx: 0, vy: 0, angle: DOWN, spin: 0, mode: 'stuck' },
    cut: level.items.map(() => false),
    left: level.ticket.map((l) => l.count),
    mistakes: 0,
    perfects: 0,
    flips: 0,
    time: 0,
    over: false,
    stars: 0,
    pendingTaps: 0,
    perfectZone,
  }
}

/** A tap (click, space, touch). Used on the next step; taps in the air flip again, like Slice Master. */
export function tap(state: RunState): void {
  if (!state.over) state.pendingTaps = Math.min(state.pendingTaps + 1, 2)
}

/** Whether the ticket still wants this ingredient right now (the line it belongs to has some left). */
export function wanted(state: RunState, ingredient: IngredientId): 'need' | 'extra' | 'foreign' {
  const line = state.level.ticket.findIndex((l) => l.ingredient === ingredient)
  if (line < 0) return 'foreign'
  return state.left[line] > 0 ? 'need' : 'extra'
}

export function tip(k: Knife): { x: number; y: number } {
  return { x: k.x + Math.cos(k.angle) * KNIFE.blade, y: k.y + Math.sin(k.angle) * KNIFE.blade }
}

export function butt(k: Knife): { x: number; y: number } {
  return { x: k.x - Math.cos(k.angle) * KNIFE.handle, y: k.y - Math.sin(k.angle) * KNIFE.handle }
}

/** Liang–Barsky: the segment's first entry into the rectangle, as a 0..1 parameter, or null. */
function segmentHitsRect(ax: number, ay: number, bx: number, by: number, x0: number, y0: number, x1: number, y1: number): number | null {
  let t0 = 0
  let t1 = 1
  const dx = bx - ax
  const dy = by - ay
  const edges: [number, number][] = [
    [-dx, ax - x0],
    [dx, x1 - ax],
    [-dy, ay - y0],
    [dy, y1 - ay],
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const r = q / p
    if (p < 0) {
      if (r > t1) return null
      if (r > t0) t0 = r
    } else {
      if (r < t0) return null
      if (r < t1) t1 = r
    }
  }
  return t0
}

function bounce(k: Knife, liftTo: number, from: { y: number }): 'air' | 'rest' {
  k.y += liftTo - from.y
  const up = Math.abs(k.vy) * KNIFE.bounceUp
  if (up < KNIFE.restBelow) {
    // Too weak to bounce again: the knife falls flat and waits for the next tap.
    k.vx = 0
    k.vy = 0
    k.spin = 0
    k.angle = Math.cos(k.angle) >= 0 ? 0 : Math.PI
    k.y = liftTo + KNIFE.flatHeight
    k.mode = 'stuck'
    return 'rest'
  }
  k.vy = up
  k.vx *= KNIFE.bounceForward
  k.spin *= KNIFE.bounceSpin
  return 'air'
}

function finish(state: RunState, events: RunEvent[]): void {
  const missing = state.left.reduce((a, b) => a + b, 0)
  const total = state.level.ticket.reduce((a, l) => a + l.count, 0)
  const score = missing + state.mistakes
  // Slips allowed grow with the order: three stars for (nearly) clean, two for a few slips, one for a dish with at
  // least half of what was ordered. A 6-item order needs a clean run for three; a 28-item one allows four slips.
  const three = Math.floor(total / 7)
  const two = 2 + Math.floor(total / 4)
  state.stars = score <= three ? 3 : score <= two ? 2 : missing * 2 <= total ? 1 : 0
  state.over = 'served'
  state.knife.mode = 'pot'
  events.push({ type: 'served', stars: state.stars })
}

/**
 * Spin for a flip that comes down tip first: the knife turns forward about as fast as KNIFE.spin, rounded so that
 * it points straight down when its tip reaches the counter. Tap timing decides where it lands, not whether it
 * sticks (the forgiving part of Slice Master's feel).
 */
export function landingSpin(k: Knife): number {
  const g = KNIFE.gravity
  const drop = k.y - (KNIFE.blade - KNIFE.sink)
  const t = (k.vy + Math.sqrt(Math.max(0, k.vy * k.vy + 2 * g * drop))) / g
  const turn = 2 * Math.PI
  let delta = (k.angle - DOWN) % turn
  if (delta < 0) delta += turn
  const natural = Math.abs(KNIFE.spin) * t
  let total = delta + turn * Math.max(0, Math.round((natural - delta) / turn))
  if (total < Math.PI) total += turn
  return -total / t
}

/** One fixed step. Returns what happened, for sound, particles and the HUD. */
export function step(state: RunState): RunEvent[] {
  const events: RunEvent[] = []
  if (state.over) return events
  const k = state.knife
  state.time += STEP
  if (state.pendingTaps > 0) {
    state.pendingTaps--
    k.mode = 'air'
    k.vy = KNIFE.jumpUp
    k.vx = KNIFE.jumpForward
    k.spin = landingSpin(k)
    state.flips++
    events.push({ type: 'flip' })
  }
  if (k.mode !== 'air') return events

  k.vy -= KNIFE.gravity * STEP
  k.x += k.vx * STEP
  k.y += k.vy * STEP
  k.angle += k.spin * STEP

  const level = state.level
  // The pot: past its rim the knife drops in and the dish is served.
  if (k.x >= level.potX - POT_REACH) {
    finish(state, events)
    return events
  }

  const t = tip(k)
  const b = butt(k)
  for (let i = 0; i < level.items.length; i++) {
    if (state.cut[i]) continue
    const item = level.items[i]
    const x0 = item.x - item.w / 2
    const x1 = item.x + item.w / 2
    // Food is a little easier to hit than its model is wide (a near miss still cuts); pans are not.
    const reach = item.kind === 'food' ? CUT_REACH : 0
    const hit = segmentHitsRect(k.x, k.y, t.x, t.y, x0 - reach, 0, x1 + reach, item.h)
    if (hit !== null) {
      const at = { x: k.x + (t.x - k.x) * hit, y: k.y + (t.y - k.y) * hit }
      if (item.kind === 'pan') {
        // Steel: the blade glances off.
        events.push({ type: 'bounce', metal: true })
        bounce(k, item.h + 0.02, t)
        return events
      }
      const ingredient = item.ingredient!
      const verdict = wanted(state, ingredient)
      const perfect = Math.abs(at.x - item.x) <= (state.perfectZone * item.w) / 2
      state.cut[i] = true
      if (verdict === 'need') {
        const line = level.ticket.findIndex((l) => l.ingredient === ingredient)
        state.left[line]--
        if (perfect) state.perfects++
        events.push({ type: 'cut', index: i, ingredient, verdict, perfect, at })
        if (state.left[line] === 0) {
          events.push({ type: 'lineDone', ingredient })
          if (state.left.every((n) => n === 0)) events.push({ type: 'ticketDone' })
        }
      } else {
        state.mistakes++
        events.push({ type: 'cut', index: i, ingredient, verdict, perfect: false, at })
        if (!level.forgiving && state.mistakes >= MISTAKES_TO_RUIN) {
          state.over = 'ruined'
          state.stars = 0
          events.push({ type: 'ruined' })
          return events
        }
      }
      continue
    }
    // The handle lands on top of something whole: it bounces off.
    if (k.vy < 0 && b.x >= x0 && b.x <= x1 && b.y <= item.h && b.y > item.h - 0.25) {
      events.push({ type: 'bounce', metal: item.kind === 'pan' })
      bounce(k, item.h, b)
      return events
    }
  }

  // The counter.
  const dirY = Math.sin(k.angle)
  if (t.y <= 0 && k.vy < 0) {
    if (dirY <= KNIFE.stickBelow) {
      k.y += -KNIFE.sink - t.y
      k.vx = 0
      k.vy = 0
      k.spin = 0
      k.mode = 'stuck'
      events.push({ type: 'stick', onBoard: false })
    } else {
      events.push({ type: 'bounce', metal: false })
      bounce(k, 0.01, t)
    }
  } else if (b.y <= 0 && k.vy < 0) {
    events.push({ type: 'bounce', metal: false })
    bounce(k, 0.01, b)
  }
  return events
}

/** Total of each ingredient on the counter: for checking that a level can be finished. */
export function itemsOf(level: Level, ingredient: IngredientId): number {
  return level.items.filter((i) => i.kind === 'food' && i.ingredient === ingredient).length
}

export const sizeOf = (ingredient: IngredientId) => INGREDIENTS[ingredient]
