// The campaign recipe: 120 orders in six kitchens. Pure; tools/levels.ts runs it, checks every order with the
// bot and writes src/content/levels.json.
import { CHAPTERS, DISHES, INGREDIENTS, KITCHENS, LEVELS_PER_KITCHEN, type IngredientId } from '../../content/food.ts'
import { createRng } from './rng.ts'
import type { Level, Placed, TicketLine } from './run.ts'

/** Where a single flip from the start comes down (see run.test.ts). */
export const FIRST_LANDING = 2.05

export const LEVEL_COUNT = CHAPTERS * LEVELS_PER_KITCHEN

/** Difficulty knobs for order n (1-based). Each chapter of 20 adds one idea; inside a chapter it climbs and dips. */
export function recipe(n: number) {
  const k = Math.floor((n - 1) / LEVELS_PER_KITCHEN)
  const i = (n - 1) % LEVELS_PER_KITCHEN
  // A saw-tooth inside each kitchen: every 5th order is a breather.
  const local = i / (LEVELS_PER_KITCHEN - 1)
  const breather = i % 5 === 4
  const d = Math.min(1, k / 5 + local * 0.35 - (breather ? 0.12 : 0))
  return {
    kitchen: k,
    lines: n <= 2 ? 2 : n <= 6 ? 3 : d < 0.45 ? 3 : d < 0.75 ? 4 : 5,
    maxCount: n <= 3 ? 1 : d < 0.3 ? 2 : 3,
    // Items the ticket no longer needs (the same ingredient once its line is done): the core decision.
    extras: n <= 1 ? 0 : n <= 4 ? 1 : Math.min(5, 1 + Math.round(d * 4)),
    // Things that never belong in this dish (red from the start).
    foreign: n <= 4 ? 0 : Math.min(4, 1 + Math.round(d * 3)),
    // Steel pans the blade bounces off: from the third kitchen.
    pans: k < 2 ? 0 : Math.min(3, 1 + Math.round(d * 2)),
    gapMin: Math.max(0.5, 1.0 - d * 0.5),
    gapMax: Math.max(1.0, 1.9 - d * 0.7),
    // Room after something to skip, so a jump over it can come down before the next thing to cut.
    skipRoom: Math.max(0.7, 1.3 - d * 0.5),
    forgiving: n <= 3,
    // Kitchen 1 marks everything not to cut; kitchen 2 only foreign food (count the ticket yourself); then nothing.
    marks: (n <= LEVELS_PER_KITCHEN ? 'all' : n <= 2 * LEVELS_PER_KITCHEN ? 'foreign' : 'none') as Level['marks'],
  }
}

function shuffle<T>(list: T[], rnd: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** Order n with a variant seed (the build tries seeds until the bot proves the order). */
export function generate(n: number, variant = 0): Level {
  const r = recipe(n)
  // A different kitchen every order (Petr: change the scene after each round); difficulty follows the chapter.
  const kitchen = KITCHENS[(n - 1) % KITCHENS.length]
  const rnd = createRng(n * 7919 + variant * 104729 + 17)
  const dish = DISHES[kitchen.dishes[Math.floor(rnd() * kitchen.dishes.length)]]
  const uses = shuffle([...dish.uses], rnd).slice(0, Math.min(r.lines, dish.uses.length))
  const ticket: TicketLine[] = uses.map((ingredient) => ({ ingredient, count: 1 + Math.floor(rnd() * r.maxCount) }))

  const needed: IngredientId[] = ticket.flatMap((l) => Array.from({ length: l.count }, () => l.ingredient))
  const extras: IngredientId[] = Array.from({ length: r.extras }, () => uses[Math.floor(rnd() * uses.length)])
  const foreign: IngredientId[] = Array.from({ length: r.foreign }, () => dish.foreign[Math.floor(rnd() * dish.foreign.length)])

  // The first item is always one to cut. An extra comes after at least one of its kind, so it really is "one too many".
  const order: { kind: 'food' | 'pan'; ingredient?: IngredientId; skip?: boolean }[] = shuffle(
    [...needed.slice(1).map((ingredient) => ({ kind: 'food' as const, ingredient })), ...foreign.map((ingredient) => ({ kind: 'food' as const, ingredient, skip: true }))],
    rnd,
  )
  order.unshift({ kind: 'food', ingredient: needed[0] })
  for (const extra of extras) {
    const firstOfKind = order.findIndex((o) => o.ingredient === extra)
    const lastOfKind = order.map((o) => o.ingredient).lastIndexOf(extra)
    const from = Math.max(firstOfKind, lastOfKind) + 1
    const at = from + Math.floor(rnd() * (order.length - from + 1))
    order.splice(at, 0, { kind: 'food', ingredient: extra, skip: true })
  }
  for (let p = 0; p < r.pans; p++) order.splice(2 + Math.floor(rnd() * (order.length - 1)), 0, { kind: 'pan', skip: true })

  const items: Placed[] = []
  // The first item sits right where the first flip comes down, so the very first tap cuts it.
  let x = FIRST_LANDING - INGREDIENTS[order[0].ingredient!].w / 2
  for (const o of order) {
    const size = o.kind === 'pan' ? { w: 0.9, h: 0.16 } : INGREDIENTS[o.ingredient!]
    x += size.w / 2
    items.push({ kind: o.kind, ingredient: o.ingredient, x: round(x), w: size.w, h: size.h })
    x += size.w / 2 + r.gapMin + rnd() * (r.gapMax - r.gapMin) + (o.skip ? r.skipRoom : 0)
  }
  return {
    id: `o${n}`,
    n,
    kitchen: kitchen.id,
    dish: dish.id,
    ticket,
    items,
    potX: round(x + 1.6),
    forgiving: r.forgiving,
    marks: r.marks,
  }
}

const round = (v: number) => Math.round(v * 100) / 100
