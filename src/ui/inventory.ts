import Control from '../control'
import { BLOCKS, CATEGORIES, Category } from '../terrain/catalog'
import { BlockType } from '../terrain'

/**
 * Inventory window: all placeable blocks by category.
 * Tapping a block puts it into the selected hotbar slot.
 */
export default class Inventory {
  constructor(control: Control, onPick: (type: BlockType) => void) {
    this.control = control
    this.onPick = onPick
    this.root.className = 'inventory hidden'
    this.root.innerHTML = `
      <div class="inv-panel">
        <div class="inv-head">
          <b>🎒 Inventar</b>
          <span class="inv-tabs"></span>
          <button class="inv-close" aria-label="Schließen">✕</button>
        </div>
        <div class="inv-grid"></div>
        <div class="inv-hint">Block antippen = in den gewählten Platz der Leiste legen. Platz unten auswählen.</div>
      </div>`
    for (const ev of ['pointerdown', 'pointerup', 'pointermove']) {
      this.root.addEventListener(ev, e => e.stopPropagation())
    }
    // a touch that starts inside the open inventory may pick blocks
    this.root.addEventListener('pointerdown', () => {
      this.armed = true
    })
    const tabs = this.root.querySelector('.inv-tabs')!
    for (const c of CATEGORIES) {
      const tab = document.createElement('button')
      tab.className = 'inv-tab'
      tab.textContent = c.label
      tab.dataset.cat = c.id
      tab.addEventListener('click', () => this.showCategory(c.id))
      tabs.appendChild(tab)
    }
    this.root.querySelector('.inv-close')!.addEventListener('click', () => this.onCloseRequest())
    document.body.appendChild(this.root)
    this.showCategory('natur')
  }

  control: Control
  onPick: (type: BlockType) => void
  /** set from main.ts */
  onCloseRequest: () => void = () => {}
  root = document.createElement('div')
  isOpen = false

  showCategory = (cat: Category) => {
    this.root.querySelectorAll<HTMLElement>('.inv-tab').forEach(t =>
      t.classList.toggle('active', t.dataset.cat === cat)
    )
    const grid = this.root.querySelector('.inv-grid')!
    grid.innerHTML = ''
    for (const block of BLOCKS.filter(b => b.category === cat)) {
      const item = document.createElement('button')
      item.className = 'inv-item'
      item.innerHTML = `<img src="${block.icon}" alt="" draggable="false"><span>${block.name}</span>`
      if (block.tint) (item.querySelector('img') as HTMLImageElement).style.filter = block.tint
      item.addEventListener('click', () => {
        // the finger that opened the inventory (its release becomes a click
        // on whatever is under it now) must not pick a block
        if (!this.armed) return
        this.onPick(block.type)
        item.classList.add('picked')
        setTimeout(() => item.classList.remove('picked'), 250)
      })
      grid.appendChild(item)
    }
  }

  armed = false

  show = () => {
    this.armed = false
    this.isOpen = true
    this.root.classList.remove('hidden')
  }

  hide = () => {
    this.isOpen = false
    this.root.classList.add('hidden')
  }
}
