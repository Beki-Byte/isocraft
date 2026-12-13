import * as THREE from 'three'
import Block from '../mesh/block'
import Noise from '../noise'

import { BlockType } from '../block-type'
import {
  SEA_LEVEL,
  SPRUCE_LEAVES,
  featureAt,
  surfaceType,
  surfaceY,
  waterAt
} from '../../world/terrain-shape'

const matrix = new THREE.Matrix4()
const noise = new Noise()
const blocks: THREE.InstancedMesh[] = []

const geometry = new THREE.BoxGeometry()

let isFirstRun = true

onmessage = (
  msg: MessageEvent<{
    distance: number
    chunk: THREE.Vector2
    noiseSeed: number
    treeSeed: number
    stoneSeed: number
    coalSeed: number
    leafSeed: number
    idMap: Map<string, number>
    blocksFactor: number[]
    blocksCount: number[]
    customBlocks: Block[]
    chunkSize: number
  }>
) => {
  // let p1 = performance.now()
  const {
    distance,
    chunk,
    noiseSeed,
    idMap,
    blocksFactor,
    treeSeed,
    stoneSeed,
    coalSeed,
    leafSeed,
    customBlocks,
    blocksCount,
    chunkSize
  } = msg.data

  const maxCount = (distance * chunkSize * 2 + chunkSize) ** 2 + 500

  if (isFirstRun) {
    for (let i = 0; i < blocksCount.length; i++) {
      let block = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshBasicMaterial(),
        Math.floor(maxCount * blocksFactor[i])
      )
      blocks.push(block)
    }

    isFirstRun = false
  }

  noise.seed = noiseSeed
  noise.treeSeed = treeSeed
  noise.stoneSeed = stoneSeed
  noise.coalSeed = coalSeed
  noise.leafSeed = leafSeed

  for (let i = 0; i < blocks.length; i++) {
    blocks[i].instanceMatrix = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.floor(maxCount * blocksFactor[i]) * 16),
      16
    )
  }

  const put = (type: BlockType, x: number, y: number, z: number) => {
    // a full buffer just drops the block (better than breaking the world)
    if (blocksCount[type] >= blocks[type].instanceMatrix.count) return
    idMap.set(`${x}_${y}_${z}`, blocksCount[type])
    matrix.setPosition(x, y, z)
    blocks[type].setMatrixAt(blocksCount[type]++, matrix)
  }

  for (
    let x = -chunkSize * distance + chunkSize * chunk.x;
    x < chunkSize * distance + chunkSize + chunkSize * chunk.x;
    x++
  ) {
    for (
      let z = -chunkSize * distance + chunkSize * chunk.y;
      z < chunkSize * distance + chunkSize + chunkSize * chunk.y;
      z++
    ) {
      const top = surfaceY(noise, x, z)
      const type = surfaceType(noise, x, z)
      put(type, x, top, z)

      // lake: one water block at sea level
      if (waterAt(noise, x, z)) put(BlockType.water, x, SEA_LEVEL, z)

      const feature = featureAt(noise, x, z)
      if (feature) {
        for (let i = 1; i <= feature.height; i++) {
          put(feature.trunk, x, top + i, z)
        }
        if (feature.kind === 'oak') {
          // leaf
          for (let i = -3; i < 3; i++) {
            for (let j = -3; j < 3; j++) {
              for (let k = -3; k < 3; k++) {
                if (i === 0 && k === 0) {
                  continue
                }
                const leafOffset =
                  noise.get(
                    (x + i + j) / noise.leafGap,
                    (z + k) / noise.leafGap,
                    noise.leafSeed
                  ) * noise.leafAmp
                if (leafOffset > noise.leafThreshold) {
                  put(BlockType.leaf, x + i, top + noise.treeHeight + j, z + k)
                }
              }
            }
          }
        } else if (feature.kind === 'spruce') {
          // cone of needles, pointed top
          for (let h = 2; h < SPRUCE_LEAVES.length; h++) {
            const r = SPRUCE_LEAVES[h]
            for (let i = -r; i <= r; i++) {
              for (let k = -r; k <= r; k++) {
                if (i === 0 && k === 0 && h <= feature.height) continue
                if (r === 2 && Math.abs(i) === 2 && Math.abs(k) === 2) continue
                put(BlockType.spruceLeaves, x + i, top + h, z + k)
              }
            }
          }
        }
      }
    }
  }

  for (const block of customBlocks) {
    if (
      block.x > -chunkSize * distance + chunkSize * chunk.x &&
      block.x < chunkSize * distance + chunkSize + chunkSize * chunk.x &&
      block.z > -chunkSize * distance + chunkSize * chunk.y &&
      block.z < chunkSize * distance + chunkSize + chunkSize * chunk.y
    ) {
      if (block.placed) {
        // placed blocks
        if (blocksCount[block.type] >= blocks[block.type].instanceMatrix.count) continue
        matrix.makeRotationY(((block.rot ?? 0) * Math.PI) / 2)
        matrix.setPosition(block.x, block.y, block.z)
        blocks[block.type].setMatrixAt(blocksCount[block.type]++, matrix)
      } else {
        // removed blocks
        const id = idMap.get(`${block.x}_${block.y}_${block.z}`)
        if (id === undefined) continue

        blocks[block.type].setMatrixAt(
          id!,
          new THREE.Matrix4().set(
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          )
        )
      }
    }
  }

  const arrays = blocks.map(block => block.instanceMatrix.array)
  // hand the buffers over instead of copying them (faster on phones);
  // the next run makes new ones anyway
  ;(self as any).postMessage(
    { idMap, arrays, blocksCount },
    arrays.map(a => (a as Float32Array).buffer)
  )
  // console.log(performance.now() - p1)
}
