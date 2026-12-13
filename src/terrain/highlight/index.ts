import * as THREE from 'three'
import Terrain from '..'
import { featureAt, surfaceY } from '../../world/terrain-shape'

const zero = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)

/**
 * Highlight block on crosshair
 */
export default class BlockHighlight {
  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    terrain: Terrain
  ) {
    this.camera = camera
    this.scene = scene
    this.terrain = terrain
    this.raycaster = new THREE.Raycaster()
    this.raycaster.far = 8
  }

  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  terrain: Terrain
  raycaster: THREE.Raycaster
  block: THREE.Intersection | null = null
  aimCamera: () => THREE.PerspectiveCamera = () => this.camera
  extraReach: () => number = () => 0
  /** center of the block that is aimed at, or null */
  target: THREE.Vector3 | null = null
  /** screen point that is aimed at (shared with Control) */
  aim = new THREE.Vector2()

  // highlight block mesh
  geometry = new THREE.BoxGeometry(1.01, 1.01, 1.01)
  material = new THREE.MeshStandardMaterial({
    transparent: true,
    opacity: 0.25
    // depthWrite: false
  })
  mesh = new THREE.Mesh(new THREE.BoxGeometry(), this.material)

  // block simulation
  index = 0
  instanceMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial(),
    1000
  )

  update() {
    // remove last highlight and reset block simulation
    this.scene.remove(this.mesh)
    this.index = 0
    this.instanceMesh.instanceMatrix = new THREE.InstancedBufferAttribute(
      new Float32Array(1000 * 16),
      16
    )

    const position = this.camera.position
    const matrix = new THREE.Matrix4()
    const idMap = new Map<string, number>()
    const noise = this.terrain.noise

    let xPos = Math.round(position.x)
    let zPos = Math.round(position.z)

    for (let i = -8; i < 8; i++) {
      for (let j = -8; j < 8; j++) {
        // natural surface block and trunk of this column
        const x = xPos + i
        const z = zPos + j
        const y = surfaceY(noise, x, z)
        const put = (py: number) => {
          if (this.index >= 1000) return
          idMap.set(`${x}_${py}_${z}`, this.index)
          matrix.setPosition(x, py, z)
          this.instanceMesh.setMatrixAt(this.index++, matrix)
        }
        put(y)
        const feature = featureAt(noise, x, z)
        if (feature) {
          for (let t = 1; t <= feature.height; t++) put(y + t)
        }

        // placed and removed blocks of this column
        for (const block of this.terrain.column(x, z)) {
          if (block.placed) {
            put(block.y)
          } else {
            const id = idMap.get(`${block.x}_${block.y}_${block.z}`)
            if (id !== undefined) this.instanceMesh.setMatrixAt(id, zero)
          }
        }
      }
    }

    // highlight new block
    this.raycaster.setFromCamera(this.aim, this.aimCamera())
    this.raycaster.far = 8 + this.extraReach()
    this.block = this.raycaster.intersectObject(this.instanceMesh)[0]
    this.target = null
    if (
      this.block &&
      this.block.object instanceof THREE.InstancedMesh &&
      typeof this.block.instanceId === 'number'
    ) {
      this.mesh = new THREE.Mesh(this.geometry, this.material)
      let matrix = new THREE.Matrix4()
      this.block.object.getMatrixAt(this.block.instanceId, matrix)
      const position = new THREE.Vector3().setFromMatrixPosition(matrix)

      this.mesh.position.set(position.x, position.y, position.z)
      this.target = position
      this.scene.add(this.mesh)
    }
  }
}
