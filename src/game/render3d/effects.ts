// Juice for the kitchen: the blade's swoosh, juice drops and splats, slash flashes, sparkles, smoke, confetti
// and steam. Everything is pooled and fades on its own; render code only calls the emitters and update().
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'

interface Particle {
  object: Mesh | Sprite
  vel: Vector3
  spin: number
  life: number
  max: number
  gravity: number
  grow: number
  size: number
  fade: 'out' | 'late'
  floor: boolean
}

function softDot(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.75)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

function starShape(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 9 : 30
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r)
  }
  g.fill()
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

const TRAIL = 14

export class Effects {
  private readonly scene: Scene
  private particles: Particle[] = []
  private readonly dot = softDot()
  private readonly star = starShape()
  private readonly drop = new CircleGeometry(0.5, 10)
  private readonly square = new PlaneGeometry(1, 1)
  // The swoosh: a ribbon between the blade tip and a point inside the blade, over the last frames.
  private readonly swoosh: Mesh
  private readonly swooshPos = new Float32Array(TRAIL * 2 * 3)
  private readonly swooshAlpha = new Float32Array(TRAIL * 2 * 3)
  private readonly history: { tip: Vector3; inner: Vector3; t: number }[] = []
  private clock = 0
  readonly swooshColour = new Color('#ffffff')

