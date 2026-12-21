import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
const names = (new URLSearchParams(location.search).get('n') ?? '').split(',')
const cols = 8, cell = 160
const rows = Math.ceil(names.length / cols)
const canvas = document.getElementById('c') as HTMLCanvasElement
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
r.setSize(cols * cell, rows * cell); r.setScissorTest(true); r.outputColorSpace = THREE.SRGBColorSpace
const loader = new GLTFLoader()
const scene = new THREE.Scene()
scene.add(new THREE.HemisphereLight(0xffffff, 0x886644, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 4, 3); scene.add(d)
r.setClearColor(0xf3e9d8)
let i = 0
for (const n of names) {
  const g = await loader.loadAsync(`/kenney/${n}.glb`).catch(() => null)
  const x = i % cols, y = Math.floor(i / cols); i++
  if (!g) continue
  const obj = g.scene; scene.add(obj)
  const box = new THREE.Box3().setFromObject(obj); const s = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3())
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100); const R = Math.max(s.x, s.y, s.z) * 2.2
  cam.position.set(c.x + R * 0.6, c.y + R * 0.55, c.z + R); cam.lookAt(c)
  r.setViewport(x * cell, (rows - 1 - y) * cell, cell, cell); r.setScissor(x * cell, (rows - 1 - y) * cell, cell, cell)
  r.render(scene, cam); scene.remove(obj)
}
document.title = 'done'
