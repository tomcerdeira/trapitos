import * as THREE from 'three'
import { SMALL } from '../core/device'
import type { Frame, Quality } from '../core/types'
import { type Lens, gather, layerOf } from './lens'
import { shadowTexel } from './patch'

// Three cascades, one directional light per cascade. Only the first one lights (patch.ts); the others contribute their map.

const CASCADES = [
  { base: 11, climb: 0.8, every: 1, turn: 0 },
  { base: 52, climb: 2.4, every: 2, turn: 0 },
  { base: 310, climb: 5.4, every: 10, turn: 1 },
]
const SIZES: Record<Quality, number[]> = { alta: [2048, 2048, 2048], media: SMALL ? [1024, 1024, 1024] : [1536, 1536, 1536], baja: [1024, 1024, 1024], minima: [1024, 768, 512] }
const RHYTHM: Record<Quality, number> = { alta: 1, media: 1, baja: 2, minima: 3 }
const LENS: readonly Lens[] = ['shadow0', 'shadow1', 'shadow2']

/** The one three makes on its own, but with 1 byte of color per pixel and not 4: nobody reads that color. */
function shadowMap(size: number): THREE.WebGLRenderTarget {
  const depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType)
  depthTexture.compareFunction = THREE.LessEqualCompare
  depthTexture.magFilter = depthTexture.minFilter = THREE.LinearFilter
  return new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture })
}

const basis = new THREE.Matrix4()
const inverse = new THREE.Matrix4()
const ZERO = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

export class Shadows {
  readonly root = new THREE.Group()
  readonly lights: THREE.DirectionalLight[]
  readonly direction = new THREE.Vector3(0.3, 0.8, 0.2)
  private frame = 0
  private quality: Quality | null = null
  private center = new THREE.Vector3()
  private forward = new THREE.Vector3()

  constructor(quality: Quality) {
    this.lights = CASCADES.map((_, i) => {
      const l = new THREE.DirectionalLight('#000', 1)
      l.castShadow = true
      l.shadow.autoUpdate = false
      l.shadow.map = shadowMap(SIZES[quality][i])
      l.shadow.camera.layers.enable(layerOf(LENS[i]))
      this.root.add(l, l.target)
      return l
    })
    this.root.name = 'luces'
  }
  get sun(): THREE.DirectionalLight { return this.lights[0] }

  private resize(q: Quality) {
    if (q === this.quality) return
    this.quality = q
    this.lights.forEach((l, i) => { l.shadow.mapSize.setScalar(SIZES[q][i]); shadowTexel.value.setComponent(i, 1 / SIZES[q][i]) })
    this.frame = 0
  }
  update(f: Frame, quality: Quality) {
    this.resize(quality)
    const first = this.frame < 2
    basis.lookAt(this.direction, ZERO, UP)
    inverse.copy(basis).transpose()
    f.camera.getWorldDirection(this.forward).setY(0)
    CASCADES.forEach((c, i) => {
      const every = c.every * (i ? RHYTHM[quality] : 1)
      if (first || this.frame % every === c.turn % every) this.place(f, i, c.base + f.altitude * c.climb)
    })
    this.frame++
  }
  all() { for (const l of this.lights) l.shadow.needsUpdate = true }
  private place(f: Frame, i: number, reach: number) {
    const light = this.lights[i]
    const size = light.shadow.mapSize.x
    const r = 1.08 ** Math.ceil(Math.log(reach) / Math.log(1.08))
    const texel = (2 * r) / size
    const p = this.center.copy(f.camera.position).addScaledVector(this.forward, r * 0.78)
    p.y = Math.min(f.camera.position.y, r * 0.2)
    p.applyMatrix4(inverse)
    p.x = Math.round(p.x / texel) * texel
    p.y = Math.round(p.y / texel) * texel
    p.applyMatrix4(basis)
    const up = r * 1.3 + Math.min(1800, 130 / Math.max(0.06, this.direction.y))
    light.target.position.copy(p)
    light.position.copy(p).addScaledVector(this.direction, up)
    const cam = light.shadow.camera
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0, far: up + r * 1.6 })
    cam.updateProjectionMatrix()
    light.shadow.bias = -(texel * 0.9) / cam.far
    light.shadow.normalBias = texel * 1.6
    light.shadow.needsUpdate = true
    light.updateMatrixWorld()
    light.target.updateMatrixWorld()
    light.shadow.updateMatrices(light)
    gather(LENS[i], cam)
  }
}
