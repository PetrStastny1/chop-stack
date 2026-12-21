import assert from 'node:assert/strict'
import { test } from 'node:test'
import { replay } from '../game/logic/bot.ts'
import { LEVEL_COUNT } from '../game/logic/generate.ts'
import type { Level } from '../game/logic/run.ts'
import levels from './levels.json' with { type: 'json' }

test('the shipped campaign: 120 orders, each served with three stars by its stored taps', () => {
  const all = levels as unknown as (Level & { demo: number[] })[]
  assert.equal(all.length, LEVEL_COUNT)
  all.forEach((level, i) => {
    assert.equal(level.n, i + 1)
    const s = replay(level, level.demo)
    assert.equal(s.over, 'served', `order ${level.n}`)
    assert.equal(s.stars, 3, `order ${level.n}`)
  })
})

test('difficulty grows: later kitchens have longer counters and more to skip', () => {
  const all = levels as unknown as Level[]
  const avg = (from: number, to: number, f: (l: Level) => number) => all.slice(from, to).reduce((a, l) => a + f(l), 0) / (to - from)
  const skip = (l: Level) => l.items.length - l.ticket.reduce((a, t) => a + t.count, 0)
  assert.ok(avg(100, 120, (l) => l.potX) > avg(0, 20, (l) => l.potX))
  assert.ok(avg(100, 120, skip) > avg(0, 20, skip) + 2)
})
