import * as THREE from 'three'

/**
 * Blocky animal and monster models built from boxes with small pixel
 * textures. Sizes are in pixels (16 pixels = 1 block). Models look along +z.
 */
export type MobKind = 'cow' | 'pig' | 'sheep' | 'cat' | 'zombie' | 'spider'

type Paint = (set: (x: number, y: number, c: string) => void, w: number, h: number) => void

// deterministic random for the pixel noise
let seed = 11
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

const shade = (hex: string, amount: number) => {
  const c = new THREE.Color(hex)
  c.offsetHSL(0, 0, amount)
  return '#' + c.getHexString()
}

/** w x h pixel texture: base colour with light noise, then extra paint */
const texture = (w: number, h: number, base: string, paint?: Paint, noise = 0.05) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const set = (x: number, y: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) set(x, y, shade(base, (rand() - 0.5) * 2 * noise))
  }
  paint?.(set, w, h)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  return t
}

interface BoxSpec {
  size: [number, number, number]
  /** position of the pivot (pixels, relative to the feet center) */
  at: [number, number, number]
  /** the box hangs below the pivot (legs, arms) */
  hang?: boolean
  base: string
  /** paint on the front (+z) face */
  front?: Paint
  /** paint on all side faces */
  sides?: Paint
  top?: Paint
  noise?: number
  rot?: [number, number, number]
  role?: 'legA' | 'legB' | 'head' | 'arm' | 'tail'
}

const textures = new Map<string, THREE.Texture[]>()

const faceTextures = (key: string, s: BoxSpec) => {
  if (!textures.has(key)) {
    const [w, h, d] = s.size
    const n = s.noise ?? 0.05
    const side = (tw: number) => texture(tw, h, s.base, s.sides, n)
    textures.set(key, [
      side(d), // +x
      side(d), // -x
      texture(w, d, shade(s.base, 0.03), s.top, n), // top
      texture(w, d, shade(s.base, -0.08), undefined, n), // bottom
      texture(w, h, s.base, s.front ?? s.sides, n), // front
      side(w) // back
    ])
  }
  return textures.get(key)!
}

export interface MobModel {
  root: THREE.Group
  legsA: THREE.Object3D[]
  legsB: THREE.Object3D[]
  head?: THREE.Object3D
  tail?: THREE.Object3D
  materials: THREE.MeshLambertMaterial[]
  /** legs swing around x (walking animals) or y (spider) */
  swing: 'x' | 'y'
}

const P = 1 / 16

const build = (kind: MobKind, specs: BoxSpec[], scale = 1): MobModel => {
  const root = new THREE.Group()
  const body = new THREE.Group()
  body.scale.setScalar(scale)
  root.add(body)
  const model: MobModel = { root, legsA: [], legsB: [], materials: [], swing: kind === 'spider' ? 'y' : 'x' }
  specs.forEach((s, i) => {
    const [w, h, d] = s.size
    const materials = faceTextures(`${kind}-${i}`, s).map(
      map => new THREE.MeshLambertMaterial({ map })
    )
    model.materials.push(...materials)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * P, h * P, d * P), materials)
    const pivot = new THREE.Group()
    pivot.position.set(s.at[0] * P, s.at[1] * P, s.at[2] * P)
    mesh.position.y = s.hang ? (-h / 2) * P : 0
    if (s.rot) pivot.rotation.set(...s.rot)
    pivot.add(mesh)
    body.add(pivot)
    if (s.role === 'legA') model.legsA.push(pivot)
    if (s.role === 'legB') model.legsB.push(pivot)
    if (s.role === 'head') model.head = pivot
    if (s.role === 'tail') model.tail = pivot
  })
  return model
}

// ---------- paints ----------
const eyes = (color: string, y: number, x1: number, x2: number, pupil?: string): Paint => set => {
  set(x1, y, '#f2f2f2')
  set(x2, y, '#f2f2f2')
  set(x1 + 1, y, pupil ?? color)
  set(x2 - 1, y, pupil ?? color)
}

const patches = (color: string, count: number): Paint => (set, w, h) => {
  for (let i = 0; i < count; i++) {
    const cx = Math.floor(rand() * w)
    const cy = Math.floor(rand() * h)
    const r = 1 + Math.floor(rand() * 2)
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r - 1; x <= cx + r; x++) {
        if (x >= 0 && y >= 0 && x < w && y < h && rand() > 0.2) set(x, y, color)
      }
    }
  }
}

const stripes = (color: string): Paint => (set, w, h) => {
  for (let x = 1; x < w; x += 3) for (let y = 0; y < h; y++) if (rand() > 0.25) set(x, y, color)
}

const legs = (
  size: [number, number, number],
  x: number,
  y: number,
  z: number,
  base: string,
  extra: Partial<BoxSpec> = {}
): BoxSpec[] => [
  { size, at: [-x, y, z], hang: true, base, role: 'legA', ...extra },
  { size, at: [x, y, -z], hang: true, base, role: 'legA', ...extra },
  { size, at: [x, y, z], hang: true, base, role: 'legB', ...extra },
  { size, at: [-x, y, -z], hang: true, base, role: 'legB', ...extra }
]

// ---------- models ----------
const COW = '#4b3221'
const PIG = '#eba3a0'
const WOOL = '#e9e6de'
const CAT = '#e39a45'
const SKIN = '#5f8f4e'
const SPIDER = '#2b2521'

