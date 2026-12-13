import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry'
import grassSide from '../static/textures/block/grass_block_side.png'
import grassTop from '../static/textures/block/grass_top_green.png'
import dirt from '../static/textures/block/dirt.png'
import { getPads, isPressed } from '../gamepad/bindings'
import { isMobile } from '../utils'

/**
 * One-time opening: a wrapped present. First tap unwraps it and shows the
 * grass block, second tap fires a screen-filling confetti burst that thins
 * out and leaves the start menu.
 */

const KEY = 'gift'
export const giftEnabled = () => localStorage.getItem(KEY) !== '0'
export const setGiftEnabled = (on: boolean) => localStorage.setItem(KEY, on ? '1' : '0')

const BOX = 0x9ccbee
const RIBBON = 0x4f8fdc
const CONFETTI_COLORS = [
  0x5fa83a, 0xf6d03f, 0x4ae0d8, 0xd8302a, 0xf4f4f4, 0x2f5fd0, 0x17c45a, 0xf08a24, 0xf28fb8
]

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3)
const easeIn = (t: number) => Math.pow(Math.min(Math.max(t, 0), 1), 2)
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)

type Stage = 'wrapped' | 'opening' | 'open' | 'confetti' | 'done'

// ---------------------------------------------------------------------------
// sound: made on the fly, the project has no fitting sample
// ---------------------------------------------------------------------------
class GiftSound {
  ctx: AudioContext | null = null

  private noise(seconds: number) {
    const ctx = this.ctx!
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    return src
  }

  start() {
    if (this.ctx) return
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    try {
      this.ctx = new AC()
      this.ctx.resume().catch(() => {})
    } catch {
      this.ctx = null
    }
  }

  /** paper tearing and the lid popping off */
  unwrap() {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    const out = ctx.createGain()
    out.gain.value = 0.5
    out.connect(ctx.destination)

    const rip = this.noise(0.5)
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.setValueAtTime(1800, t)
    hp.frequency.linearRampToValueAtTime(3800, t + 0.4)
    hp.Q.value = 0.8
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.7, t + 0.03)
    for (let i = 1; i < 12; i++) g.gain.setValueAtTime(0.25 + Math.random() * 0.6, t + i * 0.03)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45)
    rip.connect(hp).connect(g).connect(out)
    rip.start(t)

    const pop = ctx.createOscillator()
    pop.type = 'sine'
    pop.frequency.setValueAtTime(520, t + 0.12)
    pop.frequency.exponentialRampToValueAtTime(140, t + 0.3)
    const pg = ctx.createGain()
    pg.gain.setValueAtTime(0, t + 0.12)
    pg.gain.linearRampToValueAtTime(0.6, t + 0.13)
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
    pop.connect(pg).connect(out)
    pop.start(t + 0.12)
    pop.stop(t + 0.35)
  }

  /** party popper: bang, a little fanfare, falling confetti rustle */
  burst() {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    const out = ctx.createGain()
    out.gain.value = 0.7
    out.connect(ctx.destination)

    // bang
    const bang = this.noise(0.4)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(6000, t)
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.25)
    const bg = ctx.createGain()
    bg.gain.setValueAtTime(1, t)
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
    bang.connect(lp).connect(bg).connect(out)
    bang.start(t)

    const thump = ctx.createOscillator()
    thump.frequency.setValueAtTime(160, t)
    thump.frequency.exponentialRampToValueAtTime(45, t + 0.3)
    const tg = ctx.createGain()
    tg.gain.setValueAtTime(0.9, t)
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    thump.connect(tg).connect(out)
    thump.start(t)
    thump.stop(t + 0.4)

    // fanfare: C E G C
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => {
      const at = t + 0.18 + i * 0.11
      const long = i === notes.length - 1
      for (const [type, vol] of [['square', 0.07], ['triangle', 0.18]] as const) {
        const o = ctx.createOscillator()
        o.type = type
        o.frequency.value = f
        const og = ctx.createGain()
        og.gain.setValueAtTime(0, at)
        og.gain.linearRampToValueAtTime(vol, at + 0.015)
        og.gain.setValueAtTime(vol, at + (long ? 0.35 : 0.08))
        og.gain.exponentialRampToValueAtTime(0.001, at + (long ? 0.9 : 0.12))
        o.connect(og).connect(out)
        o.start(at)
        o.stop(at + (long ? 1 : 0.15))
      }
    })

    // rustle: many tiny crackles over two seconds
    const rustle = this.noise(2.6)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 5200
    bp.Q.value = 1.2
    const rg = ctx.createGain()
    rg.gain.setValueAtTime(0, t)
    let at = t + 0.05
    while (at < t + 2.5) {
      const left = 1 - (at - t) / 2.5
      rg.gain.setValueAtTime(Math.random() * 0.5 * left, at)
      at += 0.01 + Math.random() * 0.04
    }
    rg.gain.setValueAtTime(0, t + 2.55)
    rustle.connect(bp).connect(rg).connect(out)
    rustle.start(t)
  }

  close() {
    const ctx = this.ctx
    this.ctx = null
    if (ctx) setTimeout(() => ctx.close().catch(() => {}), 3000)
  }
}

