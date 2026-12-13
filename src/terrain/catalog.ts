import { BlockType } from '.'

import tex_bedrock from '../static/textures/block/bedrock.png'
import tex_birch_planks from '../static/textures/block/birch_planks.png'
import tex_bookshelf from '../static/textures/block/bookshelf.png'
import tex_bricks from '../static/textures/block/bricks.png'
import tex_clay from '../static/textures/block/clay.png'
import tex_coal_ore from '../static/textures/block/coal_ore.png'
import tex_cobblestone from '../static/textures/block/cobblestone.png'
import tex_diamond_block from '../static/textures/block/diamond_block.png'
import tex_dirt from '../static/textures/block/dirt.png'
import tex_emerald_block from '../static/textures/block/emerald_block.png'
import tex_glass from '../static/textures/block/glass.png'
import tex_glowstone from '../static/textures/block/glowstone.png'
import tex_gold_block from '../static/textures/block/gold_block.png'
import tex_grass_block_side from '../static/textures/block/grass_block_side.png'
import tex_gravel from '../static/textures/block/gravel.png'
import tex_hay_block_side from '../static/textures/block/hay_block_side.png'
import tex_ice from '../static/textures/block/ice.png'
import tex_iron_block from '../static/textures/block/iron_block.png'
import tex_lapis_block from '../static/textures/block/lapis_block.png'
import tex_melon_side from '../static/textures/block/melon_side.png'
import tex_mossy_cobblestone from '../static/textures/block/mossy_cobblestone.png'
import tex_oak_leaves from '../static/textures/block/oak_leaves.png'
import tex_oak_log from '../static/textures/block/oak_log.png'
import tex_oak_planks from '../static/textures/block/oak_planks.png'
import tex_obsidian from '../static/textures/block/obsidian.png'
import tex_pumpkin_side from '../static/textures/block/pumpkin_side.png'
import tex_quartz_block_side from '../static/textures/block/quartz_block_side.png'
import tex_redstone_block from '../static/textures/block/redstone_block.png'
import tex_sand from '../static/textures/block/sand.png'
import tex_sandstone from '../static/textures/block/sandstone.png'
import tex_snow from '../static/textures/block/snow.png'
import tex_spruce_planks from '../static/textures/block/spruce_planks.png'
import tex_stone from '../static/textures/block/stone.png'
import tex_stone_bricks from '../static/textures/block/stone_bricks.png'
import tex_terracotta from '../static/textures/block/terracotta.png'
import tex_tnt_side from '../static/textures/block/tnt_side.png'
import tex_grass_block_top from '../static/textures/block/grass_block_top.png'
import tex_oak_log_top from '../static/textures/block/oak_log_top.png'
import tex_pumpkin_top from '../static/textures/block/pumpkin_top.png'
import tex_melon_top from '../static/textures/block/melon_top.png'
import tex_hay_block_top from '../static/textures/block/hay_block_top.png'
import tex_sandstone_top from '../static/textures/block/sandstone_top.png'
import tex_tnt_top from '../static/textures/block/tnt_top.png'
import tex_quartz_block_top from '../static/textures/block/quartz_block_top.png'
import { isoIcon, ICONS } from '../ui/icons'
import { FLINT, KINDS, MATERIALS, itemPicture, toolId, toolName, toolPicture } from '../game/items'
import tex_cactus_side from '../static/textures/block/cactus_side.png'
import tex_cactus_top from '../static/textures/block/cactus_top.png'
import tex_spruce_log from '../static/textures/block/spruce_log.png'
import tex_spruce_log_top from '../static/textures/block/spruce_log_top.png'
import tex_spruce_leaves from '../static/textures/block/spruce_leaves.png'
import tex_iron_ore from '../static/textures/block/iron_ore.png'
import tex_gold_ore from '../static/textures/block/gold_ore.png'
import tex_diamond_ore from '../static/textures/block/diamond_ore.png'
import tex_redstone_ore from '../static/textures/block/redstone_ore.png'
import tex_crafting_front from '../static/textures/block/crafting_table_front.png'
import tex_crafting_top from '../static/textures/block/crafting_table_top.png'
import tex_furnace_front from '../static/textures/block/furnace_front.png'
import tex_furnace_top from '../static/textures/block/furnace_top.png'
import tex_jack from '../static/textures/block/jack_o_lantern.png'
import tex_torch from '../static/textures/block/torch.png'
import { lavaTexture, bedTopTexture, bedSideTexture } from './mesh/procedural'

// the leaf texture is grey and coloured green in the game
const LEAF_TINT = 'sepia(1) hue-rotate(55deg) saturate(5) brightness(0.8)'
const SPRUCE_TINT = 'sepia(1) hue-rotate(70deg) saturate(2.2) brightness(0.7)'
const GRASS_TINT = 'sepia(1) hue-rotate(50deg) saturate(3.5) brightness(0.85)'

