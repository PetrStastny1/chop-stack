// The look of each kitchen (twelve; the campaign shows a different one every order): wall, cabinets, worktop, shelf props and one signature piece of decor.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { KitchenId } from '../../content/food.ts'
import { createRng } from '../logic/rng.ts'

export interface Theme {
  wall: () => CanvasTexture
  /** How many metres one repeat of the wall texture covers (horizontally, vertically). */
  wallRepeat: [number, number]
  cabinet: string
  handle: string
  worktop: string
  shelf: string
  background: string
  /** Hemisphere sky and ground light. */
  light: [string, string, number]
  shelfProps: readonly string[]
  /** Something only this kitchen has, drawn along the wall. */
  signature: 'rail' | 'oven' | 'lanterns' | 'grill' | 'bunting' | 'copper' | 'neon' | 'picado' | 'plants' | 'beams'
  /** Bunting colours where the signature uses flags. */
  flags?: readonly string[]
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Glazed subway tiles in one tone, a little uneven. */
function tiles(base: [number, number, number], spread = 14): () => CanvasTexture {
  return () =>
    canvas(256, 256, (g) => {
      g.fillStyle = `rgb(${base.map((v) => v - 30).join(',')})`
      g.fillRect(0, 0, 256, 256)
      const rnd = createRng(3)
      for (let row = 0; row < 8; row++) {
        for (let col = -1; col < 4; col++) {
          const x = col * 64 + (row % 2 ? 32 : 0)
          const y = row * 32
          const d = Math.floor(rnd() * spread)
          g.fillStyle = `rgb(${base.map((v) => v - d).join(',')})`
          g.fillRect(x + 2, y + 2, 60, 28)
          g.fillStyle = 'rgba(255,255,255,0.3)'
          g.fillRect(x + 4, y + 4, 56, 4)
        }
      }
    })
}

function brick(): CanvasTexture {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#d9c3a8'
    g.fillRect(0, 0, 256, 256)
    const rnd = createRng(9)
    for (let row = 0; row < 10; row++) {
      for (let col = -1; col < 5; col++) {
        const x = col * 56 + (row % 2 ? 28 : 0)
        const y = row * 26
        const r = 168 + Math.floor(rnd() * 40)
        g.fillStyle = `rgb(${r}, ${Math.floor(r * 0.42)}, ${Math.floor(r * 0.3)})`
        g.fillRect(x + 2, y + 2, 52, 22)
        g.fillStyle = 'rgba(0,0,0,0.08)'
        g.fillRect(x + 2, y + 18, 52, 6)
      }
    }
  })
}

function slats(): CanvasTexture {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#e8d2ae'
    g.fillRect(0, 0, 256, 256)
    const rnd = createRng(4)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(150, 105, 60, ${0.05 + rnd() * 0.08})`
      g.fillRect(0, rnd() * 256, 256, 1 + rnd() * 2)
    }
    // Shoji-like frame: thin, warm brown lines on pale wood.
    g.fillStyle = 'rgba(110, 70, 40, 0.55)'
    for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 4, 256)
    for (let y = 0; y < 256; y += 85) g.fillRect(0, y, 256, 4)
  })
}

function slate(): CanvasTexture {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#1f2226'
    g.fillRect(0, 0, 256, 256)
    const rnd = createRng(5)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const v = 52 + Math.floor(rnd() * 22)
        g.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`
        g.fillRect(col * 64 + 2, row * 64 + 2, 60, 60)
        g.fillStyle = 'rgba(255,255,255,0.05)'
        g.fillRect(col * 64 + 4, row * 64 + 4, 56, 6)
      }
    }
  })
}

function pastel(): CanvasTexture {
  return canvas(256, 256, (g) => {
    const colours = ['#bff0dc', '#ffd6e3', '#fff1b8', '#cfe6ff']
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        g.fillStyle = '#ffffff'
        g.fillRect(col * 64, row * 64, 64, 64)
        g.fillStyle = colours[(row + col) % colours.length]
        g.fillRect(col * 64 + 3, row * 64 + 3, 58, 58)
      }
    }
  })
}

function marble(): CanvasTexture {
  return canvas(512, 256, (g) => {
    g.fillStyle = '#f6f3ee'
    g.fillRect(0, 0, 512, 256)
    const rnd = createRng(11)
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(120, 120, 130, ${0.08 + rnd() * 0.18})`
      g.lineWidth = 0.6 + rnd() * 1.6
      g.beginPath()
      let x = rnd() * 512
      let y = 0
      g.moveTo(x, y)
      while (y < 256) {
        x += (rnd() - 0.5) * 40
        y += 10 + rnd() * 20
        g.lineTo(x, y)
      }
      g.stroke()
    }
    g.fillStyle = '#c9a54a'
    g.fillRect(0, 250, 512, 6)
  })
}


function checker(a: string, b: string): () => CanvasTexture {
  return () =>
    canvas(128, 128, (g) => {
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
        g.fillStyle = (row + col) % 2 ? a : b
        g.fillRect(col * 32, row * 32, 32, 32)
      }
    })
}

function plaster(base: string, band: string): () => CanvasTexture {
  return () =>
    canvas(256, 256, (g) => {
      g.fillStyle = base
      g.fillRect(0, 0, 256, 256)
      const rnd = createRng(21)
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(120, 90, 60, ${rnd() * 0.06})`
        g.beginPath()
        g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 14, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = band
      g.fillRect(0, 200, 256, 18)
    })
}