// ---------------------------------------------------------------------------
// the present
// ---------------------------------------------------------------------------
const satin = (color: number) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.3,
    metalness: 0.15,
    transparent: true,
    side: THREE.DoubleSide
  })
const matte = (color: number) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.02, transparent: true })

/** one bow loop: a wide satin band bent into a teardrop, seen from the side */
const bowLoop = (material: THREE.Material) => {
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.12, 0.16, 0),
      new THREE.Vector3(0.28, 0.3, 0),
      new THREE.Vector3(0.43, 0.27, 0),
      new THREE.Vector3(0.47, 0.11, 0),
      new THREE.Vector3(0.32, 0.03, 0),
      new THREE.Vector3(0.05, 0.0, 0)
    ],
    false,
    'centripetal'
  )
  const SEG = 60
  const HALF = 0.14
  const positions: number[] = []
  const index: number[] = []
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG
    const p = curve.getPoint(u)
    // the band is a little narrower at the knot and twists slightly
    const half = HALF * (0.75 + 0.25 * Math.sin(u * Math.PI))
    const twist = Math.sin(u * Math.PI) * 0.18
    positions.push(p.x, p.y - twist * half, -half, p.x, p.y + twist * half, half)
    if (i < SEG) {
      const k = i * 2
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return new THREE.Mesh(geometry, material)
}

class Present {
  group = new THREE.Group()
  lid = new THREE.Group()
  walls: THREE.Group[] = []
  bottom: THREE.Mesh
  materials: THREE.MeshStandardMaterial[] = []
  wallMaterials: THREE.MeshStandardMaterial[] = []

  constructor() {
    const W = 1
    const H = 0.82
    const T = 0.04
    const box = matte(BOX)
    const ribbon = satin(RIBBON)
    const wallBox = matte(BOX)
    const wallRibbon = satin(RIBBON)
    this.materials.push(box, ribbon)
    this.wallMaterials.push(wallBox, wallRibbon)

    // walls hinge on their bottom edge
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group()
      const angle = (i * Math.PI) / 2
      pivot.rotation.y = angle
      const hinge = new THREE.Group()
      hinge.position.set(0, 0, W / 2 - T / 2)
      pivot.add(hinge)
      const wall = new THREE.Mesh(new RoundedBoxGeometry(W - 0.002, H, T, 2, 0.012), wallBox)
      wall.position.y = H / 2
      hinge.add(wall)
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 0.012), wallRibbon)
      strip.position.set(0, H / 2, T / 2 + 0.004)
      hinge.add(strip)
      this.group.add(pivot)
      this.walls.push(hinge)
    }
    this.bottom = new THREE.Mesh(new THREE.BoxGeometry(W - 0.01, 0.03, W - 0.01), wallBox)
    this.bottom.position.y = 0.015
    this.group.add(this.bottom)

    // lid with ribbon cross and bow
    const LW = 1.1
    const LH = 0.24
    this.lid.position.y = H - 0.05
    const lidBox = new THREE.Mesh(new RoundedBoxGeometry(LW, LH, LW, 3, 0.035), box)
    lidBox.position.y = LH / 2
    this.lid.add(lidBox)
    for (let i = 0; i < 2; i++) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, LW + 0.012), ribbon)
      top.position.y = LH + 0.004
      top.rotation.y = (i * Math.PI) / 2
      this.lid.add(top)
    }
    for (let i = 0; i < 4; i++) {
      const side = new THREE.Group()
      side.rotation.y = (i * Math.PI) / 2
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, LH, 0.012), ribbon)
      strip.position.set(0, LH / 2, LW / 2 + 0.004)
      side.add(strip)
      this.lid.add(side)
    }

    // bow: four loops, a knot and two short tails
    const bow = new THREE.Group()
    bow.position.y = LH + 0.01
    for (let i = 0; i < 4; i++) {
      const holder = new THREE.Group()
      holder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4 + (i % 2 ? 0.12 : -0.12)
      const loop = bowLoop(ribbon)
      loop.rotation.z = 0.32 + (i % 2) * 0.12
      loop.scale.setScalar(i % 2 ? 1.05 : 1.18)
      holder.add(loop)
      bow.add(holder)
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 12), ribbon)
    knot.scale.set(1.15, 0.55, 1)
    knot.position.y = 0.03
    bow.add(knot)
    for (const dir of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.3), ribbon)
      tail.position.set(dir * 0.12, 0.004, dir * 0.12)
      tail.rotation.set(dir * 0.08, dir * 0.9, 0)
      bow.add(tail)
    }
    this.lid.add(bow)
    this.group.add(this.lid)
  }
}

