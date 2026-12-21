// Hand-built kitchen knives (Petr: only real knives in the shop, no spatulas or cutlery). Each lies in the x-y
// plane: the handle runs from -handle to 0, the blade from 0 to +blade, the edge faces -y. Coloured blades are
// lacquered (saturated colour with a clear coat), steel ones polished metal; every blade has a coloured edge.
import { CanvasTexture, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, Shape, SRGBColorSpace } from 'three'
import { KNIFE } from '../logic/config.ts'
import type { KnifeLook, KnifeShape } from '../logic/progress.ts'

/** Blade height for each shape (m). */
const TALL: Record<KnifeShape, number> = { chef: 0.15, santoku: 0.16, cleaver: 0.24, bread: 0.12, nakiri: 0.19, fillet: 0.09, butcher: 0.2, gyuto: 0.14 }

/** The blade's outline: spine on top, edge below, tip at x = blade. */
function bladeOutline(shape: KnifeShape, L: number, T: number): Shape {
  const s = new Shape()
  const lo = -T / 2
  const hi = T / 2
  s.moveTo(0, lo)
  switch (shape) {
    case 'cleaver':
      s.lineTo(L * 0.97, lo)
      s.quadraticCurveTo(L, lo, L, lo + T * 0.1)
      s.lineTo(L, hi)
      s.lineTo(0, hi)
      break
    case 'nakiri':
      s.lineTo(L * 0.9, lo)
      s.quadraticCurveTo(L, lo, L, lo + T * 0.35)
      s.quadraticCurveTo(L, hi, L * 0.9, hi)
      s.lineTo(0, hi)
      break
    case 'santoku':
      // Sheepsfoot: a straight edge and a spine that drops to the tip.
      s.lineTo(L * 0.75, lo)
      s.quadraticCurveTo(L * 0.95, lo + T * 0.02, L, lo + T * 0.12)
      s.quadraticCurveTo(L * 0.85, hi, L * 0.45, hi)
      s.lineTo(0, hi)
      break
    case 'bread': {
      // Serrated: a scalloped edge all the way to a rounded tip.
      const teeth = 22
      for (let i = 1; i <= teeth; i++) {
        const x = (L * 0.94 * i) / teeth
        s.quadraticCurveTo(x - (L * 0.47) / teeth, lo - T * 0.14, x, lo)
      }
      s.quadraticCurveTo(L, lo, L, lo + T * 0.5)
      s.quadraticCurveTo(L, hi, L * 0.92, hi)
      s.lineTo(0, hi)
      break
    }
    case 'fillet':
      s.lineTo(L * 0.7, lo)
      s.quadraticCurveTo(L * 0.95, lo + T * 0.1, L, hi * 0.9)
      s.quadraticCurveTo(L * 0.8, hi, L * 0.5, hi)
      s.lineTo(0, hi)
      break
    case 'butcher':
      // Scimitar: the edge sweeps up into a high, rounded tip.
      s.lineTo(L * 0.5, lo)
      s.quadraticCurveTo(L * 0.95, lo + T * 0.1, L, hi * 0.95)
      s.quadraticCurveTo(L * 0.85, hi * 1.25, L * 0.6, hi * 0.8)
      s.quadraticCurveTo(L * 0.35, hi * 0.6, 0, hi)
      break
    default:
      // Chef's knife and gyuto: straight spine, belly curving up into the tip.
      s.lineTo(L * 0.62, lo)
      s.quadraticCurveTo(L * 0.92, lo + T * 0.08, L, hi * 0.84)
      s.quadraticCurveTo(L * 0.8, hi, L * 0.55, hi)
      s.lineTo(0, hi)
  }
  s.lineTo(0, lo)
  return s
}

/** The ripple pattern of a Damascus blade. */
function damascus(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#c9ced8'
  g.fillRect(0, 0, 256, 128)
  g.strokeStyle = '#8c93a3'
  g.lineWidth = 3
  for (let k = -8; k < 24; k++) {
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, k * 9 + Math.sin(x / 22 + k) * 10 + Math.sin(x / 9) * 3)
    g.stroke()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(3, 3)
  return t
}

