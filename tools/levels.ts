// Builds the campaign: every order is generated from its recipe and proved by the bot (a three-star run exists),
// then checked against a rough human (the bot's taps a few steps early or late). Of the variants tried, the one
// that is kindest to that human wins once it meets the kitchen's target. Writes src/content/levels.json.
// Usage: npm run levels (two worker processes, one per half of the campaign; FROM/TO run one part)
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { humanRates, solve } from '../src/game/logic/bot.ts'
import { DAILY_COUNT, dailyDifficulty, generate, LEVEL_COUNT } from '../src/game/logic/generate.ts'

/** Share of three-star dishes the rough human should get, per kitchen; and the most dishes with no star. */
const THREE = [0.5, 0.42, 0.36, 0.3, 0.26, 0.22]
/** Most runs lost down the sink. */
const ZERO = [0.05, 0.08, 0.1, 0.12, 0.14, 0.15]

const from = Number(process.env.FROM ?? 0)
const to = Number(process.env.TO ?? 0)

function build(first: number, last: number, daily = false) {
  const parts: object[] = []
  const lines: string[] = []
  for (let m = first; m <= last; m++) {
    // In the daily pool m is the special's number (1-based) and n the campaign order whose difficulty it borrows.
    const n = daily ? dailyDifficulty(m - 1) : m
    const k = Math.floor((n - 1) / 20)
    let best: { level: ReturnType<typeof generate>; taps: number[]; three: number; zero: number } | null = null
    for (let variant = 0; variant < 16; variant++) {
      const level = generate(n, variant, daily ? m - 1 : undefined)
      const solution = solve(level)
      if (!solution) continue
      const rates = humanRates(level, solution.moves, 40, 4, n)
      const score = rates.three - rates.zero * 2
      if (!best || score > best.three - best.zero * 2) best = { level, taps: solution.taps, ...rates }
      if (rates.three >= THREE[k] && rates.zero <= ZERO[k]) break
    }
    if (!best) throw new Error(`order ${m}: no three-star run in 16 variants`)
    parts.push({ ...best.level, demo: best.taps })
    lines.push(`${m}\t${Math.round(best.three * 100)}%\t${Math.round(best.zero * 100)}%`)
    console.error(`${daily ? 'daily' : 'order'} ${m}: human 3 stars ${Math.round(best.three * 100)}%, 0 stars ${Math.round(best.zero * 100)}%`)
  }
  return { parts, lines }
}

if (process.argv[2] === 'daily') {
  // The daily pool: npm run levels -- daily
  const { parts, lines } = build(1, DAILY_COUNT, true)
  writeFileSync(new URL('../src/content/daily.json', import.meta.url), JSON.stringify(parts))
  console.log(lines.join('\n'))
} else if (from) {
  writeFileSync(`/tmp/cut-levels-${process.env.RUN}-${from}.json`, JSON.stringify(build(from, to)))
} else {
  // Two halves in parallel; the later orders are slower to prove, so the split is uneven. Part files carry this
  // run's id, so a stray older run cannot mix in.
  const run = String(process.pid)
  const halves: [number, number][] = [[1, 70], [71, LEVEL_COUNT]]
  await Promise.all(
    halves.map(
      ([a, b]) =>
        new Promise<void>((done, fail) => {
          const child = spawn(process.execPath, [new URL(import.meta.url).pathname], { env: { ...process.env, FROM: String(a), TO: String(b), RUN: run }, stdio: 'inherit' })
          child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`part ${a}-${b} failed`))))
        }),
    ),
  )
  const out: object[] = []
  const report: string[] = []
  for (const [a] of halves) {
    const part = JSON.parse(readFileSync(`/tmp/cut-levels-${run}-${a}.json`, 'utf8')) as { parts: object[]; lines: string[] }
    out.push(...part.parts)
    report.push(...part.lines)
  }
  writeFileSync(new URL('../src/content/levels.json', import.meta.url), JSON.stringify(out))
  writeFileSync(new URL('../docs/LEVELS.txt', import.meta.url), `order\thuman 3 stars\thuman 0 stars (bot taps ±4 steps)\n${report.join('\n')}\n`)
  const avg = (f: number, t: number, i: 1 | 2) => Math.round(report.slice(f, t).reduce((s, r) => s + Number(r.split('\t')[i].replace('%', '')), 0) / (t - f))
  for (let k = 0; k < 6; k++) console.log(`kitchen ${k + 1}: human 3 stars ${avg(k * 20, k * 20 + 20, 1)}%, 0 stars ${avg(k * 20, k * 20 + 20, 2)}%`)
}
