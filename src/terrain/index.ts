import * as THREE from 'three'
import Materials, { MaterialType } from './mesh/materials'
import Block from './mesh/block'
import Highlight from './highlight'
import Noise from './noise'

import Generate from './worker/generate?worker'
import { geometryFor } from './mesh/geometry'
import { featureAt, surfaceType, surfaceY, undergroundType } from '../world/terrain-shape'
import { isMobile } from '../utils'

import { BlockType } from './block-type'
export { BlockType }
export default class Terrain {
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.scene = scene
    this.camera = camera
    this.maxCount =
      (this.distance * this.chunkSize * 2 + this.chunkSize) ** 2 + 500
    this.highlight = new Highlight(scene, camera, this)
    this.scene.add(this.cloud)

    // generate worker callback handler
    this.generateWorker.onmessage = (
      msg: MessageEvent<{
        idMap: Map<string, number>
        arrays: ArrayLike<number>[]
        blocksCount: number[]
      }>
    ) => {
      this.idMap = msg.data.idMap
      this.blocksCount = msg.data.blocksCount

      for (let i = 0; i < msg.data.arrays.length; i++) {
        this.blocks[i].instanceMatrix = new THREE.InstancedBufferAttribute(
          (this.blocks[i].instanceMatrix.array = msg.data.arrays[i]),
          16
        )
      }

      for (let i = 0; i < this.blocks.length; i++) {
        this.blocks[i].count = Math.min(
          this.blocksCount[i],
          this.blocks[i].instanceMatrix.count
        )
        this.blocks[i].instanceMatrix.needsUpdate = true
      }
    }
  }
  // core properties
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  distance = isMobile ? 2 : 3
  chunkSize = 24

  // terrain properties
  maxCount: number
  chunk = new THREE.Vector2(0, 0)
  previousChunk = new THREE.Vector2(0, 0)
  noise = new Noise()

  // materials
  materials = new Materials()
  materialType = [
    MaterialType.grass,
    MaterialType.sand,
    MaterialType.tree,
    MaterialType.leaf,
    MaterialType.dirt,
    MaterialType.stone,
    MaterialType.coal,
    MaterialType.wood,
    MaterialType.diamond,
    MaterialType.quartz,
    MaterialType.glass,
    MaterialType.bedrock,
    MaterialType.bricks,
    MaterialType.cobblestone,
    MaterialType.stoneBricks,
    MaterialType.mossyCobblestone,
    MaterialType.birchPlanks,
    MaterialType.sprucePlanks,
    MaterialType.bookshelf,
    MaterialType.sandstone,
    MaterialType.snow,
    MaterialType.ice,
    MaterialType.obsidian,
    MaterialType.gold,
    MaterialType.iron,
    MaterialType.emerald,
    MaterialType.lapis,
    MaterialType.redstone,
    MaterialType.glowstone,
    MaterialType.tnt,
    MaterialType.pumpkin,
    MaterialType.melon,
    MaterialType.hay,
    MaterialType.terracotta,
    MaterialType.clay,
    MaterialType.gravel,
    MaterialType.water,
    MaterialType.lava,
    MaterialType.cactus,
    MaterialType.spruceLog,
    MaterialType.spruceLeaves,
    MaterialType.ironOre,
    MaterialType.goldOre,
    MaterialType.diamondOre,
    MaterialType.redstoneOre,
    MaterialType.bed,
    MaterialType.craftingTable,
    MaterialType.furnace,
    MaterialType.jackOLantern,
    MaterialType.table,
    MaterialType.chair,
    MaterialType.torch,
    MaterialType.snowyGrass
  ]

  // other properties
  blocks: THREE.InstancedMesh[] = []
  blocksCount: number[] = []
  // share of maxCount reserved per block type (new building blocks: ~700+ each)
  blocksFactor = (() => {
    const f = [
      1, 1, 0.1, 0.7, 0.1, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1,
      ...new Array(24).fill(0.05),
      // water, lava, cactus, spruce log, spruce leaves
      0.6, 0.05, 0.05, 0.1, 0.7,
      // ores
      0.03, 0.03, 0.03, 0.03,
      // furniture
      ...new Array(7).fill(0.03),
      // snowy grass: surface of the snow biome
      1
    ]
    return f
  })()

  customBlocks: Block[] = []
  highlight: Highlight

  idMap = new Map<string, number>()
  generateWorker = new Generate()

  // cloud
  cloud = new THREE.InstancedMesh(
    new THREE.BoxGeometry(20, 5, 14),
    new THREE.MeshStandardMaterial({
      transparent: true,
      color: 0xffffff,
      opacity: 0.4
    }),
    1000
  )
  cloudCount = 0
  cloudGap = 5

  getCount = (type: BlockType) => {
    return this.blocksCount[type]
  }

  setCount = (type: BlockType) => {
    this.blocksCount[type] = this.blocksCount[type] + 1
    this.blocks[type].count = Math.min(
      this.blocksCount[type],
      this.blocks[type].instanceMatrix.count
    )
  }

  /** true when this block type has no free instance slot left */
  isFull = (type: BlockType) =>
    this.getCount(type) >= this.blocks[type].instanceMatrix.count

  initBlocks = () => {
    // reset
    for (const block of this.blocks) {
      this.scene.remove(block)
    }
    this.blocks = []

    // create instance meshes
    for (let i = 0; i < this.materialType.length; i++) {
      let block = new THREE.InstancedMesh(
        geometryFor(i),
        this.materials.get(this.materialType[i]),
        Math.floor(this.maxCount * this.blocksFactor[i])
      )
      block.name = BlockType[i]
      this.blocks.push(block)
      this.scene.add(block)
    }

    this.blocksCount = new Array(this.materialType.length).fill(0)
  }

  resetBlocks = () => {
    // reest count and instance matrix
    for (let i = 0; i < this.blocks.length; i++) {
      this.blocks[i].instanceMatrix = new THREE.InstancedBufferAttribute(
        new Float32Array(Math.floor(this.maxCount * this.blocksFactor[i]) * 16),
        16
      )
    }
  }

  generate = () => {
    this.blocksCount = new Array(this.blocks.length).fill(0)
    // post work to generate worker
    this.generateWorker.postMessage({
      distance: this.distance,
      chunk: this.chunk,
      noiseSeed: this.noise.seed,
      treeSeed: this.noise.treeSeed,
      stoneSeed: this.noise.stoneSeed,
      coalSeed: this.noise.coalSeed,
      leafSeed: this.noise.leafSeed,
      idMap: new Map<string, number>(),
      blocksFactor: this.blocksFactor,
      blocksCount: this.blocksCount,
      customBlocks: this.customBlocks,
      chunkSize: this.chunkSize
    })

    // cloud

    if (this.cloudGap++ > 5) {
      this.cloudGap = 0
      this.cloud.instanceMatrix = new THREE.InstancedBufferAttribute(
        new Float32Array(1000 * 16),
        16
      )
      this.cloudCount = 0
      for (
        let x =
          -this.chunkSize * this.distance * 3 + this.chunkSize * this.chunk.x;
        x <
        this.chunkSize * this.distance * 3 +
          this.chunkSize +
          this.chunkSize * this.chunk.x;
        x += 20
      ) {
        for (
          let z =
            -this.chunkSize * this.distance * 3 + this.chunkSize * this.chunk.y;
          z <
          this.chunkSize * this.distance * 3 +
            this.chunkSize +
            this.chunkSize * this.chunk.y;
          z += 20
        ) {
          const matrix = new THREE.Matrix4()
          matrix.setPosition(x, 80 + (Math.random() - 0.5) * 30, z)

          if (Math.random() > 0.8) {
            this.cloud.setMatrixAt(this.cloudCount++, matrix)
          }
        }
      }
      this.cloud.instanceMatrix.needsUpdate = true
    }
  }

  // ---- fast lookup of placed / removed blocks ----
  private indexedArray: Block[] | null = null
  private indexedLength = 0
  private columns = new Map<string, Block[]>()

  /** placed / removed blocks of one column (x, z) */
  column = (x: number, z: number): Block[] => {
    if (this.indexedArray !== this.customBlocks) {
      this.indexedArray = this.customBlocks
      this.indexedLength = 0
      this.columns.clear()
    }
    for (; this.indexedLength < this.customBlocks.length; this.indexedLength++) {
      const b = this.customBlocks[this.indexedLength]
      const key = `${b.x}_${b.z}`
      let list = this.columns.get(key)
      if (!list) this.columns.set(key, (list = []))
      list.push(b)
    }
    return this.columns.get(`${x}_${z}`) ?? []
  }

  /** type of the block at (x, y, z), null = air (leaves of trees are not known) */
  blockTypeAt = (x: number, y: number, z: number): BlockType | null => {
    let removed = false
    let placed: BlockType | null = null
    for (const b of this.column(x, z)) {
      if (b.y !== y) continue
      if (b.placed) placed = b.type
      else removed = true
    }
    if (placed !== null) return placed
    if (removed) return null
    const s = surfaceY(this.noise, x, z)
    if (y === s) return surfaceType(this.noise, x, z)
    if (y < s) return undergroundType(this.noise, x, y, z)
    const f = featureAt(this.noise, x, z)
    return f && y <= s + f.height ? f.trunk : null
  }

  /** is the block cell (x, y, z) solid? (leaves, water and torches are not) */
  solidAt = (x: number, y: number, z: number) => {
    let removed = false
    for (const b of this.column(x, z)) {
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
    const s = surfaceY(this.noise, x, z)
    if (y <= s) return true
    const f = featureAt(this.noise, x, z)
    return !!f && y <= s + f.height
  }

  /** a custom entry exists at this position (placed or removed) */
  hasCustom = (x: number, y: number, z: number) =>
    this.column(x, z).some(b => b.y === y)

  // generate adjacent blocks after removing a block (vertical infinity world)
  generateAdjacentBlocks = (position: THREE.Vector3) => {
    const { x, y, z } = position
    if (y > surfaceY(this.noise, x, z)) return

    const changed = new Set<BlockType>()
    for (const [dx, dy, dz] of [
      [0, -1, 0],
      [0, 1, 0],
      [-1, 0, 0],
      [1, 0, 0],
      [0, 0, -1],
      [0, 0, 1]
    ]) {
      const p = new THREE.Vector3(x + dx, y + dy, z + dz)
      const type = undergroundType(this.noise, p.x, p.y, p.z)
      if (this.buildBlock(p, type)) changed.add(type)
    }
    for (const type of changed) this.blocks[type].instanceMatrix.needsUpdate = true
  }

  /** reveal an underground block; false if there is nothing to reveal */
  buildBlock = (position: THREE.Vector3, type: BlockType) => {
    // only below the natural surface (above it is air)
    if (position.y >= surfaceY(this.noise, position.x, position.z) || position.y < 0) {
      return false
    }
    position.y === 0 && (type = BlockType.bedrock)
    if (this.isFull(type)) return false

    // already revealed or dug out
    if (this.hasCustom(position.x, position.y, position.z)) return false

    // build block
    this.customBlocks.push(
      new Block(position.x, position.y, position.z, type, true)
    )

    const matrix = new THREE.Matrix4()
    matrix.setPosition(position)
    this.blocks[type].setMatrixAt(this.getCount(type), matrix)
    this.blocks[type].instanceMatrix.needsUpdate = true
    this.setCount(type)
    return true
  }

  /** all block meshes except water (for aiming at blocks) */
  get solidBlocks() {
    return this.blocks.filter((_, i) => i !== BlockType.water)
  }

  update = () => {
    this.chunk.set(
      Math.floor(this.camera.position.x / this.chunkSize),
      Math.floor(this.camera.position.z / this.chunkSize)
    )

    //generate terrain when getting into new chunk
    if (
      this.chunk.x !== this.previousChunk.x ||
      this.chunk.y !== this.previousChunk.y
    ) {
      this.generate()
    }

    this.previousChunk.copy(this.chunk)

    this.highlight.update()
  }
}
