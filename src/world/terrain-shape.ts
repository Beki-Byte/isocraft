import Noise from '../terrain/noise'

/**
 * Shape of the generated world, shared by the main thread (spawn, mobs)
 * and kept in line with the generation worker.
 */
export const BASE_Y = 30

/** y of the top (surface) block of a column */
export const surfaceY = (noise: Noise, x: number, z: number) =>
  BASE_Y +
  Math.floor(noise.get(x / noise.gap, z / noise.gap, noise.seed) * noise.amp)

/** true when a tree trunk grows in this column */
export const treeAt = (noise: Noise, x: number, z: number) => {
  const yOffset = surfaceY(noise, x, z) - BASE_Y
  const treeOffset =
    noise.get(x / noise.treeGap, z / noise.treeGap, noise.treeSeed) *
    noise.treeAmp
  const stoneOffset =
    noise.get(x / noise.stoneGap, z / noise.stoneGap, noise.stoneSeed) *
    noise.stoneAmp
  return (
    treeOffset > noise.treeThreshold &&
    yOffset >= -3 &&
    stoneOffset < noise.stoneThreshold
  )
}
