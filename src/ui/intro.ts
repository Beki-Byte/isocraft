import GamepadInput from '../gamepad'
import {
  Action,
  Binding,
  getPads,
  isPressed,
  isRightJoyCon,
  readAction
} from '../gamepad/bindings'
import { ICONS, crackedStone } from './icons'
import { iconOf } from '../terrain/catalog'
import { BlockType } from '../terrain'
import stoneTexture from '../static/textures/block/stone.png'

/**
 * "Steuerung": pages with the left and right Joy-Con as pixel drawings and
 * the action of every button, taken from the current button mapping (also
 * after "Belegung lernen"). Pressed buttons light up.
 */

type Side = 'L' | 'R'

/** what the player reads next to a button */
const NAMES: Record<Action, string> = {
  forward: 'Laufen',
  back: 'Laufen',
  left: 'Laufen',
  right: 'Laufen',
  jump: 'Springen',
  break: 'Abbauen',
  place: 'Bauen',
  nextBlock: 'Nächster Block',
  prevBlock: 'Block zurück',
  menu: 'Menü',
  inventory: 'Inventar',
  turnLeft: 'Umschauen',
  turnRight: 'Umschauen',
  lookUp: 'Umschauen',
  lookDown: 'Umschauen',
  gyro: 'Kopfbewegung an/aus',
  fly: 'Fliegen an/aus',
  down: 'Runter / Schleichen'
}

interface Part {
  /** x, y, width, height in the drawing */
  rect: [number, number, number, number]
  /** small pixel symbol on the button */
  mark?: string
  kind: 'button' | 'stick' | 'shoulder'
}

const DARK = '#262626'

/** standard gamepad button index -> part of the drawing, per Joy-Con */
const PARTS: Record<Side, Record<string, Part>> = {
  L: {
    zl: { rect: [168, 6, 30, 10], kind: 'shoulder', mark: 'ZL' },
    l: { rect: [168, 16, 44, 9], kind: 'shoulder', mark: 'L' },
    minus: { rect: [208, 32, 10, 4], kind: 'button' },
    stick: { rect: [185, 46, 28, 28], kind: 'stick' },
    up: { rect: [191, 92, 16, 16], kind: 'button', mark: '^' },
    left: { rect: [175, 108, 16, 16], kind: 'button', mark: '<' },
    right: { rect: [207, 108, 16, 16], kind: 'button', mark: '>' },
    down: { rect: [191, 124, 16, 16], kind: 'button', mark: 'v' },
    capture: { rect: [193, 166, 12, 12], kind: 'button' }
  },
  R: {
    zr: { rect: [202, 6, 30, 10], kind: 'shoulder', mark: 'ZR' },
    r: { rect: [188, 16, 44, 9], kind: 'shoulder', mark: 'R' },
    plus: { rect: [182, 30, 10, 10], kind: 'button', mark: '+' },
    x: { rect: [192, 44, 16, 16], kind: 'button', mark: 'X' },
    y: { rect: [176, 60, 16, 16], kind: 'button', mark: 'Y' },
    a: { rect: [208, 60, 16, 16], kind: 'button', mark: 'A' },
    b: { rect: [192, 76, 16, 16], kind: 'button', mark: 'B' },
    stick: { rect: [186, 110, 28, 28], kind: 'stick' },
    home: { rect: [193, 160, 14, 14], kind: 'button' }
  }
}

/** which part a button index is on each Joy-Con (Android standard layout) */
const BUTTON_PART: Record<Side, Record<number, string>> = {
  L: { 4: 'l', 6: 'zl', 8: 'minus', 10: 'stick', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 17: 'capture' },
  R: { 0: 'b', 1: 'a', 2: 'y', 3: 'x', 5: 'r', 7: 'zr', 9: 'plus', 11: 'stick', 16: 'home' }
}

const sidesOf = (b: Binding, count: number): Side[] => {
  if (b.pad === 'duo') return count > 1 ? ['L', 'R'] : []
  if (b.pad === 'soloL') return count === 1 ? ['L'] : []
  if (b.pad === 'soloR') return count === 1 ? ['R'] : []
  if (b.pad === '*') return ['L', 'R']
  if (b.pad === 'main') return ['L']
  if (b.pad === 'R') return ['R']
  return [isRightJoyCon(b.pad) ? 'R' : 'L']
}

/** stick of this side that an axis binding uses */
const axisSide = (b: Binding): Side | null => {
  if (b.pad === 'R') return 'R'
  if (b.pad === 'main') return b.index >= 2 ? 'R' : 'L'
  if (b.pad === '*') return b.index >= 2 ? 'R' : 'L'
  return isRightJoyCon(b.pad) ? 'R' : b.index >= 2 ? 'R' : 'L'
}