function talavera(): CanvasTexture {
  return canvas(128, 128, (g) => {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const x = col * 64
      const y = row * 64
      g.fillStyle = '#fbf3e4'
      g.fillRect(x, y, 64, 64)
      g.fillStyle = (row + col) % 2 ? '#1f7a8c' : '#e0682f'
      g.beginPath()
      g.arc(x + 32, y + 32, 16, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#f2b134'
      for (const [dx, dy] of [[0, 0], [64, 0], [0, 64], [64, 64]]) {
        g.beginPath()
        g.arc(x + dx, y + dy, 9, 0, Math.PI * 2)
        g.fill()
      }
      g.strokeStyle = 'rgba(0,0,0,0.12)'
      g.strokeRect(x + 0.5, y + 0.5, 63, 63)
    }
  })
}

function redLacquer(): CanvasTexture {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#9e1f1a'
    g.fillRect(0, 0, 256, 256)
    g.strokeStyle = 'rgba(240, 190, 90, 0.55)'
    g.lineWidth = 3
    // Interlocking key pattern in gold.
    for (let x = 0; x < 256; x += 64) for (let y = 0; y < 256; y += 64) {
      g.strokeRect(x + 12, y + 12, 40, 40)
      g.strokeRect(x + 24, y + 24, 16, 16)
    }
  })
}

function bamboo(): CanvasTexture {
  return canvas(256, 256, (g) => {
    for (let x = 0; x < 256; x += 32) {
      const grad = g.createLinearGradient(x, 0, x + 32, 0)
      grad.addColorStop(0, '#a8823f')
      grad.addColorStop(0.5, '#e2c27a')
      grad.addColorStop(1, '#a8823f')
      g.fillStyle = grad
      g.fillRect(x, 0, 32, 256)
      for (let y = (x * 7) % 90; y < 256; y += 90) {
        g.fillStyle = '#8a6a30'
        g.fillRect(x + 2, y, 28, 5)
      }
    }
  })
}

function logs(): CanvasTexture {
  return canvas(256, 256, (g) => {
    for (let y = 0; y < 256; y += 42) {
      const grad = g.createLinearGradient(0, y, 0, y + 42)
      grad.addColorStop(0, '#6b4126')
      grad.addColorStop(0.5, '#a56b3f')
      grad.addColorStop(1, '#5a3520')
      g.fillStyle = grad
      g.fillRect(0, y, 256, 42)
      g.fillStyle = 'rgba(40, 20, 10, 0.5)'
      g.fillRect(0, y + 40, 256, 2)
    }
  })
}

const BASIC_PROPS = ['pepper-mill', 'bottle-oil', 'carton', 'honey', 'mug', 'bottle-ketchup', 'shaker-salt', 'mortar-pestle', 'bowl', 'knife-block']