const grassBlock = () => {
  const loader = new THREE.TextureLoader()
  const tex = (url: string) => {
    const t = loader.load(url)
    t.magFilter = THREE.NearestFilter
    t.minFilter = THREE.NearestFilter
    return t
  }
  const side = new THREE.MeshLambertMaterial({ map: tex(grassSide) })
  const top = new THREE.MeshLambertMaterial({ map: tex(grassTop) })
  const bottom = new THREE.MeshLambertMaterial({ map: tex(dirt) })
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.74), [
    side,
    side,
    top,
    bottom,
    side,
    side
  ])
  return block
}

// ---------------------------------------------------------------------------
// confetti: screen-space rectangles
// ---------------------------------------------------------------------------
class Confetti {
  scene = new THREE.Scene()
  camera = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10)
  mesh: THREE.InstancedMesh
  count: number
  pos: Float32Array
  vel: Float32Array
  spin: Float32Array
  phase: Float32Array
  size: Float32Array
  delay: Float32Array
  fall: Float32Array
  alive: Uint8Array
  time = 0
  private dummy = new THREE.Object3D()
  w = 1
  h = 1

  constructor() {
    this.count = isMobile ? 2600 : 4200
    const n = this.count
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      n
    )
    this.mesh.frustumCulled = false
    const color = new THREE.Color()
    for (let i = 0; i < n; i++) {
      color.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length])
      // a bit of shading variety
      color.multiplyScalar(0.85 + Math.random() * 0.25)
      this.mesh.setColorAt(i, color)
    }
    this.scene.add(this.mesh)
    this.pos = new Float32Array(n * 2)
    this.vel = new Float32Array(n * 2)
    this.spin = new Float32Array(n * 2)
    this.phase = new Float32Array(n * 2)
    this.size = new Float32Array(n * 2)
    this.delay = new Float32Array(n)
    this.fall = new Float32Array(n)
    this.alive = new Uint8Array(n)
    this.mesh.count = 0
  }

  resize(w: number, h: number) {
    this.w = w
    this.h = h
    this.camera.left = 0
    this.camera.right = w
    this.camera.top = 0
    this.camera.bottom = h
    this.camera.updateProjectionMatrix()
  }

  /** burst from (cx, cy) so that the whole screen is covered */
  fire(cx: number, cy: number) {
    const { w, h, count: n } = this
    // pieces big enough that together they cover the screen about five times
    const area = (5 * w * h) / n
    const base = Math.sqrt(area / 0.6)
    const DRAG = 5
    for (let i = 0; i < n; i++) {
      const tx = -0.08 * w + Math.random() * 1.16 * w
      const ty = -0.1 * h + Math.random() * 1.15 * h
      this.pos[i * 2] = cx + (Math.random() - 0.5) * 30
      this.pos[i * 2 + 1] = cy + (Math.random() - 0.5) * 30
      this.vel[i * 2] = (tx - cx) * DRAG
      this.vel[i * 2 + 1] = (ty - cy) * DRAG
      this.spin[i * 2] = (Math.random() - 0.5) * 12
      this.spin[i * 2 + 1] = 4 + Math.random() * 10
      this.phase[i * 2] = Math.random() * Math.PI * 2
      this.phase[i * 2 + 1] = Math.random() * Math.PI * 2
      const s = base * (0.75 + Math.random() * 0.5)
      this.size[i * 2] = s
      this.size[i * 2 + 1] = s * (0.5 + Math.random() * 0.2)
      this.delay[i] = Math.random() * 0.22
      this.fall[i] = 120 + Math.random() * 260
      this.alive[i] = 1
    }
    this.time = 0
    this.mesh.count = n
  }

  /** returns how many pieces are still on screen */
  update(dt: number) {
    this.time += dt
    const t = this.time
    const { w, h } = this
    const DRAG = 5
    // gravity sets in after the screen was full for a moment
    const gravity = clamp01((t - 0.9) / 0.8)
    let left = 0
    const d = this.dummy
    for (let i = 0; i < this.count; i++) {
      if (!this.alive[i]) {
        d.position.set(-9999, -9999, 0)
        d.scale.set(0, 0, 0)
        d.updateMatrix()
        this.mesh.setMatrixAt(i, d.matrix)
        continue
      }
      const age = t - this.delay[i]
      const ix = i * 2
      const iy = ix + 1
      if (age > 0) {
        const damp = Math.exp(-DRAG * dt)
        this.vel[ix] *= damp
        this.vel[iy] *= damp
        // falling with a sway, each piece at its own speed
        const sway = Math.sin(t * 2.2 + this.phase[ix]) * 40 * gravity
        this.pos[ix] += (this.vel[ix] + sway) * dt
        this.pos[iy] += (this.vel[iy] + this.fall[i] * gravity) * dt
        this.phase[iy] += this.spin[iy] * dt
        if (this.pos[iy] - this.size[ix] > h + 10) this.alive[i] = 0
      }
      left++
      const grow = clamp01(age / 0.12)
      d.position.set(this.pos[ix], this.pos[iy], 0)
      d.rotation.set(this.phase[iy], 0, this.phase[ix] + this.spin[ix] * t * 0.3)
      d.scale.set(this.size[ix] * grow, this.size[iy] * grow, 1)
      d.updateMatrix()
      this.mesh.setMatrixAt(i, d.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    void w
    return left
  }

  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
    this.mesh.dispose()
  }
}

