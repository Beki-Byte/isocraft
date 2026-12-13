import * as THREE from 'three'
import Terrain, { BlockType } from '../terrain'
import { geometryFor } from '../terrain/mesh/geometry'

/**
 * The block in the hand, bottom right in front of the camera, with a short
 * swing when breaking or building.
 */
export default class Hand {
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, terrain: Terrain) {
    this.terrain = terrain
    this.camera = camera
    // children of the camera are only drawn when the camera is in the scene
    scene.add(camera)
    this.holder.add(this.mesh)
    camera.add(this.holder)
    this.mesh.rotation.set(0.15, Math.PI / 4 + 0.35, 0)
    this.mesh.renderOrder = 10
  }

  terrain: Terrain
  camera: THREE.PerspectiveCamera
  holder = new THREE.Group()
  mesh = new THREE.Mesh()
  type: BlockType | null = null
  swingTime = 1

  /** copies of the block materials that are always drawn on top */
  private cache = new Map<BlockType, THREE.Material | THREE.Material[]>()
  private materialFor = (type: BlockType) => {
    if (!this.cache.has(type)) {
      const m = this.terrain.materials.get(this.terrain.materialType[type])
      const onTop = (x: THREE.Material) => {
        const c = x.clone()
        c.depthTest = false
        c.depthWrite = false
        return c
      }
      this.cache.set(type, Array.isArray(m) ? m.map(onTop) : onTop(m))
    }
    return this.cache.get(type)!
  }

  swing = () => {
    this.swingTime = 0
  }

  update = (dt: number, type: BlockType, visible: boolean, vr: boolean) => {
    this.holder.visible = visible
    if (!visible) return
    if (type !== this.type) {
      this.type = type
      this.mesh.geometry = geometryFor(type)
      this.mesh.material = this.materialFor(type)
    }
    // further away in the headset, so both eyes can focus on it
    const base = vr ? [0.36, -0.44, -0.95] : [0.3, -0.28, -0.62]
    const size = vr ? 0.2 : 0.22
    this.swingTime = Math.min(1, this.swingTime + dt * 4)
    const s = Math.sin(this.swingTime * Math.PI)
    this.holder.position.set(base[0] - s * 0.08, base[1] + s * 0.06, base[2] - s * 0.1)
    this.holder.rotation.set(-s * 0.6, 0, 0)
    this.holder.scale.setScalar(size)
  }
}
