// One order: the knife flips along the counter and slices through everything on it, stacks of slabs layer by
// layer; flips that keep cutting build a combo, steel pans knock it off, a sink swallows the knife, and the last
// flip bites into a row of boards whose number multiplies the order's points.
// Pure and deterministic: no DOM, no clock, no randomness. Advance it with fixed STEP ticks.
import type { IngredientId, KitchenId, SlabId } from '../../content/food.ts'
import { BOARD_WIDTH, COMBO_MAX, CUT_REACH, FALL_BELOW, KNIFE, STARS_AT, STEP } from './config.ts'

/** Something on the counter: whole food, one slab of a stack, or a steel pan the blade bounces off. */
export interface Placed {
  kind: 'food' | 'slab' | 'pan'
  ingredient?: IngredientId
  slab?: SlabId
  /** Centre along the counter, width, bottom and height (m). */
  x: number
  w: number
  y0: number
  h: number
}

/** A gap in the counter (the sink): a knife that comes down here is lost. */
export interface Gap {
  x0: number
  x1: number
}

export interface Level {
  id: string
  /** 1-based position in the campaign (for a daily special: the order whose difficulty it borrows). */
  n: number
  kitchen: KitchenId
  items: readonly Placed[]
  gaps: readonly Gap[]
  /** Where the row of multiplier boards starts; board i spans finishX + i*BOARD_WIDTH. */
  finishX: number
  boards: readonly number[]
}

export type RunEvent =
  | { type: 'flip' }
  | { type: 'cut'; index: number; perfect: boolean; combo: number; points: number; at: { x: number; y: number } }
  | { type: 'combo'; combo: number }
  | { type: 'comboLost' }
  | { type: 'stick'; board: number | null }
  | { type: 'bounce'; metal: boolean }
  | { type: 'fell' }
  | { type: 'served'; stars: number; board: number }

export interface Knife {
  x: number
  y: number
  vx: number
  vy: number
  /** Direction of the blade (radians, 0 = pointing forward along the counter). */
  angle: number
  spin: number
  mode: 'stuck' | 'air' | 'done'
}

export interface RunState {
  level: Level
  knife: Knife
  /** Per item: still whole, or cut. */
  cut: boolean[]
  slices: number
  points: number
  /** Flips in a row that cut something (the current one included once it cuts). */
  combo: number
  bestCombo: number
  /** Something was cut since the knife last landed. */
  cutThisFlip: boolean
  perfects: number
  flips: number
  time: number
  over: false | 'served' | 'fell'
  stars: number
  /** Multiplier of the board the knife ended in (0 until then). */
  board: number
  pendingTaps: number
  /** Share of an item's width that counts as a perfect (centre) cut: the knife's ability widens it. Perfects pay
   * points and never change stars, so the bot's proofs hold for every knife. */
  perfectZone: number
}

const DOWN = -Math.PI / 2

export const comboMultiplier = (combo: number) => Math.max(1, Math.min(COMBO_MAX, combo))

export function startRun(level: Level, perfectZone = 0.34): RunState {
  return {
    level,
    knife: { x: 0, y: KNIFE.blade - KNIFE.sink, vx: 0, vy: 0, angle: DOWN, spin: 0, mode: 'stuck' },
    cut: level.items.map(() => false),
    slices: 0,
    points: 0,
    combo: 0,
    bestCombo: 0,
    cutThisFlip: false,
    perfects: 0,
    flips: 0,
    time: 0,
    over: false,
    stars: 0,
    board: 0,
    pendingTaps: 0,
    perfectZone,
  }
}

/** A tap (click, space, touch). Used on the next step; taps in the air flip again, like Slice Master. */
export function tap(state: RunState): void {
  if (!state.over) state.pendingTaps = Math.min(state.pendingTaps + 1, 2)
}

/** Things to cut on the counter (every slab of every stack counts). */
export const sliceable = (level: Level) => level.items.filter((i) => i.kind !== 'pan').length

export function starsFor(slices: number, total: number): number {
  const share = total ? slices / total : 1
  return share >= STARS_AT[2] ? 3 : share >= STARS_AT[1] ? 2 : 1
}

const inGap = (level: Level, x: number) => level.gaps.some((g) => x > g.x0 && x < g.x1)

