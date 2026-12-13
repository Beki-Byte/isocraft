import Noise from '../terrain/noise'
import { BlockType } from '../terrain/block-type'

/**
 * Shape of the generated world. Used by the generation worker, the player
 * collision, the block highlight, digging and the animals / monsters, so
 * all of them agree on where the ground is.
 */
export const BASE_Y = 30
/** water surface: lakes fill every column whose ground is lower */
export const SEA_LEVEL = 26
/** below this height digging can hit lava */
export const LAVA_DEPTH = 16

export type Biome = 'plains' | 'desert' | 'snow'

const biomeSeed = (noise: Noise) => noise.seed * 0.37 + 0.11

export const biomeAt = (noise: Noise, x: number, z: number): Biome => {
  const b = noise.get(x / 70, z / 70, biomeSeed(noise))
  if (b < -0.2) return 'desert'
  if (b > 0.22) return 'snow'
  return 'plains'
}

/** y of the top (surface) block of a column */
export const surfaceY = (noise: Noise, x: number, z: number) =>
  BASE_Y +
  Math.floor(noise.get(x / noise.gap, z / noise.gap, noise.seed) * noise.amp)

const stoneAt = (noise: Noise, x: number, z: number) =>
  noise.get(x / noise.stoneGap, z / noise.stoneGap, noise.stoneSeed) *
    noise.stoneAmp >
  noise.stoneThreshold

/** block type of the surface block */
export const surfaceType = (noise: Noise, x: number, z: number): BlockType => {
  const y = surfaceY(noise, x, z)
  if (stoneAt(noise, x, z)) {
    const coal =
      noise.get(x / noise.coalGap, z / noise.coalGap, noise.coalSeed) *
      noise.coalAmp
    return coal > noise.coalThreshold ? BlockType.coal : BlockType.stone
  }
  if (y <= SEA_LEVEL) return BlockType.sand
  const biome = biomeAt(noise, x, z)
  if (biome === 'desert') return BlockType.sand
  if (biome === 'snow') return BlockType.snowyGrass
  return BlockType.grass
}

/** a lake covers this column (one water block at sea level) */
export const waterAt = (noise: Noise, x: number, z: number) =>
  surfaceY(noise, x, z) < SEA_LEVEL

export interface Feature {
  kind: 'oak' | 'spruce' | 'cactus'
  /** trunk height above the surface block */
  height: number
  trunk: BlockType
}

/** tree, fir or cactus growing in this column */
export const featureAt = (noise: Noise, x: number, z: number): Feature | null => {
  const treeOffset =
    noise.get(x / noise.treeGap, z / noise.treeGap, noise.treeSeed) *
    noise.treeAmp
  if (treeOffset <= noise.treeThreshold) return null
  const y = surfaceY(noise, x, z)
  if (y <= SEA_LEVEL || stoneAt(noise, x, z)) return null
  const biome = biomeAt(noise, x, z)
  if (biome === 'desert') {
    // 1 to 3 blocks, the same every time for this column
    const h = 1 + (Math.abs(Math.floor(treeOffset * 97)) % 3)
    return { kind: 'cactus', height: h, trunk: BlockType.cactus }
  }
  if (biome === 'snow') {
    return { kind: 'spruce', height: 8, trunk: BlockType.spruceLog }
  }
  return { kind: 'oak', height: noise.treeHeight, trunk: BlockType.tree }
}

/** fir shape: leaf radius per height above the surface (index = height) */
export const SPRUCE_LEAVES = [0, 0, 0, 2, 1, 2, 1, 1, 0, 0]

/**
 * Block that a newly opened underground cell gets (digging reveals the
 * blocks around the dug one, see Terrain.generateAdjacentBlocks).
 */
export const undergroundType = (
  noise: Noise,
  x: number,
  y: number,
  z: number
): BlockType => {
  if (y <= 0) return BlockType.bedrock
  const surface = surfaceY(noise, x, z)
  const depth = surface - y
  // deep down: lava pockets and ores
  if (y <= LAVA_DEPTH) {
    const lava = noise.get(x / 5, y / 5, z / 5 + noise.seed * 11)
    if (lava > 0.42) return BlockType.lava
  }
  const ore = noise.get(x / 2.3 + 100, y / 2.3, z / 2.3 + noise.seed * 7)
  if (ore > 0.45) {
    if (y <= 12) return BlockType.diamondOre
    if (y <= 18) return BlockType.goldOre
    if (y <= 22) return BlockType.redstoneOre
    return BlockType.ironOre
  }
  if (ore < -0.5 && y > 20) return BlockType.coal
  if (stoneAt(noise, x, z) || y < 23 || depth > 4) return BlockType.stone
  const top = surfaceType(noise, x, z)
  if (top === BlockType.sand) return depth > 2 ? BlockType.sandstone : BlockType.sand
  return BlockType.dirt
}
