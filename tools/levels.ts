// Builds the campaign: every order is generated from its recipe and proved by the bot (a three-star run exists).
// Writes src/content/levels.json. Usage: npm run levels
import { writeFileSync } from 'node:fs'
import { solve } from '../src/game/logic/bot.ts'
import { generate, LEVEL_COUNT } from '../src/game/logic/generate.ts'

const out = []
let rerolls = 0
for (let n = 1; n <= LEVEL_COUNT; n++) {
  let done = false
  for (let variant = 0; variant < 30 && !done; variant++) {
    const level = generate(n, variant)
    const solution = solve(level)
    if (!solution) {
      rerolls++
      continue
    }
    out.push({ ...level, demo: solution.taps })
    done = true
  }
  if (!done) throw new Error(`order ${n}: no three-star run in 30 variants`)
}
writeFileSync(new URL('../src/content/levels.json', import.meta.url), JSON.stringify(out))
console.log(`${out.length} orders, ${rerolls} rerolled; items ${out[0].items.length}..${Math.max(...out.map((l) => l.items.length))}`)