export type Category = 'natur' | 'bauen' | 'edel' | 'moebel' | 'werkzeug'

export interface BlockInfo {
  type: BlockType
  name: string
  icon: string
  category: Category
  /** CSS filter for grey textures that are tinted in the game */
  tint?: string
  /** texture of the top face (inventory picture) */
  top?: string
  topTint?: string
  /** the icon is a flat picture, not a block */
  flat?: boolean
}

/** every block the player can place, in inventory order */
export const BLOCKS: BlockInfo[] = [
  // Natur
  { type: BlockType.grass, name: 'Gras', icon: tex_grass_block_side, category: 'natur', top: tex_grass_block_top, topTint: GRASS_TINT },
  { type: BlockType.dirt, name: 'Erde', icon: tex_dirt, category: 'natur' },
  { type: BlockType.sand, name: 'Sand', icon: tex_sand, category: 'natur' },
  { type: BlockType.gravel, name: 'Kies', icon: tex_gravel, category: 'natur' },
  { type: BlockType.clay, name: 'Ton', icon: tex_clay, category: 'natur' },
  { type: BlockType.stone, name: 'Stein', icon: tex_stone, category: 'natur' },
  { type: BlockType.coal, name: 'Kohleerz', icon: tex_coal_ore, category: 'natur' },
  { type: BlockType.tree, name: 'Baumstamm', icon: tex_oak_log, category: 'natur', top: tex_oak_log_top },
  { type: BlockType.leaf, name: 'Blätter', icon: tex_oak_leaves, category: 'natur', tint: LEAF_TINT },
  { type: BlockType.snow, name: 'Schnee', icon: tex_snow, category: 'natur' },
  { type: BlockType.ice, name: 'Eis', icon: tex_ice, category: 'natur' },
  { type: BlockType.pumpkin, name: 'Kürbis', icon: tex_pumpkin_side, category: 'natur', top: tex_pumpkin_top },
  { type: BlockType.melon, name: 'Melone', icon: tex_melon_side, category: 'natur', top: tex_melon_top },
  { type: BlockType.hay, name: 'Heuballen', icon: tex_hay_block_side, category: 'natur', top: tex_hay_block_top },
  { type: BlockType.cactus, name: 'Kaktus', icon: tex_cactus_side, category: 'natur', top: tex_cactus_top },
  { type: BlockType.spruceLog, name: 'Fichtenstamm', icon: tex_spruce_log, category: 'natur', top: tex_spruce_log_top },
  { type: BlockType.spruceLeaves, name: 'Fichtennadeln', icon: tex_spruce_leaves, category: 'natur', tint: SPRUCE_TINT },
  { type: BlockType.lava, name: 'Lava', icon: lavaTexture.url, category: 'natur' },
  { type: BlockType.bedrock, name: 'Grundgestein', icon: tex_bedrock, category: 'natur' },
  // Bauen
  { type: BlockType.wood, name: 'Eichenholz', icon: tex_oak_planks, category: 'bauen' },
  { type: BlockType.birchPlanks, name: 'Birkenholz', icon: tex_birch_planks, category: 'bauen' },
  { type: BlockType.sprucePlanks, name: 'Fichtenholz', icon: tex_spruce_planks, category: 'bauen' },
  { type: BlockType.cobblestone, name: 'Bruchstein', icon: tex_cobblestone, category: 'bauen' },
  { type: BlockType.mossyCobblestone, name: 'Moos-Bruchstein', icon: tex_mossy_cobblestone, category: 'bauen' },
  { type: BlockType.stoneBricks, name: 'Steinziegel', icon: tex_stone_bricks, category: 'bauen' },
  { type: BlockType.bricks, name: 'Ziegel', icon: tex_bricks, category: 'bauen' },
  { type: BlockType.sandstone, name: 'Sandstein', icon: tex_sandstone, category: 'bauen', top: tex_sandstone_top },
  { type: BlockType.terracotta, name: 'Terrakotta', icon: tex_terracotta, category: 'bauen' },
  { type: BlockType.quartz, name: 'Quarz', icon: tex_quartz_block_side, category: 'bauen', top: tex_quartz_block_top },
  { type: BlockType.glass, name: 'Glas', icon: tex_glass, category: 'bauen' },
  { type: BlockType.bookshelf, name: 'Bücherregal', icon: tex_bookshelf, category: 'bauen', top: tex_oak_planks },
  { type: BlockType.glowstone, name: 'Leuchtstein', icon: tex_glowstone, category: 'bauen' },
  { type: BlockType.tnt, name: 'TNT', icon: tex_tnt_side, category: 'bauen', top: tex_tnt_top },
  { type: BlockType.obsidian, name: 'Obsidian', icon: tex_obsidian, category: 'bauen' },
  // Edel
  { type: BlockType.diamond, name: 'Diamant', icon: tex_diamond_block, category: 'edel' },
  { type: BlockType.gold, name: 'Gold', icon: tex_gold_block, category: 'edel' },
  { type: BlockType.iron, name: 'Eisen', icon: tex_iron_block, category: 'edel' },
  { type: BlockType.emerald, name: 'Smaragd', icon: tex_emerald_block, category: 'edel' },
  { type: BlockType.lapis, name: 'Lapis', icon: tex_lapis_block, category: 'edel' },
  { type: BlockType.redstone, name: 'Redstone', icon: tex_redstone_block, category: 'edel' },
  { type: BlockType.ironOre, name: 'Eisenerz', icon: tex_iron_ore, category: 'edel' },
  { type: BlockType.goldOre, name: 'Golderz', icon: tex_gold_ore, category: 'edel' },
  { type: BlockType.diamondOre, name: 'Diamanterz', icon: tex_diamond_ore, category: 'edel' },
  { type: BlockType.redstoneOre, name: 'Redstone-Erz', icon: tex_redstone_ore, category: 'edel' },
  // Möbel
  { type: BlockType.bed, name: 'Bett', icon: bedSideTexture.url, top: bedTopTexture.url, category: 'moebel' },
  { type: BlockType.craftingTable, name: 'Werkbank', icon: tex_crafting_front, top: tex_crafting_top, category: 'moebel' },
  { type: BlockType.furnace, name: 'Ofen', icon: tex_furnace_front, top: tex_furnace_top, category: 'moebel' },
  { type: BlockType.table, name: 'Tisch', icon: ICONS.table, category: 'moebel', flat: true },
  { type: BlockType.chair, name: 'Stuhl', icon: ICONS.chair, category: 'moebel', flat: true },
  { type: BlockType.torch, name: 'Fackel', icon: tex_torch, category: 'moebel', flat: true },
  { type: BlockType.jackOLantern, name: 'Kürbislaterne', icon: tex_jack, top: tex_pumpkin_top, category: 'moebel' },
  { type: BlockType.bookshelf, name: 'Bücherregal', icon: tex_bookshelf, category: 'moebel', top: tex_oak_planks },
  // Werkzeuge und Waffen: each kind from wood to diamond
  ...KINDS.flatMap(kind =>
    MATERIALS.map(material => ({
      type: toolId(kind, material),
      name: toolName({ kind, material }),
      icon: toolPicture({ kind, material }),
      category: 'werkzeug' as Category,
      flat: true
    }))
  ),
  { type: FLINT, name: 'Feuerzeug', icon: itemPicture(FLINT), category: 'werkzeug', flat: true }
]