  constructor(scene: Scene) {
    this.scene = scene
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.swooshPos, 3))
    geometry.setAttribute('color', new BufferAttribute(this.swooshAlpha, 3))
    const index: number[] = []
    for (let i = 0; i < TRAIL - 1; i++) {
      const a = i * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    geometry.setIndex(index)
    this.swoosh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
    this.swoosh.frustumCulled = false
    this.swoosh.renderOrder = 4
    scene.add(this.swoosh)
  }

  /** Feeds the blade pose each frame; `spinning` false clears the swoosh. */
  blade(tip: Vector3, inner: Vector3, spinning: boolean, dt: number): void {
    this.clock += dt
    if (!spinning) {
      this.history.length = 0
    } else {
      this.history.unshift({ tip: tip.clone(), inner: inner.clone(), t: this.clock })
      // A short tail in time (not in frames), so a slow device does not draw a huge wedge.
      while (this.history.length > TRAIL || (this.history.length > 2 && this.clock - this.history[this.history.length - 1].t > 0.06)) this.history.pop()
    }
    const n = this.history.length
    for (let i = 0; i < TRAIL; i++) {
      const h = this.history[Math.min(i, n - 1)]
      const k = n > 1 ? 1 - i / (TRAIL - 1) : 0
      // Just a hint of motion: faint at the tip, nothing inside the blade.
      const fade = i < n ? k * k * 0.22 : 0
      for (const [j, p] of [h?.tip, h?.inner].entries()) {
        const o = (i * 2 + j) * 3
        this.swooshPos[o] = p?.x ?? 0
        this.swooshPos[o + 1] = p?.y ?? 0
        this.swooshPos[o + 2] = (p?.z ?? 0) + 0.02
        const a = j === 0 ? fade : 0
        this.swooshAlpha[o] = this.swooshColour.r * a
        this.swooshAlpha[o + 1] = this.swooshColour.g * a
        this.swooshAlpha[o + 2] = this.swooshColour.b * a
      }
    }
    const geometry = this.swoosh.geometry
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
    this.swoosh.visible = n > 1
  }

  private add(p: Omit<Particle, 'max'>): void {
    this.scene.add(p.object)
    this.particles.push({ ...p, max: p.life })
  }

  private sprite(colour: string, map: CanvasTexture, additive: boolean, opacity = 1): Sprite {
    return new Sprite(new SpriteMaterial({ map, color: colour, transparent: true, opacity, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending }))
  }

  /** Juice drops spraying out of a cut, in the colour of the flesh. */
  juice(x: number, y: number, colour: string, count: number, power = 1): void {
    const material = new MeshBasicMaterial({ color: colour, transparent: true, side: DoubleSide })
    for (let i = 0; i < count; i++) {
      const mesh = new Mesh(this.drop, material)
      const size = 0.04 + Math.random() * 0.07
      mesh.scale.setScalar(size)
      mesh.position.set(x + (Math.random() - 0.5) * 0.2, Math.max(0.05, y), 0.25)
      const a = Math.PI * (0.1 + Math.random() * 0.8)
      const s = (2 + Math.random() * 3.5) * power
      this.add({ object: mesh, vel: new Vector3(Math.cos(a) * s, Math.sin(a) * s, (Math.random() - 0.2) * 1.5), spin: 0, life: 0.7 + Math.random() * 0.5, gravity: 14, grow: 0, size, fade: 'late', floor: true })
    }
  }

  /** A wet splat left on the board where the food was cut. Fades in a few seconds. */
  splat(x: number, colour: string): void {
    const material = new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.55, depthWrite: false })
    for (let i = 0; i < 4; i++) {
      const mesh = new Mesh(this.drop, material)
      const size = 0.12 + Math.random() * 0.18
      mesh.scale.set(size * 1.4, size, 1)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, 0.004 + i * 0.001, (Math.random() - 0.5) * 0.5)
      this.add({ object: mesh, vel: new Vector3(), spin: 0, life: 3.2, gravity: 0, grow: 0, size, fade: 'late', floor: false })
    }
  }

  /** A bright line along the cut that flashes and fades. */
  slash(x: number, y: number, angle: number, colour = '#ffffff'): void {
    const mesh = new Mesh(this.square, new MeshBasicMaterial({ color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false }))
    mesh.scale.set(1.3, 0.06, 1)
    mesh.rotation.z = angle
    mesh.position.set(x, Math.max(0.15, y), 0.45)
    mesh.renderOrder = 6
    this.add({ object: mesh, vel: new Vector3(), spin: 0, life: 0.22, gravity: 0, grow: 3, size: 1.3, fade: 'out', floor: false })
  }

  /** Gold stars bursting out of a perfect cut. */
  sparkle(x: number, y: number, count = 14): void {
    for (let i = 0; i < count; i++) {
      const s = this.sprite(i % 3 ? '#ffd34d' : '#ffffff', this.star, true)
      const size = 0.12 + Math.random() * 0.14
      s.scale.setScalar(size)
      s.position.set(x, Math.max(0.2, y + 0.2), 0.5)
      const a = Math.random() * Math.PI * 2
      const v = 2 + Math.random() * 2.5
      this.add({ object: s, vel: new Vector3(Math.cos(a) * v, Math.sin(a) * v + 1.5, 0), spin: (Math.random() - 0.5) * 8, life: 0.6 + Math.random() * 0.3, gravity: 5, grow: 0, size, fade: 'out', floor: false })
    }
  }

  /** A grey-green puff for the wrong food. */
  smoke(x: number, y: number, colour = '#9aa38a'): void {
    for (let i = 0; i < 9; i++) {
      const s = this.sprite(colour, this.dot, false, 0.75)
      const size = 0.3 + Math.random() * 0.3
      s.scale.setScalar(size)
      s.position.set(x + (Math.random() - 0.5) * 0.4, Math.max(0.2, y), 0.4)
      this.add({ object: s, vel: new Vector3((Math.random() - 0.5) * 1.2, 0.8 + Math.random(), 0), spin: 0, life: 0.8 + Math.random() * 0.4, gravity: -0.5, grow: 1.6, size, fade: 'out', floor: false })
    }
  }

  /** Dust and wood chips where the knife bites into the board. */
  dust(x: number, y = 0.04): void {
    for (let i = 0; i < 6; i++) {
      const s = this.sprite('#f0d6b0', this.dot, false, 0.8)
      const size = 0.08 + Math.random() * 0.1
      s.scale.setScalar(size)
      s.position.set(x, y, 0.3)
      const dir = i % 2 ? 1 : -1
      this.add({ object: s, vel: new Vector3(dir * (0.6 + Math.random()), 0.6 + Math.random() * 0.8, 0), spin: 0, life: 0.35, gravity: 6, grow: 0.8, size, fade: 'out', floor: false })
    }
  }

  /** Confetti and steam over the pot when the dish is served. */
  celebrate(x: number, stars: number): void {
    const colours = ['#ff6a4d', '#ffc531', '#39a35a', '#5db0a6', '#ffffff', '#ff8fc8']
    const count = 10 + stars * 14
    for (let i = 0; i < count; i++) {
      const mesh = new Mesh(this.square, new MeshBasicMaterial({ color: colours[i % colours.length], side: DoubleSide }))
      const size = 0.07 + Math.random() * 0.06
      mesh.scale.set(size, size * 0.6, 1)
      mesh.position.set(x + (Math.random() - 0.5) * 0.6, 1.0, 0.2)
      const a = Math.PI * (0.25 + Math.random() * 0.5)
      const v = 4 + Math.random() * 4
      this.add({ object: mesh, vel: new Vector3(Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.5) * 2), spin: (Math.random() - 0.5) * 14, life: 1.6 + Math.random() * 0.6, gravity: 7, grow: 0, size, fade: 'late', floor: false })
    }
    this.steam(x, 10)
  }

  steam(x: number, count = 3): void {
    for (let i = 0; i < count; i++) {
      const s = this.sprite('#ffffff', this.dot, false, 0.5)
      const size = 0.25 + Math.random() * 0.25
      s.scale.setScalar(size)
      s.position.set(x + (Math.random() - 0.5) * 0.7, 0.7, -0.1)
      this.add({ object: s, vel: new Vector3((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.5, 0), spin: 0, life: 1.4 + Math.random(), gravity: -0.2, grow: 1.2, size, fade: 'out', floor: false })
    }
  }

  update(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.life -= dt
      if (p.life <= 0) {
        this.scene.remove(p.object)
        ;(p.object.material as MeshBasicMaterial).dispose()
        return false
      }
      p.vel.y -= p.gravity * dt
      p.object.position.addScaledVector(p.vel, dt)
      if (p.floor && p.object.position.y < 0.01) {
        p.object.position.y = 0.01
        p.vel.set(0, 0, 0)
        p.gravity = 0
      }
      if (p.spin) p.object.rotation.z += p.spin * dt
      if (p.grow) p.object.scale.multiplyScalar(1 + p.grow * dt)
      const k = p.life / p.max
      const opacity = p.fade === 'out' ? k : Math.min(1, k * 3)
      const material = p.object.material as MeshBasicMaterial
      material.opacity = opacity * (material.userData.base ??= material.opacity)
      return true
    })
  }

  clear(): void {
    for (const p of this.particles) this.scene.remove(p.object)
    this.particles = []
    this.history.length = 0
  }
}
