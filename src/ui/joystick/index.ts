import * as THREE from 'three'
import Control from '../../control'
import { Mode } from '../../player'
import { htmlToDom } from '../../utils'
import UI from './joystick.html?raw'
import { state } from '../../state'
import { ICONS, crackedStone } from '../icons'
import { iconOf } from '../../terrain/catalog'
import stoneTexture from '../../static/textures/block/stone.png'

// touch input only while playing in normal mode (not in menus, not in VR)
const touchActive = () =>
  state.playing && state.mode === 'normal' && !state.inventoryOpen && !state.dead

const keyEvent = (key: string) => ({ key } as KeyboardEvent)
const clickEvent = (button: number) =>
  ({ button, preventDefault: () => {} } as MouseEvent)

const MOVE_KEYS = ['w', 's', 'a', 'd'] as const
type MoveKey = typeof MOVE_KEYS[number]

/**
 * Touch controls: virtual joystick (left), action buttons (right) and
 * swipe anywhere else to look around. Uses fixed buttons instead of the
 * original tap / long-press gestures, which a real finger rarely hit.
 */
export default class Joystick {
  constructor(control: Control) {
    this.control = control
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ')
  }

  control: Control
  euler: THREE.Euler
  initialized = false

  /** set from main.ts: switch the held block */
  onSelectBlock: (delta: number) => void = () => {}
  /** set from main.ts: open the inventory */
  onInventory: () => void = () => {}
  /** set from main.ts: next view */
  onView: () => void = () => {}

  // joystick state
  stickId: number | null = null
  stickHeld: Record<MoveKey, boolean> = { w: false, s: false, a: false, d: false }
  knob?: HTMLElement
  base?: HTMLElement

  // look state
  lookId: number | null = null
  lookX = 0
  lookY = 0

  // hold actions
  breakInterval?: ReturnType<typeof setInterval>
  jumpHeld = false
  downHeld = false

  private setMove = (wanted: Record<MoveKey, boolean>) => {
    for (const key of MOVE_KEYS) {
      if (wanted[key] && !this.stickHeld[key]) {
        this.control.setMovementHandler(keyEvent(key))
      } else if (!wanted[key] && this.stickHeld[key]) {
        this.control.resetMovementHandler(keyEvent(key))
        // the release of one key zeroes the axis: re-apply the others
        for (const other of MOVE_KEYS) {
          if (other !== key && wanted[other]) {
            this.control.setMovementHandler(keyEvent(other))
          }
        }
      }
    }
    this.stickHeld = { ...wanted }
  }

  /** stop all touch input (pause / leaving the game) */
  releaseAll = () => {
    this.setMove({ w: false, s: false, a: false, d: false })
    this.stickId = null
    if (this.knob) this.knob.style.transform = ''
    this.lookId = null
    this.lookState = 'idle'
    clearTimeout(this.holdTimer)
    this.control.aim.set(0, 0)
    this.control.endBreak()
    if (this.jumpHeld) this.control.resetMovementHandler(keyEvent(' '))
    if (this.downHeld) this.control.resetMovementHandler(keyEvent('Shift'))
    this.jumpHeld = false
    this.downHeld = false
    document
      .querySelectorAll('.touch-btn.active')
      .forEach(b => b.classList.remove('active'))
  }

  // ---------- joystick ----------
  private updateStick = (e: PointerEvent) => {
    const base = this.base!
    const rect = base.getBoundingClientRect()
    const radius = rect.width / 2
    let dx = e.clientX - (rect.left + radius)
    let dy = e.clientY - (rect.top + radius)
    const len = Math.hypot(dx, dy)
    if (len > radius) {
      dx = (dx / len) * radius
      dy = (dy / len) * radius
    }
    this.knob!.style.transform = `translate(${dx}px, ${dy}px)`

    // 8 directions, small dead zone in the middle
    const x = dx / radius
    const y = dy / radius
    const t = 0.35
    this.setMove({ w: y < -t, s: y > t, a: x < -t, d: x > t })
  }

