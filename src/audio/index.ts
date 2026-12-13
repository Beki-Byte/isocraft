import * as THREE from 'three'
import hal3 from './musics/hal3.ogg'
import { BlockType } from '../terrain'

/** which sound the newer blocks use (index into sourceSet) */
const STONE = 5
const WOOD = 2
const SAND = 1
const GRASS = 0
const DIRT = 4
const LEAF = 3
const SOUND_GROUP: Partial<Record<BlockType, number>> = {
  [BlockType.bricks]: STONE,
  [BlockType.cobblestone]: STONE,
  [BlockType.stoneBricks]: STONE,
  [BlockType.mossyCobblestone]: STONE,
  [BlockType.birchPlanks]: WOOD,
  [BlockType.sprucePlanks]: WOOD,
  [BlockType.bookshelf]: WOOD,
  [BlockType.sandstone]: STONE,
  [BlockType.snow]: SAND,
  [BlockType.ice]: STONE,
  [BlockType.obsidian]: STONE,
  [BlockType.gold]: STONE,
  [BlockType.iron]: STONE,
  [BlockType.emerald]: STONE,
  [BlockType.lapis]: STONE,
  [BlockType.redstone]: STONE,
  [BlockType.glowstone]: STONE,
  [BlockType.tnt]: GRASS,
  [BlockType.pumpkin]: WOOD,
  [BlockType.melon]: WOOD,
  [BlockType.hay]: GRASS,
  [BlockType.terracotta]: STONE,
  [BlockType.clay]: DIRT,
  [BlockType.gravel]: DIRT,
  [BlockType.lava]: STONE,
  [BlockType.cactus]: LEAF,
  [BlockType.spruceLog]: WOOD,
  [BlockType.spruceLeaves]: LEAF,
  [BlockType.ironOre]: STONE,
  [BlockType.goldOre]: STONE,
  [BlockType.diamondOre]: STONE,
  [BlockType.redstoneOre]: STONE,
  [BlockType.bed]: LEAF,
  [BlockType.craftingTable]: WOOD,
  [BlockType.furnace]: STONE,
  [BlockType.jackOLantern]: WOOD,
  [BlockType.table]: WOOD,
  [BlockType.chair]: WOOD,
  [BlockType.torch]: WOOD,
  [BlockType.snowyGrass]: GRASS
}

import grass1 from './blocks/grass1.ogg'
import grass2 from './blocks/grass2.ogg'
import grass3 from './blocks/grass3.ogg'
import grass4 from './blocks/grass4.ogg'

import sand1 from './blocks/sand1.ogg'
import sand2 from './blocks/sand2.ogg'
import sand3 from './blocks/sand3.ogg'
import sand4 from './blocks/sand4.ogg'

import stone1 from './blocks/stone1.ogg'
import stone2 from './blocks/stone2.ogg'
import stone3 from './blocks/stone3.ogg'
import stone4 from './blocks/stone4.ogg'

import dirt1 from './blocks/dirt1.ogg'
import dirt2 from './blocks/dirt2.ogg'
import dirt3 from './blocks/dirt3.ogg'
import dirt4 from './blocks/dirt4.ogg'

import tree1 from './blocks/tree1.ogg'
import tree2 from './blocks/tree2.ogg'
import tree3 from './blocks/tree3.ogg'
import tree4 from './blocks/tree4.ogg'

import leaf1 from './blocks/leaf1.ogg'
import leaf2 from './blocks/leaf2.ogg'
import leaf3 from './blocks/leaf3.ogg'
import leaf4 from './blocks/leaf4.ogg'
import { isMobile } from '../utils'

export default class Audio {
  constructor(camera: THREE.PerspectiveCamera) {
    const listener = new THREE.AudioListener()
    this.listener = listener
    const audioLoader = new THREE.AudioLoader()
    camera.add(listener)

    // load bgm (not on phones: the decoded song alone needs ~70 MB memory)
    const bgm = new THREE.Audio(listener)
    if (!isMobile) this.bgm = bgm
    bgm.autoplay = false
    !isMobile && audioLoader.load(hal3, buffer => {
      bgm.setBuffer(buffer)
      bgm.setVolume(0.1)
      bgm.setLoop(true)
      if (bgm.isPlaying) {
        bgm.pause()
        bgm.play()
      }
    })


    // load sound effect
    for (const types of this.sourceSet) {
      const audios: THREE.Audio[] = []
      for (const type of types) {
        audioLoader.load(type, buffer => {
          const audio = new THREE.Audio(listener!)
          audio.setBuffer(buffer)
          audio.setVolume(0.15)
          audios.push(audio)
        })
      }
      this.soundSet.push(audios)
    }
  }

  disabled = false
  listener?: THREE.AudioListener
  bgm?: THREE.Audio

  /** phones need the audio started from a tap */
  unlock = () => {
    const ctx = this.listener?.context
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
  }

  /** music runs while playing (called every frame) */
  sync = (playing: boolean) => {
    const bgm = this.bgm
    if (!bgm || !bgm.buffer) return
    const want = playing && !this.disabled
    if (want && !bgm.isPlaying) bgm.play()
    else if (!want && bgm.isPlaying) bgm.pause()
  }

  sourceSet = [
    [grass1, grass2, grass3, grass4],
    [sand1, sand2, sand3, sand4],
    [tree1, tree2, tree3, tree4],
    [leaf1, leaf2, leaf3, leaf4],
    [dirt1, dirt2, dirt3, dirt4],
    [stone1, stone2, stone3, stone4],
    [stone1, stone2, stone3, stone4],
    [tree1, tree2, tree3, tree4],
    [stone1, stone2, stone3, stone4],
    [stone1, stone2, stone3, stone4],
    [stone1, stone2, stone3, stone4]
  ]

  soundSet: THREE.Audio[][] = []

  index = 0

  playSound(type: BlockType) {
    if (!this.disabled) {
      this.index++ === 3 && (this.index = 0)
      const sound = this.soundSet[SOUND_GROUP[type] ?? type]?.[this.index]
      if (sound && !sound.isPlaying) sound.play()
    }
  }
}
