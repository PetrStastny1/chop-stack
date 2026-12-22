// Menus as HTML strings: title, kitchens map, knife shop and the sheets (pause, settings, result).
import { DISHES, KITCHENS, LEVELS_PER_KITCHEN } from '../content/food.ts'
import { LEVEL_COUNT } from '../game/logic/generate.ts'
import { KNIVES, totalStars, type Progress } from '../game/logic/progress.ts'
import { t } from '../i18n/index.ts'
import { icon } from './icons.ts'

const coinPill = (coins: number) => `<div class="pill" data-testid="coins"><span class="coin"></span><span data-coins>${coins}</span></div>`

/** Today's special for the title: done today, the streak, and the coins it pays. */
export interface DailyModel {
  done: boolean
  streak: number
  coins: number
}

export function titleScreen(progress: Progress, daily: DailyModel): string {
  const next = Math.min(progress.open, LEVEL_COUNT)
  const streak = daily.streak > 0 ? `<span class="streak" aria-label="${t('streak', { n: daily.streak })}">${icon('flame')}${daily.streak}</span>` : ''
  const tag = daily.done ? `<span class="daily-tag done">${icon('check')}</span>` : `<span class="daily-tag"><span class="coin sm"></span>+${daily.coins}</span>`
  return `<main class="screen title-screen" data-testid="title">
    <div class="topbar">${coinPill(progress.coins)}<div class="spacer"></div>
      <button class="round" data-action="settings" data-testid="open-settings" aria-label="${t('settings')}">${icon('settings')}</button></div>
    <div class="logo"><h1>Chop<span>Stack</span></h1><p>${t('tagline')}</p></div>
    <div class="menu">
      <button class="btn primary hero" data-action="play" data-testid="play">${icon('play')} ${progress.open > 1 ? t('continue', { n: next }) : t('play')}</button>
      <div class="row">
        <button class="btn teal" data-action="kitchens" data-testid="kitchens">${icon('map')} ${t('kitchens')}</button>
        <button class="btn ghost" data-action="knives" data-testid="knives">${icon('knife')} ${t('knives')}</button>
      </div>
      <button class="btn daily${daily.done ? ' done' : ''}" data-action="daily" data-testid="daily">${icon('calendarDays')} <span class="daily-name">${t('daily')}</span>${streak}${tag}</button>
    </div>
  </main>`
}

export function kitchensScreen(progress: Progress, thumbs: Map<string, string>): string {
  // Six chapters of twenty orders; the kitchen changes with every order, shown by the dish on each node.
  const chapters = Array.from({ length: LEVEL_COUNT / LEVELS_PER_KITCHEN }, (_, c) => {
    const first = c * LEVELS_PER_KITCHEN + 1
    let stars = 0
    const nodes = Array.from({ length: LEVELS_PER_KITCHEN }, (_, i) => {
      const n = first + i
      const got = progress.stars[`o${n}`] ?? 0
      stars += got
      const locked = n > progress.open
      const current = n === progress.open
      const kitchen = KITCHENS[(n - 1) % KITCHENS.length]
      return `<button class="node${locked ? ' locked' : ''}${current ? ' current' : ''}" data-action="open" data-n="${n}" data-kitchen="${kitchen.id}" ${locked ? 'disabled' : ''} aria-label="${t('order', { n })}, ${t(`kitchen.${kitchen.id}`)}">
        ${locked ? icon('lock') : `<span>${n}</span><span class="mini">${[1, 2, 3].map((s) => `<i class="${s <= got ? 'on' : ''}"></i>`).join('')}</span>`}</button>`
    }).join('')
    const dishes = KITCHENS.slice(0, 3)
      .map((k, i) => `<img alt="" src="${thumbs.get(DISHES[k.dishes[(c + i) % k.dishes.length]].model) ?? ''}">`)
      .join('')
    return `<section class="kitchen" data-chapter="${c + 1}"><div class="kitchen-head"><span class="dishes">${dishes}</span><b>${t('chapter', { n: c + 1 })}</b><span class="count"><i></i>${stars}/${LEVELS_PER_KITCHEN * 3}</span></div><div class="grid">${nodes}</div></section>`
  }).join('')
  return `<main class="screen list-screen" data-testid="kitchens-screen">
    <div class="topbar"><button class="round" data-action="home" aria-label="${t('back')}">${icon('arrowLeft')}</button><div class="spacer"></div>${coinPill(progress.coins)}</div>
    <div class="heading">${t('kitchens')} · ★ ${totalStars(progress)}</div>
    <div class="kitchens">${chapters}</div>
  </main>`
}

