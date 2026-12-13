import { BlockType } from '../terrain/block-type'
import { Material, ToolKind } from './mining'
import flintPicture from '../static/textures/item/flint_and_steel.png'

/**
 * Tools and weapons. They share the number space of the hotbar with the
 * blocks, starting at 1000, so saved hotbars stay simple.
 */
export const ITEM_BASE = 1000
export const KINDS: ToolKind[] = ['pickaxe', 'axe', 'shovel', 'sword']
export const MATERIALS: Material[] = ['wood', 'stone', 'iron', 'gold', 'diamond']

export interface Tool {
  kind: ToolKind
  material: Material
}

export const toolId = (kind: ToolKind, material: Material) =>
  (ITEM_BASE + KINDS.indexOf(kind) * 10 + MATERIALS.indexOf(material)) as BlockType

export const isItem = (type: number) => type >= ITEM_BASE

/** flint and steel: lights TNT */
export const FLINT = (ITEM_BASE + 100) as BlockType

export const toolOf = (type: number): Tool | null => {
  if (!isItem(type)) return null
  const n = type - ITEM_BASE
  const kind = KINDS[Math.floor(n / 10)]
  const material = MATERIALS[n % 10]
  return kind && material ? { kind, material } : null
}

/** damage to animals and monsters (the hand does 1) */
const DAMAGE: Record<ToolKind, Record<Material, number>> = {
  sword: { wood: 2, stone: 3, iron: 3, gold: 2, diamond: 4 },
  axe: { wood: 2, stone: 2, iron: 3, gold: 2, diamond: 3 },
  pickaxe: { wood: 1, stone: 1, iron: 2, gold: 1, diamond: 2 },
  shovel: { wood: 1, stone: 1, iron: 1, gold: 1, diamond: 2 }
}

export const damageOf = (type: number) => {
  const tool = toolOf(type)
  return tool ? DAMAGE[tool.kind][tool.material] : 1
}

const KIND_NAME: Record<ToolKind, string> = {
  pickaxe: 'Spitzhacke',
  axe: 'Axt',
  shovel: 'Schaufel',
  sword: 'Schwert'
}
const MATERIAL_NAME: Record<Material, string> = {
  wood: 'Holz',
  stone: 'Stein',
  iron: 'Eisen',
  gold: 'Gold',
  diamond: 'Diamant'
}
export const toolName = (t: Tool) => `${MATERIAL_NAME[t.material]}-${KIND_NAME[t.kind]}`

/** file names of the item pictures in the texture pack */
const FILE_MATERIAL: Record<Material, string> = {
  wood: 'wooden',
  stone: 'stone',
  iron: 'iron',
  gold: 'golden',
  diamond: 'diamond'
}
const pictures = import.meta.globEager('../static/textures/item/*_{pickaxe,axe,shovel,sword}.png') as Record<string, { default: string }>
export const toolPicture = (t: Tool) =>
  pictures[`../static/textures/item/${FILE_MATERIAL[t.material]}_${t.kind}.png`]?.default ?? ''

/** picture of any item in the hand */
export const itemPicture = (type: number) => {
  if (type === FLINT) return flintPicture
  const tool = toolOf(type)
  return tool ? toolPicture(tool) : ''
}
