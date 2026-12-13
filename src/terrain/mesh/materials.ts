import * as THREE from 'three'
import stone from '../../static/textures/block/stone.png'
import coal_ore from '../../static/textures/block/coal_ore.png'
import iron_ore from '../../static/textures/block/iron_ore.png'
import grass_side from '../../static/textures/block/grass_block_side.png'
import grass_top_green from '../../static/textures/block/grass_top_green.png'
import dirt from '../../static/textures/block/dirt.png'
import oak_log from '../../static/textures/block/oak_log.png'
import oak_log_top from '../../static/textures/block/oak_log_top.png'
import oak_leaves from '../../static/textures/block/oak_leaves.png'
import sand from '../../static/textures/block/sand.png'
// import water from '../../static/textures/block/water.png'
import oak_wood from '../../static/textures/block/oak_planks.png'
import diamond from '../../static/textures/block/diamond_block.png'
import quartz from '../../static/textures/block/quartz_block_side.png'
import glass from '../../static/textures/block/glass.png'
import bedrock from '../../static/textures/block/bedrock.png'
import bricksTex from '../../static/textures/block/bricks.png'
import cobblestoneTex from '../../static/textures/block/cobblestone.png'
import stoneBricksTex from '../../static/textures/block/stone_bricks.png'
import mossyCobblestoneTex from '../../static/textures/block/mossy_cobblestone.png'
import birchPlanksTex from '../../static/textures/block/birch_planks.png'
import sprucePlanksTex from '../../static/textures/block/spruce_planks.png'
import bookshelfTex from '../../static/textures/block/bookshelf.png'
import sandstoneTex from '../../static/textures/block/sandstone.png'
import sandstoneTopTex from '../../static/textures/block/sandstone_top.png'
import sandstoneBottomTex from '../../static/textures/block/sandstone_bottom.png'
import snowTex from '../../static/textures/block/snow.png'
import iceTex from '../../static/textures/block/ice.png'
import obsidianTex from '../../static/textures/block/obsidian.png'
import goldTex from '../../static/textures/block/gold_block.png'
import ironTex from '../../static/textures/block/iron_block.png'
import emeraldTex from '../../static/textures/block/emerald_block.png'
import lapisTex from '../../static/textures/block/lapis_block.png'
import redstoneTex from '../../static/textures/block/redstone_block.png'
import glowstoneTex from '../../static/textures/block/glowstone.png'
import tntSideTex from '../../static/textures/block/tnt_side.png'
import tntTopTex from '../../static/textures/block/tnt_top.png'
import tntBottomTex from '../../static/textures/block/tnt_bottom.png'
import pumpkinSideTex from '../../static/textures/block/pumpkin_side.png'
import pumpkinTopTex from '../../static/textures/block/pumpkin_top.png'
import melonSideTex from '../../static/textures/block/melon_side.png'
import melonTopTex from '../../static/textures/block/melon_top.png'
import haySideTex from '../../static/textures/block/hay_block_side.png'
import hayTopTex from '../../static/textures/block/hay_block_top.png'
import terracottaTex from '../../static/textures/block/terracotta.png'
import clayTex from '../../static/textures/block/clay.png'
import gravelTex from '../../static/textures/block/gravel.png'
import waterTex from '../../static/textures/block/water.png'
import cactusSideTex from '../../static/textures/block/cactus_side.png'
import cactusTopTex from '../../static/textures/block/cactus_top.png'
import cactusBottomTex from '../../static/textures/block/cactus_bottom.png'
import spruceLogTex from '../../static/textures/block/spruce_log.png'
import spruceLogTopTex from '../../static/textures/block/spruce_log_top.png'
import spruceLeavesTex from '../../static/textures/block/spruce_leaves.png'
import ironOreTex from '../../static/textures/block/iron_ore.png'
import goldOreTex from '../../static/textures/block/gold_ore.png'
import diamondOreTex from '../../static/textures/block/diamond_ore.png'
import redstoneOreTex from '../../static/textures/block/redstone_ore.png'
import craftingTopTex from '../../static/textures/block/crafting_table_top.png'
import craftingSideTex from '../../static/textures/block/crafting_table_side.png'
import craftingFrontTex from '../../static/textures/block/crafting_table_front.png'
import furnaceFrontTex from '../../static/textures/block/furnace_front.png'
import furnaceSideTex from '../../static/textures/block/furnace_side.png'
import furnaceTopTex from '../../static/textures/block/furnace_top.png'
import jackTex from '../../static/textures/block/jack_o_lantern.png'
import torchTex from '../../static/textures/block/torch.png'
import grassSnowTex from '../../static/textures/block/grass_block_snow.png'
import { lavaTexture, bedTopTexture, bedSideTexture } from './procedural'