export function knivesScreen(progress: Progress, knifeThumbs: Map<string, string>): string {
  const cards = KNIVES.map((knife) => {
    const owned = progress.knives.includes(knife.id)
    const using = progress.knife === knife.id
    const button = using
      ? `<button class="btn ghost" disabled>${t('equipped')}</button>`
      : owned
        ? `<button class="btn teal" data-action="equip" data-knife="${knife.id}">${t('equip')}</button>`
        : `<button class="btn primary" data-action="buy" data-knife="${knife.id}" ${progress.coins < knife.price ? 'disabled style="opacity:.55"' : ''}><span class="coin sm"></span>${knife.price}</button>`
    const perks = [knife.bonus ? t('coinBonus', { n: knife.bonus }) : '', knife.sharp ? t('sharpBonus', { n: knife.sharp }) : ''].filter(Boolean)
    const perk = perks.length ? perks.map((p) => `<span class="perk">${p}</span>`).join('') : `<span class="perk plain">${t('starterKnife')}</span>`
    return `<div class="knife-card" data-testid="knife-${knife.id}"><div class="swatch" style="background:linear-gradient(160deg, ${knife.trail}66, #f6e3c6)"><img alt="" src="${knifeThumbs.get(knife.id) ?? ''}" style="filter: drop-shadow(0 6px 6px rgba(0,0,0,.2))"></div><b>${t(`knife.${knife.id}`)}</b>${perk}${button}</div>`
  }).join('')
  return `<main class="screen list-screen" data-testid="knives-screen">
    <div class="topbar"><button class="round" data-action="home" aria-label="${t('back')}">${icon('arrowLeft')}</button><div class="spacer"></div>${coinPill(progress.coins)}</div>
    <div class="heading">${t('knives')}</div>
    <div class="shop-grid">${cards}</div>
  </main>`
}

export function settingsRows(progress: Progress): string {
  const s = progress.settings
  const seg = (key: string, value: string, options: [string, string][]) =>
    `<div class="seg" role="group">${options.map(([v, label]) => `<button data-set="${key}" data-value="${v}" aria-pressed="${value === v}">${label}</button>`).join('')}</div>`
  const onOff = (key: 'sound' | 'music' | 'shake') => seg(key, s[key] ? 'on' : 'off', [['on', t('on')], ['off', t('off')]])
  return `<div class="settings"><div class="setting">${icon('volume2')} <span style="flex:1">${t('sound')}</span>${onOff('sound')}</div>
    <div class="setting">${icon('music')} <span style="flex:1">${t('music')}</span>${onOff('music')}</div>
    <div class="setting">${icon('vibrate')} <span style="flex:1">${t('shake')}</span>${onOff('shake')}</div>
    <div class="setting"><span style="flex:1">${t('language')}</span>${seg('lang', s.lang, [['auto', t('auto')], ['en', 'EN'], ['cs', 'CS']])}</div></div>`
}

export function settingsSheet(progress: Progress): string {
  return `<div class="sheet-layer" data-layer><div class="sheet" data-testid="settings"><div class="ribbon good">${t('settings')}</div>
    <button class="round close" data-action="close" aria-label="${t('back')}">${icon('x')}</button>${settingsRows(progress)}</div></div>`
}

