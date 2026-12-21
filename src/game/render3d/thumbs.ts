// Small pictures of the food and dishes for the ticket and the menus, rendered once from the same 3D models,
// so the HUD and the counter always match.
import { Box3, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Group } from 'three'
import type { Assets } from './assets.ts'

export function renderThumbs(assets: Assets, names: readonly string[], size = 128): Map<string, string> {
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
  for (const name of names) {
    let model: Group
    try {
      model = assets.model(name)
    } catch {
      continue
    }
    scene.add(model)
    const box = new Box3().setFromObject(model)
    const centre = box.getCenter(new Vector3())
    const radius = box.getSize(new Vector3()).length() / 2
    const dist = radius / Math.sin((camera.fov * Math.PI) / 360)
    camera.position.set(centre.x + dist * 0.35, centre.y + dist * 0.5, centre.z + dist * 0.8)
    camera.lookAt(centre)
    renderer.render(scene, camera)
    out.set(name, canvas.toDataURL('image/png'))
    scene.remove(model)
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}