export const THEMES: Record<KitchenId, Theme> = {
  stand: {
    wall: tiles([238, 232, 220]),
    wallRepeat: [2.4, 2.4],
    cabinet: '#5f8f86',
    handle: '#d9c7a0',
    worktop: '#f3efe9',
    shelf: '#b9814f',
    background: '#f4e6d0',
    light: ['#fff6e6', '#7a5a3a', 1.25],
    shelfProps: BASIC_PROPS,
    signature: 'rail',
  },
  pizzeria: {
    wall: brick,
    wallRepeat: [2.6, 2.6],
    cabinet: '#2f5d3a',
    handle: '#e0c27a',
    worktop: '#efe6d8',
    shelf: '#7a4a2a',
    background: '#3a2418',
    light: ['#ffe9cc', '#6a3a20', 1.35],
    shelfProps: ['pizza-box', 'can', 'bottle-oil', 'glass-wine', 'pepper-mill', 'cheese', 'tomato'],
    signature: 'oven',
  },
  sushi: {
    wall: slats,
    wallRepeat: [2.2, 2.2],
    cabinet: '#3d2a1e',
    handle: '#c7a36a',
    worktop: '#f1e7d6',
    shelf: '#5a3b22',
    background: '#2a1c14',
    light: ['#fff1de', '#4a3020', 1.3],
    shelfProps: ['steamer', 'soy', 'bowl-broth', 'chinese', 'dim-sum', 'mug', 'cutting-board-japanese'],
    signature: 'lanterns',
  },
  grill: {
    wall: slate,
    wallRepeat: [2.0, 2.0],
    cabinet: '#2b2d31',
    handle: '#b8bcc4',
    worktop: '#d9d4cc',
    shelf: '#5c3a22',
    background: '#141518',
    light: ['#ffe0c0', '#3a2a20', 1.15],
    shelfProps: ['barrel', 'bottle-ketchup', 'pepper', 'can', 'meat-tenderizer', 'honey', 'soda'],
    signature: 'grill',
  },
  fruitbar: {
    wall: pastel,
    wallRepeat: [1.6, 1.6],
    cabinet: '#f28fb0',
    handle: '#ffffff',
    worktop: '#ffffff',
    shelf: '#ffffff',
    background: '#fff0f5',
    light: ['#ffffff', '#c08aa0', 1.4],
    shelfProps: ['cocktail', 'frappe', 'grapes', 'cherries', 'soda', 'watermelon', 'pineapple'],
    signature: 'bunting',
  },
  grand: {
    wall: marble,
    wallRepeat: [4.0, 2.4],
    cabinet: '#1f3354',
    handle: '#d8b45a',
    worktop: '#f6f3ee',
    shelf: '#d8b45a',
    background: '#0f1a2c',
    light: ['#fff6ea', '#4a4a5a', 1.3],
    shelfProps: ['cake', 'pie', 'glass-wine', 'pepper-mill', 'bottle-oil', 'plate-dinner', 'honey'],
    signature: 'copper',
  },
  diner: {
    wall: checker('#e23b30', '#fbf6ef'),
    wallRepeat: [0.9, 0.9],
    cabinet: '#c9302c',
    handle: '#e6e6ea',
    worktop: '#e8edf2',
    shelf: '#b8bec8',
    background: '#2a2f3a',
    light: ['#fff8f0', '#5a3a3a', 1.3],
    shelfProps: ['soda', 'bottle-ketchup', 'cup-coffee', 'donut', 'fries', 'soda-glass', 'mug'],
    signature: 'neon',
  },
  trattoria: {
    wall: plaster('#f2e3c6', '#2f6b3a'),
    wallRepeat: [3.0, 7.2],
    cabinet: '#7a4a2a',
    handle: '#d8c07a',
    worktop: '#efe6d8',
    shelf: '#5a3820',
    background: '#3a2a1a',
    light: ['#fff0d8', '#5a3a20', 1.35],
    shelfProps: ['wine-red', 'wine-white', 'glass-wine', 'bottle-oil', 'loaf-round', 'cheese', 'tomato'],
    signature: 'plants',
  },
  taqueria: {
    wall: talavera,
    wallRepeat: [1.2, 1.2],
    cabinet: '#1f7a8c',
    handle: '#f2b134',
    worktop: '#f6eadb',
    shelf: '#b8643a',
    background: '#3a1f16',
    light: ['#fff2dc', '#7a4a2a', 1.35],
    shelfProps: ['bottle-ketchup', 'pepper', 'can', 'avocado', 'soda', 'bowl', 'corn'],
    signature: 'picado',
    flags: ['#e23b8a', '#f2b134', '#2fb0c4', '#7ac943', '#ff6a3d'],
  },
  noodles: {
    wall: redLacquer,
    wallRepeat: [2.4, 2.4],
    cabinet: '#2a1a16',
    handle: '#e0b050',
    worktop: '#f0e6d8',
    shelf: '#3a2016',
    background: '#1a0e0c',
    light: ['#ffe8d0', '#4a2018', 1.25],
    shelfProps: ['steamer', 'chinese', 'soy', 'bowl-broth', 'dim-sum', 'mug', 'chopstick'],
    signature: 'lanterns',
  },
  beach: {
    wall: bamboo,
    wallRepeat: [2.0, 2.0],
    cabinet: '#3aa8c8',
    handle: '#ffffff',
    worktop: '#fff8ea',
    shelf: '#8a6a30',
    background: '#8fd8f0',
    light: ['#ffffff', '#c8a060', 1.45],
    shelfProps: ['coconut', 'pineapple', 'cocktail', 'soda', 'watermelon', 'banana', 'frappe'],
    signature: 'bunting',
    flags: ['#ff6a3d', '#ffd34d', '#2fb0c4', '#ffffff'],
  },
  chalet: {
    wall: logs,
    wallRepeat: [2.4, 2.4],
    cabinet: '#4a5a3a',
    handle: '#c8b080',
    worktop: '#e8dcc8',
    shelf: '#5a3820',
    background: '#1f2a33',
    light: ['#ffe6c8', '#4a3020', 1.2],
    shelfProps: ['mug', 'cup-tea', 'honey', 'loaf-round', 'cheese', 'pie', 'barrel'],
    signature: 'beams',
  },
}
