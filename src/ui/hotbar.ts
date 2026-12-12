import Control from '../control'
import { blockInfo } from '../terrain/catalog'

/**
 * 9-slot hotbar (phone, tablet and PC). Reads the selection from Control,
 * so keys, mouse wheel, touch and Joy-Con all stay in sync.
 */
export default class Hotbar {
  constructor(control: Control, onSelect: (index: number) => void) {
    this.control = control
    this.root.className = 'hotbar'
    for (let i = 0; i < control.holdingBlocks.length; i++) {
      const slot = document.createElement('button')
      slot.className = 'hotbar-slot'
      slot.innerHTML = `<img alt="" draggable="false"><span>${i + 1}</span>`
      // don't let the touch-look / place logic see these touches
      for (const ev of ['pointerdown', 'pointerup', 'pointermove']) {
        slot.addEventListener(ev, e => e.stopPropagation())
      }
      slot.addEventListener('pointerdown', e => {
        e.preventDefault()
        onSelect(i)
      })
      this.root.appendChild(slot)
      this.slots.push(slot)
    }
    document.body.appendChild(this.root)
  }

  control: Control
  root = document.createElement('div')
  slots: HTMLButtonElement[] = []
  last = ''

  update = () => {
    const { holdingBlocks, holdingIndex } = this.control
    const key = holdingBlocks.join(',') + '|' + holdingIndex
    if (key === this.last) return
    this.last = key
    this.slots.forEach((slot, i) => {
      const info = blockInfo(holdingBlocks[i])
      const img = slot.querySelector('img') as HTMLImageElement
      if (info && img.getAttribute('src') !== info.icon) img.src = info.icon
      img.style.filter = info?.tint ?? ''
      slot.title = info?.name ?? ''
      slot.classList.toggle('selected', i === holdingIndex)
    })
  }
}
