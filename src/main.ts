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
import Intro from './ui/intro'
import { blockInfo, saveHotbar, loadIsoIcons } from './terrain/catalog'
import { isMobile } from './utils'
import { buildBirthday, SpawnInfo } from './world/birthday'
import * as shape from './world/terrain-shape'
const { surfaceY } = shape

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

// ---------- world: prepared behind the start menu ----------
let spawn: SpawnInfo

/** load the world around (x, z) right away (not only on the next chunk change) */
const generateAround = (x: number, z: number) => {
  terrain.chunk.set(Math.floor(x / terrain.chunkSize), Math.floor(z / terrain.chunkSize))
  terrain.previousChunk.copy(terrain.chunk)
  terrain.generate()
}

const prepareWorld = () => {
  const n = terrain.noise
  n.seed = Math.random()
  n.stoneSeed = Math.random()
  n.treeSeed = Math.random()
  n.coalSeed = Math.random()
  n.leafSeed = Math.random()
  terrain.customBlocks = []
  spawn = buildBirthday(terrain)
  terrain.initBlocks()
  generateAround(spawn.x, spawn.z)
}

const saveSpawn = () => {
  localStorage.setItem(
    'spawn',
    JSON.stringify({ x: spawn.x, z: spawn.z, look: spawn.look.toArray(), orbit: spawn.orbit.toArray() })
  )
}

const loadSpawn = () => {
  try {
    const s = JSON.parse(localStorage.getItem('spawn') || 'null')
    if (s) {
      spawn = {
        x: s.x,
        z: s.z,
        look: new THREE.Vector3().fromArray(s.look),
        orbit: new THREE.Vector3().fromArray(s.orbit)
      }
    }
  } catch {}
}

/** put the player at the spawn, looking at the name */
const placeAtSpawn = () => {
  camera.position.set(spawn.x, surfaceY(terrain.noise, spawn.x, spawn.z) + 2.3, spawn.z)
  camera.lookAt(spawn.look)
  control.velocity.set(0, 0, 0)
  gyro.needsAlign = true
}

ui.onNewGame = () => {
  placeAtSpawn()
  generateAround(spawn.x, spawn.z)
}
ui.onSaveGame = saveSpawn
ui.onLoadGame = () => {
  loadSpawn()
  generateAround(camera.position.x, camera.position.z)
}
ui.onExitGame = prepareWorld

prepareWorld()

// slowly circling camera behind the start menu
let orbitAngle = 0
const orbitCamera = (dt: number) => {
  orbitAngle += dt * 0.05
  const o = spawn.orbit
  camera.position.set(o.x + Math.sin(orbitAngle) * 24, o.y + 15, o.z + Math.cos(orbitAngle) * 24)
  camera.lookAt(o.x, o.y + 4, o.z)
}
const onStartScreen = () =>
  !state.playing && !!document.querySelector('.menu')?.classList.contains('start')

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

loadIsoIcons()

// name of the block in the hand: shown for a moment after switching
const blockLabel = document.querySelector('.block-label') as HTMLDivElement
let lastBlock: BlockType | null = null
let labelTimer = 0
const updateBlockLabel = () => {
  if (control.holdingBlock === lastBlock) return
  const first = lastBlock === null
  lastBlock = control.holdingBlock
  const text = blockInfo(control.holdingBlock)?.name ?? ''
  blockLabel.textContent = text
  stereo.setLabel(text)
  ui.joystick.updatePlaceIcon()
  if (first) return
  const labels = [blockLabel, ...Array.from(document.querySelectorAll<HTMLElement>('.vr-label'))]
  labels.forEach(l => l.classList.add('show'))
  clearTimeout(labelTimer)
  labelTimer = window.setTimeout(() => labels.forEach(l => l.classList.remove('show')), 1500)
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
  // fullscreen and sensors need the tap itself, so before the intro
  if (isMobile) enterImmersive()
  applyHeadTracking()
  if (!localStorage.getItem('intro-seen')) {
    intro.show(begin)
  } else {
    begin()
  }
}

const begin = () => {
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
      // stick turns and tilts on top of the head movement
      if (settings.turnMode === 'off') return
      gyro.turn(yaw, pitch)
      return
    }
    lookEuler.setFromQuaternion(camera.quaternion)
    lookEuler.y += yaw
    lookEuler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lookEuler.x + pitch))
    camera.quaternion.setFromEuler(lookEuler)
  },
  // VR: step turning (smooth turning in a headset easily makes you sick)
  snapTurn: () => gyro.controlling && settings.turnMode === 'snap',
  inventory: toggleInventory,
  flyChanged: () => ui.joystick.updateFlyButton(),
  toggleGyro: () => {
    if (state.mode !== 'vr') return
    settings.headTracking = !settings.headTracking
    saveSettings()
    applyHeadTracking()
    headLabel()
  }
})