export enum MaterialType {
  bricks = 'bricks',
  cobblestone = 'cobblestone',
  stoneBricks = 'stoneBricks',
  mossyCobblestone = 'mossyCobblestone',
  birchPlanks = 'birchPlanks',
  sprucePlanks = 'sprucePlanks',
  bookshelf = 'bookshelf',
  sandstone = 'sandstone',
  snow = 'snow',
  ice = 'ice',
  obsidian = 'obsidian',
  gold = 'gold',
  iron = 'iron',
  emerald = 'emerald',
  lapis = 'lapis',
  redstone = 'redstone',
  glowstone = 'glowstone',
  tnt = 'tnt',
  pumpkin = 'pumpkin',
  melon = 'melon',
  hay = 'hay',
  terracotta = 'terracotta',
  clay = 'clay',
  gravel = 'gravel',
  water = 'water',
  lava = 'lava',
  cactus = 'cactus',
  spruceLog = 'spruceLog',
  spruceLeaves = 'spruceLeaves',
  ironOre = 'ironOre',
  goldOre = 'goldOre',
  diamondOre = 'diamondOre',
  redstoneOre = 'redstoneOre',
  bed = 'bed',
  craftingTable = 'craftingTable',
  furnace = 'furnace',
  jackOLantern = 'jackOLantern',
  table = 'table',
  chair = 'chair',
  torch = 'torch',
  snowyGrass = 'snowyGrass',
  grass = 'grass',
  dirt = 'dirt',
  tree = 'tree',
  leaf = 'leaf',
  sand = 'sand',
  // water = 'water',
  stone = 'stone',
  coal = 'coal',
  wood = 'wood',
  diamond = 'diamond',
  quartz = 'quartz',
  glass = 'glass',
  bedrock = 'bedrock'
}
let loader = new THREE.TextureLoader()

// ---- extra building blocks (placeable, not generated in the world) ----
const tex = (url: string) => {
  const t = loader.load(url)
  t.magFilter = THREE.NearestFilter
  return t
}
const mat = (url: string, options: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ map: tex(url), ...options })
/** box faces: +x, -x, +y (top), -y (bottom), +z, -z */
const sided = (side: string, top: string, bottom = top) => {
  const s = mat(side)
  return [s, s, mat(top), mat(bottom), s, s]
}

// load texture
const grassTopMaterial = loader.load(grass_top_green)
const grassMaterial = loader.load(grass_side)
const treeMaterial = loader.load(oak_log)
const treeTopMaterial = loader.load(oak_log_top)
const dirtMaterial = loader.load(dirt)
const stoneMaterial = loader.load(stone)
const coalMaterial = loader.load(coal_ore)
const ironMaterial = loader.load(iron_ore)
const leafMaterial = loader.load(oak_leaves)
const sandMaterial = loader.load(sand)
// const waterMaterial = loader.load(water)
const woodMaterial = loader.load(oak_wood)
const diamondMaterial = loader.load(diamond)
const quartzMaterial = loader.load(quartz)
const glassMaterial = loader.load(glass)
const bedrockMaterial = loader.load(bedrock)

// pixelate texture
grassTopMaterial.magFilter = THREE.NearestFilter
grassMaterial.magFilter = THREE.NearestFilter
treeMaterial.magFilter = THREE.NearestFilter
treeTopMaterial.magFilter = THREE.NearestFilter
dirtMaterial.magFilter = THREE.NearestFilter
stoneMaterial.magFilter = THREE.NearestFilter
coalMaterial.magFilter = THREE.NearestFilter
ironMaterial.magFilter = THREE.NearestFilter
leafMaterial.magFilter = THREE.NearestFilter
sandMaterial.magFilter = THREE.NearestFilter
// waterMaterial.magFilter = THREE.NearestFilter
woodMaterial.magFilter = THREE.NearestFilter
diamondMaterial.magFilter = THREE.NearestFilter
quartzMaterial.magFilter = THREE.NearestFilter
glassMaterial.magFilter = THREE.NearestFilter
bedrockMaterial.magFilter = THREE.NearestFilter

