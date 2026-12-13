/**
 * Joy-Con / gamepad button mapping.
 * A binding is a button or an axis direction of a gamepad. `pad` is the
 * gamepad id ('*' = any gamepad), so two Joy-Cons can be told apart.
 */
export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'jump'
  | 'break'
  | 'place'
  | 'nextBlock'
  | 'prevBlock'
  | 'menu'
  | 'inventory'
  | 'turnLeft'
  | 'turnRight'
  | 'lookUp'
  | 'lookDown'
  | 'gyro'
  | 'fly'
  | 'down'

export interface Binding {
  /**
   * gamepad id, '*' = any, 'main' = any except a right Joy-Con, 'R' = right
   * Joy-Con next to a left one, 'duo' = any while two are connected,
   * 'soloL' / 'soloR' = the only connected controller (left / right)
   */
  pad: string
  type: 'button' | 'axis'
  index: number
  sign?: number
}

export type Bindings = Record<Action, Binding[]>

/** order = order of the learn assistant */
export const ACTIONS: { action: Action; label: string; prompt: string }[] = [
  { action: 'forward', label: 'Vorwärts', prompt: 'LINKEN Stick nach VORNE drücken' },
  { action: 'back', label: 'Rückwärts', prompt: 'LINKEN Stick nach HINTEN drücken' },
  { action: 'left', label: 'Links', prompt: 'LINKEN Stick nach LINKS drücken' },
  { action: 'right', label: 'Rechts', prompt: 'LINKEN Stick nach RECHTS drücken' },
  { action: 'jump', label: 'Springen', prompt: 'Taste für SPRINGEN drücken' },
  { action: 'break', label: 'Abbauen', prompt: 'Taste für BLOCK ABBAUEN drücken' },
  { action: 'place', label: 'Setzen', prompt: 'Taste für BLOCK SETZEN drücken' },
  { action: 'nextBlock', label: 'Nächster Block', prompt: 'Taste für NÄCHSTER BLOCK drücken' },
  { action: 'prevBlock', label: 'Vorheriger Block', prompt: 'Taste für VORHERIGER BLOCK (oder Überspringen)' },
  { action: 'menu', label: 'Menü', prompt: 'Taste für MENÜ / PAUSE drücken' },
  { action: 'inventory', label: 'Inventar', prompt: 'Taste für INVENTAR drücken (oder Überspringen)' },
  { action: 'turnLeft', label: 'Links drehen', prompt: 'DREHEN: RECHTEN Stick nach LINKS (oder Überspringen)' },
  { action: 'turnRight', label: 'Rechts drehen', prompt: 'DREHEN: RECHTEN Stick nach RECHTS (oder Überspringen)' },
  { action: 'lookUp', label: 'Hoch schauen', prompt: 'HOCH SCHAUEN: RECHTEN Stick nach VORNE (oder Überspringen)' },
  { action: 'lookDown', label: 'Runter schauen', prompt: 'RUNTER SCHAUEN: RECHTEN Stick nach HINTEN (oder Überspringen)' },
  { action: 'gyro', label: 'Kopfbewegung an/aus', prompt: 'Taste für KOPFBEWEGUNG AN/AUS drücken (oder Überspringen)' },
  { action: 'fly', label: 'Fliegen an/aus', prompt: 'Taste für FLIEGEN AN/AUS drücken (oder Überspringen)' },
  { action: 'down', label: 'Runter / Schleichen', prompt: 'Taste für RUNTER (beim Fliegen) drücken (oder Überspringen)' }
]

const btn = (index: number, pad = '*'): Binding => ({ pad, type: 'button', index })
const axis = (index: number, sign: number, pad = 'main'): Binding => ({
  pad,
  type: 'axis',
  index,
  sign
})

/** two Joy-Cons show up as two gamepads: recognise the right one by its name */
export const isRightJoyCon = (id: string) =>
  /joy-?con.*\(r\)|joy-?con.*right|product: 2007/i.test(id)

/**
 * 'main' = the walking controller, 'R' = a right Joy-Con next to it.
 * A right Joy-Con alone counts as 'main', so a single Joy-Con always walks.
 */