  private initStick = () => {
    this.base = document.querySelector('#stick-base') as HTMLElement
    this.knob = document.querySelector('#stick-knob') as HTMLElement
    const base = this.base

    base.addEventListener('pointerdown', e => {
      e.stopPropagation()
      if (!touchActive() || this.stickId !== null) return
      this.stickId = e.pointerId
      try {
        base.setPointerCapture(e.pointerId)
      } catch {}
      this.updateStick(e)
    })
    base.addEventListener('pointermove', e => {
      e.stopPropagation()
      if (e.pointerId !== this.stickId) return
      this.updateStick(e)
    })
    const end = (e: PointerEvent) => {
      e.stopPropagation()
      if (e.pointerId !== this.stickId) return
      this.stickId = null
      this.knob!.style.transform = ''
      this.setMove({ w: false, s: false, a: false, d: false })
    }
    base.addEventListener('pointerup', end)
    base.addEventListener('pointercancel', end)
    base.addEventListener('lostpointercapture', end)
  }

  // ---------- buttons ----------
  private button = (
    id: string,
    down: () => void,
    up: () => void = () => {}
  ) => {
    const button = document.querySelector(`#${id}`) as HTMLButtonElement
    let pointer: number | null = null
    button.addEventListener('pointerdown', e => {
      e.stopPropagation()
      e.preventDefault()
      if (!touchActive() || pointer !== null) return
      pointer = e.pointerId
      try {
        button.setPointerCapture(e.pointerId)
      } catch {}
      button.classList.add('active')
      down()
    })
    const end = (e: PointerEvent) => {
      e.stopPropagation()
      if (e.pointerId !== pointer) return
      pointer = null
      button.classList.remove('active')
      up()
    }
    button.addEventListener('pointerup', end)
    button.addEventListener('pointercancel', end)
    button.addEventListener('lostpointercapture', end)
    button.addEventListener('pointermove', e => e.stopPropagation())
    return button
  }

  private initButtons = () => {
    // jump (in flying mode: fly up while held)
    this.button(
      'touch-jump',
      () => {
        this.jumpHeld = true
        this.control.setMovementHandler(keyEvent(' '))
      },
      () => {
        this.jumpHeld = false
        this.control.resetMovementHandler(keyEvent(' '))
      }
    )

    // fly down (only visible while flying)
    this.button(
      'touch-down',
      () => {
        this.downHeld = true
        this.control.setMovementHandler(keyEvent('Shift'))
      },
      () => {
        this.downHeld = false
        this.control.resetMovementHandler(keyEvent('Shift'))
      }
    )

    // break block while held
    this.button(
      'touch-break',
      () => this.control.beginBreak(),
      () => this.control.endBreak()
    )

    // place block
    this.button('touch-place', () => {
      this.control.mousedownHandler(clickEvent(2))
    })

    // switch block
    this.button('touch-next', () => this.onSelectBlock(1))

    // inventory
    this.button('touch-inv', () => this.onInventory())

    // view: behind the figure / in front / own eyes
    this.button('touch-view', () => this.onView())

    // fly toggle
    const fly = this.button('touch-fly', () => {
      this.control.setMovementHandler(keyEvent('q'))
      this.updateFlyButton()
    })
    this.flyButton = fly
  }

  flyButton?: HTMLButtonElement

  private setIcon = (id: string, src: string) => {
    const img = document.querySelector(`#${id} img`) as HTMLImageElement | null
    if (img && img.getAttribute('src') !== src) img.src = src
  }

  /** the build button shows the block in the hand */
  updatePlaceIcon = () => {
    if (!this.initialized) return
    this.setIcon('touch-place', iconOf(this.control.holdingBlock))
  }

  /** show the fly state and the "down" button while flying */
  updateFlyButton = () => {
    const flying = this.control.player.mode === Mode.flying
    this.flyButton?.classList.toggle('on', flying)
    document.querySelector('#touch-down')?.classList.toggle('hidden', !flying)
  }

