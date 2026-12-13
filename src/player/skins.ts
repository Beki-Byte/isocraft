import { PARTS, faceRects } from './model'

/**
 * Outfits drawn as skin pictures (64x64 skin layout).
 */
type Set = (x: number, y: number, color: string) => void
type Paint = (set: Set, w: number, h: number) => void

const FRONT = 4
const BACK = 5
const TOP = 2

class Painter {
  canvas = document.createElement('canvas')
  ctx: CanvasRenderingContext2D
  constructor() {
    this.canvas.width = 64
    this.canvas.height = 64
    this.ctx = this.canvas.getContext('2d')!
  }

  // small deterministic noise, so cloth doesn't look flat
  seed = 5
  rand = () => {
    this.seed = (this.seed * 16807) % 2147483647
    return (this.seed - 1) / 2147483646
  }

  /** paint faces of a part; faces = list of face indexes or 'all' */
  part = (name: string, paint: Paint, faces: number[] | 'all' = 'all') => {
    faceRects(PARTS[name]).forEach((f, i) => {
      if (faces !== 'all' && !faces.includes(i)) return
      const [x0, y0, w, h] = f.rect
      paint((x, y, c) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return
        if (c === 'transparent') {
          this.ctx.clearRect(x0 + x, y0 + y, 1, 1)
          return
        }
        this.ctx.fillStyle = c
        this.ctx.fillRect(x0 + x, y0 + y, 1, 1)
      }, w, h)
    })
  }

  fill = (color: string, noise = 0.06): Paint => (set, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, shade(color, (this.rand() - 0.5) * noise))
  }
}

const shade = (hex: string, amount: number) => {
  const n = parseInt(hex.slice(1), 16)
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 + amount))))
  const r = f(n >> 16)
  const g = f((n >> 8) & 255)
  const b = f(n & 255)
  return `rgb(${r},${g},${b})`
}

interface Look {
  skin: string
  hair: string
  eyes: string
  shirt: string
  pants: string
  shoes: string
  /** sleeve length in pixels from the shoulder (12 = long) */
  sleeves?: number
  extra?: (p: Painter) => void
}

const draw = (look: Look) => {
  const p = new Painter()
  const { skin, hair, eyes, shirt, pants, shoes } = look
  // head
  p.part('head', p.fill(skin, 0.04))
  p.part('head', p.fill(hair), [TOP, BACK])
  p.part('head', (set, w) => { for (let y = 0; y < 3; y++) for (let x = 0; x < w; x++) set(x, y, shade(hair, (p.rand() - 0.5) * 0.08)) }, [0, 1])
  p.part('head', (set, w) => {
    for (let x = 0; x < w; x++) set(x, 0, hair)
    for (let x = 0; x < w; x++) if (x < 2 || x > 5) set(x, 1, hair)
    // eyes
    set(1, 4, '#ffffff'); set(2, 4, eyes)
    set(5, 4, eyes); set(6, 4, '#ffffff')
    // nose and mouth
    set(3, 5, shade(skin, -0.12)); set(4, 5, shade(skin, -0.12))
    set(3, 6, shade(skin, -0.3)); set(4, 6, shade(skin, -0.3))
  }, [FRONT])
  // body
  p.part('body', p.fill(shirt))
  // arms: sleeves, then skin
  const sleeves = look.sleeves ?? 12
  for (const arm of ['rightArm', 'leftArm']) {
    p.part(arm, (set, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, y < sleeves ? shade(shirt, (p.rand() - 0.5) * 0.06) : shade(skin, (p.rand() - 0.5) * 0.04))
    })
  }
  // legs: pants, shoes
  for (const leg of ['rightLeg', 'leftLeg']) {
    p.part(leg, (set, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, y >= h - 2 ? shoes : shade(pants, (p.rand() - 0.5) * 0.06))
    })
  }
  look.extra?.(p)
  return p.canvas
}