export function buildKnife(look: KnifeLook, blade = KNIFE.blade, handle = KNIFE.handle): Group {
  const root = new Group()
  const T = TALL[look.shape]
  const steel = look.finish === 'steel' || look.finish === 'damascus'
  const bladeMaterial = new MeshPhysicalMaterial({
    color: steel ? '#dfe3ea' : look.blade,
    map: look.finish === 'damascus' ? damascus() : null,
    metalness: steel ? 0.85 : look.finish === 'gold' ? 1 : 0.25,
    roughness: steel ? 0.2 : 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    // Polished steel needs a bright reflection to read as steel, not as black glass.
    envMapIntensity: steel || look.finish === 'gold' ? 3 : 1.4,
  })

  const bladeGeo = new ExtrudeGeometry(bladeOutline(look.shape, blade, T), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 2, curveSegments: 18 })
  bladeGeo.translate(0, 0, -0.009)
  const bladeMesh = new Mesh(bladeGeo, bladeMaterial)
  bladeMesh.castShadow = true
  root.add(bladeMesh)

  // The honed edge: a bright band along the straight part of the edge (both faces).
  const band = T * 0.2
  const lo = -T / 2
  const run = blade * (look.shape === 'cleaver' || look.shape === 'nakiri' ? 0.95 : look.shape === 'butcher' ? 0.5 : 0.62)
  const edgeShape = new Shape()
  edgeShape.moveTo(0.03, lo - 0.002)
  edgeShape.lineTo(run, lo - 0.002)
  edgeShape.lineTo(run, lo + band)
  edgeShape.lineTo(0.03, lo + band)
  const edgeGeo = new ExtrudeGeometry(edgeShape, { depth: 0.03, bevelEnabled: false })
  edgeGeo.translate(0, 0, -0.015)
  const edge = new Mesh(edgeGeo, new MeshPhysicalMaterial({ color: look.trail, emissive: look.trail, emissiveIntensity: 0.45, roughness: 0.2, clearcoat: 1 }))
  root.add(edge)

  // Santoku dimples: a row of hollows that keeps food from sticking.
  if (look.shape === 'santoku') {
    const dimple = new MeshStandardMaterial({ color: new Color(steel ? '#9aa1ad' : look.blade).multiplyScalar(0.8), metalness: 0.6, roughness: 0.3 })
    for (let i = 0; i < 6; i++) {
      for (const z of [-0.0185, 0.0185]) {
        const d = new Mesh(new CylinderGeometry(0.014, 0.014, 0.004, 14), dimple)
        d.rotation.x = Math.PI / 2
        d.scale.set(1, 1, 1.6)
        d.position.set(0.12 + i * blade * 0.1, lo + T * 0.36, z)
        root.add(d)
      }
    }
  }

  // Bolster: a short collar between blade and handle.
  const collar = new MeshStandardMaterial({ color: look.finish === 'gold' ? '#ffd34d' : '#cfd4dc', metalness: 1, roughness: 0.22 })
  const bolster = new Mesh(new CylinderGeometry(T * 0.3, T * 0.34, 0.05, 18), collar)
  bolster.rotation.z = Math.PI / 2
  bolster.scale.set(1, 1, 0.5)
  bolster.position.set(-0.02, T * 0.12, 0)
  root.add(bolster)

  // Handle: a rounded, slightly swelling grip with rivets.
  const hh = Math.max(0.085, T * 0.55)
  const yc = T * 0.12
  const x0 = -handle
  const x1 = -0.045
  const h = new Shape()
  h.moveTo(x1, yc - hh * 0.42)
  h.quadraticCurveTo((x0 + x1) / 2, yc - hh * 0.58, x0 + hh * 0.35, yc - hh * 0.5)
  h.quadraticCurveTo(x0, yc - hh * 0.45, x0, yc)
  h.quadraticCurveTo(x0, yc + hh * 0.5, x0 + hh * 0.35, yc + hh * 0.5)
  h.quadraticCurveTo((x0 + x1) / 2, yc + hh * 0.55, x1, yc + hh * 0.42)
  h.lineTo(x1, yc - hh * 0.42)
  const handleGeo = new ExtrudeGeometry(h, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.013, bevelSegments: 4, curveSegments: 14 })
  handleGeo.translate(0, 0, -0.025)
  const handleMesh = new Mesh(handleGeo, new MeshPhysicalMaterial({ color: look.handle, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }))
  handleMesh.castShadow = true
  root.add(handleMesh)
  const rivet = new MeshStandardMaterial({ color: '#e8c27a', metalness: 1, roughness: 0.25 })
  for (const f of [0.22, 0.5, 0.78]) {
    for (const z of [-0.04, 0.04]) {
      const r = new Mesh(new CylinderGeometry(0.011, 0.011, 0.008, 12), rivet)
      r.rotation.x = Math.PI / 2
      r.position.set(x0 + (x1 - x0) * f, yc, z)
      root.add(r)
    }
  }
  return root
}

/** The knife for a shop entry, in the flight frame above. */
export function knifeObject(look: KnifeLook): Group {
  return buildKnife(look)
}