// ---------------------------------------------------------------------------
export default class Gift {
  onClose: () => void = () => {}
  onOpen: () => void = () => {}
  /** called when the confetti fires: from then on it counts as seen */
  onSeen: () => void = () => {}

  private root: HTMLDivElement | null = null
  private renderer: THREE.WebGLRenderer | null = null
  private running = false

  get open() {
    return this.running
  }

  show() {
    if (this.running) return
    this.running = true
    this.onOpen()

    const root = document.createElement('div')
    root.className = 'gift'
    const canvas = document.createElement('canvas')
    root.appendChild(canvas)
    document.body.appendChild(root)
    this.root = root

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2))
    renderer.setClearColor(0x000000, 0)
    renderer.autoClear = false
    this.renderer = renderer

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    const target = new THREE.Vector3(0, 0.55, 0)
    camera.position.set(2.6, 2.75, 3.9)
    camera.lookAt(target)

    scene.add(new THREE.HemisphereLight(0xffffff, 0x7f9cc4, 0.6))
    const key = new THREE.DirectionalLight(0xffffff, 0.6)
    key.position.set(-2, 4, 3)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xdbeeff, 0.35)
    rim.position.set(3, 2, -2)
    scene.add(rim)
    scene.add(new THREE.AmbientLight(0xffffff, 0.12))

    const stage = new THREE.Group()
    scene.add(stage)
    const present = new Present()
    stage.add(present.group)
    const block = grassBlock()
    block.position.y = 0.4
    stage.add(block)

    // soft shadow under the present
    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = shadowCanvas.height = 64
    const sctx = shadowCanvas.getContext('2d')!
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(0,0,0,0.45)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    sctx.fillStyle = grad
    sctx.fillRect(0, 0, 64, 64)
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(shadowCanvas),
        transparent: true,
        depthWrite: false
      })
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.001
    stage.add(shadow)

    const confetti = new Confetti()
    const sound = new GiftSound()

    let width = 1
    let height = 1
    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      // keep the present the same size in portrait and landscape
      camera.fov = width < height ? 27 * Math.min(1.9, height / width) : 27
      camera.updateProjectionMatrix()
      confetti.resize(width, height)
    }
    resize()
    window.addEventListener('resize', resize)

    let state: Stage = 'wrapped'
    let t = 0
    let stageStart = 0
    const lidSpin = new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 6,
      -2 - Math.random() * 2
    )

    const advance = () => {
      if (state === 'wrapped') {
        sound.start()
        sound.unwrap()
        state = 'opening'
        stageStart = t
      } else if (state === 'open') {
        sound.start()
        sound.burst()
        // burst from the block's position on screen
        const p = block.getWorldPosition(new THREE.Vector3()).project(camera)
        confetti.fire(((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height)
        state = 'confetti'
        stageStart = t
        this.onSeen()
      }
    }

    const onPointer = (e: PointerEvent) => {
      e.preventDefault()
      e.stopPropagation()
      advance()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        advance()
      }
    }
    root.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey, true)

    // any Joy-Con button
    let padWasDown = true
    const padDown = () =>
      getPads().some(p => p.buttons.some(b => isPressed(b)))

    let last = performance.now()
    const frame = (now: number) => {
      if (!this.running) return
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      t += dt
      const st = t - stageStart

      const down = padDown()
      if (down && !padWasDown) advance()
      padWasDown = down

      if (state === 'wrapped') {
        // calm bob, every few seconds a little wiggle
        present.group.position.y = Math.sin(t * 2) * 0.015
        const w = t % 3.2
        const wiggle = w < 0.6 ? Math.sin(w * 31) * (1 - w / 0.6) * 0.09 : 0
        present.group.rotation.z = wiggle
        present.group.rotation.x = wiggle * 0.4
        const squash = w < 0.6 ? 1 + Math.sin((w / 0.6) * Math.PI) * 0.04 : 1
        present.group.scale.set(1, squash, 1)
        block.visible = false
      } else if (state === 'opening' || state === 'open') {
        present.group.rotation.set(0, 0, 0)
        present.group.position.y = 0
        // anticipation squash
        const sq = st < 0.15 ? 1 - Math.sin((st / 0.15) * Math.PI) * 0.08 : 1
        present.group.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5)
        block.visible = true

        // lid flies off spinning
        const lt = clamp01((st - 0.12) / 1.1)
        present.lid.position.y = 0.77 + easeOut(lt) * 3.6
        present.lid.position.x = easeOut(lt) * -0.8
        present.lid.rotation.set(lidSpin.x * lt, lidSpin.y * lt, lidSpin.z * lt * 0.4)

        // walls fall outwards with a small bounce
        const wt = clamp01((st - 0.3) / 0.55)
        const fallAngle = easeIn(wt) * (Math.PI / 2)
        const bounce = st > 0.85 ? Math.sin(clamp01((st - 0.85) / 0.3) * Math.PI) * 0.12 : 0
        for (const wall of present.walls) wall.rotation.x = fallAngle - bounce

        // everything that's left fades away
        const fade = 1 - clamp01((st - 1.0) / 0.5)
        for (const m of present.wallMaterials) m.opacity = fade
        for (const m of present.materials) m.opacity = 1 - clamp01((st - 0.8) / 0.4)
        ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.4 * fade

        // grass block hops up and grows
        const ht = clamp01((st - 0.55) / 0.7)
        const hop = Math.sin(ht * Math.PI) * 0.55
        const grow = 1 + easeOut(clamp01((st - 0.55) / 0.6)) * 0.45
        block.scale.setScalar(grow)
        block.position.y = 0.37 * grow + hop + (st > 1.3 ? Math.sin((t - stageStart - 1.3) * 2) * 0.03 : 0)
        block.rotation.y = st > 0.55 ? (st - 0.55) * 0.7 : 0
        if (state === 'opening' && st > 1.3) state = 'open'
        if (st > 1.6) {
          present.group.visible = false
        }
      } else if (state === 'confetti') {
        // the block jumps once with the bang, then hides under the confetti
        const jt = clamp01(st / 0.35)
        block.position.y += Math.sin(jt * Math.PI) * 0.02
        block.rotation.y += dt * 4 * (1 - jt)
        if (st > 0.6) block.visible = false
        // background goes while the screen is covered
        root.style.background = `rgba(16, 22, 34, ${1 - clamp01((st - 0.45) / 0.35)})`
        root.classList.toggle('see-through', st > 0.45)
        const left = confetti.update(dt)
        if ((left === 0 && st > 1.5) || st > 9) {
          this.close(resize, onKey)
          return
        }
      }

      renderer.clear()
      if (block.visible || present.group.visible) renderer.render(scene, camera)
      if (state === 'confetti') {
        renderer.clearDepth()
        renderer.render(confetti.scene, confetti.camera)
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)

    this.cleanup = () => {
      sound.close()
      confetti.dispose()
      scene.traverse(o => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const mat of mats) {
          ;(mat as THREE.MeshBasicMaterial).map?.dispose()
          mat.dispose()
        }
      })
    }
  }

  private cleanup = () => {}

  private close(resize: () => void, onKey: (e: KeyboardEvent) => void) {
    this.running = false
    window.removeEventListener('resize', resize)
    window.removeEventListener('keydown', onKey, true)
    this.cleanup()
    this.renderer?.dispose()
    this.renderer?.forceContextLoss()
    this.renderer = null
    this.root?.remove()
    this.root = null
    this.onClose()
  }
}