const MODELS: Record<MobKind, () => MobModel> = {
  cow: () =>
    build('cow', [
      { size: [12, 10, 18], at: [0, 17, 0], base: COW, sides: patches('#e8e4dc', 4), top: patches('#e8e4dc', 2) },
      {
        size: [8, 8, 6],
        at: [0, 21, 11],
        base: COW,
        role: 'head',
        front: (set, w, h) => {
          patches('#e8e4dc', 1)(set, w, h)
          eyes('#111', 3, 1, 6)(set, w, h)
          for (let x = 2; x < 6; x++) for (let y = 5; y < 8; y++) set(x, y, '#c99a8a')
          set(3, 6, '#5a3a33')
          set(4, 6, '#5a3a33')
        }
      },
      { size: [2, 3, 1], at: [-4, 26, 11], base: '#d8d2c4' },
      { size: [2, 3, 1], at: [4, 26, 11], base: '#d8d2c4' },
      ...legs([4, 12, 4], 4, 12, 6, COW, { sides: (set, w, h) => { for (let x = 0; x < w; x++) set(x, h - 1, '#2a1c12') } })
    ]),
  pig: () =>
    build('pig', [
      { size: [10, 8, 15], at: [0, 10, 0], base: PIG },
      {
        size: [8, 8, 7],
        at: [0, 13, 10],
        base: PIG,
        role: 'head',
        front: eyes('#111', 3, 1, 6)
      },
      {
        size: [4, 3, 1],
        at: [0, 11, 14],
        base: '#e48c8a',
        front: set => {
          set(0, 1, '#7a4040')
          set(3, 1, '#7a4040')
        }
      },
      ...legs([3, 6, 3], 3, 6, 5, PIG)
    ]),
  sheep: () =>
    build('sheep', [
      { size: [13, 11, 17], at: [0, 17, 0], base: WOOL, noise: 0.07 },
      {
        size: [6, 7, 7],
        at: [0, 21, 11],
        base: '#cfc2ae',
        role: 'head',
        front: (set, w, h) => {
          eyes('#222', 2, 0, 5)(set, w, h)
          set(2, 5, '#a89a86')
          set(3, 5, '#a89a86')
        }
      },
      ...legs([4, 12, 4], 4, 12, 6, '#cfc2ae')
    ]),
  cat: () =>
    build(
      'cat',
      [
        { size: [5, 5, 13], at: [0, 8, 0], base: CAT, sides: stripes('#b86e25'), top: stripes('#b86e25') },
        {
          size: [5, 5, 5],
          at: [0, 10, 8],
          base: CAT,
          role: 'head',
          front: set => {
            set(1, 1, '#2e8b3a')
            set(3, 1, '#2e8b3a')
            set(2, 3, '#f5b6b6')
          }
        },
        { size: [1, 2, 1], at: [-2, 13.5, 8], base: CAT },
        { size: [1, 2, 1], at: [2, 13.5, 8], base: CAT },
        { size: [1, 1, 8], at: [0, 9, -9], base: '#b86e25', role: 'tail', rot: [0.6, 0, 0] },
        ...legs([2, 6, 2], 1.5, 6, 4.5, CAT)
      ],
      0.85
    ),
  zombie: () =>
    build('zombie', [
      // legs
      { size: [4, 12, 4], at: [-2, 12, 0], hang: true, base: '#3b4150', role: 'legA' },
      { size: [4, 12, 4], at: [2, 12, 0], hang: true, base: '#3b4150', role: 'legB' },
      // torn shirt
      {
        size: [8, 12, 4],
        at: [0, 18, 0],
        base: '#6e5d4a',
        sides: (set, w, h) => {
          for (let i = 0; i < 6; i++) set(Math.floor(rand() * w), h - 1 - Math.floor(rand() * 3), SKIN)
        }
      },
      // arms stretched forward
      { size: [4, 12, 4], at: [-6, 23, 0], hang: true, base: SKIN, rot: [-Math.PI / 2, 0, 0], role: 'arm' },
      { size: [4, 12, 4], at: [6, 23, 0], hang: true, base: SKIN, rot: [-Math.PI / 2, 0, 0], role: 'arm' },
      {
        size: [8, 8, 8],
        at: [0, 28, 0],
        base: SKIN,
        role: 'head',
        front: set => {
          for (const x of [1, 2, 5, 6]) set(x, 3, '#101410')
          for (let x = 2; x < 6; x++) set(x, 6, '#3c5a30')
        }
      }
    ]),
  spider: () =>
    build('spider', [
      { size: [10, 8, 12], at: [0, 8, -7], base: SPIDER, sides: patches('#3d332c', 3), top: patches('#3d332c', 3) },
      { size: [6, 6, 6], at: [0, 7, 1], base: '#231e1b' },
      {
        size: [8, 7, 6],
        at: [0, 7.5, 6],
        base: SPIDER,
        role: 'head',
        front: set => {
          for (const [x, y] of [[1, 2], [6, 2], [2, 3], [5, 3], [3, 2], [4, 2]]) set(x, y, '#d1201a')
        }
      },
      // eight thin legs: four per side, alternating groups
      ...[-1, 1].flatMap(side =>
        [0, 1, 2, 3].map(i => ({
          size: [14, 2, 2] as [number, number, number],
          at: [side * 9, 7, 3 - i * 2.5] as [number, number, number],
          base: '#1c1816',
          rot: [0, side * (0.5 - i * 0.33), side * 0.45] as [number, number, number],
          role: (i % 2 === (side > 0 ? 0 : 1) ? 'legA' : 'legB') as BoxSpec['role']
        }))
      )
    ])
}

export const createModel = (kind: MobKind) => MODELS[kind]()

/** collision size in blocks: [width, height] */
export const SIZE: Record<MobKind, [number, number]> = {
  cow: [0.9, 1.4],
  pig: [0.8, 0.9],
  sheep: [0.9, 1.3],
  cat: [0.5, 0.7],
  zombie: [0.6, 1.95],
  spider: [1.3, 0.9]
}
