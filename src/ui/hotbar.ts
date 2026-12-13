import Control from '../control'
import { blockInfo, iconOf, iconVersion, isoIcons } from '../terrain/catalog'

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
      slot.innerHTML = `<img alt="" draggable="false">`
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
    const key = holdingBlocks.join(',') + '|' + holdingIndex + '|' + iconVersion.value
    if (key === this.last) return
    this.last = key
    this.slots.forEach((slot, i) => {
      const type = holdingBlocks[i]
      const info = blockInfo(type)
      const img = slot.querySelector('img') as HTMLImageElement
      const src = iconOf(type)
      if (img.getAttribute('src') !== src) img.src = src
      // flat textures still need their colour, the 3D pictures have it built in
      img.style.filter = isoIcons.has(type) ? '' : info?.tint ?? ''
      slot.title = info?.name ?? ''
      slot.classList.toggle('selected', i === holdingIndex)
    })
  }
}
