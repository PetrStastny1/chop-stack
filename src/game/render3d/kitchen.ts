// The 3D kitchen: a long chopping board on a counter, tiled wall with shelves, the knife, the food, the chef
// who follows along behind the counter, and the pot on the stove at the end. Reads the run, never changes it.
import {
  AnimationAction,
  AnimationMixer,
  BackSide,
  Box3,
  BoxGeometry,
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
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three'
import { DISHES, INGREDIENTS, type IngredientId } from '../../content/food.ts'
import { createRng } from '../logic/rng.ts'
import { KNIFE } from '../logic/config.ts'
import { wanted, type Knife, type RunEvent, type RunState } from '../logic/run.ts'
import type { KnifeLook } from '../logic/progress.ts'
import { ownMaterials, type Assets } from './assets.ts'
import { Effects } from './effects.ts'
import { THEMES, type Theme } from './themes.ts'

const BOARD_FRONT = 0.62
const BOARD_BACK = -0.62
const CHEF_Z = -1.62
/** The chef stands on the kitchen floor behind the counter: only his upper body shows over it. */
const CHEF_FLOOR = -1.0
/** From the head bone (base of the skull) up to where the chef's hat sits. */
const HAT_LIFT = 0.3
const WALL_Z = -2.4

interface ItemView {
  root: Group
  materials: MeshStandardMaterial[]
  outline: Group
  /** A red "don't cut" badge floating above it. */
  sign: Sprite
  ingredient?: IngredientId
  look: 'need' | 'extra' | 'foreign' | 'pan'
  bob: number
}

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

function noTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(64, 64, 60, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#e23b30'
  g.beginPath()
  g.arc(64, 64, 50, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#ffffff'
  g.lineWidth = 16
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(42, 42)
  g.lineTo(86, 86)
  g.moveTo(86, 42)
  g.lineTo(42, 86)
  g.stroke()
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
  private readonly sun = new DirectionalLight('#fff0d6', 2.9)
  private readonly level = new Group()
  private readonly knife = new Group()
  private readonly fx: Effects
  private readonly hemi = new HemisphereLight('#fff6e6', '#7a5a3a', 1.25)
  private steamTime = 0
  private items: ItemView[] = []
  private pieces: Piece[] = []
  private chef: { root: Group; mixer: AnimationMixer; actions: Record<string, AnimationAction>; current: string; x: number; hat: Group; head: Object3D | null } | null = null
  private pot = new Group()
  private dish: Group | null = null
  private dishTime = 0
  private camX = 0
  private shake = 0
  private time = 0
  private width = 1
  private height = 1
  private flash = 0
  private readonly redOutline = new MeshBasicMaterial({ color: '#e8392f', side: BackSide })
  private readonly wood = woodTexture()
  private readonly noSign = new SpriteMaterial({ map: noTexture(), depthTest: false })
  shakeScale = 1

  private readonly renderer: WebGLRenderer
  private readonly assets: Assets

  constructor(renderer: WebGLRenderer, assets: Assets) {
    this.renderer = renderer
    this.assets = assets
    renderer.localClippingEnabled = true
    renderer.shadowMap.enabled = true
    this.scene.background = new Color('#f4e6d0')
    this.scene.add(this.hemi)
    this.sun.position.set(-3, 7, 6)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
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
    const model = this.assets.model(look.model)
    const size = new Box3().setFromObject(model).getSize(new Vector3())
    // Turned so the cutting edge faces down when the blade points forward (Petr: it was upside down).
    model.rotation.set(-Math.PI / 2, Math.PI, 0)
    const length = KNIFE.blade + KNIFE.handle
    model.scale.setScalar(length / size.x)
    model.position.x = (KNIFE.blade - KNIFE.handle) / 2
    for (const m of ownMaterials(model)) m.color.set(look.blade)
    model.traverse((o) => {
      const mesh = o as Mesh
      if (mesh.isMesh) mesh.castShadow = true
    })
    this.knife.add(model)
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
    this.dish = null
    const level = state.level
    const end = level.potX + 6
    const start = -6
    const rnd = createRng(level.n * 31 + 5)

    // Each kitchen has its own wall, cabinets, shelf props and one signature piece (themes.ts).
    const theme = THEMES[level.kitchen]
    this.scene.background = new Color(theme.background)
    this.hemi.color.set(theme.light[0])
    this.hemi.groundColor.set(theme.light[1])
    this.hemi.intensity = theme.light[2]
    const wallMap = theme.wall()
    wallMap.repeat.set((end - start) / theme.wallRepeat[0], 7.2 / theme.wallRepeat[1])
    const wall = new Mesh(new PlaneGeometry(end - start, 7.2), new MeshStandardMaterial({ map: wallMap, roughness: 0.9 }))
    wall.position.set((start + end) / 2, 1.6, WALL_Z)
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
    if (theme.signature !== 'lanterns' && theme.signature !== 'bunting') {
      // A rail on the wall with this kitchen's tools hanging from it.
      const steel = new MeshStandardMaterial({ color: '#c9ccd2', metalness: 0.6, roughness: 0.35 })
      const rail = new Mesh(new BoxGeometry(end - start, 0.05, 0.05), steel)
      rail.position.set((start + end) / 2, 1.55, WALL_Z + 0.08)
      this.level.add(rail)
      for (let x = start + 0.8; x < end - 0.8; x += 0.9 + rnd() * 1.2) {
        // Kenney tools lie flat along x: stand them up against the wall, handle up.
        const tool = this.assets.fitted(theme.hanging[Math.floor(rnd() * theme.hanging.length)], 0.8, 0.3)
        tool.rotation.set(Math.PI / 2, 0, Math.PI / 2 + (rnd() - 0.5) * 0.15)
        tool.position.set(x, 1.56, WALL_Z + 0.16)
        this.level.add(tool)
      }
    }
    this.signature(theme.signature, start, end, rnd)
    // Back counter under the wall (depth) and the main counter.
    const stone = new MeshStandardMaterial({ color: theme.worktop, roughness: 0.55 })
    const cabinet = new MeshStandardMaterial({ color: theme.cabinet, roughness: 0.7 })
    const top = new Mesh(new BoxGeometry(end - start, 0.12, 2.2), stone)
    top.position.set((start + end) / 2, -0.12, -0.35)
    top.receiveShadow = true
    this.level.add(top)
    const front = new Mesh(new BoxGeometry(end - start, 9, 0.1), cabinet)
    front.position.set((start + end) / 2, -4.7, 0.78)
    this.level.add(front)
    for (let x = start; x < end; x += 1.4) {
      const handle = new Mesh(new BoxGeometry(0.36, 0.05, 0.05), new MeshStandardMaterial({ color: theme.handle, metalness: 0.5, roughness: 0.4 }))
      handle.position.set(x + 0.7, -0.4, 0.85)
      this.level.add(handle)
      const gap = new Mesh(new BoxGeometry(0.03, 1.5, 0.02), new MeshBasicMaterial({ color: new Color(theme.cabinet).multiplyScalar(0.7) }))
      gap.position.set(x, -1.0, 0.84)
      this.level.add(gap)
    }
    // The long chopping board the knife runs along: its top is y = 0.
    this.wood.repeat.set((level.potX + 1.4) / 2.2, 1)
    const board = new Mesh(new BoxGeometry(level.potX + 2.4, 0.07, BOARD_FRONT - BOARD_BACK), new MeshStandardMaterial({ map: this.wood, roughness: 0.75 }))
    board.position.set((level.potX - 2.4) / 2 + 0.2, -0.035, 0)
    board.receiveShadow = board.castShadow = true
    this.level.add(board)

    // The stove and the pot at the end.
    const stove = new Mesh(new BoxGeometry(2.0, 0.1, 1.6), new MeshStandardMaterial({ color: '#2f3237', roughness: 0.4, metalness: 0.3 }))
    stove.position.set(level.potX, -0.04, -0.1)
    stove.receiveShadow = true
    this.level.add(stove)
    this.pot = this.assets.fitted('pot-stew', 1.5, 1.0)
    this.pot.position.set(level.potX, 0.01, -0.1)
    this.level.add(this.pot)

    // Food and pans.
    this.items = level.items.map((placed) => {
      const root = placed.kind === 'pan' ? this.assets.fitted('frying-pan', placed.w, placed.h) : this.assets.fitted(INGREDIENTS[placed.ingredient!].model, placed.w, placed.h)
      root.position.set(placed.x, 0, 0)
      root.rotation.y = placed.kind === 'pan' ? 0 : (rnd() - 0.5) * 0.5
      const materials = ownMaterials(root)
      // An outline hull: the same meshes slightly larger, back faces in red (shown when it should not be cut).
      const outline = root.clone(true)
      outline.traverse((o) => {
        const mesh = o as Mesh
        if (mesh.isMesh) {
          mesh.material = this.redOutline
          mesh.castShadow = false
        }
      })
      outline.scale.setScalar(1.09)
      outline.position.set(0, -0.02, 0)
      outline.rotation.set(0, 0, 0)
      outline.visible = false
      root.add(outline)
      const sign = new Sprite(this.noSign)
      sign.scale.setScalar(0.34)
      sign.position.set(placed.x, placed.h + 0.36, 0.1)
      sign.renderOrder = 5
      sign.visible = false
      this.level.add(root, sign)
      return { root, materials, outline, sign, ingredient: placed.ingredient, look: placed.kind === 'pan' ? 'pan' : 'need', bob: rnd() * 6 } as ItemView
    })
    this.refreshLooks(state)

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
      const band = new Mesh(new BoxGeometry(0.34, 0.12, 0.34).translate(0, 0.06, 0), white)
      const puff = new Mesh(new SphereGeometry(0.24, 12, 8).scale(1, 0.9, 1).translate(0, 0.27, 0), white)
      hat.add(band, puff)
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
  private signature(kind: Theme['signature'], start: number, end: number, rnd: () => number): void {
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
      const colours = ['#ff8fb0', '#ffd34d', '#7fd8b0', '#8fc4ff']
      let i = 0
      for (let x = start; x < end; x += 0.42) {
        const flag = new Mesh(new CircleGeometry(0.2, 3), new MeshStandardMaterial({ color: colours[i++ % colours.length], side: DoubleSide }))
        flag.rotation.z = -Math.PI / 2
        flag.position.set(x, 1.95 - Math.abs(Math.sin(x * 0.6)) * 0.3, WALL_Z + 0.05)
        this.level.add(flag)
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

  /** Food the ticket no longer wants gets dimmed with a red edge; foreign food has the red edge from the start. */
  refreshLooks(state: RunState): void {
    this.items.forEach((item, i) => {
      if (state.cut[i] || item.look === 'pan' || !item.ingredient) return
      const look = wanted(state, item.ingredient)
      // How much the counter tells: later kitchens leave the counting (and then the whole ticket) to the player.
      const marks = state.level.marks
      const marked = (look === 'foreign' && marks !== 'none') || (look === 'extra' && marks === 'all')
      if (look === item.look && item.outline.visible === marked) return
      item.look = look
      item.outline.visible = marked
      item.sign.visible = marked
      for (const m of item.materials) m.color.set(marked ? '#9a8f88' : '#ffffff')
    })
  }

  /** Visual reaction to the step's events. Returns screen positions for HUD pop-ups. */
  react(state: RunState, events: RunEvent[]): { x: number; y: number; text: string; kind: 'perfect' | 'bad' | 'good' }[] {
    const pops: { x: number; y: number; text: string; kind: 'perfect' | 'bad' | 'good' }[] = []
    for (const e of events) {
      if (e.type === 'cut') {
        const item = this.items[e.index]
        const inside = INGREDIENTS[e.ingredient].inside
        this.split(item, e.at.x, inside)
        this.fx.juice(e.at.x, e.at.y, inside, e.perfect ? 26 : 16, e.perfect ? 1.3 : 1)
        this.fx.splat(e.at.x, inside)
        this.fx.slash(e.at.x, e.at.y + 0.1, state.knife.angle, e.verdict === 'need' ? '#ffffff' : '#ff6a5a')
        if (e.perfect) this.fx.sparkle(e.at.x, e.at.y + 0.2)
        if (e.verdict !== 'need') this.fx.smoke(e.at.x, e.at.y + 0.2)
        const screen = this.toScreen(e.at.x, e.at.y + 0.6, 0)
        if (e.verdict === 'need') {
          this.shake = Math.max(this.shake, e.perfect ? 0.12 : 0.06)
          if (e.perfect) {
            this.flash = 1
            pops.push({ ...screen, text: 'perfect', kind: 'perfect' })
            this.play('clapping', true)
          }
        } else {
          this.shake = Math.max(this.shake, 0.28)
          pops.push({ ...screen, text: e.verdict, kind: 'bad' })
          this.play('punch', true)
        }
      } else if (e.type === 'lineDone') {
        this.refreshLooks(state)
      } else if (e.type === 'stick') {
        this.fx.dust(state.knife.x + Math.cos(state.knife.angle) * KNIFE.blade)
        this.shake = Math.max(this.shake, 0.04)
      } else if (e.type === 'bounce') {
        this.shake = Math.max(this.shake, e.metal ? 0.16 : 0.05)
      } else if (e.type === 'ruined') {
        this.play('death', true)
      } else if (e.type === 'served') {
        this.serve(state)
      }
    }
    return pops
  }

  private split(item: ItemView, cutX: number, inside: string): void {
    item.root.updateMatrixWorld(true)
    const sides = [-1, 1]
    for (const side of sides) {
      const half = item.root.clone(true)
      half.remove(half.children[half.children.length - 1]) // no outline on the halves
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
    item.sign.visible = false
  }

  private serve(state: RunState): void {
    const level = state.level
    this.fx.juice(level.potX, 0.8, '#ffd27a', 20, 1.2)
    this.fx.celebrate(level.potX, state.stars)
    this.dish = this.assets.fitted(DISHES[level.dish].model, 1.1, 0.8)
    this.dish.position.set(level.potX, 1.05, 0.3)
    this.dish.scale.setScalar(0.01)
    this.scene.add(this.dish)
    this.dishTime = 0
    this.play(state.stars >= 2 ? 'jump' : 'idle', state.stars >= 2)
  }

  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new Vector3(x, y, z).project(this.camera)
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height }
  }

  /** Draws a frame. `knife` is the interpolated knife pose; dt is real seconds since the last frame. */
  render(state: RunState, knife: Knife, dt: number): void {
    this.time += dt
    const portrait = this.height > this.width
    // Knife pose.
    this.knife.position.set(knife.x, knife.y, 0)
    this.knife.rotation.z = knife.angle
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
      if (Math.abs(this.camX - state.level.potX) < 6) this.fx.steam(state.level.potX, 1)
    }

    // Food bobs a little while waiting; pieces and drops fly.
    for (const item of this.items) {
      if (item.root.visible && item.look !== 'pan') item.root.position.y = Math.max(0, Math.sin(this.time * 2 + item.bob) * 0.012)
      if (item.sign.visible) item.sign.scale.setScalar(0.34 + Math.sin(this.time * 6 + item.bob) * 0.025)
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
    // The served dish pops up over the pot.
    if (this.dish) {
      this.dishTime += dt
      const k = Math.min(1, this.dishTime / 0.45)
      const back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)
      this.dish.scale.setScalar(Math.max(0.01, back))
      this.dish.rotation.y += dt * 0.8
    }

    // The chef walks behind the counter, a little ahead of the knife; at the end he stands at the pot.
    if (this.chef) {
      const chef = this.chef
      const target = state.over ? state.level.potX - 0.2 : Math.min(state.level.potX - 0.2, knife.x + 2.2)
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

    // Camera: follows the knife, a bit more of the counter ahead than behind.
    const ahead = portrait ? 0.85 : 2.0
    const goal = Math.min(knife.x + ahead, state.level.potX - (portrait ? 0.4 : 1.2))
    this.camX += (goal - this.camX) * Math.min(1, dt * 5)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    const sx = (Math.random() - 0.5) * this.shake * this.shakeScale * 0.5
    const sy = (Math.random() - 0.5) * this.shake * this.shakeScale * 0.5
    // Keep about 4.6 m of counter in view on a phone held upright, about 8 m on a wide screen.
    const aspect = this.width / this.height
    const span = portrait ? 3.0 : Math.min(8.4, 3.6 + aspect * 2.6)
    this.camera.fov = portrait ? 46 : 34
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360)
    const dist = span / 2 / (halfH * aspect)
    this.camera.updateProjectionMatrix()
    this.camera.position.set(this.camX + sx, dist * (portrait ? 0.62 : 0.52) + 0.2 + sy, dist * 0.86)
    this.camera.lookAt(this.camX, portrait ? 1.5 : 0.45, -0.6)
    this.sun.position.set(this.camX - 3, 7, 6)
    this.sun.target.position.set(this.camX, 0, -0.5)
    this.flash = Math.max(0, this.flash - dt * 4)
    this.renderer.toneMappingExposure = 1 + this.flash * 0.25
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.scene.traverse((o: Object3D) => {
      const mesh = o as Mesh
      if (mesh.isMesh) mesh.geometry.dispose()
    })
  }
}
