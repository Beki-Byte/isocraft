import * as THREE from 'three'

/**
 * Blocky player figure that uses a skin picture in the usual 64x64 skin
 * layout (so own skin files work too). Looks along +z.
 */
const P = 1 / 16

type Rect = [number, number, number, number] // x, y, w, h in skin pixels

/** skin areas of one box: [u, v] of the box net, size in pixels */
interface Part {
  uv: [number, number]
  size: [number, number, number]
}

const PARTS = {
  head: { uv: [0, 0], size: [8, 8, 8] },
  hat: { uv: [32, 0], size: [8, 8, 8] },
  body: { uv: [16, 16], size: [8, 12, 4] },
  jacket: { uv: [16, 32], size: [8, 12, 4] },
  rightArm: { uv: [40, 16], size: [4, 12, 4] },
  rightSleeve: { uv: [40, 32], size: [4, 12, 4] },
  leftArm: { uv: [32, 48], size: [4, 12, 4] },
  leftSleeve: { uv: [48, 48], size: [4, 12, 4] },
  rightLeg: { uv: [0, 16], size: [4, 12, 4] },
  rightPants: { uv: [0, 32], size: [4, 12, 4] },
  leftLeg: { uv: [16, 48], size: [4, 12, 4] },
  leftPants: { uv: [0, 48], size: [4, 12, 4] }
} as Record<string, Part>

/** the six faces of a box net, in three.js face order (+x, -x, +y, -y, +z, -z) */
export const faceRects = (p: Part): { rect: Rect; flipX?: boolean; flipY?: boolean }[] => {
  const [u, v] = p.uv
  const [w, h, d] = p.size
  return [
    { rect: [u + d + w, v + d, d, h] }, // +x: the figure's left side
    { rect: [u, v + d, d, h] }, // -x: right side
    { rect: [u + d, v, w, d], flipY: true }, // top
    { rect: [u + d + w, v, w, d], flipY: false }, // bottom
    { rect: [u + d, v + d, w, h] }, // front
    { rect: [u + 2 * d + w, v + d, w, h] } // back
  ]
}

const boxWithSkinUV = (p: Part, grow = 0) => {
  const [w, h, d] = p.size
  const g = new THREE.BoxGeometry((w + grow) * P, (h + grow) * P, (d + grow) * P)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  faceRects(p).forEach((f, face) => {
    const [x, y, rw, rh] = f.rect
    for (let i = 0; i < 4; i++) {
      const k = face * 4 + i
      let a = uv.getX(k)
      let b = uv.getY(k)
      if (f.flipX) a = 1 - a
      if (f.flipY) b = 1 - b
      uv.setXY(k, (x + a * rw) / 64, 1 - (y + (1 - b) * rh) / 64)
    }
  })
  return g
}

export interface Figure {
  root: THREE.Group
  head: THREE.Object3D
  rightArm: THREE.Object3D
  leftArm: THREE.Object3D
  rightLeg: THREE.Object3D
  leftLeg: THREE.Object3D
  /** the item or block goes in here */
  handSlot: THREE.Object3D
  material: THREE.MeshLambertMaterial
  overlay: THREE.MeshLambertMaterial
}

export const createFigure = (texture: THREE.Texture): Figure => {
  const material = new THREE.MeshLambertMaterial({ map: texture })
  const overlay = new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
  const root = new THREE.Group()

  const limb = (
    base: string,
    layer: string,
    pivot: [number, number, number],
    hang: boolean
  ) => {
    const group = new THREE.Group()
    group.position.set(pivot[0] * P, pivot[1] * P, pivot[2] * P)
    const part = PARTS[base]
    const inner = new THREE.Mesh(boxWithSkinUV(part), material)
    const outer = new THREE.Mesh(boxWithSkinUV(PARTS[layer], 0.5), overlay)
    const y = hang ? (-part.size[1] / 2) * P : (part.size[1] / 2) * P
    inner.position.y = y
    outer.position.y = y
    group.add(inner, outer)
    root.add(group)
    return group
  }

  const rightLeg = limb('rightLeg', 'rightPants', [-2, 12, 0], true)
  const leftLeg = limb('leftLeg', 'leftPants', [2, 12, 0], true)
  const body = limb('body', 'jacket', [0, 12, 0], false)
  void body
  const rightArm = limb('rightArm', 'rightSleeve', [-6, 24, 0], true)
  const leftArm = limb('leftArm', 'leftSleeve', [6, 24, 0], true)
  const head = limb('head', 'hat', [0, 24, 0], false)

  // item in the right hand, at the end of the arm
  const handSlot = new THREE.Group()
  handSlot.position.set(0, -11 * P, 2 * P)
  rightArm.add(handSlot)

  return { root, head, rightArm, leftArm, rightLeg, leftLeg, handSlot, material, overlay }
}

/** skin texture from a canvas or image, crisp pixels */
export const skinTexture = (source: HTMLCanvasElement | HTMLImageElement) => {
  const t = new THREE.Texture(source)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

/**
 * Old skins are 64x32: copy the right arm and leg to the left side,
 * so every skin becomes the 64x64 layout.
 */
export const normalizeSkin = (img: HTMLImageElement) => {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  if (img.height === 32) {
    ctx.drawImage(img, 0, 0, 64, 32)
    ctx.drawImage(c, 0, 16, 16, 16, 16, 48, 16, 16) // leg
    ctx.drawImage(c, 40, 16, 16, 16, 32, 48, 16, 16) // arm
  } else {
    ctx.drawImage(img, 0, 0, 64, 64)
  }
  return c
}

export { PARTS }
