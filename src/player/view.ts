import * as THREE from 'three'
import Terrain from '../terrain'
import { createFigure, Figure, normalizeSkin, skinTexture } from './model'
import { outfitById } from './skins'
import { geometryFor } from '../terrain/mesh/geometry'
import { isItem, toolOf, toolPicture } from '../game/items'
import { itemGeometry } from '../ui/hand'
import { BlockType } from '../terrain/block-type'

/**
 * The player figure and where the picture is taken from:
 * first person, behind the figure or in front of it (like F5 in the game).
 */
export type ViewMode = 'first' | 'back' | 'front'
const ORDER: ViewMode[] = ['back', 'front', 'first']
const DISTANCE = 4

const partyHat = () => {
  const g = new THREE.ConeGeometry(2.6 / 16, 7 / 16, 4)
  g.rotateY(Math.PI / 4)
  const m = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({ color: 0xe53935 })
  )
  m.position.y = (8 + 3.5) / 16
  return m
}

export default class PlayerView {
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, terrain: Terrain) {
    this.scene = scene
    this.camera = camera
    this.terrain = terrain
    this.mode = (localStorage.getItem('view') as ViewMode) || 'back'
    if (!ORDER.includes(this.mode)) this.mode = 'back'
    this.figure = createFigure(this.texture)
    this.figure.root.scale.setScalar(0.9)
    scene.add(this.figure.root)
    this.applyOutfit()
  }

  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  terrain: Terrain
  mode: ViewMode
  figure: Figure
  texture = skinTexture(document.createElement('canvas'))
  hat?: THREE.Mesh
  /** the camera the picture is taken with */
  viewCamera = new THREE.PerspectiveCamera()
  /** actual distance to the figure (smaller in front of walls) */
  distance = 0

  // animation
  lastPos = new THREE.Vector3()
  walk = 0
  swingTime = 1
  heldType: BlockType | null = null
  held = new THREE.Mesh()

  // ---------- outfit ----------
  outfitId = localStorage.getItem('outfit') || 'abenteurer'

  /** listeners (outfit preview) */
  onSkinChange: (canvas: HTMLCanvasElement, partyHat: boolean) => void = () => {}

  applyOutfit = () => {
    if (this.outfitId === 'eigener') {
      const data = localStorage.getItem('custom-skin')
      if (data) {
        const img = new Image()
        img.onload = () => this.setSkin(normalizeSkin(img), false)
        img.src = data
        return
      }
      this.outfitId = 'abenteurer'
    }
    const outfit = outfitById(this.outfitId)
    this.setSkin(outfit.canvas(), !!outfit.partyHat)
  }

  private setSkin = (canvas: HTMLCanvasElement, hat: boolean) => {
    this.texture.image = canvas
    this.texture.needsUpdate = true
    if (hat && !this.hat) {
      this.hat = partyHat()
      this.figure.head.add(this.hat)
    }
    if (this.hat) this.hat.visible = hat
    this.onSkinChange(canvas, hat)
  }

  chooseOutfit = (id: string) => {
    this.outfitId = id
    localStorage.setItem('outfit', id)
    this.applyOutfit()
  }

  /** own skin file (64x64 or old 64x32 PNG); false if the picture doesn't fit */
  loadSkinFile = (file: File) =>
    new Promise<boolean>(resolve => {
      const reader = new FileReader()
      reader.onload = () => {
        const img = new Image()
        img.onload = () => {
          if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) {
            resolve(false)
            return
          }
          const canvas = normalizeSkin(img)
          localStorage.setItem('custom-skin', canvas.toDataURL())
          this.outfitId = 'eigener'
          localStorage.setItem('outfit', 'eigener')
          this.setSkin(canvas, false)
          resolve(true)
        }
        img.onerror = () => resolve(false)
        img.src = String(reader.result)
      }
      reader.readAsDataURL(file)
    })

  // ---------- view ----------
  nextView = () => {
    this.mode = ORDER[(ORDER.indexOf(this.mode) + 1) % ORDER.length]
    localStorage.setItem('view', this.mode)
  }

  get thirdPerson() {
    return this.mode !== 'first'
  }

  swing = () => {
    this.swingTime = 0
  }

  /** camera that is used for the picture (and for aiming in the view from behind) */
  update = (dt: number, show: boolean, held: BlockType) => {
    const cam = this.camera
    const visible = show && this.thirdPerson
    this.figure.root.visible = visible
    if (!visible) {
      this.distance = 0
      return cam
    }

    // ---- figure follows the player ----
    const euler = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ')
    const feet = cam.position.clone()
    feet.y -= 1.8
    const root = this.figure.root
    root.position.copy(feet)
    root.rotation.y = euler.y + Math.PI
    this.figure.head.rotation.x = -euler.x * 0.8

    const moved = Math.hypot(cam.position.x - this.lastPos.x, cam.position.z - this.lastPos.z)
    this.lastPos.copy(cam.position)
    const speed = dt > 0 ? moved / dt : 0
    this.walk += dt * Math.min(speed, 8) * 2.2
    const amount = Math.min(1, speed / 3) * 0.8
    const s = Math.sin(this.walk) * amount
    this.figure.rightLeg.rotation.x = s
    this.figure.leftLeg.rotation.x = -s
    this.figure.leftArm.rotation.x = s * 0.8
    this.swingTime = Math.min(1, this.swingTime + dt * 4)
    const hit = Math.sin(this.swingTime * Math.PI)
    this.figure.rightArm.rotation.x = -s * 0.8 - hit * 1.4 - (this.heldType !== null ? 0.25 : 0)

    // ---- item in the hand ----
    if (held !== this.heldType) {
      this.heldType = held
      this.figure.handSlot.remove(this.held)
      this.held = new THREE.Mesh()
      if (isItem(held)) {
        const tool = toolOf(held)
        if (tool) itemGeometry(toolPicture(tool)).then(g => (this.held.geometry = g))
        this.held.material = new THREE.MeshLambertMaterial({ vertexColors: true })
        this.held.scale.setScalar(0.6)
        this.held.rotation.set(0, Math.PI / 2, -Math.PI / 4)
        this.held.position.set(0, 0.1, 0.15)
      } else {
        this.held.geometry = geometryFor(held)
        this.held.material = this.terrain.materials.get(this.terrain.materialType[held])
        this.held.scale.setScalar(0.3)
        this.held.position.set(0, 0, 0.1)
      }
      this.figure.handSlot.add(this.held)
    }

    // ---- camera behind or in front, not through walls ----
    const eye = cam.position
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion)
    const dir = this.mode === 'back' ? forward.clone().negate() : forward.clone()
    let dist = 0
    const p = new THREE.Vector3()
    for (let d = 0.25; d <= DISTANCE; d += 0.25) {
      p.copy(eye).addScaledVector(dir, d)
      if (this.terrain.solidAt(Math.round(p.x), Math.round(p.y), Math.round(p.z))) break
      dist = d
    }
    dist = Math.max(0, dist - 0.2)
    this.distance = dist
    const v = this.viewCamera
    v.fov = cam.fov
    v.aspect = cam.aspect
    v.near = cam.near
    v.far = cam.far
    v.updateProjectionMatrix()
    v.position.copy(eye).addScaledVector(dir, dist)
    if (this.mode === 'back') {
      v.quaternion.copy(cam.quaternion)
    } else {
      v.lookAt(eye)
    }
    v.updateMatrixWorld()
    return v
  }
}
