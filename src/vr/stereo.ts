import * as THREE from 'three'
import { settings } from '../settings'

/**
 * Cardboard style side-by-side stereo rendering (no WebXR).
 * Left half of the screen = left eye, right half = right eye.
 */
export default class StereoView {
  constructor() {
    this.stereo.eyeSep = 0.064

    this.hud.className = 'vr-hud'
    for (let i = 0; i < 2; i++) {
      const eye = document.createElement('div')
      eye.className = 'vr-eye'
      eye.innerHTML = '<div class="vr-cross">+</div><div class="vr-label"></div>'
      this.hud.appendChild(eye)
      this.eyes.push(eye)
      this.labels.push(eye.querySelector('.vr-label') as HTMLDivElement)
    }
    document.body.appendChild(this.hud)
  }

  stereo = new THREE.StereoCamera()
  hud = document.createElement('div')
  eyes: HTMLDivElement[] = []
  labels: HTMLDivElement[] = []
  size = new THREE.Vector2()
  lastLayout = ''

  /** x position (CSS px) of the center of each eye image */
  eyeCenters = (width: number) => {
    const d = (width * settings.eyeDistance) / 100
    return [width / 2 - d / 2, width / 2 + d / 2]
  }

  setLabel = (text: string) => {
    for (const label of this.labels) label.textContent = text
  }

  private layoutHud = (width: number, height: number) => {
    const key = `${width}-${height}-${settings.eyeDistance}`
    if (key === this.lastLayout) return
    this.lastLayout = key
    const centers = this.eyeCenters(width)
    this.eyes.forEach((eye, i) => {
      eye.style.left = `${centers[i]}px`
      eye.style.top = `${height / 2}px`
    })
  }

  render = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera
  ) => {
    renderer.getSize(this.size)
    const width = this.size.x
    const height = this.size.y
    const half = width / 2

    this.layoutHud(width, height)

    // per-eye projection
    const fov = camera.fov
    const aspect = camera.aspect
    camera.fov = settings.vrFov
    camera.aspect = half / height
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.stereo.update(camera)

    const [left, right] = this.eyeCenters(width)

    renderer.setScissorTest(true)

    renderer.setScissor(0, 0, half, height)
    renderer.setViewport(left - half / 2, 0, half, height)
    renderer.render(scene, this.stereo.cameraL)

    renderer.setScissor(half, 0, half, height)
    renderer.setViewport(right - half / 2, 0, half, height)
    renderer.render(scene, this.stereo.cameraR)

    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, width, height)

    // restore normal camera
    camera.fov = fov
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
}
