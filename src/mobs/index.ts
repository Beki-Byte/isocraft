import * as THREE from 'three'
import Terrain, { BlockType } from '../terrain'
import { createModel, MobKind, MobModel, SIZE } from './models'
import { isMobile } from '../utils'
import {
  SEA_LEVEL,
  biomeAt,
  featureAt,
  surfaceY,
  waterAt
} from '../world/terrain-shape'

/**
 * Animals (cow, pig, sheep, cat) walk around in the day; zombies and
 * spiders come at night. Everything flashes red when hit.
 */
const PASSIVE: MobKind[] = ['cow', 'pig', 'sheep', 'cat']
const HOSTILE: MobKind[] = ['zombie', 'spider']

const STATS: Record<MobKind, { hp: number; speed: number; chase?: number; damage?: number }> = {
  cow: { hp: 5, speed: 1.1 },
  pig: { hp: 5, speed: 1.2 },
  sheep: { hp: 5, speed: 1.1 },
  cat: { hp: 4, speed: 1.8 },
  zombie: { hp: 5, speed: 1.7, chase: 18, damage: 2 },
  spider: { hp: 4, speed: 2.4, chase: 16, damage: 1 }
}

// fewer on phones: every mob is drawn twice in VR
const MAX_PASSIVE = isMobile ? 5 : 7
const MAX_HOSTILE = isMobile ? 4 : 6
const GRAVITY = 25

interface Mob {
  kind: MobKind
  model: MobModel
  pos: THREE.Vector3 // feet
  vel: THREE.Vector3
  yaw: number
  hp: number
  onGround: boolean
  /** seconds of red flash left */
  hurt: number
  /** seconds a hit animal keeps running away */
  flee: number
  wanderTime: number
  walking: boolean
  attackCooldown: number
  phase: number
  dying: number
}

const tmp = new THREE.Vector3()
const box = new THREE.Box3()
const ray = new THREE.Ray()

export default class Mobs {
  constructor(scene: THREE.Scene, terrain: Terrain) {
    this.scene = scene
    this.terrain = terrain
  }

  scene: THREE.Scene
  terrain: Terrain
  list: Mob[] = []
  spawnTimer = 0
  /** puffs of white cubes when a mob disappears */
  puffs: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = []

  // ---------- world queries ----------
  /** is the block cell (x, y, z) solid? (leaves, water and torches are not) */
  solid = (x: number, y: number, z: number) => {
    const noise = this.terrain.noise
    let removed = false
    for (const b of this.terrain.column(x, z)) {
      if (b.y !== y) continue
      if (b.placed) {
        return !(
          b.type === BlockType.water ||
          b.type === BlockType.torch ||
          b.type === BlockType.leaf ||
          b.type === BlockType.spruceLeaves
        )
      }
      removed = true
    }
    if (removed) return false
    const s = surfaceY(noise, x, z)
    if (y <= s) return true
    const f = featureAt(noise, x, z)
    return !!f && y <= s + f.height
  }

  /** top of the ground under (x, z), searching down from y */
  groundBelow = (x: number, y: number, z: number) => {
    for (let cy = Math.round(y); cy > y - 40; cy--) {
      if (this.solid(x, cy, z)) return cy + 0.5
    }
    return surfaceY(this.terrain.noise, x, z) + 0.5
  }

  // ---------- spawning ----------
  private spawn = (kind: MobKind, x: number, z: number) => {
    const noise = this.terrain.noise
    let y = surfaceY(noise, x, z) + 1
    while (this.solid(x, y, z) && y < 120) y++
    const model = createModel(kind)
    const mob: Mob = {
      kind,
      model,
      pos: new THREE.Vector3(x, y - 0.5, z),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: STATS[kind].hp,
      onGround: false,
      hurt: 0,
      flee: 0,
      wanderTime: Math.random() * 3,
      walking: false,
      attackCooldown: 1,
      phase: Math.random() * 6,
      dying: 0
    }
    model.root.position.copy(mob.pos)
    this.scene.add(model.root)
    this.list.push(mob)
  }

