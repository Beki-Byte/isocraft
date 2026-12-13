/**
 * Hearts (10 hearts = 20 points), damage, slow healing, dying.
 */
type Art = string[]

const HEART: Art = [
  '.kk...kk.',
  'krrk.krrk',
  'krwrkrrrk',
  'krrrrrrrk',
  'krrrrrrrk',
  '.krrrrrk.',
  '..krrrk..',
  '...krk...',
  '....k....'
]

const heart = (left: string, right: string, shine: string) => {
  const c = document.createElement('canvas')
  c.width = 9
  c.height = 9
  const ctx = c.getContext('2d')!
  HEART.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return
      ctx.fillStyle = ch === 'k' ? '#1a0505' : ch === 'w' ? shine : x < 5 ? left : right
      ctx.fillRect(x, y, 1, 1)
    })
  )
  return c.toDataURL()
}

const FULL = heart('#d8201c', '#d8201c', '#ff9c9c')
const HALF = heart('#d8201c', '#3a1010', '#ff9c9c')
const EMPTY = heart('#3a1010', '#3a1010', '#3a1010')

export default class Health {
  constructor() {
    this.bars = [this.makeBar(document.body, 'hearts')]
    this.overlay.className = 'hurt-overlay'
    document.body.appendChild(this.overlay)
    this.render()
  }

  max = 20
  hp = 20
  dead = false
  /** set from main.ts */
  onDeath: () => void = () => {}
  /** no damage at all (peaceful) */
  peaceful = () => false

  bars: HTMLElement[] = []
  overlay = document.createElement('div')
  sinceDamage = 99
  regen = 0
  lastHp = -1

  private makeBar = (parent: HTMLElement, className: string) => {
    const bar = document.createElement('div')
    bar.className = className
    for (let i = 0; i < this.max / 2; i++) {
      const img = document.createElement('img')
      img.alt = ''
      bar.appendChild(img)
    }
    parent.appendChild(bar)
    return bar
  }

  /** another heart row (inside each VR eye) */
  addBar = (parent: HTMLElement) => {
    this.bars.push(this.makeBar(parent, 'vr-hearts'))
    this.lastHp = -1
    this.render()
  }

  damage = (amount: number) => {
    if (this.dead || this.peaceful()) return
    this.hp = Math.max(0, this.hp - amount)
    this.sinceDamage = 0
    this.overlay.classList.remove('show')
    void this.overlay.offsetWidth // restart the flash
    this.overlay.classList.add('show')
    if (this.hp <= 0) {
      this.dead = true
      this.onDeath()
    }
    this.render()
  }

  reset = () => {
    this.hp = this.max
    this.dead = false
    this.sinceDamage = 99
    this.render()
  }

  update = (dt: number) => {
    if (this.dead) return
    this.sinceDamage += dt
    // heal half a heart every 3 seconds, starting 5 seconds after a hit
    if (this.sinceDamage > 5 && this.hp < this.max) {
      this.regen += dt
      if (this.regen > 3) {
        this.regen = 0
        this.hp++
        this.render()
      }
    }
  }

  render = () => {
    if (this.hp === this.lastHp) return
    this.lastHp = this.hp
    for (const bar of this.bars) {
      bar.querySelectorAll('img').forEach((img, i) => {
        const v = this.hp - i * 2
        const src = v >= 2 ? FULL : v === 1 ? HALF : EMPTY
        if (img.getAttribute('src') !== src) img.src = src
      })
      bar.classList.toggle('low', this.hp <= 4)
    }
  }
}
