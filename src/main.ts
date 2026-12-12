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
import { state, setMode, setInventoryOpen } from './state'
import Hotbar from './ui/hotbar'
import Inventory from './ui/inventory'
import { blockInfo, saveHotbar } from './terrain/catalog'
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

// ---------- block selection (hotbar + inventory) ----------
const selectSlot = (index: number) => {
  control.holdingIndex = index
  control.holdingBlock = control.holdingBlocks[index]
}

const selectBlock = (delta: number) => {
  const n = control.holdingBlocks.length
  selectSlot((((control.holdingIndex + delta) % n) + n) % n)
}

const hotbar = new Hotbar(control, selectSlot)

const blockLabel = document.querySelector('.block-label') as HTMLDivElement
let lastBlock: BlockType | null = null
const updateBlockLabel = () => {
  if (control.holdingBlock === lastBlock) return
  lastBlock = control.holdingBlock
  const text = `Block: ${blockInfo(control.holdingBlock)?.name ?? '?'}`
  blockLabel.textContent = text
  stereo.setLabel(text)
}

const inventory = new Inventory(control, type => {
  control.holdingBlocks[control.holdingIndex] = type
  control.holdingBlock = type
  saveHotbar(control.holdingBlocks)
})

const openInventory = () => {
  // a window can't be used inside the headset: open the menu instead
  if (state.mode === 'vr') {
    pause()
    return
  }
  if (!state.playing || state.inventoryOpen) return
  gamepad.releaseAll()
  ui.joystick.releaseAll()
  setInventoryOpen(true)
  inventory.show()
  if (document.pointerLockElement) control.control.unlock()
}

const closeInventory = () => {
  if (!state.inventoryOpen) return
  setInventoryOpen(false)
  inventory.hide()
  // PC: catch the mouse again (works from a click or key press)
  if (!isMobile && state.playing) control.control.lock()
}

const toggleInventory = () =>
  state.inventoryOpen ? closeInventory() : openInventory()

inventory.onCloseRequest = closeInventory
ui.joystick.onInventory = openInventory

// PC: E = inventory, Esc = menu
document.addEventListener('keydown', e => {
  if (e.key === 'e' || e.key === 'E') {
    if (state.inventoryOpen) closeInventory()
    else if (document.pointerLockElement) openInventory()
  } else if (e.key === 'Escape' && state.inventoryOpen) {
    setInventoryOpen(false)
    inventory.hide()
    ui.onPause()
  }
})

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
  if (state.inventoryOpen) {
    setInventoryOpen(false)
    inventory.hide()
  }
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
  snapTurn: () => state.mode === 'vr' && settings.snapTurn,
  inventory: toggleInventory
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
  hotbar.update()

  if (state.playing && state.mode === 'vr') {
    stereo.render(renderer, scene, camera)
  } else {
    renderer.render(scene, camera)
  }
})()

// handy for debugging in the browser console
;(window as any).game = { camera, control, terrain, gamepad, gyro, state }