/** The board under x past the finish line, or null before it. */
export function boardAt(level: Level, x: number): number | null {
  if (x < level.finishX) return null
  return Math.min(level.boards.length - 1, Math.floor((x - level.finishX) / BOARD_WIDTH))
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
  const level = state.level
  state.time += STEP
  if (state.pendingTaps > 0) {
    state.pendingTaps--
    k.mode = 'air'
    // Mashing in the air would stack flip on flip until the knife left the screen: cap the apex.
    k.vy = Math.min(KNIFE.jumpUp, Math.sqrt(2 * KNIFE.gravity * Math.max(0, KNIFE.ceiling - k.y)))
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
  // The wall behind the last board.
  const wall = level.finishX + level.boards.length * BOARD_WIDTH - 0.15
  const t0 = tip(k)
  if (t0.x > wall) {
    k.x -= t0.x - wall
    k.vx = 0
  }

  const t = tip(k)
  const b = butt(k)
  for (let i = 0; i < level.items.length; i++) {
    if (state.cut[i]) continue
    const item = level.items[i]
    const x0 = item.x - item.w / 2
    const x1 = item.x + item.w / 2
    const top = item.y0 + item.h
    // Food is a little easier to hit than its model is wide (a near miss still cuts); pans are not.
    const reach = item.kind === 'pan' ? 0 : CUT_REACH
    const hit = segmentHitsRect(k.x, k.y, t.x, t.y, x0 - reach, item.y0, x1 + reach, top)
    if (hit !== null) {
      const at = { x: k.x + (t.x - k.x) * hit, y: k.y + (t.y - k.y) * hit }
      if (item.kind === 'pan') {
        // Steel: the blade glances off and the combo is gone.
        events.push({ type: 'bounce', metal: true })
        if (state.combo > 0) events.push({ type: 'comboLost' })
        state.combo = 0
        state.cutThisFlip = false
        bounce(k, top + 0.02, t)
        return events
      }
      if (!state.cutThisFlip) {
        state.cutThisFlip = true
        state.combo++
        state.bestCombo = Math.max(state.bestCombo, state.combo)
        if (state.combo >= 2) events.push({ type: 'combo', combo: state.combo })
      }
      const perfect = Math.abs(at.x - item.x) <= (state.perfectZone * item.w) / 2
      const points = comboMultiplier(state.combo) + (perfect ? 1 : 0)
      state.cut[i] = true
      state.slices++
      state.points += points
      if (perfect) state.perfects++
      events.push({ type: 'cut', index: i, perfect, combo: state.combo, points, at })
      continue
    }
    // The handle lands on top of something whole: it bounces off.
    if (k.vy < 0 && b.x >= x0 && b.x <= x1 && b.y <= top && b.y > top - 0.25) {
      events.push({ type: 'bounce', metal: item.kind === 'pan' })
      bounce(k, top, b)
      return events
    }
  }

  // Over the sink there is nothing to land on.
  if (k.y < FALL_BELOW) {
    state.over = 'fell'
    state.stars = 0
    k.mode = 'done'
    events.push({ type: 'fell' })
    return events
  }

  // The counter (and the boards at the end). A knife whose balance point is over the sink drops in whole.
  const dirY = Math.sin(k.angle)
  if (inGap(level, k.x)) return events
  if (t.y <= 0 && k.vy < 0 && !inGap(level, t.x)) {
    if (dirY <= KNIFE.stickBelow) {
      k.y += -KNIFE.sink - t.y
      k.vx = 0
      k.vy = 0
      k.spin = 0
      k.mode = 'stuck'
      land(state, events, boardAt(level, t.x))
    } else {
      events.push({ type: 'bounce', metal: false })
      if (bounce(k, 0.01, t) === 'rest') land(state, events, boardAt(level, k.x))
    }
  } else if (b.y <= 0 && k.vy < 0 && !inGap(level, b.x)) {
    events.push({ type: 'bounce', metal: false })
    if (bounce(k, 0.01, b) === 'rest') land(state, events, boardAt(level, k.x))
  }
  return events
}

/** The knife is down: a flip that cut nothing ends the combo; on the boards the order is served. */
function land(state: RunState, events: RunEvent[], board: number | null): void {
  if (!state.cutThisFlip && state.combo > 0) {
    state.combo = 0
    events.push({ type: 'comboLost' })
  }
  state.cutThisFlip = false
  events.push({ type: 'stick', board })
  if (board === null) return
  state.board = state.level.boards[board]
  state.stars = starsFor(state.slices, sliceable(state.level))
  state.over = 'served'
  state.knife.mode = 'done'
  events.push({ type: 'served', stars: state.stars, board: state.board })
}