export default class Materials {
  materials = {
    grass: [
      new THREE.MeshStandardMaterial({ map: grassMaterial }),
      new THREE.MeshStandardMaterial({ map: grassMaterial }),
      new THREE.MeshStandardMaterial({
        map: grassTopMaterial
      }),
      new THREE.MeshStandardMaterial({ map: dirtMaterial }),
      new THREE.MeshStandardMaterial({ map: grassMaterial }),
      new THREE.MeshStandardMaterial({ map: grassMaterial })
    ],
    dirt: new THREE.MeshStandardMaterial({ map: dirtMaterial }),
    sand: new THREE.MeshStandardMaterial({ map: sandMaterial }),
    tree: [
      new THREE.MeshStandardMaterial({ map: treeMaterial }),
      new THREE.MeshStandardMaterial({ map: treeMaterial }),
      new THREE.MeshStandardMaterial({ map: treeTopMaterial }),
      new THREE.MeshStandardMaterial({ map: treeTopMaterial }),
      new THREE.MeshStandardMaterial({ map: treeMaterial }),
      new THREE.MeshStandardMaterial({ map: treeMaterial })
    ],
    leaf: new THREE.MeshStandardMaterial({
      map: leafMaterial,
      color: new THREE.Color(0, 1, 0),
      transparent: true
    }),
    // water: new THREE.MeshStandardMaterial({
    //   map: waterMaterial,
    //   transparent: true,
    //   opacity: 0.7
    // }),
    stone: new THREE.MeshStandardMaterial({ map: stoneMaterial }),
    coal: new THREE.MeshStandardMaterial({ map: coalMaterial }),
    wood: new THREE.MeshStandardMaterial({ map: woodMaterial }),
    diamond: new THREE.MeshStandardMaterial({ map: diamondMaterial }),
    quartz: new THREE.MeshStandardMaterial({ map: quartzMaterial }),
    glass: new THREE.MeshStandardMaterial({
      map: glassMaterial,
      transparent: true
    }),
    bedrock: new THREE.MeshStandardMaterial({ map: bedrockMaterial }),

    bricks: mat(bricksTex),
    cobblestone: mat(cobblestoneTex),
    stoneBricks: mat(stoneBricksTex),
    mossyCobblestone: mat(mossyCobblestoneTex),
    birchPlanks: mat(birchPlanksTex),
    sprucePlanks: mat(sprucePlanksTex),
    bookshelf: sided(bookshelfTex, oak_wood),
    sandstone: sided(sandstoneTex, sandstoneTopTex, sandstoneBottomTex),
    snow: mat(snowTex),
    ice: mat(iceTex, { transparent: true, opacity: 0.8 }),
    obsidian: mat(obsidianTex),
    gold: mat(goldTex),
    iron: mat(ironTex),
    emerald: mat(emeraldTex),
    lapis: mat(lapisTex),
    redstone: mat(redstoneTex),
    glowstone: mat(glowstoneTex, { emissive: new THREE.Color(0x553311) }),
    tnt: sided(tntSideTex, tntTopTex, tntBottomTex),
    pumpkin: sided(pumpkinSideTex, pumpkinTopTex),
    melon: sided(melonSideTex, melonTopTex),
    hay: sided(haySideTex, hayTopTex),
    terracotta: mat(terracottaTex),
    clay: mat(clayTex),
    gravel: mat(gravelTex),

    // ---- generated world ----
    // the water texture is grey and coloured blue in the game
    water: mat(waterTex, {
      color: new THREE.Color(0x5a9bff),
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    }),
    lava: new THREE.MeshStandardMaterial({
      map: lavaTexture.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: lavaTexture.texture
    }),
    cactus: sided(cactusSideTex, cactusTopTex, cactusBottomTex),
    spruceLog: sided(spruceLogTex, spruceLogTopTex),
    spruceLeaves: mat(spruceLeavesTex, {
      color: new THREE.Color(0x619961),
      transparent: true
    }),
    ironOre: mat(ironOreTex),
    goldOre: mat(goldOreTex),
    diamondOre: mat(diamondOreTex),
    redstoneOre: mat(redstoneOreTex),

    // ---- furniture (front faces +z) ----
    bed: [
      new THREE.MeshStandardMaterial({ map: bedSideTexture.texture }),
      new THREE.MeshStandardMaterial({ map: bedSideTexture.texture }),
      new THREE.MeshStandardMaterial({ map: bedTopTexture.texture }),
      mat(oak_wood),
      new THREE.MeshStandardMaterial({ map: bedSideTexture.texture }),
      new THREE.MeshStandardMaterial({ map: bedSideTexture.texture })
    ],
    craftingTable: [
      mat(craftingSideTex),
      mat(craftingSideTex),
      mat(craftingTopTex),
      mat(oak_wood),
      mat(craftingFrontTex),
      mat(craftingSideTex)
    ],
    furnace: [
      mat(furnaceSideTex),
      mat(furnaceSideTex),
      mat(furnaceTopTex),
      mat(furnaceTopTex),
      mat(furnaceFrontTex),
      mat(furnaceSideTex)
    ],
    jackOLantern: [
      mat(pumpkinSideTex),
      mat(pumpkinSideTex),
      mat(pumpkinTopTex),
      mat(pumpkinTopTex),
      mat(jackTex, { emissive: new THREE.Color(0x6a4a10) }),
      mat(pumpkinSideTex)
    ],
    table: mat(oak_wood),
    chair: mat(oak_wood),
    torch: mat(torchTex, {
      transparent: true,
      alphaTest: 0.5,
      emissive: new THREE.Color(0x996633)
    }),
    snowyGrass: [
      mat(grassSnowTex),
      mat(grassSnowTex),
      mat(snowTex),
      mat(dirt),
      mat(grassSnowTex),
      mat(grassSnowTex)
    ]
  }

  get = (
    type: MaterialType
  ): THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] => {
    return this.materials[type]
  }
}
