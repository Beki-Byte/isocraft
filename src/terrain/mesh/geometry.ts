import * as THREE from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils'
import { BlockType } from '../block-type'

const P = 1 / 16

/** box of w x h x d pixels whose lower corner is at (x, y, z) pixels */
const box = (x: number, y: number, z: number, w: number, h: number, d: number) => {
  const g = new THREE.BoxGeometry(w * P, h * P, d * P)
  g.translate((x + w / 2) * P - 0.5, (y + h / 2) * P - 0.5, (z + d / 2) * P - 0.5)
  return g
}

/** map the UVs of all faces to one pixel rectangle of the texture */
const cropUV = (g: THREE.BufferGeometry, u0: number, v0: number, u1: number, v1: number) => {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0))
  }
  return g
}

const cube = new THREE.BoxGeometry()

const special: Partial<Record<BlockType, THREE.BufferGeometry>> = {
  // low bed (9 pixels high)
  [BlockType.bed]: box(0, 0, 0, 16, 9, 16),
  // table: top plate on four legs
  [BlockType.table]: mergeBufferGeometries([
    box(0, 13, 0, 16, 3, 16),
    box(1, 0, 1, 2, 13, 2),
    box(13, 0, 1, 2, 13, 2),
    box(1, 0, 13, 2, 13, 2),
    box(13, 0, 13, 2, 13, 2)
  ])!,
  // chair: seat, legs and a back rest on the -z side
  [BlockType.chair]: mergeBufferGeometries([
    box(2, 7, 2, 12, 2, 12),
    box(2, 0, 2, 2, 7, 2),
    box(12, 0, 2, 2, 7, 2),
    box(2, 0, 12, 2, 7, 2),
    box(12, 0, 12, 2, 7, 2),
    box(2, 9, 2, 12, 10, 2)
  ])!,
  // torch: thin stick, uses only the torch pixels of the texture
  [BlockType.torch]: cropUV(box(7, 0, 7, 2, 10, 2), 7 / 16, 0, 9 / 16, 10 / 16)
}

export const geometryFor = (type: BlockType) => special[type] ?? cube

/** blocks you can walk through / that are not full cubes for building on */
export const isFullCube = (type: BlockType) => !(type in special)