export function pauseSheet(progress: Progress): string {
  return `<div class="sheet-layer" data-layer><div class="sheet" data-testid="pause-sheet"><div class="ribbon good">${t('pause')}</div>
    ${settingsRows(progress)}
    <div class="actions">
      <button class="btn primary big" data-action="close" data-testid="resume">${icon('play')} ${t('resume')}</button>
      <div class="split"><button class="btn ghost" data-action="restart">${icon('rotateCcw')} ${t('restart')}</button><button class="btn ghost" data-action="kitchens">${icon('map')} ${t('kitchens')}</button></div>
      <button class="btn ghost" data-action="home">${icon('house')} ${t('home')}</button>
    </div></div></div>`
}

export interface ResultModel {
  n: number
  /** A daily special: its own heading, no next order. */
  daily?: { streak: number; paid: boolean }
  stars: number
  /** The knife went down the sink. */
  fell: boolean
  points: number
  board: number
  slices: number
  total: number
  bestCombo: number
  coins: number
  firstClear: boolean
  hasNext: boolean
  /** Full Launch only: watch an ad to double the coins of this order. */
  canDouble?: boolean
}

export function resultSheet(m: ResultModel): string {
  const failed = m.fell
  const title = m.fell ? t('fell') : m.stars >= 3 ? t('perfectOrder') : t('served')
  const body = m.fell ? `<p>${t('fellBody')}</p>` : ''
  const stars = `<div class="stars" aria-label="${m.stars}/3">${[1, 2, 3].map((s) => `<i class="star${s <= m.stars ? ' on' : ''}" style="animation-delay:${250 + s * 160}ms"></i>`).join('')}</div>`
  const tally = failed
    ? ''
    : `<div class="tally" data-testid="tally">
        <div><small>${t('sliced')}</small><b>${m.slices}/${m.total}</b></div>
        <div><small>${t('points')}</small><b>${m.points}</b></div>
        <div class="mult"><small>${t('board')}</small><b>×${m.board}</b></div>
      </div>${m.bestCombo >= 3 ? `<p class="best-combo">${icon('flame')} ${t('bestCombo', { n: m.bestCombo })}</p>` : ''}`
  const note = m.daily ? (m.daily.paid ? `<p>${t('dailyPaid', { n: m.daily.streak })}</p>` : failed ? '' : `<p>${t('dailyAgain')}</p>`) : m.firstClear ? `<p>${t('firstClear')}</p>` : ''
  const double = m.canDouble && m.coins > 0 ? `<button class="btn teal" data-action="double" data-testid="double">${icon('clapperboard')} ${t('doubleCoins')}</button>` : ''
  const coins = m.coins > 0 ? `<div class="reward" data-testid="reward"><span class="coin"></span>+<span data-reward>${m.coins}</span></div>` : ''
  const reward = double ? `<div class="reward-row">${coins}${double}</div>${note}` : coins + note
  const primary = m.daily && !failed
    ? `<button class="btn primary big" data-action="play" data-testid="next">${icon('play')} ${t('backToOrders')}</button>`
    : failed
      ? `<button class="btn primary big" data-action="retry" data-testid="retry">${icon('rotateCcw')} ${t('retry')}</button>`
      : m.hasNext
        ? `<button class="btn primary big" data-action="next" data-testid="next">${t('next')} ${icon('chevronRight')}</button>`
        : `<button class="btn primary big" data-action="kitchens">${icon('map')} ${t('kitchens')}</button>`
  return `<div class="sheet-layer" data-layer><div class="sheet" data-testid="result">${m.daily ? `<div class="sheet-kicker">${icon('calendarDays')} ${t('daily')}</div>` : ''}<div class="ribbon ${failed ? '' : 'good'}">${title}</div>
    ${stars}${body}${tally}${reward}
    <div class="actions">${primary}
      <div class="split"><button class="btn ghost" data-action="${failed ? 'kitchens' : 'retry'}">${failed ? `${icon('map')} ${t('kitchens')}` : `${icon('rotateCcw')} ${t('replay')}`}</button><button class="btn ghost" data-action="home">${icon('house')} ${t('home')}</button></div>
    </div></div></div>`
}