export interface Outfit {
  id: string
  name: string
  /** extra model part: party hat */
  partyHat?: boolean
  canvas: () => HTMLCanvasElement
}

const outfit = (id: string, name: string, look: Look, partyHat = false): Outfit => {
  let cached: HTMLCanvasElement | null = null
  return { id, name, partyHat, canvas: () => (cached ??= draw(look)) }
}

export const OUTFITS: Outfit[] = [
  outfit('abenteurer', 'Abenteurer', {
    skin: '#c48a64', hair: '#3a2313', eyes: '#3b5ba5', shirt: '#2f7d4f', pants: '#34467a', shoes: '#2b2b2b', sleeves: 5
  }),
  outfit('geburtstag', 'Geburtstagskind', {
    skin: '#c48a64', hair: '#24170e', eyes: '#3d2a17', shirt: '#f2c230', pants: '#2c5aa0', shoes: '#ffffff', sleeves: 4,
    extra: p => {
      // confetti on the shirt
      const colors = ['#e53935', '#43a047', '#1e88e5', '#8e24aa', '#ffffff']
      p.part('body', set => { for (let i = 0; i < 14; i++) set(Math.floor(p.rand() * 8), Math.floor(p.rand() * 12), colors[i % colors.length]) })
    }
  }, true),
  outfit('ritter', 'Ritter', {
    skin: '#c48a64', hair: '#6b6b6b', eyes: '#222222', shirt: '#9da3a8', pants: '#80868b', shoes: '#4a4a4a',
    extra: p => {
      // helmet with a slit, red tabard with a white cross
      p.part('hat', p.fill('#a9afb4', 0.05))
      p.part('hat', set => { for (let x = 0; x < 8; x++) { if (x !== 3 && x !== 4) set(x, 4, '#1a1a1a') } for (let y = 0; y < 8; y++) if (y < 3 || y > 5) { set(0, y, '#a9afb4') } }, [FRONT])
      p.part('hat', set => { for (let y = 3; y < 8; y++) for (let x = 2; x < 6; x++) set(x, y, 'transparent') }, [3])
      p.part('jacket', (set, w, h) => { for (let y = 0; y < h; y++) for (let x = 1; x < w - 1; x++) set(x, y, '#b3261e') }, [FRONT, BACK])
      p.part('jacket', set => { for (let y = 2; y < 9; y++) { set(3, y, '#eeeeee'); set(4, y, '#eeeeee') } for (let x = 1; x < 7; x++) set(x, 4, '#eeeeee') }, [FRONT])
    }
  }),
  outfit('astronaut', 'Astronaut', {
    skin: '#e9e9e9', hair: '#e9e9e9', eyes: '#e9e9e9', shirt: '#eeeeee', pants: '#e0e0e0', shoes: '#9e9e9e',
    extra: p => {
      // helmet with a golden visor, a flag patch and a control panel
      p.part('head', p.fill('#f0f0f0', 0.03))
      p.part('head', set => { for (let y = 2; y < 7; y++) for (let x = 1; x < 7; x++) set(x, y, y === 2 ? '#ffd27a' : '#d89a2b') }, [FRONT])
      p.part('body', set => { for (let y = 3; y < 7; y++) for (let x = 2; x < 6; x++) set(x, y, '#5a6470'); set(2, 4, '#e53935'); set(4, 4, '#43a047'); set(3, 5, '#1e88e5') }, [FRONT])
      p.part('body', set => { for (let y = 1; y < 10; y++) for (let x = 1; x < 7; x++) set(x, y, '#bdbdbd') }, [BACK])
      p.part('rightArm', set => { set(1, 2, '#1e88e5'); set(2, 2, '#ffffff'); set(1, 3, '#e53935'); set(2, 3, '#e53935') }, [1])
    }
  }),
  outfit('ninja', 'Ninja', {
    skin: '#c48a64', hair: '#1c1c1c', eyes: '#1c1c1c', shirt: '#1f1f1f', pants: '#1a1a1a', shoes: '#111111',
    extra: p => {
      p.part('head', p.fill('#1e1e1e', 0.05))
      p.part('head', set => { for (let x = 0; x < 8; x++) set(x, 4, '#c48a64'); set(1, 4, '#ffffff'); set(2, 4, '#3d2a17'); set(5, 4, '#3d2a17'); set(6, 4, '#ffffff') }, [FRONT])
      p.part('head', (set, w) => { for (let x = 0; x < w; x++) set(x, 2, '#c62828') }, [0, 1, FRONT, BACK])
      p.part('head', set => { set(3, 3, '#c62828'); set(4, 3, '#c62828'); set(3, 4, '#c62828') }, [BACK])
      p.part('body', (set, w) => { for (let x = 0; x < w; x++) set(x, 8, '#c62828') }, [FRONT, BACK, 0, 1])
    }
  }),
  outfit('feuerwehr', 'Feuerwehr', {
    skin: '#c48a64', hair: '#5a3a1c', eyes: '#2e4a7a', shirt: '#1d2a44', pants: '#1d2a44', shoes: '#111111',
    extra: p => {
      const stripe: (y: number) => (set: Set, w: number) => void = y => (set, w) => { for (let x = 0; x < w; x++) { set(x, y, '#f5d000'); set(x, y + 1, '#cfd8dc') } }
      p.part('body', stripe(8))
      p.part('rightArm', stripe(7))
      p.part('leftArm', stripe(7))
      p.part('rightLeg', stripe(6))
      p.part('leftLeg', stripe(6))
      // red helmet
      p.part('hat', (set, w, h) => { for (let y = 0; y < Math.min(h, 3); y++) for (let x = 0; x < w; x++) set(x, y, '#c62828') }, [0, 1, FRONT, BACK])
      p.part('hat', p.fill('#c62828', 0.05), [TOP])
      p.part('hat', set => { set(3, 1, '#f5d000'); set(4, 1, '#f5d000') }, [FRONT])
    }
  }),
  outfit('koch', 'Koch', {
    skin: '#c48a64', hair: '#2b1b10', eyes: '#3d2a17', shirt: '#f5f5f5', pants: '#3a3a3a', shoes: '#222222',
    extra: p => {
      p.part('body', set => { for (const [x, y] of [[2, 3], [5, 3], [2, 6], [5, 6], [2, 9], [5, 9]]) set(x, y, '#9e9e9e') }, [FRONT])
      p.part('hat', (set, w, h) => { for (let y = 0; y < Math.min(h, 3); y++) for (let x = 0; x < w; x++) set(x, y, '#fafafa') }, [0, 1, FRONT, BACK])
      p.part('hat', p.fill('#fafafa', 0.04), [TOP])
    }
  }),
  outfit('fussball', 'Fußballer', {
    skin: '#c48a64', hair: '#1f140c', eyes: '#3d2a17', shirt: '#d32f2f', pants: '#fafafa', shoes: '#212121', sleeves: 4,
    extra: p => {
      // shorts and socks, number 10 on the back
      for (const leg of ['rightLeg', 'leftLeg']) {
        p.part(leg, (set, w, h) => { for (let y = 5; y < h - 2; y++) for (let x = 0; x < w; x++) set(x, y, y < 7 ? '#c48a64' : '#d32f2f') })
      }
      p.part('body', set => {
        const one = [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]]
        const zero = [[3, 2], [4, 2], [5, 2], [3, 3], [5, 3], [3, 4], [5, 4], [3, 5], [5, 5], [3, 6], [4, 6], [5, 6]]
        for (const [x, y] of [...one, ...zero]) set(x + 1, y + 1, '#ffffff')
      }, [BACK])
    }
  })
]

export const outfitById = (id: string) => OUTFITS.find(o => o.id === id) ?? OUTFITS[0]
