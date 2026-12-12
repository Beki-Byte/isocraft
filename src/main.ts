import * as THREE from 'three'
import Core from './core'
import Control from './control'
import Player from './player'
import Terrain, { BlockType } from './terrain'
import UI from './ui'
import Audio from './audio'
import StereoView from './vr/stereo'
import Gyro from './vr/gyro'
import GamepadInput from './gamepad'
import GamepadTest from './gamepad/test'
import { enterImmersive } from './device'
import { settings, saveSettings } from './settings'
import { state, setMode } from './state'
import { isMobile } from './utils'

import './style.css'
import './vr/vr.css'

const core = new Core()
const camera = core.camera
const scene = core.scene
const renderer = core.renderer

const player = new Player()
const audio = new Audio(camera)

const terrain = new Terrain(scene, camera)
const control = new Control(scene, camera, player, terrain, audio)

const ui = new UI(terrain, control)

// fog matching the (smaller) render distance
scene.fog = new THREE.Fog(0x87ceeb, 1, terrain.distance * 24 + 24)

document.body.classList.toggle('mobile', isMobile)

// ---------- VR ----------
const stereo = new StereoView()
const gyro = new Gyro()

// ---------- block selection ----------
const BLOCK_NAMES: Partial<Record<BlockType, string>> = {
  [BlockType.grass]: 'Gras',
  [BlockType.stone]: 'Stein',
  [BlockType.tree]: 'Baumstamm',
  [BlockType.wood]: 'Holz',
  [BlockType.diamond]: 'Diamant',
  [BlockType.quartz]: 'Quarz',
  [BlockType.glass]: 'Glas'
}
const BLOCK_COUNT = 7 // the first 7 entries of control.holdingBlocks are distinct

const selectBlock = (delta: number) => {
  let index = control.holdingIndex
  if (index >= BLOCK_COUNT) index = 0
  index = (index + delta + BLOCK_COUNT) % BLOCK_COUNT
  control.holdingIndex = index
  control.holdingBlock = control.holdingBlocks[index]

  // keep the desktop hotbar in sync
  const items = ui.bag.items
  items.forEach(item => item.classList.remove('selected'))
  items[index]?.classList.add('selected')
  ui.bag.current = index
}

const blockLabel = document.querySelector('.block-label') as HTMLDivElement
let lastBlock: BlockType | null = null
const updateBlockLabel = () => {
  if (control.holdingBlock === lastBlock) return
  lastBlock = control.holdingBlock
  const text = `Block: ${BLOCK_NAMES[control.holdingBlock] ?? '?'}`
  blockLabel.textContent = text
  stereo.setLabel(text)
}

// ---------- start / pause ----------
const playButton = document.querySelector('#play') as HTMLButtonElement
const gameStarted = () => playButton.innerHTML === 'Resume'

const start = (mode: 'normal' | 'vr') => {
  setMode(mode)
  if (isMobile) enterImmersive()
  if (mode === 'vr') {
    gyro.enable()
  } else {
    gyro.disable()
  }
  // original play logic: new world on first start, resume afterwards
  playButton.click()
  // the original code has no pause on phones, so resuming needs onPlay here
  if (isMobile && !state.playing) ui.onPlay()
  ui.joystick.updateFlyButton()
}

// touch "next block" button
ui.joystick.onSelectBlock = delta => selectBlock(delta)

const pause = () => {
  gamepad.releaseAll()
  ui.joystick.releaseAll()
  if (document.pointerLockElement) {
    control.control.unlock() // -> pointerlockchange -> ui.onPause()
  } else {
    ui.onPause()
  }
}

document.querySelector('#vr-play')!.addEventListener('click', () => start('vr'))
document.querySelector('#normal-play')!.addEventListener('click', () => start('normal'))
document.querySelector('#pause-btn')!.addEventListener('click', e => {
  e.stopPropagation()
  pause()
})
for (const ev of ['pointerdown', 'pointerup']) {
  document.querySelector('#pause-btn')!.addEventListener(ev, e => e.stopPropagation())
}

// ---------- Joy-Con ----------
const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ')
const gamepad = new GamepadInput(control, {
  pause,
  resume: () => {
    // pointer lock on desktop needs a real click, so only resume on phones
    if (isMobile && gameStarted()) start(state.mode)
  },
  selectBlock,
  look: (yaw, pitch) => {
    if (gyro.controlling) {
      gyro.turn(yaw) // head tracking owns pitch, the stick only turns
      return
    }
    lookEuler.setFromQuaternion(camera.quaternion)
    lookEuler.y += yaw
    lookEuler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lookEuler.x + pitch))
    camera.quaternion.setFromEuler(lookEuler)
  },
  // VR: step turning (smooth turning in a headset easily makes you sick)
  snapTurn: () => state.mode === 'vr' && settings.snapTurn
})
const padTest = new GamepadTest(gamepad)
document.querySelector('#pad-test')!.addEventListener('click', padTest.show)

// ---------- settings sliders ----------
const bindSlider = (
  id: string,
  key: 'eyeDistance' | 'vrFov' | 'quality',
  label: (v: number) => string,
  apply?: () => void
) => {
  const input = document.querySelector(`#${id}-input`) as HTMLInputElement
  const text = document.querySelector(`#${id}`) as HTMLElement
  input.value = String(settings[key])
  text.textContent = label(settings[key])
  input.addEventListener('input', () => {
    settings[key] = Number(input.value)
    text.textContent = label(settings[key])
    saveSettings()
    apply?.()
  })
}
bindSlider('eye-distance', 'eyeDistance', v => `Augenabstand (VR): ${v}%`)
bindSlider('vr-fov', 'vrFov', v => `Zoom / Sichtfeld (VR): ${v}`)
bindSlider('quality', 'quality', v => `Bildqualität: ${v}%`, () =>
  renderer.setPixelRatio(settings.quality / 100)
)
// turn mode toggle
const turnButton = document.querySelector('#turn-mode') as HTMLButtonElement
const turnLabel = () =>
  (turnButton.textContent = `Drehen (VR): ${settings.snapTurn ? 'in 30°-Schritten' : 'gleichmäßig'}`)
turnLabel()
turnButton.addEventListener('click', () => {
  settings.snapTurn = !settings.snapTurn
  saveSettings()
  turnLabel()
})

// show the real initial render distance
;(document.querySelector('#distance-input') as HTMLInputElement).value = String(terrain.distance)
document.querySelector('#distance')!.textContent = `Sichtweite: ${terrain.distance}`

// ---------- animation ----------
;(function animate() {
  requestAnimationFrame(animate)

  gamepad.update()
  if (state.playing && state.mode === 'vr') gyro.update(camera)

  control.update()
  terrain.update()
  ui.update()
  updateBlockLabel()

  if (state.playing && state.mode === 'vr') {
    stereo.render(renderer, scene, camera)
  } else {
    renderer.render(scene, camera)
  }
})()

// handy for debugging in the browser console
;(window as any).game = { camera, control, terrain, gamepad, gyro, state }
