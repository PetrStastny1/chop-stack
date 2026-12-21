// Slabs for the stacks: rounded blocks with a painted outside (marbled steak, holey cheese, crusty bread, striped
// salmon, melon with its rind, layered cake, tofu, ham). One texture per kind, drawn once on a canvas.
import { CanvasTexture, Mesh, MeshPhysicalMaterial, SRGBColorSpace, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { SLABS, type SlabId } from '../../content/food.ts'
import { createRng } from '../logic/rng.ts'

/** How deep a slab is across the counter (m). */
export const SLAB_DEPTH = 0.62

const textures = new Map<SlabId, Texture>()
const materials = new Map<SlabId, MeshPhysicalMaterial>()

function paint(id: SlabId): Texture {
  const slab = SLABS[id]
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const rnd = createRng(id.length * 977 + id.charCodeAt(0))
  g.fillStyle = slab.outside
  g.fillRect(0, 0, 256, 256)
  // A soft light-to-dark sweep, so a flat colour still reads as a rounded block.
  const shade = g.createLinearGradient(0, 0, 0, 256)
  shade.addColorStop(0, 'rgba(255,255,255,0.16)')
  shade.addColorStop(1, 'rgba(0,0,0,0.12)')
  g.fillStyle = shade
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = g.strokeStyle = slab.detail
  if (id === 'steak' || id === 'ham') {
    // Marbling: thin wavy streaks of fat.
    g.lineWidth = id === 'steak' ? 3 : 2
    g.globalAlpha = 0.65
    for (let i = 0; i < 14; i++) {
      g.beginPath()
      let x = rnd() * 256
      let y = rnd() * 256
      g.moveTo(x, y)
      for (let s = 0; s < 6; s++) {
        x += (rnd() - 0.3) * 40
        y += (rnd() - 0.5) * 26
        g.lineTo(x, y)
      }
      g.stroke()
    }
    if (id === 'steak') {
      // A rim of fat along the top edge.
      g.globalAlpha = 0.9
      g.fillRect(0, 0, 256, 18)
    }
  } else if (id === 'cheese') {
    g.globalAlpha = 0.55
    for (let i = 0; i < 22; i++) {
      g.beginPath()
      g.arc(rnd() * 256, rnd() * 256, 5 + rnd() * 12, 0, Math.PI * 2)
      g.fill()
    }
  } else if (id === 'bread') {
    // Crust speckles and a darker baked top.
    g.globalAlpha = 0.5
    for (let i = 0; i < 260; i++) g.fillRect(rnd() * 256, rnd() * 256, 2, 2)
    g.globalAlpha = 0.6
    g.fillRect(0, 0, 256, 30)
  } else if (id === 'salmon') {
    // The white lines of a salmon fillet.
    g.lineWidth = 5
    g.globalAlpha = 0.8
    for (let x = -60; x < 300; x += 34) {
      g.beginPath()
      g.moveTo(x, 0)
      g.quadraticCurveTo(x + 30, 128, x - 10, 256)
      g.stroke()
    }
  } else if (id === 'melon') {
    // Green rind bands and seeds.
    g.fillStyle = '#7fcf6a'
    g.globalAlpha = 0.6
    for (let y = 10; y < 256; y += 44) g.fillRect(0, y, 256, 12)
    g.fillStyle = slab.detail
    g.globalAlpha = 1
    for (let i = 0; i < 10; i++) {
      g.beginPath()
      g.ellipse(rnd() * 256, rnd() * 256, 3, 6, rnd() * 3, 0, Math.PI * 2)
      g.fill()
    }
  } else if (id === 'cake') {
    // Cream and jam layers.
    g.globalAlpha = 1
    g.fillStyle = '#fff8f0'
    g.fillRect(0, 96, 256, 26)
    g.fillStyle = slab.detail
    g.fillRect(0, 122, 256, 14)
    g.fillStyle = '#ff5d8f'
    for (let x = 12; x < 256; x += 40) {
      g.beginPath()
      g.arc(x, 18, 9, 0, Math.PI * 2)
      g.fill()
    }
  } else {
    g.globalAlpha = 0.4
    for (let i = 0; i < 120; i++) g.fillRect(rnd() * 256, rnd() * 256, 3, 3)
  }
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function material(id: SlabId): MeshPhysicalMaterial {
  let m = materials.get(id)
  if (!m) {
    let map = textures.get(id)
    if (!map) {
      map = paint(id)
      textures.set(id, map)
    }
    // Fresh and glossy, like the bricks of a toy box: a clear coat over the painted colour.
    m = new MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3 })
    materials.set(id, m)
  }
  return m
}

/** One slab, its bottom at y = 0 and centred on x = 0. */
export function slabMesh(id: SlabId, width: number, height: number): Mesh {
  const geometry = new RoundedBoxGeometry(width, height * 0.96, SLAB_DEPTH, 3, Math.min(0.05, height * 0.3))
  geometry.translate(0, height * 0.48, 0)
  const mesh = new Mesh(geometry, material(id))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
