// Re-measures the shipped campaign against the rough human (no regeneration) and rewrites docs/LEVELS.txt.
// Usage: node tools/rates.ts
import { writeFileSync } from 'node:fs'
import { humanRates, solve } from '../src/game/logic/bot.ts'
import type { Level } from '../src/game/logic/run.ts'
import levels from '../src/content/levels.json' with { type: 'json' }

const lines: string[] = []
const all = levels as unknown as Level[]
for (const level of all) {
  const solution = solve(level)
  const r = solution ? humanRates(level, solution.moves, 40, 4, level.n) : { three: 0, zero: 1 }
  lines.push(`${level.n}\t${Math.round(r.three * 100)}%\t${Math.round(r.zero * 100)}%\t${level.items.length} items`)
}
writeFileSync(new URL('../docs/LEVELS.txt', import.meta.url), `order\thuman 3 stars\thuman 0 stars\tlength (bot plan, reaction 0–10 steps, mid-air taps ±4 steps)\n${lines.join('\n')}\n`)
for (let c = 0; c < 6; c++) {
  const part = lines.slice(c * 20, c * 20 + 20).map((l) => l.split('\t'))
  const avg = (i: number) => Math.round(part.reduce((s, p) => s + Number(p[i].replace('%', '')), 0) / part.length)
  console.log(`chapter ${c + 1}: 3 stars ${avg(1)} %, 0 stars ${avg(2)} %, ${Math.round(part.reduce((s, p) => s + parseInt(p[3]), 0) / part.length)} items`)
}
