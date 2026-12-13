import * as THREE from 'three'
import Terrain, { BlockType } from '../terrain'
import Block from '../terrain/mesh/block'
import { biomeAt, surfaceY, featureAt, waterAt } from './terrain-shape'

/** 5 rows high pixel letters, '#' = block */
const GLYPHS: Record<string, string[]> = {
  I: ['###', '.#.', '.#.', '.#.', '###'],
  S: ['###', '#..', '###', '..#', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  A: ['###', '#.#', '###', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  E: ['###', '#..', '##.', '#..', '###'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#']
}

const LINES = ['ISMAIL', 'EYMEN']

export interface SpawnInfo {
  /** where the player stands (block column) */
  x: number
  z: number
  /** point the player looks at when the game starts (the name) */
  look: THREE.Vector3
  /** center for the slowly circling menu camera */
  orbit: THREE.Vector3
  /** top of the cake (fireworks start here) */
  cake: THREE.Vector3
}

const lineWidth = (text: string) =>
  [...text].reduce((w, c) => w + GLYPHS[c][0].length, 0) + text.length - 1

/** column free of trees in a small square around (x, z) */
const clearAround = (terrain: Terrain, x: number, z: number, r: number) => {
  for (let i = -r; i <= r; i++) {
    for (let k = -r; k <= r; k++) {
      if (featureAt(terrain.noise, x + i, z + k) || waterAt(terrain.noise, x + i, z + k)) return false
    }
  }
  return true
}

/** pick a spawn near (8, 8) without trees around it */
export const findSpawn = (terrain: Terrain) => {
  for (let ring = 0; ring < 40; ring++) {
    for (let i = -ring; i <= ring; i++) {
      for (const [dx, dz] of [
        [i, -ring],
        [i, ring],
        [-ring, i],
        [ring, i]
      ]) {
        const x = 8 + dx * 3
        const z = 8 + dz * 3
        if (biomeAt(terrain.noise, x, z) === 'plains' && clearAround(terrain, x, z, 3)) {
          return { x, z }
        }
      }
    }
  }
  return { x: 8, z: 8 }
}

/**
 * Builds the name in gold blocks and a cake with glowstone candles next to
 * the spawn point. Everything is a normal placed block (can be broken).
 */
export const buildBirthday = (terrain: Terrain): SpawnInfo => {
  const { x, z } = findSpawn(terrain)
  const noise = terrain.noise
  const blocks: Block[] = []
  const put = (bx: number, by: number, bz: number, type: BlockType) =>
    blocks.push(new Block(bx, by, bz, type, true))

  // ---- name: two lines of gold letters, standing north of the spawn ----
  const signZ = z - 18
  let top = 0
  // above everything between the spawn and the sign, so nothing hides it
  for (let dx = -13; dx <= 13; dx++) {
    for (let dz = signZ; dz <= z; dz += 2) {
      top = Math.max(top, surfaceY(noise, x + dx, dz))
    }
  }
  const lineHeight = 6
  const signBottom = top + 2
  LINES.forEach((text, line) => {
    const baseY = signBottom + (LINES.length - 1 - line) * lineHeight
    let cx = x - Math.floor(lineWidth(text) / 2)
    for (const c of text) {
      const glyph = GLYPHS[c]
      glyph.forEach((row, r) => {
        ;[...row].forEach((cell, col) => {
          if (cell === '#') put(cx + col, baseY + 4 - r, signZ, BlockType.gold)
        })
      })
      cx += glyph[0].length + 1
    }
  })

  // ---- cake: 5x5, sponge + icing, five glowstone candles ----
  const cakeX = x + 5
  const cakeZ = z - 5
  let ground = 0
  for (let i = -2; i <= 2; i++) {
    for (let k = -2; k <= 2; k++) {
      ground = Math.max(ground, surfaceY(noise, cakeX + i, cakeZ + k))
    }
  }
  for (let i = -2; i <= 2; i++) {
    for (let k = -2; k <= 2; k++) {
      // level the ground under the cake
      for (let y = surfaceY(noise, cakeX + i, cakeZ + k) + 1; y <= ground; y++) {
        put(cakeX + i, y, cakeZ + k, BlockType.dirt)
      }
      put(cakeX + i, ground + 1, cakeZ + k, BlockType.terracotta)
      put(cakeX + i, ground + 2, cakeZ + k, BlockType.snow)
    }
  }
  for (const [i, k] of [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1]
  ]) {
    put(cakeX + i, ground + 3, cakeZ + k, BlockType.redstone)
    put(cakeX + i, ground + 4, cakeZ + k, BlockType.glowstone)
  }

  terrain.customBlocks.push(...blocks)

  const look = new THREE.Vector3(x, signBottom + lineHeight / 2, signZ)
  return {
    x,
    z,
    look,
    orbit: new THREE.Vector3(x, top, z - 9),
    cake: new THREE.Vector3(cakeX, ground + 5, cakeZ)
  }
}
