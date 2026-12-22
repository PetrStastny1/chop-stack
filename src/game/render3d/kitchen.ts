// The 3D kitchen: a long chopping board on a counter, tiled wall with shelves, the knife, the food, the chef
// who follows along behind the counter, and the pot on the stove at the end. Reads the run, never changes it.
import {
  AnimationAction,
  AnimationMixer,
  BoxGeometry,
  CylinderGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Matrix4,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { INGREDIENTS, SLABS } from '../../content/food.ts'
import { createRng } from '../logic/rng.ts'
import { BOARD_WIDTH, KNIFE } from '../logic/config.ts'
import type { Knife, Level, Placed, RunEvent, RunState } from '../logic/run.ts'
import type { KnifeLook } from '../logic/progress.ts'
import type { Assets } from './assets.ts'
import { Effects } from './effects.ts'
import { knifeObject } from './knifeModel.ts'
import { slabMesh } from './slabs.ts'
import { THEMES, type Theme } from './themes.ts'

const BOARD_FRONT = 0.62
const BOARD_BACK = -0.62
const CHEF_Z = -1.62
/** The chef stands on the kitchen floor behind the counter: only his upper body shows over it. */
const CHEF_FLOOR = -1.0
/** From the head bone (base of the skull) up to where the chef's hat sits. */
const HAT_LIFT = 0.22
/** Camera placement relative to the knife: metres behind it, up, in front of the counter, the look-at point ahead
 * of it and its height, and the field of view. */
export interface ChaseView {
  back: number
  height: number
  front: number
  lead: number
  lookY: number
  fov: number
}
const CHASE_PORTRAIT: ChaseView = { back: 0.9, height: 2.1, front: 2.2, lead: 0.6, lookY: 0.6, fov: 56 }
const CHASE_WIDE: ChaseView = { back: 1.7, height: 2.1, front: 2.7, lead: 2.3, lookY: 0.55, fov: 44 }

/** Where the row of boards ends (the backstop). */
const finishEnd = (level: Level) => level.finishX + level.boards.length * BOARD_WIDTH
const WALL_Z = -2.4

interface ItemView {
  root: Group
  kind: Placed['kind']
  /** Colour of the flesh: the cut face and the juice. */
  inside: string
  bob: number
}

/** Board colours from ×1 to ×10: plain wood warming to gold. */
const BOARD_COLOURS = ['#e2b07a', '#e9a35a', '#f08f3c', '#f2702e', '#ffc531']

interface Piece {
  root: Group
  vel: Vector3
  spin: Vector3
  life: number
  plane: Plane
  /** The cut plane in the half's own frame, carried along as it flies. */
  local: Plane
}


function woodTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!
  const rnd = createRng(7)
  g.fillStyle = '#d9a46a'
  g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 128
    g.strokeStyle = `rgba(${120 + rnd() * 40}, ${70 + rnd() * 30}, 30, ${0.08 + rnd() * 0.12})`
    g.lineWidth = 1 + rnd() * 2.5
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 2.5)
    g.stroke()
  }
  for (let x = 0; x < 512; x += 128) {
    g.fillStyle = 'rgba(90, 50, 20, 0.18)'
    g.fillRect(x, 0, 2, 128)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** A board's number painted on its top: ×1 … ×10. */
function boardLabel(text: string, colour: string): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = colour
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = 'rgba(255,255,255,0.18)'
  for (let y = 8; y < 256; y += 22) g.fillRect(0, y, 256, 3)
  // The board's top is seen from the chase camera with the counter running away to the right: turn the number a
  // quarter so it reads upright.
  g.translate(128, 128)
  g.rotate(Math.PI / 2)
  g.translate(-128, -128)
  g.font = '900 120px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 14
  g.strokeStyle = 'rgba(59, 42, 32, 0.85)'
  g.strokeText(text, 128, 134)
  g.fillStyle = '#ffffff'
  g.fillText(text, 128, 134)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** The cut face: back faces of a clipped half are drawn flat in the flesh colour, so the half looks solid. */
function capMaterial(base: MeshStandardMaterial, inside: string, plane: Plane): MeshStandardMaterial {
  const m = base.clone()
  m.side = DoubleSide
  m.clippingPlanes = [plane]
  const colour = new Color(inside)
  m.onBeforeCompile = (shader) => {
    shader.uniforms.insideColour = { value: colour }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 insideColour;\nvoid main() {')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(insideColour, 1.0);')
  }
  m.customProgramCacheKey = () => `cap-${inside}`
  return m
}

export class Kitchen {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(38, 1, 0.1, 80)
  private readonly sun = new DirectionalLight('#ffeed4', 3.4)
  /** Back light from above the wall: bright rims on food and the knife, so they stand off the counter. */
  private readonly rim = new DirectionalLight('#fff7ee', 1.6)
  private readonly level = new Group()
  private readonly knife = new Group()
  private readonly fx: Effects
  private readonly hemi = new HemisphereLight('#fff6e6', '#8a6040', 0.4)
  private steamTime = 0
  private items: ItemView[] = []
  private pieces: Piece[] = []
  private chef: { root: Group; mixer: AnimationMixer; actions: Record<string, AnimationAction>; current: string; x: number; hat: Group; head: Object3D | null } | null = null
  private fallTime = 0
  private camY = 0
  private camX = 0
  private shake = 0
  private time = 0
  private width = 1
  private height = 1
  private flash = 0
  private readonly wood = woodTexture()
  shakeScale = 1

  private readonly renderer: WebGLRenderer
  private readonly assets: Assets

  constructor(renderer: WebGLRenderer, assets: Assets) {
    this.renderer = renderer
    this.assets = assets
    renderer.localClippingEnabled = true
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    // Neutral tone mapping keeps the food's colours saturated (ACES greyed them); a soft studio environment gives
    // steel, glaze and glossy food their reflections.
    renderer.toneMapping = NeutralToneMapping
    this.scene.background = new Color('#f4e6d0')
    const pmrem = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.32
    room.dispose()
    pmrem.dispose()
    this.scene.add(this.hemi)
    this.rim.position.set(2, 6, -5)
    this.scene.add(this.rim, this.rim.target)
    this.sun.position.set(-3, 7, 6)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.radius = 3
    const sc = this.sun.shadow.camera
    sc.left = -6
    sc.right = 6
    sc.top = 5
    sc.bottom = -3
    sc.near = 1
    sc.far = 20
    this.sun.shadow.bias = -0.0008
    this.scene.add(this.sun, this.sun.target, this.level)

    this.scene.add(this.knife)
    this.fx = new Effects(this.scene)
  }

  /** The knife in the player's hand: a chef's knife standing in the x-y plane, blade towards +x from the pivot. */
  setKnife(look: KnifeLook): void {
    this.knife.clear()
    this.knife.add(knifeObject(look))
    this.fx.swooshColour.set(look.trail)
  }

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  /** Builds the counter, the decor and the food for an order. */
  setup(state: RunState): void {
    for (const p of this.pieces) this.scene.remove(p.root)
    this.pieces = []
    this.fx.clear()
    this.level.clear()
    this.fallTime = 0
    const level = state.level
    const endX = finishEnd(level)
    const end = endX + 6
    const start = -6
    const rnd = createRng(level.n * 31 + 5)

    // Each kitchen has its own wall, cabinets, shelf props and one signature piece (themes.ts).
    const theme = THEMES[level.kitchen]
    this.scene.background = new Color(theme.background)
    this.hemi.color.set(theme.light[0])
    this.hemi.groundColor.set(theme.light[1])
    this.hemi.intensity = theme.light[2]
    const wallMap = theme.wall()
    wallMap.repeat.set((end - start) / theme.wallRepeat[0], 10 / theme.wallRepeat[1])
    const wall = new Mesh(new PlaneGeometry(end - start, 10), new MeshStandardMaterial({ map: wallMap, roughness: 0.9 }))
    wall.position.set((start + end) / 2, 2.9, WALL_Z)
    wall.receiveShadow = true
    this.level.add(wall)
    const shelfMaterial = new MeshStandardMaterial({ color: theme.shelf, roughness: 0.8 })
    const shelf = new Mesh(new BoxGeometry(end - start, 0.08, 0.5), shelfMaterial)
    shelf.position.set((start + end) / 2, 2.35, WALL_Z + 0.25)
    shelf.castShadow = shelf.receiveShadow = true
    this.level.add(shelf)
    for (let x = start + 1; x < end - 1; x += 1.1 + rnd() * 1.4) {
      const name = theme.shelfProps[Math.floor(rnd() * theme.shelfProps.length)]
      const prop = this.assets.fitted(name, 0.6, 0.7)
      prop.position.set(x, 2.39, WALL_Z + 0.25)
      prop.rotation.y = (rnd() - 0.5) * 0.6
      this.level.add(prop)
    }
    this.signature(theme, start, end, rnd)
    // The room closes: a side wall at the end of the counter and a floor in front, so a wide or angled view never
    // looks past the kitchen into empty space.
    const sideMap = theme.wall()
    sideMap.repeat.set(8 / theme.wallRepeat[0], 10 / theme.wallRepeat[1])
    const side = new Mesh(new PlaneGeometry(8, 10), new MeshStandardMaterial({ map: sideMap, roughness: 0.9 }))
    side.rotation.y = -Math.PI / 2
    side.position.set(end, 2.9, WALL_Z + 4)
    side.receiveShadow = true
    const floorMaterial = new MeshStandardMaterial({ color: new Color(theme.cabinet).lerp(new Color('#d9c7ad'), 0.7), roughness: 0.85 })
    const floor = new Mesh(new PlaneGeometry(end - start + 20, 14), floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.set((start + end) / 2, -2.42, 7)
    floor.receiveShadow = true
    this.level.add(side, floor)
    // Back counter under the wall (depth) and the main counter.
    const stone = new MeshStandardMaterial({ color: theme.worktop, roughness: 0.55 })
    const cabinet = new MeshStandardMaterial({ color: theme.cabinet, roughness: 0.7 })
    const top = new Mesh(new BoxGeometry(end - start, 0.12, 2.2), stone)
    top.position.set((start + end) / 2, -0.12, -0.35)
    top.receiveShadow = true
    this.level.add(top)
    // The counter front: a thick worktop edge, then cabinet doors with raised panels and handles.
    const carcass = new Mesh(new BoxGeometry(end - start, 9, 0.1), new MeshStandardMaterial({ color: new Color(theme.cabinet).multiplyScalar(0.62), roughness: 0.8 }))
    carcass.position.set((start + end) / 2, -4.7, 0.74)
    this.level.add(carcass)
    const edge = new Mesh(new BoxGeometry(end - start, 0.14, 0.12), stone)
    edge.position.set((start + end) / 2, -0.12, 0.8)
    edge.castShadow = true
    this.level.add(edge)
    const handleMaterial = new MeshStandardMaterial({ color: theme.handle, metalness: 0.6, roughness: 0.3 })
    const panel = new MeshStandardMaterial({ color: new Color(theme.cabinet).multiplyScalar(1.12), roughness: 0.65 })
    for (let x = start; x < end; x += 1.2) {
      // Top drawer and a tall door below it, each with a raised panel.
      for (const [y, h] of [[-0.42, 0.42], [-1.55, 1.7]] as const) {
        const door = new Mesh(new BoxGeometry(1.14, h, 0.06), cabinet)
        door.position.set(x + 0.6, y, 0.8)
        const inner = new Mesh(new BoxGeometry(0.96, h - 0.16, 0.03), panel)
        inner.position.set(x + 0.6, y, 0.84)
        door.receiveShadow = inner.receiveShadow = true
        this.level.add(door, inner)
      }
      const handle = new Mesh(new BoxGeometry(0.32, 0.04, 0.05), handleMaterial)
      handle.position.set(x + 0.6, -0.42, 0.87)
      const knob = new Mesh(new SphereGeometry(0.035, 10, 8), handleMaterial)
      knob.position.set(x + 1.02, -1.1, 0.87)
      this.level.add(handle, knob)
    }
    // Life on the back counter: boards, bowls and jars between the wall and the line.
    const backProps = ['cutting-board-round', 'bowl', 'plate-dinner', 'pot-stew', 'mortar-pestle', 'carton', 'pepper-mill', ...theme.shelfProps.slice(0, 3)]
    for (let x = start + 0.6; x < end - 1; x += 1.2 + rnd() * 1.6) {
      if (x > level.finishX - 0.6 && x < endX + 0.6) continue
      const prop = this.assets.fitted(backProps[Math.floor(rnd() * backProps.length)], 0.55, 0.45)
      prop.position.set(x, -0.06, -1.05 - rnd() * 0.2)
      prop.rotation.y = (rnd() - 0.5) * 1.2
      this.level.add(prop)
    }
    // The long chopping board the knife runs along (its top is y = 0), broken where the sink opens.
    const boardMaterial = new MeshStandardMaterial({ map: this.wood, roughness: 0.6 })
    const cuts = [...level.gaps].sort((a, b) => a.x0 - b.x0)
    let from = -2.2
    const pieces: [number, number][] = []
    for (const g of cuts) {
      pieces.push([from, g.x0])
      from = g.x1
    }
    pieces.push([from, level.finishX])
    for (const [a, b] of pieces) {
      if (b - a < 0.05) continue
      const map = this.wood.clone()
      map.repeat.set((b - a) / 2.2, 1)
      map.needsUpdate = true
      const board = new Mesh(new BoxGeometry(b - a, 0.07, BOARD_FRONT - BOARD_BACK), boardMaterial.clone())
      ;(board.material as MeshStandardMaterial).map = map
      board.position.set((a + b) / 2, -0.035, 0)
      board.receiveShadow = board.castShadow = true
      this.level.add(board)
    }
    // The sink: a steel basin with water where the board breaks.
    const steel = new MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.25 })
    // Deep blue water with a bright sheen, and a dark drain hole: it has to read as "don't land here" at a glance.
    const water = new MeshStandardMaterial({ color: '#1f6fa8', emissive: '#0c3a5e', emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.2, envMapIntensity: 2 })
    const drain = new MeshStandardMaterial({ color: '#1a1d22', roughness: 0.5 })
    for (const g of cuts) {
      const w = g.x1 - g.x0
      const basin = new Group()
      const floor = new Mesh(new BoxGeometry(w, 0.04, 1.1), steel)
      floor.position.y = -0.62
      const water0 = new Mesh(new BoxGeometry(w - 0.04, 0.02, 1.06), water)
      water0.position.y = -0.05
      const hole = new Mesh(new CylinderGeometry(0.09, 0.09, 0.01, 20), drain)
      hole.position.y = -0.035
      basin.add(floor, water0, hole)
      for (const side of [-1, 1]) {
        const wallX = new Mesh(new BoxGeometry(0.04, 0.62, 1.1), steel)
        wallX.position.set((side * w) / 2, -0.31, 0)
        const wallZ = new Mesh(new BoxGeometry(w, 0.62, 0.04), steel)
        wallZ.position.set(0, -0.31, side * 0.55)
        basin.add(wallX, wallZ)
      }
      basin.position.set((g.x0 + g.x1) / 2, 0, 0)
      basin.traverse((o) => ((o as Mesh).receiveShadow = true))
      this.level.add(basin)
    }
    // The finish: a stripe, then the row of multiplier boards, ×1 to ×10.
    const stripe = new Mesh(new BoxGeometry(0.06, 0.075, BOARD_FRONT - BOARD_BACK), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }))
    stripe.position.set(level.finishX - 0.03, -0.03, 0)
    this.level.add(stripe)
    level.boards.forEach((mult, i) => {
      const colour = BOARD_COLOURS[Math.min(BOARD_COLOURS.length - 1, i)]
      const top = new MeshStandardMaterial({ map: boardLabel(`×${mult}`, colour), roughness: 0.45, metalness: i === level.boards.length - 1 ? 0.35 : 0 })
      const side = new MeshStandardMaterial({ color: new Color(colour).multiplyScalar(0.78), roughness: 0.6 })
      const board = new Mesh(new BoxGeometry(BOARD_WIDTH - 0.02, 0.09, BOARD_FRONT - BOARD_BACK), [side, side, top, side, side, side])
      board.position.set(level.finishX + (i + 0.5) * BOARD_WIDTH, -0.045, 0)
      board.castShadow = board.receiveShadow = true
      this.level.add(board)
    })
    const backstop = new Mesh(new BoxGeometry(0.12, 0.6, BOARD_FRONT - BOARD_BACK), new MeshStandardMaterial({ color: '#8a5a32', roughness: 0.7 }))
    backstop.position.set(endX + 0.06, 0.25, 0)
    backstop.castShadow = true
    this.level.add(backstop)

    // Food, stacks of slabs and pans.
    this.items = level.items.map((placed) => {
      const root = new Group()
      let inside = '#ffffff'
      if (placed.kind === 'slab') {
        root.add(slabMesh(placed.slab!, placed.w, placed.h))
        inside = SLABS[placed.slab!].inside
      } else {
        const model = placed.kind === 'pan' ? this.assets.fitted('frying-pan', placed.w, placed.h) : this.assets.fitted(INGREDIENTS[placed.ingredient!].model, placed.w, placed.h)
        model.rotation.y = placed.kind === 'pan' ? 0 : (rnd() - 0.5) * 0.5
        if (placed.kind === 'pan') {
          model.traverse((o) => {
            const mesh = o as Mesh
            if (mesh.isMesh) mesh.material = steel
          })
        } else inside = INGREDIENTS[placed.ingredient!].inside
        root.add(model)
      }
      root.position.set(placed.x, placed.y0, placed.kind === 'slab' ? 0.02 : 0)
      // Stacks lean a hair this way and that, like a pile stacked by hand.
      if (placed.kind === 'slab') root.rotation.y = (rnd() - 0.5) * 0.12
      this.level.add(root)
      return { root, kind: placed.kind, inside, bob: rnd() * 6 }
    })

    // The chef behind the counter.
    if (!this.chef) {
      const { root, clips } = this.assets.chef()
      root.scale.setScalar(2.05 / 484)
      const mixer = new AnimationMixer(root)
      const actions: Record<string, AnimationAction> = {}
      for (const clip of clips) actions[clip.name] = mixer.clipAction(clip)
      // Chef's whites: white jacket, dark trousers, a tall hat.
      root.traverse((o) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[]
        const recoloured = list.map((m) => {
          const c = m.clone()
          const name = m.name.toLowerCase()
          if (name.startsWith('shirt')) c.color.set(name === 'shirt' ? '#fbfaf6' : '#e9e6de')
          else if (name === 'pants') c.color.set('#2d3036')
          else if (name === 'skin') c.color.set('#e8b48a')
          else if (name.startsWith('hair')) c.color.set('#5a3a22')
          else if (name === 'shoes') c.color.set('#1c1c1c')
          c.roughness = 0.8
          c.metalness = 0
          return c as Material
        })
        mesh.material = Array.isArray(mesh.material) ? recoloured : recoloured[0]
      })
      const head = root.getObjectByName('Head') ?? root.getObjectByName('mixamorigHead')
      const hat = new Group()
      const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 })
      // A chef's toque: a round band and a pleated, puffy crown.
      const band = new Mesh(new CylinderGeometry(0.135, 0.13, 0.1, 20).translate(0, 0.05, 0), white)
      const crown = new Mesh(new CylinderGeometry(0.16, 0.14, 0.14, 20).translate(0, 0.17, 0), white)
      hat.add(band, crown)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2
        const pleat = new Mesh(new SphereGeometry(0.085, 10, 8), white)
        pleat.position.set(Math.cos(a) * 0.1, 0.25, Math.sin(a) * 0.1)
        hat.add(pleat)
      }
      const top = new Mesh(new SphereGeometry(0.12, 12, 10).scale(1, 0.75, 1), white)
      top.position.y = 0.28
      hat.add(top)
      hat.traverse((o) => ((o as Mesh).castShadow = true))
      // The hat lives in the scene and follows the head bone each frame (the bone's own scale is the FBX's).
      this.scene.add(root, hat)
      this.chef = { root, mixer, actions, current: '', x: 0, hat, head: head ?? null }
    }
    this.chef.x = 1.8
    this.chef.root.position.set(1.8, CHEF_FLOOR, CHEF_Z)
    this.chef.root.rotation.y = 0
    this.play('idle')
    this.camX = 1.4
  }

  /** The kitchen's own piece of decor along the wall. */
  private signature(theme: Theme, start: number, end: number, rnd: () => number): void {
    const kind = theme.signature
    const glow = (colour: string, intensity = 1.6) => new MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: intensity, roughness: 0.6 })
    if (kind === 'oven') {
      // Wood-fired ovens: a brick dome with a glowing mouth.
      for (let x = start + 4; x < end - 2; x += 9) {
        const dome = new Mesh(new SphereGeometry(1.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: '#a2523a', roughness: 0.9 }))
        dome.scale.set(1, 0.8, 0.55)
        dome.position.set(x, 0, WALL_Z + 0.4)
        const mouth = new Mesh(new CircleGeometry(0.42, 18, 0, Math.PI), glow('#ff8a2a', 2.2))
        mouth.position.set(x, 0.02, WALL_Z + 0.4 + 0.62)
        this.level.add(dome, mouth)
      }
    } else if (kind === 'lanterns') {
      // Red paper lanterns hanging in a row.
      for (let x = start + 1.5; x < end - 1; x += 2.6) {
        const lantern = new Mesh(new SphereGeometry(0.26, 16, 12), glow('#e23b30', 0.9))
        lantern.scale.set(1, 1.25, 1)
        lantern.position.set(x, 1.55, WALL_Z + 0.55)
        const cap = new Mesh(new BoxGeometry(0.22, 0.06, 0.22), new MeshStandardMaterial({ color: '#2a1c14' }))
        cap.position.set(x, 1.9, WALL_Z + 0.55)
        const cord = new Mesh(new BoxGeometry(0.015, 0.4, 0.015), new MeshStandardMaterial({ color: '#2a1c14' }))
        cord.position.set(x, 2.12, WALL_Z + 0.55)
        this.level.add(lantern, cap, cord)
      }
    } else if (kind === 'grill') {
      // A long charcoal grill on the back counter: bars over glowing embers.
      const embers = new Mesh(new BoxGeometry(end - start, 0.05, 0.5), glow('#ff6a20', 1.4))
      embers.position.set((start + end) / 2, 0.0, -1.35)
      this.level.add(embers)
      const bar = new MeshStandardMaterial({ color: '#2a2a2e', metalness: 0.6, roughness: 0.4 })
      for (let x = start; x < end; x += 0.22) {
        const b = new Mesh(new BoxGeometry(0.04, 0.04, 0.56), bar)
        b.position.set(x, 0.06, -1.35)
        this.level.add(b)
      }
    } else if (kind === 'bunting') {
      // Paper flags in a zigzag across the tiles.
      const colours = theme.flags ?? ['#ff8fb0', '#ffd34d', '#7fd8b0', '#8fc4ff']
      let i = 0
      for (let x = start; x < end; x += 0.42) {
        const flag = new Mesh(new CircleGeometry(0.2, 3), new MeshStandardMaterial({ color: colours[i++ % colours.length], side: DoubleSide }))
        flag.rotation.z = -Math.PI / 2
        flag.position.set(x, 1.95 - Math.abs(Math.sin(x * 0.6)) * 0.3, WALL_Z + 0.05)
        this.level.add(flag)
      }
    } else if (kind === 'picado') {
      // Papel picado: rows of bright paper flags.
      const colours = theme.flags ?? ['#ff6a3d']
      let i = 0
      for (let x = start; x < end; x += 0.5) {
        const flag = new Mesh(new PlaneGeometry(0.4, 0.5), new MeshStandardMaterial({ color: colours[i++ % colours.length], side: DoubleSide }))
        flag.position.set(x, 1.85 - Math.abs(Math.sin(x * 0.45)) * 0.2, WALL_Z + 0.06)
        this.level.add(flag)
      }
    } else if (kind === 'neon') {
      // A pink and blue neon stripe along the wall.
      for (const [y, colour] of [[1.75, '#ff4fa3'], [1.6, '#4fd8ff']] as const) {
        const tube = new Mesh(new BoxGeometry(end - start, 0.05, 0.05), glow(colour, 2.4))
        tube.position.set((start + end) / 2, y, WALL_Z + 0.06)
        this.level.add(tube)
      }
    } else if (kind === 'plants') {
      // Pots of basil and herbs on the wall shelf ends and hanging garlic-coloured globes.
      for (let x = start + 1; x < end - 1; x += 2.2) {
        const pot = new Mesh(new CylinderGeometry(0.16, 0.12, 0.22, 14), new MeshStandardMaterial({ color: '#b8643a', roughness: 0.9 }))
        pot.position.set(x, 1.5, WALL_Z + 0.3)
        const leaves = new Mesh(new SphereGeometry(0.22, 10, 8), new MeshStandardMaterial({ color: '#3f8f3a', roughness: 0.9 }))
        leaves.scale.set(1, 0.8, 1)
        leaves.position.set(x, 1.72, WALL_Z + 0.3)
        const ledge = new Mesh(new BoxGeometry(0.5, 0.04, 0.32), new MeshStandardMaterial({ color: '#5a3820' }))
        ledge.position.set(x, 1.37, WALL_Z + 0.2)
        this.level.add(pot, leaves, ledge)
      }
    } else if (kind === 'beams') {
      // Heavy timber beams and a warm lamp glow.
      const timber = new MeshStandardMaterial({ color: '#4a2a18', roughness: 0.9 })
      const beam = new Mesh(new BoxGeometry(end - start, 0.22, 0.3), timber)
      beam.position.set((start + end) / 2, 1.8, WALL_Z + 0.15)
      this.level.add(beam)
      for (let x = start + 2; x < end - 1; x += 4) {
        const post = new Mesh(new BoxGeometry(0.22, 3.4, 0.25), timber)
        post.position.set(x, 1.0, WALL_Z + 0.15)
        const lamp = new Mesh(new SphereGeometry(0.12, 12, 8), glow('#ffcf7a', 2.2))
        lamp.position.set(x + 2, 1.55, WALL_Z + 0.35)
        this.level.add(post, lamp)
      }
    } else if (kind === 'copper') {
      // Copper pots and pans hanging from the rail between the tools.
      const copper = new MeshStandardMaterial({ color: '#c8743a', metalness: 0.7, roughness: 0.35 })
      for (let x = start + 1.6; x < end - 1; x += 2.4 + rnd() * 1.2) {
        const pot = this.assets.fitted(rnd() < 0.5 ? 'pot' : 'frying-pan', 0.55, 0.4)
        pot.traverse((o) => {
          const mesh = o as Mesh
          if (mesh.isMesh) mesh.material = copper
        })
        pot.rotation.set(Math.PI / 2.4, 0, 0)
        pot.position.set(x, 1.12, WALL_Z + 0.32)
        this.level.add(pot)
      }
    }
    void rnd
  }

  private play(name: string, once = false): void {
    const chef = this.chef
    if (!chef) return
    const action = chef.actions[name]
    if (!action) return
    if (chef.current === name && !once) return
    const previous = chef.actions[chef.current]
    action.reset()
    action.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity)
    action.clampWhenFinished = once
    action.play()
    if (previous && previous !== action) action.crossFadeFrom(previous, 0.18, false)
    chef.current = name
  }

  /** Visual reaction to the step's events. Returns screen positions for HUD pop-ups. */
  react(state: RunState, events: RunEvent[]): { x: number; y: number; text: string; kind: 'perfect' | 'bad' | 'good' | 'combo' }[] {
    const pops: { x: number; y: number; text: string; kind: 'perfect' | 'bad' | 'good' | 'combo' }[] = []
    for (const e of events) {
      if (e.type === 'cut') {
        const item = this.items[e.index]
        this.split(item, e.at.x)
        this.fx.juice(e.at.x, e.at.y, item.inside, e.perfect ? 22 : 12, e.perfect ? 1.3 : 1)
        this.fx.splat(e.at.x, item.inside)
        this.fx.slash(e.at.x, e.at.y + 0.1, state.knife.angle, '#ffffff')
        if (e.perfect) this.fx.sparkle(e.at.x, e.at.y + 0.2)
        this.shake = Math.max(this.shake, e.perfect ? 0.1 : 0.05)
        const screen = this.toScreen(e.at.x, e.at.y + 0.35, 0.3)
        pops.push({ ...screen, text: `+${e.points}`, kind: e.perfect ? 'perfect' : 'good' })
        if (e.perfect) this.flash = Math.max(this.flash, 0.6)
      } else if (e.type === 'combo') {
        const k = state.knife
        const screen = this.toScreen(k.x, k.y + 1.0, 0)
        pops.push({ ...screen, text: `combo ×${Math.min(5, e.combo)}`, kind: 'combo' })
        if (e.combo % 3 === 0) this.play('clapping', true)
      } else if (e.type === 'comboLost') {
        this.play('punch', true)
      } else if (e.type === 'stick') {
        this.fx.dust(state.knife.x + Math.cos(state.knife.angle) * KNIFE.blade)
        this.shake = Math.max(this.shake, 0.04)
      } else if (e.type === 'bounce') {
        this.shake = Math.max(this.shake, e.metal ? 0.16 : 0.05)
        if (e.metal) {
          const k = state.knife
          this.fx.sparkle(k.x + Math.cos(k.angle) * KNIFE.blade, 0.25)
          pops.push({ ...this.toScreen(k.x, k.y + 0.6, 0), text: 'clang', kind: 'bad' })
        }
      } else if (e.type === 'fell') {
        this.play('death', true)
      } else if (e.type === 'served') {
        const k = state.knife
        const x = k.x + Math.cos(k.angle) * KNIFE.blade
        this.fx.dust(x, 0.04)
        this.fx.celebrate(x, state.stars)
        this.flash = 1
        this.play(state.stars >= 2 ? 'jump' : 'idle', state.stars >= 2)
      }
    }
    return pops
  }

  private split(item: ItemView, cutX: number): void {
    const inside = item.inside
    item.root.updateMatrixWorld(true)
    const sides = [-1, 1]
    for (const side of sides) {
      const half = item.root.clone(true)
      const normal = new Vector3(side, 0, 0)
      const plane = new Plane(normal.clone(), -side * cutX)
      half.traverse((o) => {
        const mesh = o as Mesh
        if (mesh.isMesh) mesh.material = capMaterial(mesh.material as MeshStandardMaterial, inside, plane)
      })
      half.position.copy(item.root.position)
      this.scene.add(half)
      half.updateMatrixWorld(true)
      const local = plane.clone().applyMatrix4(new Matrix4().copy(half.matrixWorld).invert())
      this.pieces.push({
        root: half,
        vel: new Vector3(side * (0.9 + Math.random() * 0.6), 2.2 + Math.random(), (Math.random() - 0.3) * 1.2),
        spin: new Vector3((Math.random() - 0.5) * 3, 0, side * -(2 + Math.random() * 2)),
        life: 1.4,
        plane,
        local,
      })
    }
    item.root.visible = false
  }

  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new Vector3(x, y, z).project(this.camera)
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height }
  }

  /** Draws a frame. `knife` is the interpolated knife pose; dt is real seconds since the last frame. */
  /** Store media only: a different camera placement (see CHASE_PORTRAIT). */
  framing: ChaseView | null = null

  render(state: RunState, knife: Knife, dt: number): void {
    this.time += dt
    const portrait = this.height > this.width
    // Knife pose.
    if (state.over === 'fell') {
      // Down the sink: the knife tumbles into the water and slips away.
      this.fallTime += dt
      this.knife.position.set(knife.x, knife.y - this.fallTime * this.fallTime * 6, 0)
      this.knife.rotation.z = knife.angle - this.fallTime * 3
    } else {
      this.knife.position.set(knife.x, knife.y, 0)
      this.knife.rotation.z = knife.angle
    }
    // The swoosh follows the blade from its tip to a third of the way in.
    const c = Math.cos(knife.angle)
    const sn = Math.sin(knife.angle)
    this.fx.blade(
      new Vector3(knife.x + c * KNIFE.blade, knife.y + sn * KNIFE.blade, 0),
      new Vector3(knife.x + c * KNIFE.blade * 0.75, knife.y + sn * KNIFE.blade * 0.75, 0),
      knife.mode === 'air',
      dt,
    )
    this.fx.update(dt)
    this.steamTime -= dt
    if (this.steamTime <= 0) {
      this.steamTime = 0.5
    }

    // Food bobs a little while waiting; pieces and drops fly.
    for (const item of this.items) {
      if (item.root.visible && item.kind === 'food') item.root.position.y = Math.max(0, Math.sin(this.time * 2 + item.bob) * 0.012)
    }
    this.pieces = this.pieces.filter((p) => {
      p.life -= dt
      p.vel.y -= 9 * dt
      p.root.position.addScaledVector(p.vel, dt)
      p.root.rotation.x += p.spin.x * dt
      p.root.rotation.z += p.spin.z * dt
      if (p.root.position.y < 0 && p.vel.y < 0) {
        p.root.position.y = 0
        p.vel.multiplyScalar(0.3)
        p.vel.y = Math.abs(p.vel.y)
        p.spin.multiplyScalar(0.4)
      }
      const s = Math.min(1, p.life / 0.35)
      p.root.scale.setScalar(Math.max(0.001, s))
      // The cut plane rides with the half.
      p.root.updateMatrixWorld(true)
      p.plane.copy(p.local).applyMatrix4(p.root.matrixWorld)
      if (p.life <= 0) {
        this.scene.remove(p.root)
        return false
      }
      return true
    })
    // The chef walks behind the counter, a little ahead of the knife; at the end he stands at the pot.
    if (this.chef) {
      const chef = this.chef
      const end = finishEnd(state.level)
      const target = state.over ? Math.min(end - 0.4, knife.x + 0.8) : Math.min(end - 0.4, knife.x + 2.2)
      const dx = target - chef.x
      const moving = Math.abs(dx) > 0.25
      chef.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 2.6)
      chef.root.position.x = chef.x
      chef.root.rotation.y += ((moving ? Math.sign(dx) * 1.2 : 0) - chef.root.rotation.y) * Math.min(1, dt * 8)
      const busy = ['clapping', 'punch', 'jump', 'death'].includes(chef.current) && chef.actions[chef.current].isRunning()
      if (!busy) this.play(moving ? 'walk' : 'idle')
      chef.mixer.update(dt)
      if (chef.head) {
        chef.head.updateWorldMatrix(true, false)
        chef.head.getWorldPosition(chef.hat.position)
        chef.hat.position.y += HAT_LIFT
        chef.hat.rotation.y = chef.root.rotation.y
      }
    }

    // Camera: a three-quarter chase view from behind and in front of the knife, looking down the counter, so the
    // stacks ahead line up in perspective (Slice Master's framing) and the knife stays big in the foreground.
    const goal = Math.min(knife.x, finishEnd(state.level) - 1.2)
    this.camX += (goal - this.camX) * Math.min(1, dt * 5)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    const sx = (Math.random() - 0.5) * this.shake * this.shakeScale * 0.5
    const sy = (Math.random() - 0.5) * this.shake * this.shakeScale * 0.5
    const v = this.framing ?? (portrait ? CHASE_PORTRAIT : CHASE_WIDE)
    this.camera.fov = v.fov
    this.camera.updateProjectionMatrix()
    // Rise with the knife on a high flip, so the apex stays on screen.
    const lift = Math.max(0, knife.y - 0.9) * (portrait ? 1.05 : 0.9)
    this.camY += (lift - this.camY) * Math.min(1, dt * 4)
    this.camera.position.set(this.camX - v.back + sx, v.height + this.camY + sy, v.front)
    this.camera.lookAt(this.camX + v.lead, v.lookY + this.camY, -0.15)
    this.sun.position.set(this.camX - 3, 7, 6)
    this.sun.target.position.set(this.camX, 0, -0.5)
    this.rim.position.set(this.camX + 2, 6, -5)
    this.rim.target.position.set(this.camX, 0.3, 0)
    this.flash = Math.max(0, this.flash - dt * 4)
    this.renderer.toneMappingExposure = 0.86 + this.flash * 0.25
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.scene.traverse((o: Object3D) => {
      const mesh = o as Mesh
      if (mesh.isMesh) mesh.geometry.dispose()
    })
  }
}
