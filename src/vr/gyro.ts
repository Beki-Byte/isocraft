import * as THREE from 'three'

const zee = new THREE.Vector3(0, 0, 1)
const yAxis = new THREE.Vector3(0, 1, 0)
// -PI/2 around the x-axis: camera looks out the back of the device
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5))

/**
 * Head tracking from DeviceOrientation (gyroscope).
 * A yaw offset lets the player turn with the Joy-Con without turning around.
 */
export default class Gyro {
  active = false
  hasData = false
  listening = false
  needsAlign = true

  alpha = 0
  beta = 0
  gamma = 0
  yawOffset = 0

  euler = new THREE.Euler()
  target = new THREE.Quaternion()
  q0 = new THREE.Quaternion()
  qYaw = new THREE.Quaternion()

  /** call inside a click handler (iOS needs the permission request there) */
  enable = () => {
    this.active = true
    this.needsAlign = true
    if (this.listening) return
    this.listening = true

    const D = window.DeviceOrientationEvent as any
    if (D && typeof D.requestPermission === 'function') {
      D.requestPermission().catch(() => {})
    }
    window.addEventListener('deviceorientation', this.onOrientation)
  }

  disable = () => {
    this.active = false
  }

  onOrientation = (e: DeviceOrientationEvent) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return
    this.alpha = THREE.MathUtils.degToRad(e.alpha)
    this.beta = THREE.MathUtils.degToRad(e.beta)
    this.gamma = THREE.MathUtils.degToRad(e.gamma)
    this.hasData = true
  }

  /** true when the gyroscope currently controls the camera */
  get controlling() {
    return this.active && this.hasData
  }

  turn = (angle: number) => {
    this.yawOffset += angle
  }

  update = (camera: THREE.PerspectiveCamera) => {
    if (!this.controlling) return

    const orient = THREE.MathUtils.degToRad(
      (screen.orientation && screen.orientation.angle) ??
        (window.orientation as number) ??
        0
    )

    // same math as three.js DeviceOrientationControls
    this.euler.set(this.beta, this.alpha, -this.gamma, 'YXZ')
    this.target.setFromEuler(this.euler)
    this.target.multiply(q1)
    this.target.multiply(this.q0.setFromAxisAngle(zee, -orient))

    if (this.needsAlign) {
      // keep the current view direction when VR starts
      const deviceYaw = this.euler.setFromQuaternion(this.target, 'YXZ').y
      const cameraYaw = this.euler.setFromQuaternion(camera.quaternion, 'YXZ').y
      this.yawOffset = cameraYaw - deviceYaw
    }

    this.qYaw.setFromAxisAngle(yAxis, this.yawOffset)
    this.target.premultiply(this.qYaw)

    if (this.needsAlign) {
      camera.quaternion.copy(this.target)
      this.needsAlign = false
    } else {
      // light smoothing against sensor jitter, small enough to feel direct
      camera.quaternion.slerp(this.target, 0.75)
    }
  }
}