  private trySpawn = (player: THREE.Vector3, hostile: boolean) => {
    const noise = this.terrain.noise
    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = Math.random() * Math.PI * 2
      const dist = hostile ? 14 + Math.random() * 12 : 12 + Math.random() * 16
      const x = Math.round(player.x + Math.cos(angle) * dist)
      const z = Math.round(player.z + Math.sin(angle) * dist)
      if (waterAt(noise, x, z) || featureAt(noise, x, z)) continue
      const biome = biomeAt(noise, x, z)
      let kind: MobKind
      if (hostile) {
        kind = HOSTILE[Math.random() < 0.6 ? 0 : 1]
      } else {
        // no cows in the desert, more sheep in the snow
        const choices: MobKind[] =
          biome === 'desert' ? ['cat', 'pig'] : biome === 'snow' ? ['sheep', 'sheep', 'cow', 'cat'] : PASSIVE
        kind = choices[Math.floor(Math.random() * choices.length)]
      }
      this.spawn(kind, x, z)
      return
    }
  }

  private remove = (mob: Mob, puff: boolean) => {
    this.scene.remove(mob.model.root)
    mob.model.materials.forEach(m => m.dispose())
    this.list = this.list.filter(m => m !== mob)
    if (puff) this.puff(mob.pos)
  }

  private puff = (at: THREE.Vector3) => {
    const material = new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true })
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), material)
      mesh.position.copy(at).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.3, Math.random() - 0.5))
      this.scene.add(mesh)
      this.puffs.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.5 + 0.5, (Math.random() - 0.5) * 1.5),
        life: 0.7
      })
    }
  }

  /** all monsters away (peaceful mode, or after sleeping) */
  clearHostile = () => {
    for (const mob of [...this.list]) if (HOSTILE.includes(mob.kind)) this.remove(mob, true)
  }

  /** monsters near a point go away (no dying again right after respawning) */
  clearHostileNear = (at: THREE.Vector3, radius: number) => {
    for (const mob of [...this.list]) {
      if (HOSTILE.includes(mob.kind) && mob.pos.distanceTo(at) < radius) this.remove(mob, true)
    }
  }

  clearAll = () => {
    for (const mob of [...this.list]) this.remove(mob, false)
  }

  // ---------- fighting ----------
  /** hit the mob in the crosshair; true if one was hit */
  attack = (camera: THREE.PerspectiveCamera) => {
    camera.updateMatrixWorld()
    ray.origin.copy(camera.position)
    camera.getWorldDirection(ray.direction)
    let best: Mob | null = null
    let bestDist = 4
    for (const mob of this.list) {
      if (mob.dying) continue
      const [w, h] = SIZE[mob.kind]
      box.min.set(mob.pos.x - w / 2 - 0.1, mob.pos.y, mob.pos.z - w / 2 - 0.1)
      box.max.set(mob.pos.x + w / 2 + 0.1, mob.pos.y + h, mob.pos.z + w / 2 + 0.1)
      const hit = ray.intersectBox(box, tmp)
      if (hit) {
        const d = hit.distanceTo(camera.position)
        if (d < bestDist) {
          bestDist = d
          best = mob
        }
      }
    }
    if (!best) return false
    if (best.hurt > 0.15) return true // still flashing from the last hit
    best.hp--
    best.hurt = 0.35
    // knock back, away from the player
    const away = tmp.subVectors(best.pos, camera.position).setY(0).normalize()
    best.vel.x = away.x * 5
    best.vel.z = away.z * 5
    best.vel.y = 4.5
    best.onGround = false
    if (PASSIVE.includes(best.kind)) {
      best.flee = 4
      best.yaw = Math.atan2(away.x, away.z)
    }
    if (best.hp <= 0) best.dying = 0.8
    return true
  }

  // ---------- update ----------
  update = (
    dt: number,
    player: THREE.Vector3, // camera position
    night: boolean,
    peaceful: boolean,
    onPlayerHit: (damage: number) => void
  ) => {
    dt = Math.min(dt, 0.1)
    const feet = player.y - 1.8

    // spawn and despawn once per second
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1
      const passive = this.list.filter(m => PASSIVE.includes(m.kind)).length
      const hostile = this.list.length - passive
      if (passive < MAX_PASSIVE) this.trySpawn(player, false)
      if (night && !peaceful && hostile < MAX_HOSTILE) this.trySpawn(player, true)
      for (const mob of [...this.list]) {
        const far = Math.hypot(mob.pos.x - player.x, mob.pos.z - player.z) > 50
        const sunUp = !night && HOSTILE.includes(mob.kind) && Math.random() < 0.15
        if (far || sunUp || (peaceful && HOSTILE.includes(mob.kind))) this.remove(mob, !far)
      }
    }

    for (const mob of [...this.list]) {
      this.updateMob(mob, dt, player, feet, onPlayerHit)
    }

    // puffs
    for (const p of [...this.puffs]) {
      p.life -= dt
      p.mesh.position.addScaledVector(p.vel, dt)
      p.mesh.scale.setScalar(Math.max(0.01, p.life / 0.7))
      if (p.life <= 0) {
        this.scene.remove(p.mesh)
        p.mesh.geometry.dispose()
        this.puffs = this.puffs.filter(q => q !== p)
      }
    }
  }

  private updateMob = (
    mob: Mob,
    dt: number,
    player: THREE.Vector3,
    feet: number,
    onPlayerHit: (damage: number) => void
  ) => {
    const stats = STATS[mob.kind]
    const hostile = HOSTILE.includes(mob.kind)
    const toPlayer = tmp.set(player.x - mob.pos.x, 0, player.z - mob.pos.z)
    const dist = toPlayer.length()

    // dying: fall over, then disappear in a puff
    if (mob.dying) {
      mob.dying -= dt
      mob.model.root.rotation.z = Math.min(Math.PI / 2, mob.model.root.rotation.z + dt * 4)
      this.flash(mob, true)
      if (mob.dying <= 0) this.remove(mob, true)
      return
    }

    // ---- decide where to go ----
    let speed = 0
    if (hostile && stats.chase && dist < stats.chase) {
      mob.yaw = Math.atan2(toPlayer.x, toPlayer.z)
      speed = dist > 1.1 ? stats.speed : 0
      // attack when close
      mob.attackCooldown -= dt
      if (dist < 1.4 && Math.abs(feet - mob.pos.y) < 1.6 && mob.attackCooldown <= 0) {
        mob.attackCooldown = 1
        onPlayerHit(stats.damage ?? 1)
      }
    } else if (mob.flee > 0) {
      mob.flee -= dt
      speed = stats.speed * 2.2
    } else {
      mob.wanderTime -= dt
      if (mob.wanderTime <= 0) {
        mob.walking = Math.random() < 0.6
        mob.yaw += (Math.random() - 0.5) * Math.PI * 1.5
        mob.wanderTime = 2 + Math.random() * 4
      }
      speed = mob.walking ? stats.speed : 0
      // cats like to stay near the player
      if (mob.kind === 'cat' && dist > 6 && dist < 20 && Math.random() < 0.01) {
        mob.yaw = Math.atan2(toPlayer.x, toPlayer.z)
        mob.walking = true
      }
    }

    // ---- move ----
    const onKnockback = !mob.onGround && (Math.abs(mob.vel.x) > 0.5 || Math.abs(mob.vel.z) > 0.5)
    if (!onKnockback) {
      mob.vel.x = Math.sin(mob.yaw) * speed
      mob.vel.z = Math.cos(mob.yaw) * speed
    }

    const noise = this.terrain.noise
    const [, height] = SIZE[mob.kind]
    const nx = mob.pos.x + mob.vel.x * dt
    const nz = mob.pos.z + mob.vel.z * dt
    // look a bit ahead so mobs stop before walls instead of inside them
    const ax = Math.round(mob.pos.x + Math.sign(mob.vel.x) * 0.45 + mob.vel.x * dt)
    const az = Math.round(mob.pos.z + Math.sign(mob.vel.z) * 0.45 + mob.vel.z * dt)
    const baseY = Math.round(mob.pos.y + 0.01)
    const blocked = (x: number, z: number) => {
      for (let y = baseY; y <= Math.round(mob.pos.y + height - 0.1); y++) {
        if (this.solid(x, y, z)) return true
      }
      return false
    }
    const wallX = blocked(ax, Math.round(mob.pos.z))
    const wallZ = blocked(Math.round(mob.pos.x), az)
    // animals don't walk into lakes
    const intoWater = !hostile && mob.flee <= 0 && waterAt(noise, ax, az) && !waterAt(noise, Math.round(mob.pos.x), Math.round(mob.pos.z))
    if (intoWater) {
      mob.yaw += Math.PI
      mob.walking = false
    } else {
      if (!wallX) mob.pos.x = nx
      if (!wallZ) mob.pos.z = nz
    }
    if ((wallX || wallZ) && speed > 0) {
      if (mob.kind === 'spider') {
        mob.vel.y = 3 // spiders climb walls
      } else if (mob.onGround && !this.solid(wallX ? ax : Math.round(mob.pos.x), baseY + 1, wallZ ? az : Math.round(mob.pos.z))) {
        mob.vel.y = 7 // jump onto a step
        mob.onGround = false
      } else if (!hostile) {
        mob.yaw += Math.PI / 2 + Math.random()
      }
    }

    // ---- gravity and ground ----
    const inWater = waterAt(noise, Math.round(mob.pos.x), Math.round(mob.pos.z)) && mob.pos.y < SEA_LEVEL + 0.2
    if (inWater) {
      mob.vel.y = Math.min(mob.vel.y + 30 * dt, 1.5) // float up
    } else {
      mob.vel.y -= GRAVITY * dt
    }
    const ny = mob.pos.y + mob.vel.y * dt
    const cx = Math.round(mob.pos.x)
    const cz = Math.round(mob.pos.z)
    if (mob.vel.y <= 0 && this.solid(cx, Math.round(ny - 0.5), cz)) {
      mob.pos.y = Math.round(ny - 0.5) + 0.5
      mob.vel.y = 0
      mob.onGround = true
      mob.vel.x *= 0.5
      mob.vel.z *= 0.5
    } else if (mob.vel.y > 0 && this.solid(cx, Math.round(ny + height), cz) && mob.kind !== 'spider') {
      mob.vel.y = 0
    } else {
      mob.pos.y = ny
      mob.onGround = false
    }
    // fell out of the world
    if (mob.pos.y < -10) {
      this.remove(mob, false)
      return
    }

    // ---- show ----
    const root = mob.model.root
    root.position.copy(mob.pos)
    // turn smoothly toward the walking direction
    let diff = mob.yaw - root.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    root.rotation.y += diff * Math.min(1, dt * 8)

    const moving = Math.hypot(mob.vel.x, mob.vel.z) > 0.1
    mob.phase += dt * (moving ? 9 : 0)
    const swing = moving ? Math.sin(mob.phase) * 0.6 : 0
    const axis = mob.model.swing
    for (const leg of mob.model.legsA) leg.rotation[axis] = (leg.userData.r0 ??= leg.rotation[axis]) + swing
    for (const leg of mob.model.legsB) leg.rotation[axis] = (leg.userData.r0 ??= leg.rotation[axis]) - swing
    if (mob.model.tail) mob.model.tail.rotation.y = Math.sin(performance.now() / 300) * 0.4

    if (mob.hurt > 0) mob.hurt -= dt
    this.flash(mob, mob.hurt > 0)
  }

  /** red tint while hurt */
  private flash = (mob: Mob, on: boolean) => {
    const value = on ? 0.85 : 0
    if (mob.model.root.userData.flash === value) return
    mob.model.root.userData.flash = value
    for (const m of mob.model.materials) {
      m.emissive.setRGB(value, 0, 0)
      m.color.setRGB(1, on ? 0.25 : 1, on ? 0.25 : 1)
    }
  }
}
