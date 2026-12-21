// A search over tap timings: proves a level can be served with three stars and rates how tight it is.
import { MISTAKES_TO_RUIN } from './config.ts'
import { startRun, step, tap, type Level, type RunState } from './run.ts'

/** A move from a stuck knife: tap now, then maybe tap again after `again` steps while in the air. */
export interface Move {
  again: number | null
}

const AGAIN = [null, 3, 6, 9, 12, 16, 20, 24, 28, 32] as const

function clone(s: RunState): RunState {
  return { ...s, knife: { ...s.knife }, cut: [...s.cut], left: [...s.left] }
}

/** Plays one move: returns the state once the knife is stuck again or the order is over. */
export function play(from: RunState, move: Move, limit = 600): RunState {
  const s = clone(from)
  tap(s)
  for (let i = 0; i < limit; i++) {
    if (move.again !== null && i === move.again) tap(s)
    step(s)
    if (s.over) return s
    if (i > 0 && s.knife.mode === 'stuck' && s.pendingTaps === 0) return s
  }
  return s
}

export interface Solution {
  moves: Move[]
  /** Steps where the player taps, from the start: what the e2e and the demo replay. */
  taps: number[]
  mistakes: number
  missing: number
  /** How many distinct first moves still lead to three stars: low = tight timing. */
  width: number
}

/** Breadth-first over moves, keeping the best state per landing spot. Null when no three-star run exists. */
export function solve(level: Level, maxDepth = 40): Solution | null {
  interface Node {
    s: RunState
    moves: Move[]
  }
  let frontier: Node[] = [{ s: startRun(level), moves: [] }]
  const total = level.ticket.reduce((a, l) => a + l.count, 0)
  for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
    const next = new Map<string, Node>()
    for (const node of frontier) {
      for (const again of AGAIN) {
        const move = { again }
        const s = play(node.s, move)
        if (s.over === 'ruined' || s.mistakes > 0) continue
        if (s.over === 'served') {
          if (s.left.every((n) => n === 0)) return finishSolution(level, [...node.moves, move], total)
          continue
        }
        if (s.knife.mode !== 'stuck') continue
        const key = `${Math.round(s.knife.x * 20)}|${s.cut.map((c) => (c ? 1 : 0)).join('')}`
        if (!next.has(key)) next.set(key, { s, moves: [...node.moves, move] })
      }
    }
    // Keep the most promising: furthest cut progress first, then furthest along.
    frontier = [...next.values()]
      .sort((a, b) => b.s.left.reduce((x, y) => x - y, total) - a.s.left.reduce((x, y) => x - y, total) || b.s.knife.x - a.s.knife.x)
      .slice(0, 160)
  }
  return null
}

function finishSolution(level: Level, moves: Move[], total: number): Solution {
  const taps: number[] = []
  let s = startRun(level)
  let at = 0
  for (const move of moves) {
    taps.push(at)
    if (move.again !== null) taps.push(at + move.again)
    const before = s
    s = play(before, move)
    at += Math.round((s.time - before.time) * 60)
  }
  let width = 0
  const first = startRun(level)
  for (const again of AGAIN) {
    const s1 = play(first, { again })
    if (!s1.over && s1.mistakes === 0) width++
  }
  void total
  return { moves, taps, mistakes: 0, missing: 0, width }
}

/** Replays taps at the given steps; the e2e and tests use it to check a solution end to end. */
export function replay(level: Level, taps: readonly number[], limit = 6000): RunState {
  const s = startRun(level)
  const at = new Set(taps)
  for (let i = 0; i < limit && !s.over; i++) {
    if (at.has(i)) tap(s)
    step(s)
  }
  return s
}

export const RUIN = MISTAKES_TO_RUIN

/**
 * A rough human playing the bot's plan: after each landing he taps a little later (reaction, 0–10 steps), and his
 * taps in the air are a few steps early or late (±jitter; 1 step = 1/60 s). Returns how often the dish still gets
 * three stars and how often none. Deterministic for a given seed.
 */
export function humanRates(level: Level, moves: readonly Move[], trials = 40, jitter = 4, seed = 1): { three: number; zero: number } {
  let state = seed >>> 0
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  let three = 0
  let zero = 0
  for (let t = 0; t < trials; t++) {
    const s = startRun(level)
    let m = 0
    let wait = 0
    let airTap = -1
    let sinceTap = 0
    for (let i = 0; i < 6000 && !s.over; i++) {
      if (s.knife.mode === 'stuck' && s.pendingTaps === 0 && airTap < 0) {
        if (wait === 0) wait = 1 + Math.floor(rnd() * 10)
        if (--wait === 0) {
          // Out of plan (a bounce or an early landing): keep flipping.
          const move = moves[Math.min(m, moves.length - 1)]
          m++
          tap(s)
          sinceTap = 0
          airTap = move.again === null ? -1 : Math.max(2, move.again + Math.round((rnd() * 2 - 1) * jitter))
        }
      } else if (airTap >= 0 && sinceTap === airTap) {
        tap(s)
        airTap = -1
      }
      step(s)
      sinceTap++
    }
    if (s.stars === 3) three++
    if (s.stars === 0) zero++
  }
  return { three: three / trials, zero: zero / trials }
}
