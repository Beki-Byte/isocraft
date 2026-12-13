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
import Gift, { giftEnabled, setGiftEnabled } from './ui/gift'
import Sky from './world/sky'
import Health from './game/health'
import Mobs from './mobs'
import Hand from './ui/hand'
import PlayerView from './player/view'
import OutfitScreen from './ui/outfits'
import { Cracks } from './game/mining'
import { damageOf, toolOf, FLINT } from './game/items'
import Tnt from './game/tnt'
import Fireworks from './world/fireworks'
import { blockInfo, saveHotbar, loadIsoIcons } from './terrain/catalog'
import { isMobile } from './utils'
import { buildBirthday, SpawnInfo } from './world/birthday'
import { getPads, isPressed } from './gamepad/bindings'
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

// ---------- day / night, hearts, animals and monsters ----------
const sky = new Sky(scene, camera, terrain.cloud)
const health = new Health()
health.peaceful = () => settings.peaceful
stereo.eyes.forEach(eye => health.addBar(eye))
const mobs = new Mobs(scene, terrain)
// the figure, seen from behind or in front (normal mode only)
const playerView = new PlayerView(scene, camera, terrain)
const aimingFromBehind = () => state.mode === 'normal' && playerView.mode === 'back' && playerView.distance > 0
control.aimCamera = () => (aimingFromBehind() ? playerView.viewCamera : camera)
const outfitScreen = new OutfitScreen(playerView)
document.querySelector('#outfit-open')!.addEventListener('click', outfitScreen.show)
control.extraReach = () => (aimingFromBehind() ? playerView.distance : 0)
control.onAttack = aim =>
  state.playing && mobs.attack(control.aimCamera(), aim, damageOf(control.holdingBlock), control.extraReach())
control.heldTool = () => toolOf(control.holdingBlock)
const hand = new Hand(scene, camera, terrain)
control.cracks = new Cracks(scene)
control.onSwing = () => {
  hand.swing()
  playerView.swing()
}

// birthday: line on the start screen and fireworks over the cake, only today
const now0 = new Date()
const isBirthday = now0.getFullYear() === 2026 && now0.getMonth() === 11 && now0.getDate() === 13
const fireworks = new Fireworks(scene)

/** set once the TNT exists (removes lit TNT when a new world starts) */
let clearTnt = () => {}

// ---------- world: prepared behind the start menu ----------
let spawn!: SpawnInfo
/** last bed slept in (respawn point), null = at the cake */
let bed: THREE.Vector3 | null = null

/** load the world around (x, z) right away (not only on the next chunk change) */
const generateAround = (x: number, z: number) => {
  terrain.chunk.set(Math.floor(x / terrain.chunkSize), Math.floor(z / terrain.chunkSize))
  terrain.previousChunk.copy(terrain.chunk)
  terrain.generate()
}

const prepareWorld = () => {
  bed = null
  clearTnt()
  sky.time = 0.03
  health.reset()
  state.dead = false
  document.body.classList.remove('dead')
  document.querySelector('.death')?.classList.add('hidden')
  mobs.clearAll()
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
  // fireworks keep going behind the start menu
  if (isBirthday) fireworks.start(spawn.cake, 1e9)
}

