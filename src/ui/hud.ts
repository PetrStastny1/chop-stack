// The in-game HUD: pause button, the order ticket with counters, wrong-cut pips, coins, pop-ups and hints.
import { DISHES, INGREDIENTS } from '../content/food.ts'
import { MISTAKES_TO_RUIN } from '../game/logic/config.ts'
import type { RunState } from '../game/logic/run.ts'
import { t } from '../i18n/index.ts'
import { icon } from './icons.ts'

export class Hud {
  private readonly root: HTMLElement
  private ticket: HTMLElement | null = null
  private hint: HTMLElement | null = null
  private shown = ''

  private readonly thumbs: Map<string, string>
  private readonly onPause: () => void

  constructor(root: HTMLElement, thumbs: Map<string, string>, onPause: () => void) {
    this.root = root
    this.thumbs = thumbs
    this.onPause = onPause
  }

  show(state: RunState, coins: number): void {
    const level = state.level
    const dish = DISHES[level.dish]
    this.root.hidden = false
    this.root.innerHTML = `
      <div class="topbar">
        <button class="round live" data-testid="pause" aria-label="${t('pause')}">${icon('pause')}</button>
        <div class="spacer"></div>
        <div class="pill" data-testid="coins"><span class="coin"></span><span data-coins>${coins}</span></div>
      </div>
      <div class="ticket" data-testid="ticket">
        <div class="ticket-head">
          <img alt="" src="${this.thumbs.get(dish.model) ?? ''}">
          <div><small>${level.id.startsWith('d') ? t('daily') : t('order', { n: level.n })}</small><b>${t(`dish.${dish.id}`)}</b></div>
          <div class="mist" aria-label="${t('wrongCuts')}">${Array.from({ length: MISTAKES_TO_RUIN }, () => '<i></i>').join('')}</div>
        </div>
        <div class="lines">${level.ticket
          .map(
            (line, i) =>
              `<div class="line" data-line="${i}" data-testid="line-${line.ingredient}"><img alt="${line.ingredient}" src="${this.thumbs.get(INGREDIENTS[line.ingredient].model) ?? ''}"><span data-count>0/${line.count}</span></div>`,
          )
          .join('')}</div>
      </div>
      <div id="pops"></div>`
    this.ticket = this.root.querySelector('.ticket')
    // The press must not reach the counter (it would flip the knife); the pause opens on click so the
    // same tap cannot land on the sheet it opens.
    const button = this.root.querySelector('[data-testid="pause"]')!
    button.addEventListener('pointerdown', (e) => e.stopPropagation())
    button.addEventListener('click', (e) => {
      e.stopPropagation()
      this.onPause()
    })
    this.shown = ''
    this.update(state)
  }

  hide(): void {
    this.root.hidden = true
    this.root.innerHTML = ''
    this.ticket = null
    this.hint = null
  }

  update(state: RunState): void {
    if (!this.ticket) return
    const key = `${state.left.join(',')}|${state.mistakes}`
    if (key === this.shown) return
    this.shown = key
    state.level.ticket.forEach((line, i) => {
      const el = this.ticket!.querySelector<HTMLElement>(`[data-line="${i}"]`)!
      const done = line.count - state.left[i]
      const text = `${done}/${line.count}`
      const count = el.querySelector('[data-count]')!
      if (count.textContent !== text) {
        count.textContent = text
        el.classList.remove('bump')
        void el.offsetWidth
        el.classList.add('bump')
      }
      el.classList.toggle('done', state.left[i] === 0)
    })
    this.ticket.querySelectorAll('.mist i').forEach((pip, i) => pip.classList.toggle('on', i < state.mistakes))
  }

  coins(n: number): void {
    const el = this.root.querySelector('[data-coins]')
    if (el) el.textContent = String(n)
  }

  shakeTicket(): void {
    if (!this.ticket) return
    this.ticket.classList.remove('shake')
    void this.ticket.offsetWidth
    this.ticket.classList.add('shake')
  }

  pop(x: number, y: number, text: string, kind: 'perfect' | 'bad' | 'good'): void {
    const layer = this.root.querySelector('#pops')
    if (!layer) return
    const el = document.createElement('div')
    el.className = `pop ${kind}`
    el.style.left = `${x}px`
    el.style.top = `${y}px`
    el.textContent = text
    layer.append(el)
    setTimeout(() => el.remove(), 950)
  }

  /** A small picture of the cut food flies from the counter to its line on the ticket. */
  fly(from: { x: number; y: number }, model: string, line: number): void {
    const target = this.ticket?.querySelector<HTMLElement>(`[data-line="${line}"] img`)
    const layer = this.root.querySelector('#pops')
    if (!target || !layer) return
    const box = target.getBoundingClientRect()
    const img = document.createElement('img')
    img.className = 'fly'
    img.src = this.thumbs.get(model) ?? ''
    img.style.left = `${from.x - 22}px`
    img.style.top = `${from.y - 22}px`
    layer.append(img)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        img.style.left = `${box.left + box.width / 2 - 22}px`
        img.style.top = `${box.top + box.height / 2 - 22}px`
        img.style.transform = 'scale(0.6)'
        img.style.opacity = '0.2'
      }),
    )
    setTimeout(() => img.remove(), 520)
  }

  setHint(text: string | null, kind: 'tap' | 'red' = 'tap'): void {
    if (!text) {
      this.hint?.remove()
      this.hint = null
      return
    }
    if (this.hint?.dataset.text === text) return
    this.hint?.remove()
    this.hint = document.createElement('div')
    this.hint.className = `hint ${kind === 'red' ? 'red' : ''}`
    this.hint.dataset.text = text
    this.hint.dataset.testid = 'hint'
    this.hint.innerHTML = `${icon(kind === 'red' ? 'x' : 'pointer')}<span>${text}</span>`
    this.root.append(this.hint)
  }
}
