import * as THREE from 'three'
import { BlockType } from '../terrain/block-type'

/**
 * How long blocks take to break, and the cracks that grow on the block.
 */
export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword'

const B = BlockType

/** seconds with the bare hand; which tool is the right one */
const HARDNESS: Partial<Record<BlockType, [number, ToolKind | null]>> = {
  [B.leaf]: [0.3, null],
  [B.spruceLeaves]: [0.3, null],
  [B.glass]: [0.4, null],
  [B.torch]: [0.1, null],
  [B.glowstone]: [0.4, null],
  [B.grass]: [0.6, 'shovel'],
  [B.snowyGrass]: [0.6, 'shovel'],
  [B.dirt]: [0.5, 'shovel'],
  [B.sand]: [0.5, 'shovel'],
  [B.gravel]: [0.6, 'shovel'],
  [B.clay]: [0.6, 'shovel'],
  [B.snow]: [0.4, 'shovel'],
  [B.hay]: [0.5, null],
  [B.melon]: [0.7, 'axe'],
  [B.pumpkin]: [0.7, 'axe'],
  [B.jackOLantern]: [0.7, 'axe'],
  [B.cactus]: [0.4, null],
  [B.tnt]: [0.2, null],
  [B.bed]: [0.3, null],
  [B.lava]: [0.5, null],
  [B.ice]: [0.5, 'pickaxe'],
  [B.tree]: [1.4, 'axe'],
  [B.spruceLog]: [1.4, 'axe'],
  [B.wood]: [1.2, 'axe'],
  [B.birchPlanks]: [1.2, 'axe'],
  [B.sprucePlanks]: [1.2, 'axe'],
  [B.bookshelf]: [1.0, 'axe'],
  [B.craftingTable]: [1.4, 'axe'],
  [B.table]: [1.0, 'axe'],
  [B.chair]: [1.0, 'axe'],
  [B.obsidian]: [6, 'pickaxe'],
  [B.bedrock]: [Infinity, null]
}

/** blocks not listed: stone-like */
const STONE: [number, ToolKind] = [2.2, 'pickaxe']
const METAL: [number, ToolKind] = [3, 'pickaxe']
const METALS = [B.gold, B.iron, B.diamond, B.emerald, B.lapis, B.redstone]

export type Material = 'wood' | 'stone' | 'iron' | 'gold' | 'diamond'
/** how much faster the right tool is */
export const SPEED: Record<Material, number> = {
  wood: 2,
  stone: 4,
  iron: 6,
  diamond: 8,
  gold: 12
}

export const breakTime = (
  type: BlockType,
  tool: { kind: ToolKind; material: Material } | null
) => {
  const [time, right] = HARDNESS[type] ?? (METALS.includes(type) ? METAL : STONE)
  if (!isFinite(time)) return time
  let speed = 1
  if (tool && right && tool.kind === right) speed = SPEED[tool.material]
  // a sword cuts leaves and cactus quickly
  if (tool?.kind === 'sword' && (type === B.leaf || type === B.spruceLeaves || type === B.cactus)) {
    speed = 3
  }
  return time / speed
}

// ---------- cracks ----------
/** crack pixels in the order they appear */
const crackPixels = (() => {
  let seed = 3
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const pts: [number, number][] = []
  const seen = new Set<string>()
  // a few random walks from the middle outwards
  const heads: [number, number][] = [[8, 8]]
  while (pts.length < 110 && heads.length) {
    const i = Math.floor(rand() * heads.length)
    let [x, y] = heads[i]
    const dx = Math.round(rand() * 2 - 1)
    const dy = Math.round(rand() * 2 - 1)
    x = Math.max(0, Math.min(15, x + (dx || 1)))
    y = Math.max(0, Math.min(15, y + dy))
    heads[i] = [x, y]
    const key = `${x},${y}`
    if (!seen.has(key)) {
      seen.add(key)
      pts.push([x, y])
    }
    if (rand() < 0.12 && heads.length < 7) heads.push([x, y])
    if (x === 0 || x === 15) heads.splice(i, 1)
  }
  return pts
})()

const crackTextures = Array.from({ length: 10 }, (_, stage) => {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const ctx = c.getContext('2d')!
  const n = Math.round(((stage + 1) / 10) * crackPixels.length)
  ctx.fillStyle = 'rgba(15, 15, 15, 0.85)'
  for (const [x, y] of crackPixels.slice(0, n)) ctx.fillRect(x, y, 1, 1)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  return t
})

/** box drawn over the block that is being broken */
export class Cracks {
  constructor(scene: THREE.Scene) {
    this.mesh.visible = false
    this.mesh.renderOrder = 5
    scene.add(this.mesh)
  }

  material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  mesh = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), this.material)

  show = (at: THREE.Vector3 | null, progress: number) => {
    if (!at || progress <= 0) {
      this.mesh.visible = false
      return
    }
    const stage = Math.min(9, Math.floor(progress * 10))
    if (this.material.map !== crackTextures[stage]) {
      this.material.map = crackTextures[stage]
      this.material.needsUpdate = true
    }
    this.mesh.position.copy(at)
    this.mesh.visible = true
  }
}