/** VR: head tracking on, or only the right stick */
const applyHeadTracking = () => {
  if (state.mode === 'vr' && settings.headTracking) {
    gyro.enable()
  } else {
    const wasOn = gyro.controlling
    gyro.disable()
    if (wasOn) {
      // keep the view direction, but level the horizon (no head tilt)
      lookEuler.setFromQuaternion(camera.quaternion)
      lookEuler.z = 0
      camera.quaternion.setFromEuler(lookEuler)
    }
  }
}
const padTest = new GamepadTest(gamepad)
const intro = new Intro(gamepad)
document.querySelector('#intro-open')!.addEventListener('click', () => intro.show())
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
bindSlider('vr-fov', 'vrFov', v => `Zoom (VR): ${v}`)
bindSlider('quality', 'quality', v => `Bildqualität: ${v}%`, () =>
  renderer.setPixelRatio(settings.quality / 100)
)
// turn mode: smooth -> 30 degree steps -> off
const TURN_NAMES = { smooth: 'gleichmäßig', snap: '30-Grad-Schritte', off: 'aus' }
const TURN_ORDER: (keyof typeof TURN_NAMES)[] = ['smooth', 'snap', 'off']
const turnButtons = document.querySelectorAll<HTMLButtonElement>('.turn-mode')
const turnLabel = () =>
  turnButtons.forEach(b => (b.textContent = `Drehen: ${TURN_NAMES[settings.turnMode]}`))
turnLabel()
turnButtons.forEach(b =>
  b.addEventListener('click', () => {
    const i = TURN_ORDER.indexOf(settings.turnMode)
    settings.turnMode = TURN_ORDER[(i + 1) % TURN_ORDER.length]
    saveSettings()
    turnLabel()
  })
)

// head tracking on / off
const headButtons = document.querySelectorAll<HTMLButtonElement>('.head-mode')
const headLabel = () =>
  headButtons.forEach(
    b => (b.textContent = `Kopfbewegung: ${settings.headTracking ? 'an' : 'aus'}`)
  )
headLabel()
headButtons.forEach(b =>
  b.addEventListener('click', () => {
    settings.headTracking = !settings.headTracking
    saveSettings()
    applyHeadTracking()
    headLabel()
  })
)

// difficulty: peaceful = no monsters, no damage
const peacefulButton = document.querySelector('.peaceful-mode') as HTMLButtonElement
const peacefulLabel = () =>
  (peacefulButton.textContent = `Schwierigkeit: ${settings.peaceful ? 'Friedlich' : 'Normal'}`)
peacefulLabel()
peacefulButton.addEventListener('click', () => {
  settings.peaceful = !settings.peaceful
  saveSettings()
  peacefulLabel()
})

// FPS counter (for checking the speed on the phone)
const fpsButton = document.querySelector('.fps-mode') as HTMLButtonElement
let showFps = localStorage.getItem('show-fps') === '1'
const fpsLabel = () => {
  fpsButton.textContent = `FPS anzeigen: ${showFps ? 'an' : 'aus'}`
  document.body.classList.toggle('show-fps', showFps)
}
fpsLabel()
fpsButton.addEventListener('click', () => {
  showFps = !showFps
  localStorage.setItem('show-fps', showFps ? '1' : '0')
  fpsLabel()
})

// birthday line on the start screen: only on the birthday itself
const today = new Date()
if (today.getFullYear() === 2026 && today.getMonth() === 11 && today.getDate() === 13) {
  document.querySelector('.splash')?.classList.remove('hidden')
}

// show the real initial render distance
;(document.querySelector('#distance-input') as HTMLInputElement).value = String(terrain.distance)
document.querySelector('#distance')!.textContent = `Sichtweite: ${terrain.distance}`

// ---------- animation ----------
let lastFrame = performance.now()
;(function animate() {
  requestAnimationFrame(animate)
  const now = performance.now()
  const dt = Math.min((now - lastFrame) / 1000, 0.1)
  lastFrame = now

  gamepad.update()
  if (state.playing && state.mode === 'vr') gyro.update(camera)

  if (state.playing) {
    control.update()
  } else {
    // keep the physics clock running, so resuming doesn't jump
    control.p2 = now
  }
  if (onStartScreen()) {
    orbitCamera(dt)
  } else {
    terrain.update()
  }
  ui.update()
  updateBlockLabel()
  hotbar.update()
  ui.joystick.updatePlaceIcon()

  if (state.playing && state.mode === 'vr') {
    stereo.render(renderer, scene, camera)
  } else {
    renderer.render(scene, camera)
  }
})()

// handy for debugging in the browser console
;(window as any).game = { camera, control, terrain, gamepad, gyro, state, shape }