  // ---------- look around (swipe anywhere else) ----------
  // like the original game on phones: tap a block = build there,
  // hold the finger on a block = break it, swipe = look around
  lookState: 'idle' | 'touch' | 'look' | 'break' = 'idle'
  startX = 0
  startY = 0
  holdTimer = 0
  downStamp = 0

  /** finger position as aim point (-1..1) */
  private aimAt = (x: number, y: number) => {
    this.control.aim.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1)
  }

  private initLook = () => {
    // a real finger always wobbles a little: up to this many pixels is "still"
    const STILL = 14
    document.addEventListener('pointerdown', e => {
      if (!touchActive() || e.pointerType === 'mouse') return
      if (this.lookId !== null) return
      // ignore taps on other UI (menu button etc.)
      if ((e.target as HTMLElement)?.closest?.('button')) return
      this.lookId = e.pointerId
      this.lookX = this.startX = e.clientX
      this.lookY = this.startY = e.clientY
      this.lookState = 'touch'
      this.downStamp = e.timeStamp
      clearTimeout(this.holdTimer)
      this.holdTimer = window.setTimeout(() => {
        if (this.lookState !== 'touch' || !touchActive()) return
        this.lookState = 'break'
        this.aimAt(this.lookX, this.lookY)
        this.control.beginBreak()
      }, 300)
    })
    document.addEventListener('pointermove', e => {
      if (e.pointerId !== this.lookId || !touchActive()) return
      if (this.lookState === 'break') {
        // breaking follows the finger
        this.lookX = e.clientX
        this.lookY = e.clientY
        this.aimAt(e.clientX, e.clientY)
        return
      }
      if (this.lookState === 'touch') {
        if (Math.hypot(e.clientX - this.startX, e.clientY - this.startY) < STILL) {
          return
        }
        this.lookState = 'look'
        clearTimeout(this.holdTimer)
      }
      const camera = this.control.camera
      this.euler.setFromQuaternion(camera.quaternion)
      this.euler.y -= 0.006 * (e.clientX - this.lookX)
      this.euler.x -= 0.006 * (e.clientY - this.lookY)
      this.euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.euler.x))
      camera.quaternion.setFromEuler(this.euler)
      this.lookX = e.clientX
      this.lookY = e.clientY
    })
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.lookId) return
      this.lookId = null
      clearTimeout(this.holdTimer)
      // on a slow phone the timer can fire before the finger-up event is
      // handled: the event's own time says whether it was really a tap
      const tap = e.type === 'pointerup' && e.timeStamp - this.downStamp < 300
      if (this.lookState === 'break' && tap) {
        this.control.endBreak()
        this.control.cancelBreak()
        this.lookState = 'touch'
      }
      if (this.lookState === 'touch' && e.type === 'pointerup' && touchActive()) {
        // short tap: build at the finger
        this.aimAt(e.clientX, e.clientY)
        this.control.mousedownHandler(clickEvent(2))
      }
      if (this.lookState === 'break') this.control.endBreak()
      this.control.aim.set(0, 0)
      this.lookState = 'idle'
    }
    document.addEventListener('pointerup', end)
    document.addEventListener('pointercancel', end)
  }

  init = () => {
    if (this.initialized) return
    this.initialized = true
    htmlToDom(UI)
    this.setIcon('touch-inv', ICONS.backpack)
    this.setIcon('touch-next', ICONS.next)
    this.setIcon('touch-fly', ICONS.feather)
    this.setIcon('touch-jump', ICONS.up)
    this.setIcon('touch-down', ICONS.down)
    this.setIcon('touch-view', ICONS.camera)
    crackedStone(stoneTexture).then(url => this.setIcon('touch-break', url))
    this.initStick()
    this.initButtons()
    this.initLook()
    this.updateFlyButton()
  }
}
