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
  | 'turnLeft'
  | 'turnRight'
  | 'lookUp'
  | 'lookDown'

export interface Binding {
  pad: string
  type: 'button' | 'axis'
  index: number
  sign?: number
}

export type Bindings = Record<Action, Binding[]>

/** order = order of the learn assistant */
export const ACTIONS: { action: Action; label: string; prompt: string }[] = [
  { action: 'forward', label: 'Vorwärts', prompt: 'Stick nach VORNE drücken' },
  { action: 'back', label: 'Rückwärts', prompt: 'Stick nach HINTEN drücken' },
  { action: 'left', label: 'Links', prompt: 'Stick nach LINKS drücken' },
  { action: 'right', label: 'Rechts', prompt: 'Stick nach RECHTS drücken' },
  { action: 'jump', label: 'Springen', prompt: 'Taste für SPRINGEN drücken' },
  { action: 'break', label: 'Abbauen', prompt: 'Taste für BLOCK ABBAUEN drücken' },
  { action: 'place', label: 'Setzen', prompt: 'Taste für BLOCK SETZEN drücken' },
  { action: 'nextBlock', label: 'Nächster Block', prompt: 'Taste für NÄCHSTER BLOCK drücken' },
  { action: 'prevBlock', label: 'Vorheriger Block', prompt: 'Taste für VORHERIGER BLOCK (oder Überspringen)' },
  { action: 'menu', label: 'Menü', prompt: 'Taste für MENÜ / PAUSE drücken' },
  { action: 'turnLeft', label: 'Links drehen', prompt: 'LINKS DREHEN: 2. Stick nach links (oder Überspringen)' },
  { action: 'turnRight', label: 'Rechts drehen', prompt: 'RECHTS DREHEN: 2. Stick nach rechts (oder Überspringen)' },
  { action: 'lookUp', label: 'Hoch schauen', prompt: 'HOCH SCHAUEN: 2. Stick nach vorne (oder Überspringen)' },
  { action: 'lookDown', label: 'Runter schauen', prompt: 'RUNTER SCHAUEN: 2. Stick nach hinten (oder Überspringen)' }
]

const btn = (index: number): Binding => ({ pad: '*', type: 'button', index })
const axis = (index: number, sign: number): Binding => ({
  pad: '*',
  type: 'axis',
  index,
  sign
})

/** defaults for the "standard" gamepad layout (Xbox/Switch Pro/Joy-Con pair) */
export const defaultBindings = (): Bindings => ({
  forward: [axis(1, -1), btn(12)],
  back: [axis(1, 1), btn(13)],
  left: [axis(0, -1), btn(14)],
  right: [axis(0, 1), btn(15)],
  jump: [btn(0)],
  break: [btn(2), btn(7)],
  place: [btn(1), btn(6)],
  nextBlock: [btn(3), btn(5)],
  prevBlock: [btn(4)],
  menu: [btn(9), btn(8)],
  turnLeft: [axis(2, -1)],
  turnRight: [axis(2, 1)],
  lookUp: [axis(3, -1)],
  lookDown: [axis(3, 1)]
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
  for (const pad of pads) {
    if (b.pad !== '*' && b.pad !== pad.id) continue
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
  const pad = b.pad === '*' ? '' : ` (${shortId(b.pad)})`
  if (b.type === 'button') return `Taste ${b.index}${pad}`
  return `Achse ${b.index}${(b.sign ?? 1) > 0 ? '+' : '−'}${pad}`
}

export const shortId = (id: string) => {
  if (/\(L\)|left/i.test(id)) return 'Joy-Con L'
  if (/\(R\)|right/i.test(id)) return 'Joy-Con R'
  return id.length > 24 ? id.slice(0, 24) + '…' : id
}
