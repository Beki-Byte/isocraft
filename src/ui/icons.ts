/**
 * Small pixel-art pictures (16x16) for the touch buttons, drawn into a
 * canvas and used as image URLs. No emoji, no icon font.
 */
type Art = string[]

const PALETTE: Record<string, string> = {
  k: '#1e1e1e', // outline
  w: '#f4f4f4', // white
  s: '#b8b8b8', // light grey
  g: '#7d7d7d', // grey
  b: '#7a4a24', // leather
  d: '#53300f', // dark leather
  l: '#a3693a', // light leather
  y: '#d9b44a', // buckle
  r: '#b02e26' // red
}

const draw = (art: Art, palette = PALETTE) => {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const ctx = c.getContext('2d')!
  art.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const color = palette[ch]
      if (!color) return
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    })
  )
  return c
}

const rotate = (art: Art, times: number): Art => {
  let a = art
  for (let t = 0; t < times; t++) {
    a = a[0].split('').map((_, x) => a.map(row => row[x]).reverse().join(''))
  }
  return a
}

const ARROW_RIGHT: Art = [
  '................',
  '................',
  '.......kk.......',
  '.......kwk......',
  '.......kwwk.....',
  '..kkkkkkwwwk....',
  '..kwwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwk...',
  '..kkkkkkwwwk....',
  '.......kwwk.....',
  '.......kwk......',
  '.......kk.......',
  '................',
  '................'
]

const BACKPACK: Art = [
  '................',
  '.....kkkkkk.....',
  '....kdkkkkdk....',
  '....kd....dk....',
  '..kkkkkkkkkkkk..',
  '.kllllllllllldk.',
  '.klbbbbbbbbbbdk.',
  '.kbbbbbyybbbbdk.',
  '.kddddkyykddddk.',
  '.kbbbbbkkbbbbdk.',
  '.kbbbbbbbbbbbdk.',
  '.kbllbbbbbbbbdk.',
  '.kbbbbbbbbbbbdk.',
  '.kdbbbbbbbbbddk.',
  '..kddddddddddk..',
  '...kkkkkkkkkk...'
]

const FEATHER: Art = [
  '................',
  '...........kkk..',
  '..........kwwwk.',
  '.........kwwwwk.',
  '........kwwwsk..',
  '.......kwwgwsk..',
  '......kwwgwwk...',
  '.....kwwgwwsk...',
  '....kwwgwwsk....',
  '...kswgwwsk.....',
  '...kwgwsk.......',
  '..kkgkkk........',
  '..kgk...........',
  '.kgk............',
  '.kk.............',
  '................'
]

const CROSS: Art = [
  '................',
  '................',
  '..kk........kk..',
  '.kwwk......kwwk.',
  '.kwwwk....kwwwk.',
  '..kwwwk..kwwwk..',
  '...kwwwkkwwwk...',
  '....kwwwwwwk....',
  '....kwwwwwwk....',
  '...kwwwkkwwwk...',
  '..kwwwk..kwwwk..',
  '.kwwwk....kwwwk.',
  '.kwwk......kwwk.',
  '..kk........kk..',
  '................',
  '................'
]

/** dark crack lines drawn over the stone texture */
const CRACKS: Art = [
  '................',
  '.......k........',
  '.......k........',
  '......k.........',
  '......k...k.....',
  '.....kk..k......',
  '....k..kk.......',
  '...k....k.......',
  '........k.......',
  '.........kk.....',
  '..kk.......k....',
  '....k......k....',
  '.....k......k...',
  '.....k.......k..',
  '......k.........',
  '................'
]

const WOOD: Record<string, string> = { k: '#3b2a14', l: '#b8945f', b: '#8f6d3f' }

const TABLE: Art = [
  '................',
  '................',
  '................',
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kllllllllllllk.',
  '.kbbbbbbbbbbbbk.',
  '.kkkkkkkkkkkkkk.',
  '..kbk......kbk..',
  '..kbk......kbk..',
  '..kbk......kbk..',
  '..kbk......kbk..',
  '..kbk......kbk..',
  '..kbk......kbk..',
  '..kkk......kkk..',
  '................'
]

const CHAIR: Art = [
  '................',
  '...kkk..........',
  '...klk..........',
  '...kbk..........',
  '...kbk..........',
  '...kbk..........',
  '...kbk..........',
  '...kbkkkkkkkk...',
  '...kblllllllk...',
  '...kbbbbbbbbk...',
  '...kkkkkkkkkk...',
  '...kbk....kbk...',
  '...kbk....kbk...',
  '...kbk....kbk...',
  '...kkk....kkk...',
  '................'
]

/** camera: switch the view (from behind / in front / own eyes) */
const CAMERA: Art = [
  '................',
  '................',
  '....kkkk........',
  '...kggggk.......',
  '.kkkkkkkkkkkkk..',
  '.kssssssssssssk.',
  '.kssskkkkkssssk.',
  '.ksskwwwwwkssskk',
  '.ksskwkkkwksssk.',
  '.ksskwkkkwksssk.',
  '.ksskwwwwwksssk.',
  '.ksssskkkkssssk.',
  '.kssssssssssssk.',
  '.kkkkkkkkkkkkkk.',
  '................',
  '................'
]

const url = (c: HTMLCanvasElement) => c.toDataURL()

export const ICONS = {
  up: url(draw(rotate(ARROW_RIGHT, 3))),
  down: url(draw(rotate(ARROW_RIGHT, 1))),
  next: url(draw(ARROW_RIGHT)),
  backpack: url(draw(BACKPACK)),
  feather: url(draw(FEATHER)),
  close: url(draw(CROSS)),
  table: url(draw(TABLE, WOOD)),
  chair: url(draw(CHAIR, WOOD)),
  camera: url(draw(CAMERA))
}

/** stone texture with cracks (the "break" button) */
export const crackedStone = (stoneUrl: string) =>
  new Promise<string>(resolve => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 16
      c.height = 16
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, 16, 16)
      ctx.drawImage(draw(CRACKS, { k: 'rgba(20,20,20,0.85)' }), 0, 0)
      resolve(c.toDataURL())
    }
    img.src = stoneUrl
  })

/**
 * Isometric block icon like in the inventory of the original game:
 * top face light, left face mid, right face dark.
 */
export const isoIcon = (side: string, top = side, filter = '', topFilter = filter) =>
  Promise.all([side, top].map(load)).then(([s, t]) => {
    const size = 64
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const h = size / 4 // height of the top rhombus half
    const w = size / 2
    const faces: [HTMLImageElement, number[], string, number][] = [
      // top: (0,h) (w,0) (2w,h) (w,2h)
      [t, [w / 16, h / 16, -w / 16, h / 16, w, 0], topFilter, 1],
      // left: (0,h) (w,2h) (w,4h) (0,3h)
      [s, [w / 16, h / 16, 0, (2 * h) / 16, 0, h], filter, 0.78],
      // right: (w,2h) (2w,h) (2w,3h) (w,4h)
      [s, [w / 16, -h / 16, 0, (2 * h) / 16, w, 2 * h], filter, 0.6]
    ]
    for (const [img, m, f, light] of faces) {
      ctx.save()
      ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5])
      ctx.filter = `${f} brightness(${light})`.trim()
      ctx.drawImage(img, 0, 0, 16, 16)
      ctx.restore()
    }
    return c.toDataURL()
  })

const cache = new Map<string, Promise<HTMLImageElement>>()
const load = (src: string) => {
  if (!cache.has(src)) {
    cache.set(
      src,
      new Promise(resolve => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => resolve(img)
        img.src = src
      })
    )
  }
  return cache.get(src)!
}
