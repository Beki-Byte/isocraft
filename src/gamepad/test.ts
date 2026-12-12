import GamepadInput from '.'
import {
  ACTIONS,
  Binding,
  Bindings,
  clearBindings,
  describeBinding,
  getPads,
  isPressed,
  readAction,
  saveBindings,
  shortId
} from './bindings'

interface Snapshot {
  id: string
  buttons: boolean[]
  axes: number[]
}

const snapshot = (): Snapshot[] =>
  getPads().map(p => ({
    id: p.id,
    buttons: p.buttons.map(isPressed),
    axes: [...p.axes]
  }))

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

/**
 * Joy-Con test screen: shows every button / axis live and has a learn
 * assistant that records the mapping step by step.
 */
export default class GamepadTest {
  constructor(input: GamepadInput) {
    this.input = input
    this.root.className = 'pad-test hidden'
    this.root.innerHTML = `
      <h2>🎮 Joy-Con-Test</h2>
      <p class="pad-hint">Drück eine beliebige Taste am Joy-Con, damit er erkannt wird.</p>
      <div class="pad-learn hidden">
        <div class="pad-prompt"></div>
        <div class="pad-step"></div>
        <button class="button pad-skip">Überspringen</button>
        <button class="button pad-cancel">Abbrechen</button>
      </div>
      <div class="pad-live"></div>
      <div class="pad-actions"></div>
      <div class="pad-controls">
        <button class="button pad-learn-start">Belegung lernen</button>
        <button class="button pad-reset">Standard-Belegung</button>
        <button class="button pad-back">Zurück</button>
      </div>
    `
    document.body.appendChild(this.root)

    this.q('.pad-back').addEventListener('click', this.close)
    this.q('.pad-learn-start').addEventListener('click', this.startLearn)
    this.q('.pad-cancel').addEventListener('click', this.stopLearn)
    this.q('.pad-skip').addEventListener('click', () => this.nextStep(null))
    this.q('.pad-reset').addEventListener('click', () => {
      clearBindings()
      this.input.reloadBindings()
      this.message('Standard-Belegung wiederhergestellt ✓')
    })
  }

  input: GamepadInput
  root = document.createElement('div')
  open = false

  // learn assistant
  learning = false
  step = 0
  waitRelease = false
  baseline: Snapshot[] = []
  learned = {} as Bindings
  info = ''

  private q = (sel: string) => this.root.querySelector(sel) as HTMLElement

  show = () => {
    this.open = true
    this.input.suspended = true
    this.input.releaseAll()
    this.root.classList.remove('hidden')
    this.loop()
  }

  close = () => {
    this.stopLearn()
    this.open = false
    this.input.suspended = false
    // buttons still held from the test must not trigger anything now
    this.input.syncHeld()
    this.root.classList.add('hidden')
  }

  private message = (text: string) => {
    this.info = text
  }

  private startLearn = () => {
    this.learning = true
    this.step = 0
    this.learned = {} as Bindings
    this.beginStep()
    this.q('.pad-learn').classList.remove('hidden')
    this.q('.pad-controls').classList.add('hidden')
  }

  private stopLearn = () => {
    this.learning = false
    this.q('.pad-learn').classList.add('hidden')
    this.q('.pad-controls').classList.remove('hidden')
  }

  private beginStep = () => {
    this.baseline = snapshot()
    this.waitRelease = false
    const { prompt } = ACTIONS[this.step]
    this.q('.pad-prompt').textContent = prompt
    this.q('.pad-step').textContent = `Schritt ${this.step + 1} von ${ACTIONS.length}`
  }

  private nextStep = (binding: Binding | null) => {
    const { action } = ACTIONS[this.step]
    this.learned[action] = binding ? [binding] : []
    this.step++
    if (this.step >= ACTIONS.length) {
      saveBindings(this.learned)
      this.input.reloadBindings()
      this.stopLearn()
      this.message('Belegung gespeichert ✓ – teste sie unten bei „Aktionen“.')
      return
    }
    this.beginStep()
  }

  /** find a newly pressed button / moved axis compared to the baseline */
  private detect = (): Binding | null => {
    const now = snapshot()
    for (const pad of now) {
      const base = this.baseline.find(b => b.id === pad.id)
      for (let i = 0; i < pad.buttons.length; i++) {
        if (pad.buttons[i] && !(base?.buttons[i] ?? false)) {
          return { pad: pad.id, type: 'button', index: i }
        }
      }
      for (let i = 0; i < pad.axes.length; i++) {
        const diff = pad.axes[i] - (base?.axes[i] ?? 0)
        if (Math.abs(diff) > 0.6) {
          return { pad: pad.id, type: 'axis', index: i, sign: diff > 0 ? 1 : -1 }
        }
      }
    }
    return null
  }

  private allReleased = () => {
    const now = snapshot()
    return now.every(pad => {
      const base = this.baseline.find(b => b.id === pad.id)
      return (
        pad.buttons.every((p, i) => !p || (base?.buttons[i] ?? false)) &&
        pad.axes.every((a, i) => Math.abs(a - (base?.axes[i] ?? 0)) < 0.3)
      )
    })
  }

  private pendingBinding: Binding | null = null

  private learnUpdate = () => {
    if (!this.waitRelease) {
      const found = this.detect()
      if (found) {
        this.pendingBinding = found
        this.waitRelease = true
        this.q('.pad-step').textContent = `Erkannt: ${describeBinding(found)} – jetzt loslassen`
      }
    } else if (this.allReleased()) {
      this.nextStep(this.pendingBinding)
    }
  }

  private render = () => {
    const pads = getPads()
    const hint = this.q('.pad-hint')
    hint.textContent = pads.length
      ? this.info || `${pads.length} Controller verbunden.`
      : 'Kein Controller erkannt. Joy-Con per Bluetooth koppeln und dann eine Taste drücken.'

    this.q('.pad-live').innerHTML = pads
      .map(pad => {
        const buttons = pad.buttons
          .map((b, i) => `<span class="chip${isPressed(b) ? ' on' : ''}">${i}</span>`)
          .join('')
        const axes = pad.axes
          .map(
            (a, i) =>
              `<span class="chip axis${Math.abs(a) > 0.5 ? ' on' : ''}">A${i}: ${a.toFixed(2)}</span>`
          )
          .join('')
        return `<div class="pad">
          <b>#${pad.index} ${escapeHtml(shortId(pad.id))}</b>
          <small>${escapeHtml(pad.id)} · Mapping: ${pad.mapping || 'keins'}</small>
          <div>Tasten: ${buttons}</div>
          <div>Achsen: ${axes}</div>
        </div>`
      })
      .join('')

    const bindings = this.input.bindings
    this.q('.pad-actions').innerHTML =
      '<b>Aktionen:</b> ' +
      ACTIONS.map(({ action, label }) => {
        const on = pads.length > 0 && readAction(bindings, action, pads) > 0.5
        const desc = bindings[action].map(describeBinding).join(', ') || '–'
        return `<span class="chip action${on ? ' on' : ''}" title="${escapeHtml(desc)}">${label}<small>${escapeHtml(desc)}</small></span>`
      }).join('')
  }

  private loop = () => {
    if (!this.open) return
    if (this.learning) this.learnUpdate()
    this.render()
    requestAnimationFrame(this.loop)
  }
}