export const CATEGORIES: { id: Category; label: string; icon: BlockType }[] = [
  { id: 'natur', label: 'Natur', icon: BlockType.grass },
  { id: 'bauen', label: 'Bauen', icon: BlockType.bricks },
  { id: 'edel', label: 'Edel', icon: BlockType.diamond },
  { id: 'moebel', label: 'Möbel', icon: BlockType.bed },
  { id: 'werkzeug', label: 'Werkzeuge und Waffen', icon: toolId('pickaxe', 'diamond') }
]

/** isometric pictures, filled in once the textures are loaded */
export const isoIcons = new Map<BlockType, string>()
/** counts up whenever new pictures are ready (for redrawing) */
export const iconVersion = { value: 0 }

export const loadIsoIcons = () =>
  Promise.all(
    BLOCKS.filter(b => !b.flat).map(b =>
      isoIcon(b.icon, b.top ?? b.icon, b.tint ?? '', b.topTint ?? b.tint ?? '').then(url => {
        isoIcons.set(b.type, url)
      })
    )
  ).then(() => {
    iconVersion.value++
  })

/** best available picture of a block */
export const iconOf = (type: BlockType) => isoIcons.get(type) ?? blockInfo(type)?.icon ?? ''

export const blockInfo = (type: BlockType) => BLOCKS.find(b => b.type === type)

export const DEFAULT_HOTBAR: BlockType[] = [
  BlockType.grass,
  BlockType.stone,
  BlockType.tree,
  BlockType.wood,
  BlockType.bricks,
  BlockType.glass,
  BlockType.gold,
  toolId('pickaxe', 'diamond'),
  toolId('sword', 'diamond')
]

const KEY = 'hotbar'

export const loadHotbar = (): BlockType[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (
      Array.isArray(saved) &&
      saved.length === DEFAULT_HOTBAR.length &&
      saved.every(t => blockInfo(t))
    ) {
      return saved
    }
  } catch {}
  return [...DEFAULT_HOTBAR]
}

export const saveHotbar = (hotbar: BlockType[]) => {
  localStorage.setItem(KEY, JSON.stringify(hotbar))
}
