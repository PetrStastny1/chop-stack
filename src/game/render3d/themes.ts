// The look of each kitchen: wall, cabinets, worktop, shelf props and one signature piece of decor.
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
  hanging: readonly string[]
  /** Something only this kitchen has, drawn along the wall. */
  signature: 'rail' | 'oven' | 'lanterns' | 'grill' | 'bunting' | 'copper'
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
    hanging: ['cooking-spoon', 'whisk', 'utensil-spoon'],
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
    hanging: ['pizza-cutter', 'cooking-spoon', 'rollingPin'],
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
    hanging: ['chopstick', 'cooking-spoon'],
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
    hanging: ['meat-tenderizer', 'cooking-fork', 'cooking-spatula'],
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
    hanging: ['whisk', 'utensil-spoon'],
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
    hanging: ['whisk', 'cooking-spoon', 'cooking-fork'],
    signature: 'copper',
  },
}
