// Loads the packed models (public/models) once and hands out fitted clones.
import { AnimationClip, Box3, Group, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace, Vector3, type Material } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import chefUrl from '../../models/chef.glb?inline'
import foodUrl from '../../models/food.glb?inline'

export interface Assets {
  /** A fresh copy of a Kenney model, its base on y = 0 and centred in x and z. */
  model(name: string): Group
  /** Fitted to a box of width w (along x) and height h; long items are turned to lie along x. */
  fitted(name: string, w: number, h: number): Group
  chef(): { root: Group; clips: AnimationClip[] }
  /** The shared Kenney colour-map material (cloned when an item needs its own tint). */
  foodMaterial: MeshStandardMaterial
}

// Plain glTF (quantized, no meshopt): no WebAssembly decoder, so it also runs where wasm is not allowed.
const loader = new GLTFLoader()

/** The models ship inside the script as base64 data URLs (one file to serve, works in sandboxed frames). */
function bytes(dataUrl: string): ArrayBuffer {
  const text = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out.buffer
}

export async function loadAssets(): Promise<Assets> {
  const [food, chef] = await Promise.all([loader.parseAsync(bytes(foodUrl), ''), loader.parseAsync(bytes(chefUrl), '')])
  const sources = new Map<string, Object3D>()
  let foodMaterial: MeshStandardMaterial | null = null
  for (const child of food.scene.children) {
    sources.set(child.name.replace(/^m_/, ''), child)
    child.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as MeshStandardMaterial
      if (material.map) material.map.colorSpace = SRGBColorSpace
      // Glossy, fresh-looking food: the studio environment puts a soft highlight on every piece.
      material.roughness = 0.4
      material.metalness = 0
      material.envMapIntensity = 1.1
      foodMaterial ??= material
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
  }
  chef.scene.traverse((o) => {
    const mesh = o as Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.frustumCulled = false
    }
  })

  const model = (name: string): Group => {
    const source = sources.get(name)
    if (!source) throw new Error(`model ${name} missing from food.glb`)
    const copy = source.clone(true)
    const holder = new Group()
    holder.add(copy)
    copy.position.set(0, 0, 0)
    const box = new Box3().setFromObject(holder)
    const centre = box.getCenter(new Vector3())
    copy.position.set(-centre.x, -box.min.y, -centre.z)
    holder.name = name
    return holder
  }

  return {
    model,
    fitted(name, w, h) {
      const inner = model(name)
      const size = new Box3().setFromObject(inner).getSize(new Vector3())
      const lying = size.z > size.x * 1.3
      if (lying) inner.rotation.y = Math.PI / 2
      const along = lying ? size.z : size.x
      const scale = Math.min(w / along, h / size.y)
      inner.scale.setScalar(scale)
      const holder = new Group()
      holder.add(inner)
      return holder
    },
    chef() {
      return { root: cloneSkinned(chef.scene) as Group, clips: chef.animations }
    },
    foodMaterial: foodMaterial!,
  }
}

/** Clones every material under the object (so it can be tinted on its own) and returns them. */
export function ownMaterials(object: Object3D): MeshStandardMaterial[] {
  const out: MeshStandardMaterial[] = []
  const seen = new Map<Material, MeshStandardMaterial>()
  object.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    const source = mesh.material as MeshStandardMaterial
    let own = seen.get(source)
    if (!own) {
      own = source.clone()
      seen.set(source, own)
      out.push(own)
    }
    mesh.material = own
  })
  return out
}
