import * as THREE from 'three'
import Terrain, { BlockType } from '../terrain'
import { geometryFor } from '../terrain/mesh/geometry'
import { isItem, toolOf, toolPicture } from '../game/items'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils'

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

  itemMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true,
    depthTest: false,
    depthWrite: false
  })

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
      if (isItem(type)) {
        // tools: a flat picture made thick, one little box per pixel
        this.mesh.geometry = new THREE.BufferGeometry()
        this.mesh.material = this.itemMaterial
        this.mesh.rotation.set(0.1, Math.PI - 0.55, 0.15)
        const tool = toolOf(type)
        if (tool) {
          itemGeometry(toolPicture(tool)).then(g => {
            if (this.type === type) this.mesh.geometry = g
          })
        }
      } else {
        this.mesh.geometry = geometryFor(type)
        this.mesh.material = this.materialFor(type)
        this.mesh.rotation.set(0.15, Math.PI / 4 + 0.35, 0)
      }
    }
    // further away in the headset, so both eyes can focus on it
    const base = isItem(type)
      ? vr
        ? [0.3, -0.36, -0.95]
        : [0.26, -0.2, -0.62]
      : vr
      ? [0.36, -0.44, -0.95]
      : [0.3, -0.28, -0.62]
    const size = (vr ? 0.2 : 0.22) * (isItem(type) ? 1.8 : 1)
    this.swingTime = Math.min(1, this.swingTime + dt * 4)
    const s = Math.sin(this.swingTime * Math.PI)
    this.holder.position.set(base[0] - s * 0.08, base[1] + s * 0.06, base[2] - s * 0.1)
    this.holder.rotation.set(-s * 0.6, 0, 0)
    this.holder.scale.setScalar(size)
  }
}

/** 3D model of a 16x16 item picture: every visible pixel is a small box */
const itemGeometries = new Map<string, Promise<THREE.BufferGeometry>>()
export const itemGeometry = (url: string) => {
  if (!itemGeometries.has(url)) {
    itemGeometries.set(
      url,
      new Promise(resolve => {
        const img = new Image()
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = 16
          c.height = 16
          const ctx = c.getContext('2d')!
          ctx.drawImage(img, 0, 0, 16, 16)
          const data = ctx.getImageData(0, 0, 16, 16).data
          const parts: THREE.BufferGeometry[] = []
          const color = new THREE.Color()
          for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
              const i = (y * 16 + x) * 4
              if (data[i + 3] < 128) continue
              const g = new THREE.BoxGeometry(1 / 16, 1 / 16, 1 / 16)
              g.translate((x + 0.5) / 16 - 0.5, 0.5 - (y + 0.5) / 16, 0)
              color.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255)
              const colors: number[] = []
              for (let v = 0; v < g.attributes.position.count; v++) colors.push(color.r, color.g, color.b)
              g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
              g.deleteAttribute('uv')
              g.deleteAttribute('normal')
              parts.push(g.toNonIndexed())
            }
          }
          const merged = parts.length ? mergeBufferGeometries(parts)! : new THREE.BufferGeometry()
          merged.computeVertexNormals()
          resolve(merged)
        }
        img.onerror = () => resolve(new THREE.BufferGeometry())
        img.src = url
      })
    )
  }
  return itemGeometries.get(url)!
}
