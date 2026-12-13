import * as THREE from 'three'

const zee = new THREE.Vector3(0, 0, 1)
const yAxis = new THREE.Vector3(0, 1, 0)
const xAxis = new THREE.Vector3(1, 0, 0)
const MAX_PITCH = THREE.MathUtils.degToRad(80)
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
  /** extra up/down from the right stick, added on top of the head */
  pitchOffset = 0

  euler = new THREE.Euler()
  target = new THREE.Quaternion()
  q0 = new THREE.Quaternion()
  qYaw = new THREE.Quaternion()
  qPitch = new THREE.Quaternion()

  /** call inside a click handler (iOS needs the permission request there) */
  enable = () => {
    this.active = true
    this.needsAlign = true
    this.pitchOffset = 0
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

  turn = (yaw: number, pitch = 0) => {
    this.yawOffset += yaw
    this.pitchOffset = THREE.MathUtils.clamp(
      this.pitchOffset + pitch,
      -MAX_PITCH,
      MAX_PITCH
    )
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
    // stick pitch: around the camera's own x axis (after the head rotation)
    this.target.multiply(this.qPitch.setFromAxisAngle(xAxis, this.pitchOffset))

    if (this.needsAlign) {
      camera.quaternion.copy(this.target)
      this.needsAlign = false
    } else {
      // light smoothing against sensor jitter, small enough to feel direct
      camera.quaternion.slerp(this.target, 0.75)
    }
  }
}
