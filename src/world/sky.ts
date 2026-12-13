import * as THREE from 'three'

/**
 * Day and night: sky colour, light, square sun and moon, stars.
 * time 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight.
 */
const DAY_SKY = new THREE.Color(0x87ceeb)
const NIGHT_SKY = new THREE.Color(0x0a0f26)
const SUNSET_SKY = new THREE.Color(0xf59a52)
const WATER_FOG = new THREE.Color(0x1d3f9e)

/** one full day in seconds (10 minutes, like half a day in the original) */
const CYCLE = 600

const squareTexture = (draw: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  return t
}

const sunTexture = squareTexture(ctx => {
  ctx.fillStyle = '#ffe98a'
  ctx.fillRect(0, 0, 16, 16)
  ctx.fillStyle = '#fff6c9'
  ctx.fillRect(3, 3, 10, 10)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(5, 5, 6, 6)
})

const moonTexture = squareTexture(ctx => {
  ctx.fillStyle = '#d9dde6'
  ctx.fillRect(0, 0, 16, 16)
  ctx.fillStyle = '#aab0bd'
  for (const [x, y, w, h] of [
    [3, 3, 3, 3],
    [9, 5, 4, 3],
    [5, 10, 3, 2],
    [11, 11, 2, 2]
  ]) {
    ctx.fillRect(x, y, w, h)
  }
})

export default class Sky {
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, cloud: THREE.InstancedMesh) {
    this.scene = scene
    this.camera = camera
    this.cloud = cloud
    scene.traverse(o => {
      if (o instanceof THREE.AmbientLight) this.ambient = o
      if (o instanceof THREE.PointLight) this.points.push(o)
    })
    if (this.ambient) this.ambient.color.set(0xffffff)

    const body = (map: THREE.Texture, size: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map, fog: false, transparent: true, depthWrite: false })
      )
      m.renderOrder = -1
      scene.add(m)
      return m
    }
    this.sun = body(sunTexture, 36)
    this.moon = body(moonTexture, 26)

    // stars: fixed random directions around the player
    const positions: number[] = []
    for (let i = 0; i < 260; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.05, Math.random() - 0.5)
      v.normalize().multiplyScalar(380)
      positions.push(v.x, v.y, v.z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    this.stars = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true })
    )
    this.stars.renderOrder = -2
    scene.add(this.stars)
  }

  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  cloud: THREE.InstancedMesh
  ambient?: THREE.AmbientLight
  points: THREE.PointLight[] = []
  sun: THREE.Mesh
  moon: THREE.Mesh
  stars: THREE.Points

  time = 0.03
  /** 0 = night, 1 = full day */
  light = 1
  color = new THREE.Color()

  /** monsters come out */
  get isNight() {
    return this.time > 0.53 && this.time < 0.97
  }

  /** skip to the next morning (sleeping in a bed) */
  morning = () => {
    this.time = 0.02
  }

  update = (dt: number, running: boolean, underwater: boolean) => {
    if (running) this.time = (this.time + dt / CYCLE) % 1

    const d = Math.sin(this.time * Math.PI * 2)
    const t = THREE.MathUtils.clamp((d + 0.12) / 0.35, 0, 1)
    this.light = t * t * (3 - 2 * t)

    // sky colour, orange around sunrise and sunset
    this.color.copy(NIGHT_SKY).lerp(DAY_SKY, this.light)
    const dusk = Math.max(0, 1 - Math.abs(d) / 0.25) * 0.7
    this.color.lerp(SUNSET_SKY, dusk)

    const fog = this.scene.fog as THREE.Fog
    if (underwater) {
      fog.color.copy(WATER_FOG).multiplyScalar(0.35 + 0.65 * this.light)
      fog.near = 0.1
      fog.far = 12
      ;(this.scene.background as THREE.Color).copy(fog.color)
    } else {
      fog.color.copy(this.color)
      fog.near = 1
      fog.far = this.fogFar
      ;(this.scene.background as THREE.Color).copy(this.color)
    }

    // light
    if (this.ambient) this.ambient.intensity = 0.2 + 0.38 * this.light
    this.points.forEach((p, i) => (p.intensity = (i === 0 ? 0.5 : 0.2) * (0.08 + 0.92 * this.light)))
    const cloudMaterial = this.cloud.material as THREE.MeshStandardMaterial
    cloudMaterial.color?.setScalar(0.25 + 0.75 * this.light)

    // sun and moon circle around the player, east to west
    const angle = this.time * Math.PI * 2
    const dir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0.25).normalize()
    this.sun.position.copy(this.camera.position).addScaledVector(dir, 300)
    this.moon.position.copy(this.camera.position).addScaledVector(dir, -300)
    this.sun.lookAt(this.camera.position)
    this.moon.lookAt(this.camera.position)
    ;(this.sun.material as THREE.MeshBasicMaterial).opacity = underwater ? 0 : 1
    ;(this.moon.material as THREE.MeshBasicMaterial).opacity = underwater ? 0 : 1

    this.stars.position.copy(this.camera.position)
    // stars only once it is really dark
    ;(this.stars.material as THREE.PointsMaterial).opacity = underwater ? 0 : THREE.MathUtils.clamp(1 - this.light * 2.5, 0, 1)
  }

  /** far end of the fog, set from the view distance */
  fogFar = 96
}
