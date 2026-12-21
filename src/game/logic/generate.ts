// The campaign recipe: 120 orders. Pure; tools/levels.ts runs it, proves every order with the bot and writes
// src/content/levels.json (and the daily pool, src/content/daily.json).
import { CHAPTERS, DISHES, INGREDIENTS, KITCHENS, LEVELS_PER_KITCHEN, SLAB_WIDTH, SLABS, type IngredientId } from '../../content/food.ts'
import { BOARDS } from './config.ts'
import { createRng } from './rng.ts'
import type { Gap, Level, Placed } from './run.ts'

/** Where a single flip from the start comes down (see run.test.ts). */
export const FIRST_LANDING = 1.37

/** Centre to centre after something cut (one flip), and after a pan or the sink (a second tap in the air carries
 * the knife over it to land about 2.3 m from the last cut). */
const STEP_AFTER_CUT = 1.37
const STEP_AFTER_SKIP = 0.95

export const LEVEL_COUNT = CHAPTERS * LEVELS_PER_KITCHEN

/** Daily specials: a pool built once (tools/levels.ts daily); the day picks one in turn. Difficulty of mid-campaign
 * orders (35–74), the kitchen in turn. */
export const DAILY_COUNT = 28
export const dailyDifficulty = (i: number) => 35 + ((i * 11) % 40)

/** Difficulty knobs for order n (1-based): longer counters, taller stacks, then pans and the sink. Every fifth order
 * is a breather. */
export function recipe(n: number) {
  const i = (n - 1) % LEVELS_PER_KITCHEN
  const breather = i % 5 === 4
  const d = Math.max(0, Math.min(1, (n - 1) / (LEVEL_COUNT - 1) - (breather ? 0.08 : 0)))
  return {
    features: n <= 2 ? 6 : Math.min(26, 8 + Math.floor(d * 18)),
    // Stacks: how many layers at most, and how often a stack rather than a single piece of food.
    maxLayers: n <= 2 ? 3 : Math.min(8, 3 + Math.round(d * 5)),
    stackShare: n <= 2 ? 0.5 : 0.55 + d * 0.2,
    // Steel pans to hop over (a second tap in the air), from order 4; the sink, from order 10.
    pans: n < 4 ? 0 : 0.12 + d * 0.1,
    gaps: n < 10 ? 0 : 0.08 + d * 0.12,
    // How far features stray from the flip rhythm (metres): later orders ask for small timing adjustments.
    wobble: 0.1 + d * 0.3,
  }
}

type Feature = { kind: 'food'; ingredient: IngredientId } | { kind: 'stack'; layers: number } | { kind: 'pan' } | { kind: 'gap' }

/** Order n with a variant seed (the build tries seeds until the bot proves the order). With `daily` it is the
 * daily special number `daily` instead, at the difficulty of order n. */
export function generate(n: number, variant = 0, daily?: number): Level {
  const r = recipe(n)
  // A different kitchen every order (Petr: change the scene after each round).
  const kitchen = KITCHENS[(daily ?? n - 1) % KITCHENS.length]
  const rnd = createRng(n * 7919 + variant * 104729 + 17 + (daily === undefined ? 0 : 7_000_003 * (daily + 1)))
  const pool = [...new Set(kitchen.dishes.flatMap((d) => DISHES[d].uses))]
  const slabs = kitchen.slabs

  const features: Feature[] = []
  for (let f = 0; f < r.features; f++) {
    const previous = features[f - 1]
    const canSkip = f > 0 && f < r.features - 1 && previous.kind !== 'pan' && previous.kind !== 'gap'
    const roll = rnd()
    if (canSkip && roll < r.gaps) features.push({ kind: 'gap' })
    else if (canSkip && roll < r.gaps + r.pans) features.push({ kind: 'pan' })
    else if (rnd() < r.stackShare) features.push({ kind: 'stack', layers: 2 + Math.floor(rnd() * (r.maxLayers - 1)) })
    else features.push({ kind: 'food', ingredient: pool[Math.floor(rnd() * pool.length)] })
  }

  const items: Placed[] = []
  const gaps: Gap[] = []
  let x = FIRST_LANDING
  features.forEach((feature, i) => {
    const prev = features[i - 1]
    if (i > 0) x += (prev.kind === 'pan' || prev.kind === 'gap' ? STEP_AFTER_SKIP : STEP_AFTER_CUT) + (rnd() - 0.5) * r.wobble
    const at = round(x)
    if (feature.kind === 'food') {
      const size = INGREDIENTS[feature.ingredient]
      items.push({ kind: 'food', ingredient: feature.ingredient, x: at, w: size.w, y0: 0, h: size.h })
    } else if (feature.kind === 'stack') {
      // One kind per stack, now and then two kinds alternating (a club sandwich of steak and cheese).
      const a = slabs[Math.floor(rnd() * slabs.length)]
      const b = rnd() < 0.3 ? slabs[Math.floor(rnd() * slabs.length)] : a
      let y = 0
      for (let l = 0; l < feature.layers; l++) {
        const slab = SLABS[l % 2 === 0 ? a : b]
        items.push({ kind: 'slab', slab: slab.id, x: at, w: SLAB_WIDTH, y0: round(y), h: slab.h })
        y += slab.h
      }
    } else if (feature.kind === 'pan') {
      items.push({ kind: 'pan', x: at, w: 0.9, y0: 0, h: 0.16 })
    } else {
      // The sink: wide enough that a single flip drops in, narrow enough to spare the food either side.
      gaps.push({ x0: round(at - 0.55), x1: round(at + 0.48) })
    }
  })
  return {
    id: daily === undefined ? `o${n}` : `d${daily}`,
    n,
    kitchen: kitchen.id,
    items,
    gaps,
    finishX: round(x + 0.75),
    boards: BOARDS,
  }
}

const round = (v: number) => Math.round(v * 100) / 100