export default class Intro {
  constructor(gamepad: GamepadInput) {
    this.gamepad = gamepad
    this.root.className = 'intro hidden'
    this.root.innerHTML = `
      <h2 class="intro-title"></h2>
      <div class="intro-page"></div>
      <div class="intro-dots"></div>
      <div class="intro-buttons">
        <button class="button intro-skip">Überspringen</button>
        <button class="button intro-next">Weiter</button>
      </div>`
    this.root.querySelector('.intro-next')!.addEventListener('click', this.next)
    this.root.querySelector('.intro-skip')!.addEventListener('click', this.close)
    document.body.appendChild(this.root)
    crackedStone(stoneTexture).then(url => (this.breakIcon = url))
  }

  breakIcon = stoneTexture
  gamepad: GamepadInput
  root = document.createElement('div')
  page = 0
  open = false
  onClose: () => void = () => {}
  /** buttons held when the page appeared (must be released first) */
  held = new Set<string>()
  raf = 0

  pages = [
    { title: 'Linker Joy-Con', render: () => this.drawPad('L') },
    { title: 'Rechter Joy-Con', render: () => this.drawPad('R') },
    { title: 'Handy und PC', render: () => this.drawOther() }
  ]

  show = (onClose: () => void = () => {}) => {
    this.onClose = onClose
    this.open = true
    this.page = 0
    this.gamepad.suspended = true
    this.root.classList.remove('hidden')
    this.render()
    this.held = this.pressedNow()
    cancelAnimationFrame(this.raf)
    this.poll()
  }

  close = () => {
    if (!this.open) return
    this.open = false
    cancelAnimationFrame(this.raf)
    this.root.classList.add('hidden')
    localStorage.setItem('intro-seen', '1')
    // buttons still held must not act in the game
    this.gamepad.syncHeld()
    this.gamepad.suspended = false
    this.onClose()
  }

  next = () => {
    if (this.page >= this.pages.length - 1) {
      this.close()
      return
    }
    this.page++
    this.render()
  }

  private render = () => {
    const p = this.pages[this.page]
    this.root.querySelector('.intro-title')!.textContent = p.title
    this.root.querySelector('.intro-page')!.innerHTML = p.render()
    this.root.querySelector('.intro-dots')!.innerHTML = this.pages
      .map((_, i) => `<span class="${i === this.page ? 'on' : ''}"></span>`)
      .join('')
    this.root.querySelector('.intro-next')!.textContent =
      this.page === this.pages.length - 1 ? 'Fertig' : 'Weiter'
  }

  /** "side:part" of every pressed Joy-Con button */
  private pressedNow = () => {
    const set = new Set<string>()
    for (const pad of getPads()) {
      const side: Side = isRightJoyCon(pad.id) ? 'R' : 'L'
      pad.buttons.forEach((b, i) => {
        if (isPressed(b)) set.add(`${side}:${BUTTON_PART[side][i] ?? 'b' + i}`)
      })
      if (Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.5) set.add(`${side}:stick`)
      if (Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > 0.5) set.add(`R:stick`)
    }
    return set
  }

  private poll = () => {
    if (!this.open) return
    this.raf = requestAnimationFrame(this.poll)
    const now = this.pressedNow()
    // light up pressed buttons
    this.root.querySelectorAll<SVGElement>('[data-part]').forEach(el => {
      el.classList.toggle('lit', now.has(el.dataset.part!))
    })
    // menu button: skip, any other new button press: next page
    const pads = getPads()
    const menuDown = pads.length && readAction(this.gamepad.bindings, 'menu', pads) > 0.5
    for (const key of now) {
      if (this.held.has(key) || key.endsWith(':stick')) continue
      this.held = now
      if (menuDown) this.close()
      else this.next()
      return
    }
    this.held = now
  }

  /** labels per part of one Joy-Con, from the current mapping */
  private labels = (side: Side) => {
    const map = new Map<string, Set<string>>()
    const extra: string[] = []
    const add = (part: string, text: string) => {
      if (!map.has(part)) map.set(part, new Set())
      map.get(part)!.add(text)
    }
    const bindings = this.gamepad.bindings
    // show the buttons for what is connected right now (none: two Joy-Cons)
    const count = getPads().length || 2
    for (const action of Object.keys(bindings) as Action[]) {
      for (const b of bindings[action]) {
        if (b.type === 'axis') {
          if (axisSide(b) === side) add('stick', NAMES[action])
          continue
        }
        if (!sidesOf(b, count).includes(side)) continue
        const part = BUTTON_PART[side][b.index]
        if (part === 'stick') add(part, `Drücken: ${NAMES[action]}`)
        else if (part) add(part, NAMES[action])
        // learned on a specific controller, but no known place in the drawing
        else if (!['*', 'main', 'R', 'duo', 'soloL', 'soloR'].includes(b.pad)) {
          extra.push(`Taste ${b.index}: ${NAMES[action]}`)
        }
      }
    }
    return { map, extra: [...new Set(extra)] }
  }

