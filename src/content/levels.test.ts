import assert from 'node:assert/strict'
import { test } from 'node:test'
import { replay } from '../game/logic/bot.ts'
import { DAILY_COUNT, LEVEL_COUNT } from '../game/logic/generate.ts'
import type { Level } from '../game/logic/run.ts'
import daily from './daily.json' with { type: 'json' }
import levels from './levels.json' with { type: 'json' }

test('the shipped campaign: 120 orders, each served with three stars by its stored taps', () => {
  const all = levels as unknown as (Level & { demo: number[] })[]
  assert.equal(all.length, LEVEL_COUNT)
  all.forEach((level, i) => {
    assert.equal(level.n, i + 1)
    const s = replay(level, level.demo)
    assert.equal(s.over, 'served', `order ${level.n}`)
    assert.equal(s.stars, 3, `order ${level.n}`)
    assert.ok(s.board >= 1)
  })
})

test('difficulty grows: later orders have longer counters, taller stacks, pans and the sink', () => {
  const all = levels as unknown as Level[]
  const avg = (from: number, to: number, f: (l: Level) => number) => all.slice(from, to).reduce((a, l) => a + f(l), 0) / (to - from)
  const hazards = (l: Level) => l.items.filter((i) => i.kind === 'pan').length + l.gaps.length
  assert.ok(avg(100, 120, (l) => l.finishX) > avg(0, 20, (l) => l.finishX) + 8)
  assert.ok(avg(100, 120, (l) => l.items.length) > avg(0, 20, (l) => l.items.length) * 2)
  assert.ok(avg(100, 120, hazards) > avg(0, 20, hazards) + 2)
})

test('the daily pool: 28 specials, ids d0–d27, kitchens in turn, each finished with three stars by its stored taps', () => {
  const all = daily as unknown as (Level & { demo: number[] })[]
  assert.equal(all.length, DAILY_COUNT)
  all.forEach((level, i) => {
    assert.equal(level.id, `d${i}`)
    const s = replay(level, level.demo)
    assert.equal(s.over, 'served', level.id)
    assert.equal(s.stars, 3, level.id)
  })
  assert.equal(new Set(all.map((l) => l.kitchen)).size, 12)
})
