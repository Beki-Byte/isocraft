import * as THREE from 'three'

/**
 * Pixel textures that the texture pack of the project doesn't have
 * (lava, bed). Drawn once into a 16x16 canvas.
 */
const canvasTexture = (draw: (set: (x: number, y: number, c: string) => void) => void) => {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const ctx = c.getContext('2d')!
  draw((x, y, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  })
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  return { texture: t, url: c.toDataURL() }
}

// small deterministic random, so the pixels look the same every time
let seed = 7
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

export const lavaTexture = canvasTexture(set => {
  const colors = ['#cf4a0e', '#e2610f', '#f08418', '#f9a825', '#ffd54a']
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // bright veins along a wave, darker crust between
      const wave = Math.sin((x + y * 0.6) * 0.9) + Math.sin((y - x * 0.4) * 1.3)
      const v = Math.max(0, Math.min(4, Math.round(wave + 2 + (rand() - 0.5) * 1.4)))
      set(x, y, colors[v])
    }
  }
})

const RED = ['#8e1f1a', '#a8261f', '#b72d24']
const WOOD = ['#9c7a4a', '#b08b55', '#7d5f37']

/** top of the bed: pillow at the head end, red blanket */
export const bedTopTexture = canvasTexture(set => {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const edge = x === 0 || x === 15
      if (y < 5) {
        const pillowEdge = y === 0 || y === 4 || edge
        set(x, y, pillowEdge ? '#c7c7c7' : rand() > 0.85 ? '#dcdcdc' : '#efefef')
      } else {
        const fold = y === 5 || y === 6
        set(x, y, edge ? '#6e1611' : fold ? '#c43a2f' : RED[Math.floor(rand() * 3)])
      }
    }
  }
})

/** side of the bed: blanket over a wooden frame */
export const bedSideTexture = canvasTexture(set => {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (y < 9) set(x, y, y === 0 ? '#c43a2f' : RED[Math.floor(rand() * 3)])
      else set(x, y, y === 9 ? '#5b4326' : WOOD[Math.floor(rand() * 3)])
    }
  }
})
