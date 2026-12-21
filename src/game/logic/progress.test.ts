import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buyKnife, complete, completeDaily, dailyIndex, dailyStreak, freshProgress, readProgress } from './progress.ts'

test('a served order pays coins, keeps the best stars and opens the next; a failed one opens nothing', () => {
  const p0 = freshProgress()
  const a = complete(p0, 1, 2, 40, 3, 120)
  assert.equal(a.firstClear, true)
  assert.equal(a.progress.open, 2)
  assert.equal(a.coins, (40 * 3) / 4 + 15)
  const b = complete(a.progress, 1, 1, 10, 1, 120)
  assert.equal(b.progress.stars.o1, 2)
  assert.equal(b.firstClear, false)
  const c = complete(b.progress, 2, 0, 30, 5, 120)
  assert.equal(c.coins, 0)
  assert.equal(c.progress.open, 2)
})

test('knives cost coins once and are put to use', () => {
  const rich = { ...freshProgress(), coins: 200 }
  const bought = buyKnife(rich, 'cleaver')!
  assert.equal(bought.coins, 50)
  assert.equal(bought.knife, 'cleaver')
  assert.equal(buyKnife(bought, 'cleaver'), null)
  assert.equal(buyKnife(bought, 'night'), null)
})

test('a broken or foreign save falls back field by field', () => {
  const p = readProgress({ coins: -5, stars: { o3: 2, x: 9, o4: 7 }, open: 'a', knives: ['laser', 'mint'], knife: 'laser', settings: { sound: false, lang: 'de' } })
  assert.equal(p.coins, 0)
  assert.deepEqual(p.stars, { o3: 2 })
  assert.equal(p.open, 1)
  assert.deepEqual(p.knives, ['chef', 'mint'])
  assert.equal(p.knife, 'chef')
  assert.deepEqual(p.settings, { sound: false, music: true, shake: true, lang: 'auto' })
  assert.deepEqual(readProgress('nonsense'), freshProgress())
})

test('the daily special pays once a day and keeps a streak only on consecutive days', () => {
  let p = freshProgress()
  const a = completeDaily(p, 100, 2)
  assert.equal(a.coins, 40)
  p = a.progress
  assert.deepEqual(p.daily, { day: 100, streak: 1 })
  assert.equal(completeDaily(p, 100, 3).coins, 0)
  const b = completeDaily(p, 101, 1)
  assert.equal(b.coins, 50)
  assert.equal(dailyStreak(b.progress, 102), 2)
  assert.equal(dailyStreak(b.progress, 103), 0)
  assert.equal(completeDaily(b.progress, 103, 1).progress.daily.streak, 1)
  assert.equal(completeDaily(p, 101, 0).coins, 0)
  assert.equal(dailyIndex(-1, 28), 27)
  assert.deepEqual(readProgress({ daily: { day: 'x' } }).daily, { day: -1, streak: 0 })
})
