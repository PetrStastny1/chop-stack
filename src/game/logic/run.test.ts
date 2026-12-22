import levels from '../../content/levels.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { replay, solve } from './bot.ts'
import { BOARD_WIDTH, KNIFE } from './config.ts'
import { FIRST_LANDING, generate, LEVEL_COUNT } from './generate.ts'
import { startRun, step, tap, type Level, type RunEvent, type RunState } from './run.ts'

const run = (s: RunState, frames: number, tapAt: number[] = []): RunEvent[] => {
  const all: RunEvent[] = []
  for (let i = 0; i < frames && !s.over; i++) {
    if (tapAt.includes(i)) tap(s)
    all.push(...step(s))
  }
  return all
}

const flat: Level = { id: 't', n: 9, kitchen: 'stand', items: [], gaps: [], finishX: 100, boards: [1, 2, 3, 5, 10] }

/** Taps once from a stuck knife and lets it come down again. */
function flip(s: RunState, again: number | null = null): RunEvent[] {
  const events: RunEvent[] = []
  tap(s)
  for (let f = 0; f < 120 && !s.over; f++) {
    if (f === again) tap(s)
    events.push(...step(s))
    if (f > 0 && s.knife.mode === 'stuck' && s.pendingTaps === 0) break
  }
  return events
}

test('one tap: the knife flips once and sticks blade-down where the first thing on every counter sits', () => {
  const s = startRun(flat)
  const events = run(s, 80, [0])
  assert.equal(events.filter((e) => e.type === 'flip').length, 1)
  assert.ok(events.some((e) => e.type === 'stick'))
  assert.equal(s.knife.mode, 'stuck')
  assert.ok(Math.abs(s.knife.x - FIRST_LANDING) < 0.12, `landed at ${s.knife.x}`)
  assert.ok(Math.sin(s.knife.angle) < -0.5)
})

test('a tap in the air flips again and carries the knife further', () => {
  const once = startRun(flat)
  run(once, 80, [0])
  const twice = startRun(flat)
  run(twice, 160, [0, 14])
  assert.ok(twice.knife.x > once.knife.x + 0.5)
})

test('a stack is sliced layer by layer in one flip; flips that keep cutting build a combo that multiplies points', () => {
  const stack = (x: number, layers: number) => Array.from({ length: layers }, (_, l) => ({ kind: 'slab' as const, slab: 'steak' as const, x, w: 0.86, y0: l * 0.15, h: 0.15 }))
  const level: Level = { ...flat, items: [...stack(FIRST_LANDING, 4), ...stack(FIRST_LANDING * 2, 3)] }
  const s = startRun(level)
  const first = flip(s)
  assert.equal(first.filter((e) => e.type === 'cut').length, 4)
  assert.equal(s.combo, 1)
  const second = flip(s)
  assert.equal(second.filter((e) => e.type === 'cut').length, 3)
  assert.ok(second.some((e) => e.type === 'combo' && e.combo === 2))
  assert.equal(s.slices, 7)
  assert.ok(s.points >= 4 + 3 * 2)
  // A flip onto the bare counter cuts nothing and loses the combo.
  const third = flip(s)
  assert.ok(third.some((e) => e.type === 'comboLost'))
  assert.equal(s.combo, 0)
})

test('a steel pan knocks the knife back and ends the combo', () => {
  const level: Level = { ...flat, items: [{ kind: 'slab', slab: 'cheese', x: FIRST_LANDING, w: 0.86, y0: 0, h: 0.17 }, { kind: 'pan', x: FIRST_LANDING * 2, w: 0.9, y0: 0, h: 0.16 }] }
  const s = startRun(level)
  flip(s)
  const events = flip(s)
  assert.ok(events.some((e) => e.type === 'bounce' && e.metal))
  assert.equal(s.combo, 0)
})

test('the sink swallows a knife that comes down over it; a second tap in the air clears it', () => {
  const level: Level = { ...flat, gaps: [{ x0: FIRST_LANDING - 0.55, x1: FIRST_LANDING + 0.48 }] }
  const lost = startRun(level)
  run(lost, 200, [0])
  assert.equal(lost.over, 'fell')
  assert.equal(lost.stars, 0)
  const safe = startRun(level)
  run(safe, 200, [0, 14])
  assert.equal(safe.over, false)
  assert.ok(safe.knife.x > FIRST_LANDING + 0.5)
})

test('the boards: the first landing past the finish line ends the order with that board\'s multiplier', () => {
  const level: Level = { ...flat, items: [{ kind: 'food', ingredient: 'tomato', x: FIRST_LANDING, w: 0.6, y0: 0, h: 0.5 }], finishX: FIRST_LANDING + 0.9 }
  const s = startRun(level)
  flip(s)
  const events = flip(s)
  assert.equal(s.over, 'served')
  const tipX = s.knife.x + Math.cos(s.knife.angle) * 0.78
  assert.equal(s.board, level.boards[Math.min(4, Math.floor((tipX - level.finishX) / BOARD_WIDTH))])
  assert.ok(events.some((e) => e.type === 'served'))
  assert.equal(s.stars, 3)
})

test('the generator: same order, same counter; the first thing is always food on the first landing', () => {
  assert.deepEqual(generate(37), generate(37))
  for (const n of [1, 2, 15, 60, LEVEL_COUNT]) {
    const level = generate(n)
    assert.ok(level.items[0].kind !== 'pan')
    assert.ok(Math.abs(level.items[0].x - FIRST_LANDING) < 0.01)
  }
})

test('the bot finds a three-star run of a shipped order and the replay of its taps reaches the boards', () => {
  for (const n of [1, 4, 12, 60, 120]) {
    const level = (levels as unknown as Level[])[n - 1]
    const solution = solve(level)
    assert.ok(solution, `order ${n} unsolved`)
    const s = replay(level, solution.taps)
    assert.equal(s.over, 'served')
    assert.equal(s.stars, 3)
  }
})

test('mashing taps in the air never lifts the knife past the ceiling', () => {
  const s = startRun((levels as unknown as Level[])[11])
  let top = 0
  for (let i = 0; i < 600 && !s.over; i++) {
    if (i % 6 === 0) tap(s)
    step(s)
    top = Math.max(top, s.knife.y)
  }
  assert.ok(top <= KNIFE.ceiling + 1e-6, `apex ${top}`)
})
