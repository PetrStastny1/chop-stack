// The in-game HUD: pause, the order's progress bar and score with the combo, coins, pop-ups and hints.
import { COMBO_MAX } from '../game/logic/config.ts'
import { comboMultiplier, type RunState } from '../game/logic/run.ts'
import { t } from '../i18n/index.ts'
import { icon } from './icons.ts'

export class Hud {
  private readonly root: HTMLElement
  private board: HTMLElement | null = null
  private hint: HTMLElement | null = null
  private shown = ''
  private readonly onPause: () => void

  constructor(root: HTMLElement, onPause: () => void) {
    this.root = root
    this.onPause = onPause
  }

  show(state: RunState, coins: number): void {
    const level = state.level
    this.root.hidden = false
    this.root.innerHTML = `
      <div class="topbar">
        <button class="round live" data-testid="pause" aria-label="${t('pause')}">${icon('pause')}</button>
        <div class="spacer"></div>
        <div class="pill" data-testid="coins"><span class="coin"></span><span data-coins>${coins}</span></div>
      </div>
      <div class="scoreboard" data-testid="scoreboard">
        <small>${level.id.startsWith('d') ? t('daily') : t('order', { n: level.n })}</small>
        <div class="progress" aria-hidden="true"><i data-progress></i></div>
        <b data-points>0</b>
        <div class="combo" data-combo hidden>${icon('flame')}<span></span></div>
      </div>
      <div id="pops"></div>`
    this.board = this.root.querySelector('.scoreboard')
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
    this.board = null
    this.hint = null
  }

  update(state: RunState): void {
    if (!this.board) return
    const share = Math.max(0, Math.min(1, state.knife.x / state.level.finishX))
    const bar = this.board.querySelector<HTMLElement>('[data-progress]')!
    bar.style.transform = `scaleX(${share})`
    const key = `${state.points}|${state.combo}`
    if (key === this.shown) return
    const [before] = this.shown.split('|')
    this.shown = key
    const points = this.board.querySelector<HTMLElement>('[data-points]')!
    points.textContent = String(state.points)
    if (before !== String(state.points)) {
      points.classList.remove('bump')
      void points.offsetWidth
      points.classList.add('bump')
    }
    const combo = this.board.querySelector<HTMLElement>('[data-combo]')!
    combo.hidden = state.combo < 2
    combo.querySelector('span')!.textContent = `×${comboMultiplier(state.combo)}`
    combo.classList.toggle('max', state.combo >= COMBO_MAX)
  }

  coins(n: number): void {
    const el = this.root.querySelector('[data-coins]')
    if (el) el.textContent = String(n)
  }

  shake(): void {
    if (!this.board) return
    this.board.classList.remove('shake')
    void this.board.offsetWidth
    this.board.classList.add('shake')
  }

  pop(x: number, y: number, text: string, kind: 'perfect' | 'bad' | 'good' | 'combo'): void {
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
