import * as THREE from 'three'
import Terrain, { BlockType } from '../terrain'
import Block from '../terrain/mesh/block'
import { MaterialType } from '../terrain/mesh/materials'
import { surfaceY, undergroundType } from '../world/terrain-shape'

/**
 * TNT: lit with flint and steel, blinks white for 4 seconds, then blows a
 * ball of blocks away. Other TNT nearby goes off too.
 */
const RADIUS = 3.2
/** blocks that survive an explosion */
const STRONG = [BlockType.bedrock, BlockType.obsidian, BlockType.water]

interface Primed {
  pos: THREE.Vector3
  fuse: number
  start: number
  mesh: THREE.Mesh
  materials: THREE.MeshStandardMaterial[]
}

interface Smoke {
  pos: THREE.Vector3
  vel: THREE.Vector3
  life: number
  max: number
  gray: number
}

const MAX_SMOKE = 500

export default class Tnt {
  constructor(scene: THREE.Scene, terrain: Terrain) {
    this.scene = scene
    this.terrain = terrain
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(this.colors, 3))
    this.smokePoints = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.7, vertexColors: true, transparent: true, depthWrite: false })
    )
    this.smokePoints.frustumCulled = false
    scene.add(this.smokePoints)
    this.flash.visible = false
    scene.add(this.flash)
  }

  scene: THREE.Scene
  terrain: Terrain
  primed: Primed[] = []
  smoke: Smoke[] = []
  positions = new Float32Array(MAX_SMOKE * 3)
  colors = new Float32Array(MAX_SMOKE * 3)
  smokePoints: THREE.Points
  flash = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, depthWrite: false, fog: false })
  )
  flashTime = 0
  /** the world has to be built again (at most once a second) */
  dirty = false
  rebuildTimer = 0

  /** set from main.ts */
  onBlast: (at: THREE.Vector3, radius: number) => void = () => {}

  // ---------- changing the world ----------
  private removeCell = (x: number, y: number, z: number, type: BlockType) => {
    let existed = false
    for (const b of this.terrain.column(x, z)) {
      if (b.y === y) {
        existed = true
        b.placed = false
      }
    }
    if (!existed) this.terrain.customBlocks.push(new Block(x, y, z, type, false))
  }

  /** light the TNT block at this position */
  ignite = (at: THREE.Vector3, fuse = 4) => {
    const x = Math.round(at.x)
    const y = Math.round(at.y)
    const z = Math.round(at.z)
    if (this.primed.some(p => p.pos.x === x && p.pos.y === y && p.pos.z === z)) return
    this.removeCell(x, y, z, BlockType.tnt)
    this.dirty = true
    this.rebuildTimer = 0 // the block must disappear right away

    const base = this.terrain.materials.get(MaterialType.tnt)
    const materials = (Array.isArray(base) ? base : [base]).map(m => m.clone() as THREE.MeshStandardMaterial)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), materials)
    mesh.position.set(x, y, z)
    this.scene.add(mesh)
    this.primed.push({ pos: new THREE.Vector3(x, y, z), fuse, start: fuse, mesh, materials })
  }

  private explode = (at: THREE.Vector3) => {
    const removed = new Set<string>()
    const r = Math.ceil(RADIUS)
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dz = -r; dz <= r; dz++) {
          // a slightly rough ball, like the original
          if (dx * dx + dy * dy + dz * dz > RADIUS * RADIUS * (0.75 + Math.random() * 0.35)) continue
          const x = at.x + dx
          const y = at.y + dy
          const z = at.z + dz
          if (y < 1) continue
          const type = this.terrain.blockTypeAt(x, y, z)
          if (type === null || STRONG.includes(type)) continue
          if (type === BlockType.tnt) {
            // chain reaction, with a short random fuse
            this.ignite(new THREE.Vector3(x, y, z), 0.4 + Math.random() * 0.8)
            continue
          }
          this.removeCell(x, y, z, type)
          removed.add(`${x},${y},${z}`)
        }
      }
    }
    // underground: the walls of the new hole become visible (like digging)
    for (const key of removed) {
      const [x, y, z] = key.split(',').map(Number)
      for (const [nx, ny, nz] of [
        [x + 1, y, z],
        [x - 1, y, z],
        [x, y + 1, z],
        [x, y - 1, z],
        [x, y, z + 1],
        [x, y, z - 1]
      ]) {
        if (removed.has(`${nx},${ny},${nz}`) || ny < 0) continue
        if (ny >= surfaceY(this.terrain.noise, nx, nz)) continue
        if (this.terrain.hasCustom(nx, ny, nz)) continue
        const type = ny === 0 ? BlockType.bedrock : undergroundType(this.terrain.noise, nx, ny, nz)
        this.terrain.customBlocks.push(new Block(nx, ny, nz, type, true))
      }
    }
    this.dirty = true

    // flash and smoke
    this.flash.position.copy(at)
    this.flash.visible = true
    this.flashTime = 0
    for (let i = 0; i < 70 && this.smoke.length < MAX_SMOKE; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize()
      const max = 1 + Math.random() * 1.2
      this.smoke.push({
        pos: at.clone().addScaledVector(dir, Math.random() * 1.5),
        vel: dir.multiplyScalar(2 + Math.random() * 4),
        life: max,
        max,
        gray: 0.35 + Math.random() * 0.5
      })
    }
    this.onBlast(at.clone(), RADIUS)
  }

  /** everything goes away when a new world starts */
  clear = () => {
    for (const p of this.primed) this.scene.remove(p.mesh)
    this.primed = []
    this.smoke = []
  }

  update = (dt: number, running: boolean) => {
    if (running) {
      for (const p of [...this.primed]) {
        p.fuse -= dt
        // blinks white, faster near the end, and hops once when lit
        const blink = Math.floor((p.start - p.fuse) * (p.fuse < 1.5 ? 8 : 4)) % 2 === 0
        for (const m of p.materials) m.emissive.setScalar(blink ? 0.9 : 0)
        const t = p.start - p.fuse
        p.mesh.position.y = p.pos.y + Math.max(0, Math.sin(Math.min(t * 5, Math.PI))) * 0.35
        p.mesh.scale.setScalar(p.fuse < 0.3 ? 1 + (0.3 - p.fuse) * 0.6 : 1)
        if (p.fuse <= 0) {
          this.scene.remove(p.mesh)
          p.materials.forEach(m => m.dispose())
          this.primed = this.primed.filter(q => q !== p)
          this.explode(p.pos)
        }
      }
    }

    // build the world again (at most once a second, chains come in batches)
    this.rebuildTimer -= dt
    if (this.dirty && this.rebuildTimer <= 0) {
      this.dirty = false
      this.rebuildTimer = 1
      this.terrain.generate()
    }

    // flash
    if (this.flash.visible) {
      this.flashTime += dt
      const s = 1 + this.flashTime * 14
      this.flash.scale.setScalar(s)
      ;(this.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - this.flashTime * 3)
      if (this.flashTime > 0.3) this.flash.visible = false
    }

    // smoke
    for (const s of this.smoke) {
      s.life -= dt
      s.vel.multiplyScalar(1 - dt * 2.5)
      s.vel.y += dt * 0.8
      s.pos.addScaledVector(s.vel, dt)
    }
    this.smoke = this.smoke.filter(s => s.life > 0)
    for (let i = 0; i < MAX_SMOKE; i++) {
      const s = this.smoke[i]
      if (s) {
        const f = s.life / s.max
        this.positions.set([s.pos.x, s.pos.y, s.pos.z], i * 3)
        const g = s.gray * (0.5 + f * 0.5)
        this.colors.set([g, g, g], i * 3)
      } else {
        this.positions.set([0, -1000, 0], i * 3)
      }
    }
    const g = this.smokePoints.geometry
    g.attributes.position.needsUpdate = true
    g.attributes.color.needsUpdate = true
    g.setDrawRange(0, Math.max(1, this.smoke.length))
  }
}
