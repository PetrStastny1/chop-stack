// Small pictures of the food and dishes for the ticket and the menus, rendered once from the same 3D models,
// so the HUD and the counter always match.
import { Box3, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Group } from 'three'
import { ownMaterials, type Assets } from './assets.ts'

export interface ThumbRequest {
  /** Key in the returned map. */
  key: string
  model: string
  /** Multiplies the model's colours (the knife shop's coloured knives). */
  tint?: string
  size?: number
}

/** Renders every picture with one WebGL context, then drops it. */
export function renderThumbs(assets: Assets, requests: readonly ThumbRequest[]): Map<string, string> {
  const size = Math.max(...requests.map((r) => r.size ?? 112))
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(size, size, false)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  scene.add(new HemisphereLight('#ffffff', '#9a7a5a', 2.4))
  const sun = new DirectionalLight('#ffffff', 2.2)
  sun.position.set(2, 5, 4)
  scene.add(sun)
  const camera = new PerspectiveCamera(28, 1, 0.01, 50)
  const out = new Map<string, string>()
  for (const request of requests) {
    let model: Group
    try {
      model = assets.model(request.model)
    } catch {
      continue
    }
    if (request.tint) for (const m of ownMaterials(model)) m.color.set(request.tint)
    scene.add(model)
    const box = new Box3().setFromObject(model)
    const centre = box.getCenter(new Vector3())
    const radius = box.getSize(new Vector3()).length() / 2
    const dist = radius / Math.sin((camera.fov * Math.PI) / 360)
    camera.position.set(centre.x + dist * 0.35, centre.y + dist * 0.5, centre.z + dist * 0.8)
    camera.lookAt(centre)
    renderer.render(scene, camera)
    out.set(request.key, canvas.toDataURL('image/png'))
    scene.remove(model)
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}
