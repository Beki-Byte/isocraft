import * as THREE from 'three'
import PlayerView from '../player/view'
import { OUTFITS } from '../player/skins'
import { createFigure, skinTexture } from '../player/model'

/**
 * "Outfit" screen: turning preview of the figure, the outfits as buttons
 * and loading an own skin file.
 */
export default class OutfitScreen {
  constructor(view: PlayerView) {
    this.view = view
    this.root.className = 'outfits hidden'
    this.root.innerHTML = `
      <h2>Outfit</h2>
      <div class="outfit-body">
        <canvas class="outfit-preview" width="180" height="270"></canvas>
        <div class="outfit-list"></div>
      </div>
      <div class="outfit-actions">
        <button class="button outfit-file">Eigenen Skin laden</button>
        <button class="button outfit-done">Fertig</button>
      </div>
      <input class="outfit-input" type="file" accept="image/png" hidden />`
    document.body.appendChild(this.root)

    const list = this.root.querySelector('.outfit-list')!
    for (const o of OUTFITS) {
      const b = document.createElement('button')
      b.className = 'button outfit-choice'
      b.dataset.id = o.id
      b.textContent = o.name
      b.addEventListener('click', () => {
        view.chooseOutfit(o.id)
        this.mark()
      })
      list.appendChild(b)
    }
    const own = document.createElement('button')
    own.className = 'button outfit-choice'
    own.dataset.id = 'eigener'
    own.textContent = 'Eigener Skin'
    own.addEventListener('click', () => {
      if (localStorage.getItem('custom-skin')) {
        view.chooseOutfit('eigener')
        this.mark()
      } else {
        this.input.click()
      }
    })
    list.appendChild(own)

    this.input = this.root.querySelector('.outfit-input') as HTMLInputElement
    this.root.querySelector('.outfit-file')!.addEventListener('click', () => this.input.click())
    this.input.addEventListener('change', async () => {
      const file = this.input.files?.[0]
      this.input.value = ''
      if (!file) return
      const ok = await view.loadSkinFile(file)
      const button = this.root.querySelector('.outfit-file') as HTMLButtonElement
      // a wrong picture: the button says so for a moment
      if (!ok) {
        button.textContent = 'Kein Skin (64x64 PNG)'
        setTimeout(() => (button.textContent = 'Eigenen Skin laden'), 2500)
      }
      this.mark()
    })
    this.root.querySelector('.outfit-done')!.addEventListener('click', this.hide)

    // preview follows the chosen skin
    view.onSkinChange = (canvas, hat) => {
      this.texture.image = canvas
      this.texture.needsUpdate = true
      if (this.hat) this.hat.visible = hat
    }
  }

  view: PlayerView
  root = document.createElement('div')
  input: HTMLInputElement
  texture = skinTexture(document.createElement('canvas'))
  hat?: THREE.Object3D
  renderer?: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(30, 180 / 270, 0.1, 20)
  figure = createFigure(this.texture)
  raf = 0
  angle = 0.5

  private mark = () => {
    this.root.querySelectorAll<HTMLElement>('.outfit-choice').forEach(b =>
      b.classList.toggle('chosen', b.dataset.id === this.view.outfitId)
    )
  }

  private setupPreview = () => {
    if (this.renderer) return
    const canvas = this.root.querySelector('.outfit-preview') as HTMLCanvasElement
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.renderer.setSize(180, 270, false)
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.75))
    const light = new THREE.DirectionalLight(0xffffff, 0.5)
    light.position.set(2, 3, 4)
    this.scene.add(light)
    this.scene.add(this.figure.root)
    this.camera.position.set(0, 1.05, 4.6)
    this.camera.lookAt(0, 1.0, 0)
    // same party hat as the real figure
    const g = new THREE.ConeGeometry(2.6 / 16, 7 / 16, 4)
    g.rotateY(Math.PI / 4)
    const hat = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xe53935 }))
    hat.position.y = (8 + 3.5) / 16
    this.figure.head.add(hat)
    this.hat = hat
  }

  show = () => {
    this.setupPreview()
    this.view.applyOutfit()
    this.mark()
    this.root.classList.remove('hidden')
    cancelAnimationFrame(this.raf)
    const loop = () => {
      this.raf = requestAnimationFrame(loop)
      this.angle += 0.012
      this.figure.root.rotation.y = this.angle
      // arms swing a little, like standing in the menu of the original game
      const t = performance.now() / 600
      this.figure.rightArm.rotation.x = Math.sin(t) * 0.12
      this.figure.leftArm.rotation.x = -Math.sin(t) * 0.12
      this.renderer!.render(this.scene, this.camera)
    }
    loop()
  }

  hide = () => {
    cancelAnimationFrame(this.raf)
    this.root.classList.add('hidden')
  }
}