const saveSpawn = () => {
  localStorage.setItem(
    'spawn',
    JSON.stringify({
      x: spawn.x,
      z: spawn.z,
      look: spawn.look.toArray(),
      orbit: spawn.orbit.toArray(),
      cake: spawn.cake.toArray(),
      bed: bed?.toArray() ?? null,
      time: sky.time
    })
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
        orbit: new THREE.Vector3().fromArray(s.orbit),
        cake: Array.isArray(s.cake)
          ? new THREE.Vector3().fromArray(s.cake)
          : new THREE.Vector3().fromArray(s.look)
      }
      bed = Array.isArray(s.bed) ? new THREE.Vector3().fromArray(s.bed) : null
      if (typeof s.time === 'number') sky.time = s.time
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
  // half a minute of fireworks when the game starts on the birthday
  if (isBirthday) fireworks.start(spawn.cake, 30)
  generateAround(spawn.x, spawn.z)
}
ui.onSaveGame = saveSpawn
ui.onLoadGame = () => {
  clearTnt()
  mobs.clearAll()
  health.reset()
  loadSpawn()
  if (isBirthday) fireworks.start(spawn.cake, 30)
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

// view switch: touch button and F5 (like in the original game)
ui.joystick.onView = () => playerView.nextView()
document.addEventListener('keydown', e => {
  if (e.key === 'F5') {
    e.preventDefault()
    if (state.playing && state.mode === 'normal') playerView.nextView()
  }
})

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

// audio may only start after a tap or key press
document.addEventListener('pointerdown', audio.unlock)
document.addEventListener('keydown', audio.unlock)

const start = (mode: 'normal' | 'vr') => {
  setMode(mode)
  audio.unlock()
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
// VR without Joy-Con: tapping the screen (or the button of the headset) opens the menu
document.addEventListener('pointerdown', () => {
  if (state.playing && state.mode === 'vr' && !state.dead) pause()
})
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

// ---------- the wrapped present at the very first start ----------
const gift = new Gift()
const giftButton = document.querySelector('.gift-mode') as HTMLButtonElement
const giftLabel = () =>
  (giftButton.textContent = `Geschenk beim Öffnen: ${giftEnabled() ? 'an' : 'aus'}`)
giftLabel()
giftButton.addEventListener('click', () => {
  setGiftEnabled(!giftEnabled())
  giftLabel()
})
gift.onOpen = () => (gamepad.suspended = true)
gift.onClose = () => (gamepad.suspended = false)
// once the confetti flew it counts as unwrapped
gift.onSeen = () => {
  setGiftEnabled(false)
  giftLabel()
}
document.querySelector('.gift-play')!.addEventListener('click', () => {
  ;(document.querySelector('#setting-back') as HTMLButtonElement).click()
  gift.show()
})
if (giftEnabled()) gift.show()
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
bindSlider('quality', 'quality', v => `Bildqualität: ${v}%`, () => {
  pixelRatio = settings.quality / 100
  renderer.setPixelRatio(pixelRatio)
})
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
  if (settings.peaceful) mobs.clearHostile()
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
if (isBirthday) document.querySelector('.splash')?.classList.remove('hidden')

// show the real initial render distance
;(document.querySelector('#distance-input') as HTMLInputElement).value = String(terrain.distance)
document.querySelector('#distance')!.textContent = `Sichtweite: ${terrain.distance}`

// ---------- dying, respawning, sleeping ----------
const deathScreen = document.querySelector('.death') as HTMLDivElement
const sleepFade = document.querySelector('.sleep-fade') as HTMLDivElement

const respawn = () => {
  state.dead = false
  deathScreen.classList.add('hidden')
  document.body.classList.remove('dead')
  health.reset()
  if (bed) {
    camera.position.set(bed.x, mobs.groundBelow(bed.x, bed.y + 3, bed.z) + 1.8 + 0.05, bed.z)
  } else {
    placeAtSpawn()
  }
  control.velocity.set(0, 0, 0)
  mobs.clearHostileNear(camera.position, 14)
  generateAround(camera.position.x, camera.position.z)
  // desktop: catch the mouse again
  if (!isMobile && state.mode === 'normal') control.control.lock()
}
document.querySelector('#respawn')!.addEventListener('click', respawn)

health.onDeath = () => {
  state.dead = true
  document.body.classList.add('dead')
  gamepad.releaseAll()
  ui.joystick.releaseAll()
  control.velocity.set(0, 0, 0)
  if (state.mode === 'vr') {
    // no reading in the headset: come back by itself
    setTimeout(respawn, 3000)
  } else {
    deathScreen.classList.remove('hidden')
    if (document.pointerLockElement) control.control.unlock()
  }
}

let sleeping = false
const sleep = () => {
  if (sleeping) return
  sleeping = true
  sleepFade.classList.add('show')
  setTimeout(() => {
    sky.morning()
    mobs.clearHostile()
    sleepFade.classList.remove('show')
    sleeping = false
  }, 1600)
}

// right click on a bed: it becomes the respawn point, at night you sleep
// TNT: light it with flint and steel
const tnt = new Tnt(scene, terrain)
clearTnt = tnt.clear
let shake = 0
tnt.onBlast = (at, radius) => {
  // the closer, the more it hurts (up to 4 hearts), nothing in peaceful mode
  const body = camera.position.clone()
  body.y -= 0.9
  const d = body.distanceTo(at)
  const reach = radius * 2
  if (d < reach) {
    health.damage(Math.round((1 - d / reach) * 8))
    control.velocity.y = Math.max(control.velocity.y, 6 * (1 - d / reach))
    shake = Math.max(shake, 0.5 * (1 - d / reach) + 0.15)
  }
  mobs.blast(at, radius)
  // crash: a few stone sounds at once
  for (let i = 0; i < 3; i++) setTimeout(() => audio.playSound(BlockType.stone), i * 40)
}

control.onUseBlock = (type, position) => {
  if (control.holdingBlock === FLINT) {
    if (type === BlockType.tnt) tnt.ignite(position)
    return true
  }
  if (type !== BlockType.bed) return false
  bed = position.clone()
  if (sky.isNight) sleep()
  return true
}

// any Joy-Con button on the death screen
let padHeld = true
const padAnyPressed = () => getPads().some(p => p.buttons.some(isPressed))

let lavaTimer = 0
const lavaAt = (x: number, y: number, z: number) =>
  terrain.column(x, z).some(b => b.placed && b.y === y && b.type === BlockType.lava)

const gameplay = (dt: number) => {
  if (state.dead) {
    const pressed = padAnyPressed()
    if (pressed && !padHeld && state.mode === 'normal') respawn()
    padHeld = pressed
    return
  }
  padHeld = true
  mobs.update(dt, camera.position, sky.isNight, settings.peaceful, d => health.damage(d))
  health.update(dt)

  // standing in or on lava burns
  const x = Math.round(camera.position.x)
  const z = Math.round(camera.position.z)
  const feet = camera.position.y - player.body.height
  if (lavaAt(x, Math.round(feet - 0.5), z) || lavaAt(x, Math.round(feet + 0.3), z)) {
    lavaTimer -= dt
    if (lavaTimer <= 0) {
      lavaTimer = 0.5
      health.damage(2)
    }
  } else {
    lavaTimer = 0
  }

  // fell out of the world
  if (camera.position.y < -30) {
    if (settings.peaceful) respawn()
    else health.damage(999)
  }
}

// ---------- animation ----------
const loadButton = document.querySelector('#save') as HTMLButtonElement
// phones: if the game stutters for a while, render with fewer pixels
// (only for this session; the setting itself stays as chosen)
let slowTime = 0
let frames = 0
let frameTime = 0
let pixelRatio = settings.quality / 100
const adaptQuality = (dt: number) => {
  if (!isMobile || !state.playing) return
  frames++
  frameTime += dt
  if (frameTime < 2) return
  const fps = frames / frameTime
  frames = 0
  frameTime = 0
  slowTime = fps < 24 ? slowTime + 2 : 0
  if (slowTime >= 6 && pixelRatio > 0.6) {
    pixelRatio = Math.max(0.6, pixelRatio - 0.1)
    renderer.setPixelRatio(pixelRatio)
    slowTime = 0
  }
}

let lastFrame = performance.now()
;(function animate() {
  requestAnimationFrame(animate)
  const now = performance.now()
  const dt = Math.min((now - lastFrame) / 1000, 0.1)
  lastFrame = now

  gamepad.update()
  adaptQuality(dt)
  if (state.playing && state.mode === 'vr') gyro.update(camera)

  if (state.playing && !state.dead) {
    control.update()
  } else {
    // keep the physics clock running, so resuming doesn't jump
    control.p2 = now
  }
  if (onStartScreen()) {
    orbitCamera(dt)
    // a few animals walk around the name behind the menu
    mobs.update(dt, spawn.orbit, false, true, () => {})
  } else {
    terrain.update()
  }

  // "Spiel laden" only when there is a saved game ("Speichern" always)
  loadButton.classList.toggle('hidden', onStartScreen() && !localStorage.getItem('seed'))

  const cx = Math.round(camera.position.x)
  const cz = Math.round(camera.position.z)
  const underwater = camera.position.y < shape.SEA_LEVEL + 0.45 && shape.waterAt(terrain.noise, cx, cz)
  sky.fogFar = terrain.distance * 24 + 24
  sky.update(dt, state.playing, underwater)
  if (state.playing) gameplay(dt)
  audio.sync(state.playing && !state.dead)
  fireworks.update(dt)
  const showFigure = !onStartScreen() && state.mode === 'normal' && !state.dead
  const viewCamera = playerView.update(dt, showFigure, control.holdingBlock)
  tnt.update(dt, state.playing && !state.dead)
  document.body.classList.toggle('view-front', showFigure && playerView.mode === 'front')
  hand.update(
    dt,
    control.holdingBlock,
    state.playing && !state.dead && !state.inventoryOpen && (state.mode === 'vr' || !playerView.thirdPerson),
    state.mode === 'vr'
  )
  ui.update()
  updateBlockLabel()
  hotbar.update()
  ui.joystick.updatePlaceIcon()

  if (state.playing && state.mode === 'vr') {
    stereo.render(renderer, scene, camera)
  } else {
    // a blast nearby shakes the picture (not in the headset)
    if (shake > 0) {
      shake = Math.max(0, shake - dt)
      const q = viewCamera.quaternion.clone()
      viewCamera.rotateX((Math.random() - 0.5) * shake * 0.15)
      viewCamera.rotateY((Math.random() - 0.5) * shake * 0.15)
      renderer.render(scene, viewCamera)
      viewCamera.quaternion.copy(q)
    } else {
      renderer.render(scene, viewCamera)
    }
  }
})()

// handy for debugging in the browser console
;(window as any).game = { camera, control, terrain, gamepad, gyro, state, shape, sky, health, mobs, playerView, tnt }
