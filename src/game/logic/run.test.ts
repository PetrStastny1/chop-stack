import levels from '../../content/levels.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { replay, solve } from './bot.ts'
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

const flat: Level = { id: 't', n: 9, kitchen: 'stand', dish: 'burger', ticket: [], items: [], potX: 100, forgiving: false, marks: 'all' }

test('one tap: the knife flips once and sticks blade-down where the first item of every order sits', () => {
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

test('the ticket: a needed cut counts down, one too many is a mistake, a foreign one too; three ruin the dish', () => {
  const level: Level = {
    ...flat,
    ticket: [{ ingredient: 'tomato', count: 1 }],
    items: [
      { kind: 'food', ingredient: 'tomato', x: FIRST_LANDING, w: 0.62, h: 0.52 },
      { kind: 'food', ingredient: 'tomato', x: FIRST_LANDING * 2, w: 0.62, h: 0.52 },
      { kind: 'food', ingredient: 'fish', x: FIRST_LANDING * 3, w: 0.86, h: 0.34 },
      { kind: 'food', ingredient: 'banana', x: FIRST_LANDING * 4 + 0.3, w: 0.66, h: 0.24 },
    ],
  }
  const s = startRun(level)
  const events: RunEvent[] = []
  for (let i = 0; i < 4 && !s.over; i++) {
    tap(s)
    for (let f = 0; f < 80 && !s.over; f++) events.push(...step(s))
  }
  const cuts = events.filter((e) => e.type === 'cut')
  assert.deepEqual(
    cuts.map((c) => (c.type === 'cut' ? c.verdict : '')),
    ['need', 'extra', 'foreign', 'foreign'],
  )
  assert.ok(events.some((e) => e.type === 'lineDone'))
  assert.ok(events.some((e) => e.type === 'ticketDone'))
  assert.equal(s.over, 'ruined')
  assert.equal(s.stars, 0)
})

test('a forgiving order is never ruined; it is served with fewer stars', () => {
  const level: Level = {
    ...flat,
    forgiving: true,
    potX: FIRST_LANDING * 4.6,
    ticket: [{ ingredient: 'onion', count: 1 }],
    items: [1, 2, 3, 4].map((m) => ({ kind: 'food' as const, ingredient: 'fish' as const, x: FIRST_LANDING * m, w: 0.86, h: 0.34 })),
  }
  const s = startRun(level)
  for (let i = 0; i < 8 && !s.over; i++) {
    tap(s)
    for (let f = 0; f < 80 && !s.over; f++) step(s)
  }
  assert.equal(s.over, 'served')
  assert.equal(s.stars, 0)
})

test('every order in the campaign starts with a needed item where the first flip lands', () => {
  for (let n = 1; n <= LEVEL_COUNT; n += 7) {
    const level = generate(n)
    const first = level.items[0]
    assert.ok(level.ticket.some((l) => l.ingredient === first.ingredient), `order ${n}`)
    assert.ok(Math.abs(first.x - FIRST_LANDING) < 0.01)
  }
})

test('the bot finds a clean run of a shipped order and the replay of its taps serves it for three stars', () => {
  for (const n of [1, 4, 12, 60, 120]) {
    const level = (levels as unknown as Level[])[n - 1]
    const solution = solve(level)
    assert.ok(solution, `order ${n} unsolved`)
    const s = replay(level, solution.taps)
    assert.equal(s.over, 'served')
    assert.equal(s.stars, 3)
  }
})
