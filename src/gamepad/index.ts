import Control from '../control'
import { state } from '../state'
import {
  ACTIONS,
  Action,
  Bindings,
  getPads,
  loadBindings,
  readAction
} from './bindings'

const PRESS = 0.5
const DEADZONE = 0.2
const SNAP_ANGLE = Math.PI / 6 // 30°

const keyEvent = (key: string) => ({ key } as KeyboardEvent)
const clickEvent = (button: number) =>
  ({ button, preventDefault: () => {} } as MouseEvent)

const MOVE_KEYS: [Action, string][] = [
  ['forward', 'w'],
  ['back', 's'],
  ['left', 'a'],
  ['right', 'd']
]

export interface GamepadCallbacks {
  pause: () => void
  resume: () => void
  selectBlock: (delta: number) => void
  /** analog turn: yaw / pitch in radians for this frame */
  look: (yaw: number, pitch: number) => void
  /** true: turn in 30° steps instead of smoothly */
  snapTurn: () => boolean
  /** inventory button (in VR it opens the menu instead) */
  inventory: () => void
  /** button that switches head tracking on / off */
  toggleGyro: () => void
  /** flying was switched on or off */
  flyChanged: () => void
}

/**
 * Polls all connected gamepads (one or two Joy-Cons) every frame and drives
 * the existing Control class with the same fake events the touch joystick uses.
 */
export default class GamepadInput {
  constructor(control: Control, callbacks: GamepadCallbacks) {
    this.control = control
    this.callbacks = callbacks
  }

  control: Control
  callbacks: GamepadCallbacks
  bindings: Bindings = loadBindings()
  /** true while the test screen is open: no game input */
  suspended = false

  held: Partial<Record<Action, boolean>> = {}
  breakTimer = 0
  lastTime = performance.now()

  reloadBindings = () => {
    this.bindings = loadBindings()
  }

  private pressed = (action: Action) => !!this.held[action]

  private readDown = () => {
    const pads = getPads()
    const values = {} as Record<Action, number>
    const down = {} as Record<Action, boolean>
    for (const { action } of ACTIONS) {
      values[action] = pads.length ? readAction(this.bindings, action, pads) : 0
      down[action] = values[action] > PRESS
    }
    return { values, down }
  }

  /**
   * Treat everything that is pressed right now as "already handled", so a
   * button that is still held (e.g. the menu button) doesn't fire again.
   */
  syncHeld = () => {
    this.held = { ...this.readDown().down }
  }

  /** stop movement / jumping (on pause) */
  releaseAll = () => {
    for (const [action, key] of MOVE_KEYS) {
      if (this.held[action]) this.control.resetMovementHandler(keyEvent(key))
    }
    if (this.held.jump) this.control.resetMovementHandler(keyEvent(' '))
    if (this.held.down) this.control.resetMovementHandler(keyEvent('Shift'))
    this.syncHeld()
  }

  private click = (button: number) => {
    this.control.mousedownHandler(clickEvent(button))
    // desktop starts its own repeat interval in mousedown: stop it, we repeat ourselves
    this.control.mouseupHandler()
  }

  update = () => {
    const now = performance.now()
    const dt = Math.min((now - this.lastTime) / 1000, 0.1)
    this.lastTime = now

    if (this.suspended) return

    const { values, down } = this.readDown()
    const rising = (a: Action) => down[a] && !this.pressed(a)

    // inventory open: only its own button or the menu button close it
    if (state.inventoryOpen) {
      if (rising('inventory') || rising('menu')) this.callbacks.inventory()
      this.held = { ...down }
      return
    }

    // dead: the death screen handles the buttons
    if (state.dead) {
      this.held = { ...down }
      return
    }

    // in the menu: only the menu button (resume) is used
    if (!state.playing) {
      if (rising('menu')) this.callbacks.resume()
      this.held = { ...down }
      return
    }

    if (rising('menu')) {
      this.releaseAll()
      this.callbacks.pause()
      return
    }

    if (rising('inventory')) {
      this.releaseAll()
      this.callbacks.inventory()
      return
    }

    // movement (stick -> w/a/s/d like the touch joystick)
    for (const [action, key] of MOVE_KEYS) {
      if (down[action] && !this.held[action]) {
        this.control.setMovementHandler(keyEvent(key))
      } else if (!down[action] && this.held[action]) {
        this.control.resetMovementHandler(keyEvent(key))
        // the opposite direction may still be held
        for (const [other, otherKey] of MOVE_KEYS) {
          if (other !== action && down[other]) {
            this.control.setMovementHandler(keyEvent(otherKey))
          }
        }
      }
    }

    // jump (holding keeps jumping, like holding space)
    if (down.jump && !this.held.jump) {
      this.control.setMovementHandler(keyEvent(' '))
    } else if (!down.jump && this.held.jump) {
      this.control.resetMovementHandler(keyEvent(' '))
    }

    // down while flying, sneaking while walking (like Shift)
    if (down.down && !this.held.down) {
      this.control.setMovementHandler(keyEvent('Shift'))
    } else if (!down.down && this.held.down) {
      this.control.resetMovementHandler(keyEvent('Shift'))
    }

    // break block, repeats while held
    if (rising('break')) {
      this.click(0)
      this.breakTimer = 0.333
    } else if (down.break) {
      this.breakTimer -= dt
      if (this.breakTimer <= 0) {
        this.click(0)
        this.breakTimer = 0.333
      }
    }

    // place block
    if (rising('place')) this.click(2)

    // head tracking on / off
    if (rising('gyro')) this.callbacks.toggleGyro()

    // flying on / off (same as Q on the keyboard)
    if (rising('fly')) {
      this.control.setMovementHandler(keyEvent('q'))
      this.callbacks.flyChanged()
    }

    // switch block
    if (rising('nextBlock')) this.callbacks.selectBlock(1)
    if (rising('prevBlock')) this.callbacks.selectBlock(-1)

    // turning / looking (analog)
    const turn = values.turnRight - values.turnLeft
    const pitch = values.lookUp - values.lookDown
    let yaw = 0
    if (this.callbacks.snapTurn()) {
      // one 30° step per stick push (stick must return to the middle in between)
      if (rising('turnLeft')) yaw += SNAP_ANGLE
      if (rising('turnRight')) yaw -= SNAP_ANGLE
    } else if (Math.abs(turn) > DEADZONE) {
      yaw = -turn * 2.5 * dt
    }
    const pitchDelta = Math.abs(pitch) > DEADZONE ? pitch * 1.8 * dt : 0
    if (yaw || pitchDelta) this.callbacks.look(yaw, pitchDelta)

    this.held = { ...down }
  }
}