  private drawPad = (side: Side) => {
    const parts = PARTS[side]
    const { map, extra } = this.labels(side)
    const body = side === 'L' ? '#0ab9e6' : '#ff3c28'
    const railX = side === 'L' ? 230 : 164
    let svg = `<svg class="pad-svg" viewBox="0 0 400 200" shape-rendering="crispEdges">`
    // body with cut (pixel) corners and the rail
    svg += `<rect x="170" y="22" width="60" height="172" fill="${body}"/>`
    svg += `<rect x="174" y="18" width="52" height="4" fill="${body}"/>`
    svg += `<rect x="174" y="194" width="52" height="4" fill="${body}"/>`
    svg += `<rect x="${railX}" y="22" width="6" height="172" fill="#1c1c1c"/>`
    svg += `<rect x="170" y="22" width="60" height="4" fill="rgba(255,255,255,0.25)"/>`
    svg += `<rect x="170" y="186" width="60" height="8" fill="rgba(0,0,0,0.2)"/>`
    for (const [name, p] of Object.entries(parts)) {
      const [x, y, w, h] = p.rect
      const key = `${side}:${name}`
      if (p.kind === 'stick') {
        svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1a1a1a"/>`
        svg += `<rect data-part="${key}" class="part" x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="#3a3a3a"/>`
      } else {
        svg += `<rect data-part="${key}" class="part" x="${x}" y="${y}" width="${w}" height="${h}" fill="${DARK}"/>`
      }
      if (p.mark) {
        svg += `<text x="${x + w / 2}" y="${y + h / 2 + 3.5}" class="mark">${p.mark}</text>`
      }
    }
    // labels: left column for parts left of the middle, right column otherwise
    const entries = [...map.entries()]
      .map(([part, texts]) => {
        const [x, y, w, h] = parts[part].rect
        return { cx: x + w / 2, cy: y + h / 2, x, w, text: [...texts].join(', ') }
      })
      .sort((a, b) => a.cy - b.cy)
    const placed = { left: -99, right: -99 }
    for (const e of entries) {
      const col = e.cx < 200 ? 'left' : 'right'
      const ly = Math.max(e.cy, placed[col] + 15)
      placed[col] = ly
      const fromX = col === 'left' ? e.x : e.x + e.w
      const toX = col === 'left' ? 150 : 250
      svg += `<polyline points="${fromX},${e.cy} ${(fromX + toX) / 2},${e.cy} ${(fromX + toX) / 2},${ly} ${toX},${ly}" class="lead"/>`
      svg += `<text x="${col === 'left' ? 146 : 254}" y="${ly + 4}" class="label ${col}">${e.text}</text>`
    }
    svg += `</svg>`
    const more = extra.length
      ? `<p class="intro-extra">${extra.join(' &nbsp; ')}</p>`
      : ''
    return svg + more
  }

  private drawOther = () => {
    const icon = (src: string) => `<img src="${src}" alt="">`
    const row = (img: string, text: string) =>
      `<div class="intro-row">${img}<span>${text}</span></div>`
    return `
      <div class="intro-cols">
        <div>
          <h3>Handy und Tablet</h3>
          ${row('<i class="ico-stick"></i>', 'Laufen')}
          ${row('<i class="ico-swipe"></i>', 'Wischen: umschauen')}
          ${row('<i class="ico-tap"></i>', 'Tippen: bauen, Finger halten: abbauen')}
          ${row(icon(ICONS.up), 'Springen')}
          ${row(icon(this.breakIcon), 'Abbauen (gedrückt halten)')}
          ${row(icon(iconOf(BlockType.grass)), 'Bauen')}
          ${row(icon(ICONS.next), 'Nächster Block')}
          ${row(icon(ICONS.backpack), 'Inventar')}
          ${row(icon(ICONS.feather), 'Fliegen an/aus')}
          ${row(icon(ICONS.camera), 'Ansicht wechseln')}
        </div>
        <div>
          <h3>PC</h3>
          ${row('<b class="key">W A S D</b>', 'Laufen')}
          ${row('<b class="key">Maus</b>', 'Umschauen')}
          ${row('<b class="key">Leertaste</b>', 'Springen')}
          ${row('<b class="key">Links</b>', 'Abbauen')}
          ${row('<b class="key">Rechts</b>', 'Bauen')}
          ${row('<b class="key">1-9</b>', 'Block wählen')}
          ${row('<b class="key">E</b>', 'Inventar')}
          ${row('<b class="key">Q</b>', 'Fliegen an/aus')}
          ${row('<b class="key">F5</b>', 'Ansicht wechseln')}
          ${row('<b class="key">Esc</b>', 'Menü')}
        </div>
      </div>`
  }
}