const padMatches = (token: string, pad: Gamepad, hasMain: boolean, count: number) => {
  if (token === '*') return true
  const right = isRightJoyCon(pad.id)
  if (token === 'main') return !right || !hasMain
  if (token === 'R') return right && hasMain
  if (token === 'duo') return count > 1
  if (token === 'soloL') return count === 1 && !right
  if (token === 'soloR') return count === 1 && right
  return token === pad.id
}

/**
 * Defaults for the "standard" gamepad layout. The stick of a right Joy-Con
 * (its own gamepad, axes 0/1) never walks: it turns and looks.
 */
export const defaultBindings = (): Bindings => ({
  // like the original game on the Switch: A jump, ZR break, ZL place,
  // X inventory, L / R switch the block, + menu
  forward: [axis(1, -1)],
  back: [axis(1, 1)],
  left: [axis(0, -1)],
  right: [axis(0, 1)],
  // one Joy-Con alone: the left one breaks with L, the right one builds with R
  jump: [btn(1), btn(12, 'main')],
  break: [btn(7), btn(4, 'soloL')],
  place: [btn(6), btn(5, 'soloR')],
  nextBlock: [btn(5, 'duo'), btn(15, 'main'), btn(2, 'soloR')],
  prevBlock: [btn(4, 'duo'), btn(14, 'main')],
  menu: [btn(9), btn(8)],
  inventory: [btn(3), btn(13, 'main')],
  turnLeft: [axis(2, -1), axis(0, -1, 'R')],
  turnRight: [axis(2, 1), axis(0, 1, 'R')],
  lookUp: [axis(3, -1), axis(1, -1, 'R')],
  lookDown: [axis(3, 1), axis(1, 1, 'R')],
  // stick clicks (L3 / R3)
  gyro: [btn(10), btn(11)],
  fly: [btn(2, 'duo')],
  down: [btn(0)]
})

const KEY = 'gamepad-bindings'

export const loadBindings = (): Bindings => {
  const bindings = defaultBindings()
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (saved) {
      for (const { action } of ACTIONS) {
        if (Array.isArray(saved[action])) bindings[action] = saved[action]
      }
    }
  } catch {}
  return bindings
}

export const saveBindings = (bindings: Bindings) => {
  localStorage.setItem(KEY, JSON.stringify(bindings))
}

export const clearBindings = () => {
  localStorage.removeItem(KEY)
}

export const getPads = (): Gamepad[] => {
  if (!navigator.getGamepads) return []
  return Array.from(navigator.getGamepads()).filter(
    (p): p is Gamepad => !!p && p.connected
  )
}

export const isPressed = (b: GamepadButton | undefined) =>
  !!b && (b.pressed || b.value > 0.5)

/** value 0..1 of one binding */
export const readBinding = (b: Binding, pads: Gamepad[]) => {
  let value = 0
  const hasMain = pads.some(p => !isRightJoyCon(p.id))
  for (const pad of pads) {
    if (!padMatches(b.pad, pad, hasMain, pads.length)) continue
    if (b.type === 'button') {
      if (isPressed(pad.buttons[b.index])) value = 1
    } else {
      const v = (pad.axes[b.index] ?? 0) * (b.sign ?? 1)
      if (v > value) value = Math.min(v, 1)
    }
  }
  return value
}

/** value 0..1 of an action (max of all its bindings) */
export const readAction = (bindings: Bindings, action: Action, pads: Gamepad[]) => {
  let value = 0
  for (const b of bindings[action]) {
    value = Math.max(value, readBinding(b, pads))
  }
  return value
}

export const describeBinding = (b: Binding) => {
  const names: Record<string, string> = {
    '*': '',
    main: ' (L)',
    R: ' (R)',
    duo: ' (zwei Joy-Cons)',
    soloL: ' (nur linker)',
    soloR: ' (nur rechter)'
  }
  const pad = names[b.pad] ?? ` (${shortId(b.pad)})`
  if (b.type === 'button') return `Taste ${b.index}${pad}`
  return `Achse ${b.index}${(b.sign ?? 1) > 0 ? '+' : '−'}${pad}`
}

export const shortId = (id: string) => {
  if (/\(L\)|left/i.test(id)) return 'Joy-Con L'
  if (/\(R\)|right/i.test(id)) return 'Joy-Con R'
  return id.length > 24 ? id.slice(0, 24) + '…' : id
}
