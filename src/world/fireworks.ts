import * as THREE from 'three'

/**
 * Fireworks over the cake on the birthday: rockets rise and burst into
 * square sparks. One Points object, so it costs one draw call.
 */
const MAX = 600
const COLORS = [0xff4040, 0xffd23f, 0x4fc3ff, 0x7dff6b, 0xff7af0, 0xffffff]

interface Spark {
  pos: THREE.Vector3
  vel: THREE.Vector3
  color: THREE.Color
  life: number
  rocket: boolean
}

export default class Fireworks {
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(this.colors, 3))
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 0.55,
        vertexColors: true,
        fog: false,
        transparent: true,
        depthWrite: false,
        // fading sparks get darker = more see-through, never black dots
        blending: THREE.AdditiveBlending
      })
    )
    this.points.frustumCulled = false
    scene.add(this.points)
  }

  positions = new Float32Array(MAX * 3)
  colors = new Float32Array(MAX * 3)
  points: THREE.Points
  sparks: Spark[] = []
  /** seconds left to keep launching */
  showTime = 0
  timer = 0
  origin = new THREE.Vector3()

  /** start a show over this point */
  start = (at: THREE.Vector3, seconds: number) => {
    this.origin.copy(at)
    this.showTime = seconds
    this.timer = 0
  }

  private launch = () => {
    const color = new THREE.Color(COLORS[Math.floor(Math.random() * COLORS.length)])
    this.sparks.push({
      pos: this.origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)),
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 14 + Math.random() * 4, (Math.random() - 0.5) * 1.5),
      color,
      life: 0.9 + Math.random() * 0.4,
      rocket: true
    })
  }

  private burst = (at: THREE.Vector3, color: THREE.Color) => {
    const second = new THREE.Color(COLORS[Math.floor(Math.random() * COLORS.length)])
    for (let i = 0; i < 60 && this.sparks.length < MAX; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      this.sparks.push({
        pos: at.clone(),
        vel: dir.multiplyScalar(5 + Math.random() * 3),
        color: i % 3 ? color : second,
        life: 1.2 + Math.random() * 0.6,
        rocket: false
      })
    }
  }

  update = (dt: number) => {
    if (this.showTime > 0) {
      this.showTime -= dt
      this.timer -= dt
      if (this.timer <= 0) {
        this.timer = 0.9 + Math.random() * 0.8
        this.launch()
      }
    }
    for (const s of this.sparks) {
      s.life -= dt
      s.vel.y -= (s.rocket ? 6 : 4) * dt
      if (!s.rocket) s.vel.multiplyScalar(1 - dt * 1.2)
      s.pos.addScaledVector(s.vel, dt)
      if (s.rocket && s.life <= 0) this.burst(s.pos, s.color)
    }
    this.sparks = this.sparks.filter(s => s.life > 0)

    // write the buffers; unused points are pushed far away
    for (let i = 0; i < MAX; i++) {
      const s = this.sparks[i]
      if (s) {
        const fade = Math.min(1, s.life * 1.5)
        this.positions.set([s.pos.x, s.pos.y, s.pos.z], i * 3)
        this.colors.set([s.color.r * fade, s.color.g * fade, s.color.b * fade], i * 3)
      } else {
        this.positions.set([0, -1000, 0], i * 3)
      }
    }
    const g = this.points.geometry
    g.attributes.position.needsUpdate = true
    g.attributes.color.needsUpdate = true
    g.setDrawRange(0, Math.max(1, this.sparks.length))
  }
}
