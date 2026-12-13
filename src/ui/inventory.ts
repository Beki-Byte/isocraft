import Control from '../control'
import {
  BLOCKS,
  CATEGORIES,
  Category,
  iconOf,
  iconVersion,
  isoIcons
} from '../terrain/catalog'
import { BlockType } from '../terrain'
import { ICONS } from './icons'

/**
 * Inventory window: all placeable blocks by category, as a grid of slots.
 * Tapping a block puts it into the selected hotbar slot.
 */
export default class Inventory {
  constructor(control: Control, onPick: (type: BlockType) => void) {
    this.control = control
    this.onPick = onPick
    this.root.className = 'inventory hidden'
    this.root.innerHTML = `
      <div class="inv-wrap">
        <div class="inv-tabs"></div>
        <div class="inv-panel">
          <div class="inv-head">
            <span class="inv-title"></span>
            <button class="inv-close" aria-label="Schließen"><img src="${ICONS.close}" alt=""></button>
          </div>
          <div class="inv-grid"></div>
        </div>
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
      tab.dataset.cat = c.id
      tab.dataset.icon = String(c.icon)
      tab.title = c.label
      tab.innerHTML = `<img alt="">`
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
  category: Category = 'natur'
  drawnVersion = -1

  private title = (text: string) => {
    this.root.querySelector('.inv-title')!.textContent = text
  }

  showCategory = (cat: Category) => {
    this.category = cat
    this.drawnVersion = iconVersion.value
    this.root.querySelectorAll<HTMLElement>('.inv-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.cat === cat)
      const img = t.querySelector('img') as HTMLImageElement
      img.src = iconOf(Number(t.dataset.icon) as BlockType)
    })
    const label = CATEGORIES.find(c => c.id === cat)?.label ?? ''
    this.title(label)
    const grid = this.root.querySelector('.inv-grid')!
    grid.innerHTML = ''
    for (const block of BLOCKS.filter(b => b.category === cat)) {
      const item = document.createElement('button')
      item.className = 'inv-item'
      item.title = block.name
      item.innerHTML = `<img src="${iconOf(block.type)}" alt="" draggable="false">`
      if (block.tint && !isoIcons.has(block.type)) {
        ;(item.querySelector('img') as HTMLImageElement).style.filter = block.tint
      }
      item.addEventListener('pointerenter', () => this.title(block.name))
      item.addEventListener('click', () => {
        // the finger that opened the inventory (its release becomes a click
        // on whatever is under it now) must not pick a block
        if (!this.armed) return
        this.onPick(block.type)
        this.title(block.name)
        item.classList.add('picked')
        setTimeout(() => item.classList.remove('picked'), 200)
      })
      grid.appendChild(item)
    }
  }

  armed = false

  show = () => {
    this.armed = false
    this.isOpen = true
    // the 3D pictures may have finished loading since the last time
    if (this.drawnVersion !== iconVersion.value) this.showCategory(this.category)
    this.root.classList.remove('hidden')
  }

  hide = () => {
    this.isOpen = false
    this.root.classList.add('hidden')
  }
}
