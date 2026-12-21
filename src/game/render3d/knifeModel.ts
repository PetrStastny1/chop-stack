// Hand-built kitchen knives: a polished steel blade with a coloured edge, a wooden (or tinted) handle with rivets.
// Lies in the x-y plane: the handle runs from -handle to 0, the blade from 0 to +blade, the edge faces -y.
// Kenney's knives share the food atlas, so their steel could not shine; these get their own metal and the scene's
// environment map (Petr: graphics better than Slice Master).
import { Box3, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Shape, Vector3 } from 'three'
import { KNIFE } from '../logic/config.ts'
import type { KnifeLook } from '../logic/progress.ts'
import { ownMaterials, type Assets } from './assets.ts'

export type KnifeShape = 'chef' | 'cleaver'

export interface KnifeStyle {
  shape: KnifeShape
  /** Steel tint (white is plain steel). */
  blade: string
  /** Colour of the honed edge stripe (also the swoosh). */
  edge: string
  handle: string
}

export function buildKnife(style: KnifeStyle, blade: number, handle: number): Group {
  const root = new Group()
  const steel = new MeshPhysicalMaterial({
    color: new Color('#d9dde3').lerp(new Color(style.blade), style.blade.toLowerCase() === '#ffffff' ? 0 : 0.55),
    metalness: 0.82,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    // Polished steel needs a bright reflection to read as steel, not as black glass.
    envMapIntensity: 3.2,
  })
  const tall = style.shape === 'cleaver' ? 0.24 : 0.15

  // Blade: straight spine, belly curving up into the tip (chef), or a square slab with a rounded heel (cleaver).
  const s = new Shape()
  s.moveTo(0, -tall * 0.5)
  if (style.shape === 'cleaver') {
    s.lineTo(blade * 0.97, -tall * 0.5)
    s.quadraticCurveTo(blade, -tall * 0.5, blade, -tall * 0.4)
    s.lineTo(blade, tall * 0.5)
    s.lineTo(0, tall * 0.5)
  } else {
    s.lineTo(blade * 0.62, -tall * 0.5)
    s.quadraticCurveTo(blade * 0.92, -tall * 0.42, blade, tall * 0.42)
    s.quadraticCurveTo(blade * 0.8, tall * 0.5, blade * 0.55, tall * 0.5)
    s.lineTo(0, tall * 0.5)
  }
  s.lineTo(0, -tall * 0.5)
  const bladeGeo = new ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 16 })
  bladeGeo.translate(0, 0, -0.009)
  const bladeMesh = new Mesh(bladeGeo, steel)
  bladeMesh.castShadow = true
  root.add(bladeMesh)

  // The honed edge: a thin glossy stripe along the bottom, in the knife's colour.
  const e = new Shape()
  const band = tall * 0.16
  if (style.shape === 'cleaver') {
    e.moveTo(0.02, -tall * 0.5)
    e.lineTo(blade * 0.97, -tall * 0.5)
    e.lineTo(blade * 0.97, -tall * 0.5 + band)
    e.lineTo(0.02, -tall * 0.5 + band)
  } else {
    e.moveTo(0.02, -tall * 0.5)
    e.lineTo(blade * 0.62, -tall * 0.5)
    e.quadraticCurveTo(blade * 0.92, -tall * 0.42, blade * 0.985, tall * 0.3)
    e.quadraticCurveTo(blade * 0.88, -tall * 0.36 + band, blade * 0.6, -tall * 0.5 + band)
    e.lineTo(0.02, -tall * 0.5 + band)
  }
  const edgeGeo = new ExtrudeGeometry(e, { depth: 0.032, bevelEnabled: false, curveSegments: 16 })
  edgeGeo.translate(0, 0, -0.016)
  const edge = new Mesh(edgeGeo, new MeshPhysicalMaterial({ color: style.edge, emissive: style.edge, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.2, clearcoat: 1 }))
  root.add(edge)

  // Bolster: a short steel collar between blade and handle.
  const bolster = new Mesh(new CylinderGeometry(tall * 0.32, tall * 0.36, 0.05, 16), steel)
  bolster.rotation.z = Math.PI / 2
  bolster.scale.set(1, 1, 0.45)
  bolster.position.set(-0.02, tall * 0.18, 0)
  root.add(bolster)

  // Handle: a rounded slab with three brass rivets on each side.
  const h = new Shape()
  const hh = tall * (style.shape === 'cleaver' ? 0.42 : 0.62)
  const r = hh * 0.45
  const x0 = -handle
  const x1 = -0.04
  const y0 = tall * 0.18 - hh / 2
  const y1 = tall * 0.18 + hh / 2
  h.moveTo(x0 + r, y0)
  h.lineTo(x1, y0)
  h.lineTo(x1, y1)
  h.lineTo(x0 + r, y1)
  h.quadraticCurveTo(x0, y1, x0, y1 - r)
  h.lineTo(x0, y0 + r)
  h.quadraticCurveTo(x0, y0, x0 + r, y0)
  const handleGeo = new ExtrudeGeometry(h, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 })
  handleGeo.translate(0, 0, -0.025)
  const handleMesh = new Mesh(handleGeo, new MeshStandardMaterial({ color: style.handle, roughness: 0.42, metalness: 0 }))
  handleMesh.castShadow = true
  root.add(handleMesh)
  const brass = new MeshStandardMaterial({ color: '#e8c27a', metalness: 1, roughness: 0.25 })
  for (const f of [0.2, 0.5, 0.8]) {
    for (const z of [-0.038, 0.038]) {
      const rivet = new Mesh(new CylinderGeometry(hh * 0.13, hh * 0.13, 0.008, 12), brass)
      rivet.rotation.x = Math.PI / 2
      rivet.position.set(x0 + (x1 - x0) * f, tall * 0.18, z)
      root.add(rivet)
    }
  }
  return root
}

/** The knife for a shop entry, in the flight frame above: hand-built steel for the chef's knives and cleavers,
 * Kenney's model (made a little glossy) for the novelty ones. */
export function knifeObject(look: KnifeLook, assets: Assets): Group {
  if (look.model === 'cooking-knife' || look.model === 'cooking-knife-chopping') {
    return buildKnife({ shape: look.model === 'cooking-knife' ? 'chef' : 'cleaver', blade: look.blade, edge: look.trail, handle: look.handle }, KNIFE.blade, KNIFE.handle)
  }
  const root = new Group()
  const model = assets.model(look.model)
  const size = new Box3().setFromObject(model).getSize(new Vector3())
  // Turned so the cutting edge faces down when the blade points forward (Petr: it was upside down).
  model.rotation.set(-Math.PI / 2, Math.PI, 0)
  const length = KNIFE.blade + KNIFE.handle
  model.scale.setScalar(length / size.x)
  model.position.x = (KNIFE.blade - KNIFE.handle) / 2
  for (const m of ownMaterials(model)) {
    m.color.set(look.blade)
    m.metalness = 0.55
    m.roughness = 0.28
  }
  model.traverse((o) => {
    const mesh = o as Mesh
    if (mesh.isMesh) mesh.castShadow = true
  })
  root.add(model)
  return root
}
