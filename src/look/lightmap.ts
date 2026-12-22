import * as THREE from 'three'
import type { Glow } from '../core/types'
import { U } from '../core/uniforms'
import { target } from './fullscreen'

// Mapa de luz artificial visto desde arriba. Sigue al jugador de a téxeles enteros para que no tiemble.

const SPAN = 256
const SIZE = 512
const MAX = 400
/** Con esto, power 1 es un farol de calle. */
const GAIN = 9

const VERT = /* glsl */ `
attribute vec4 spot; attribute vec3 tint; varying vec2 vP; varying vec3 vTint; uniform vec4 uRect;
void main() { vP = position.xy; vTint = tint; vec2 m = spot.xy + position.xy * spot.z; gl_Position = vec4((m - uRect.xy) * uRect.z * 2.0 - 1.0, 0.0, 1.0); }`
// Caída de un foco a media altura: meseta corta y cola larga que llega a cero en el radio.
const FRAG = /* glsl */ `
varying vec2 vP; varying vec3 vTint;
void main() { float d2 = dot(vP, vP); if (d2 > 1.0) discard; float w = 1.0 - d2; gl_FragColor = vec4(vTint * w * w / (1.0 + 19.0 * d2), 1.0); }`

export class LightMap {
  readonly map = target(SIZE, SIZE)
  private spots = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private tints = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage)
  private geometry = new THREE.InstancedBufferGeometry()
  private mesh: THREE.Mesh
  private camera = new THREE.Camera()
  private list: readonly Glow[] = []
  private color = new THREE.Color()
  private corner = new THREE.Vector2(NaN, NaN)
  private dirty = true

  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    this.geometry.setIndex([0, 1, 2, 0, 2, 3])
    this.geometry.setAttribute('spot', this.spots)
    this.geometry.setAttribute('tint', this.tints)
    this.geometry.instanceCount = 0
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRect: U.uLightRect } })
    this.mesh = new THREE.Mesh(this.geometry, material)
    this.mesh.frustumCulled = false
    U.uLightMap.value = this.map.texture
  }
  set(list: readonly Glow[]) { this.list = list; this.dirty = true }

  private near(x: number, z: number): readonly Glow[] {
    const reach = SPAN / 2
    const inside = this.list.filter((g) => Math.abs(g.x - x) < reach + g.radius && Math.abs(g.z - z) < reach + g.radius)
    if (inside.length <= MAX) return inside
    const d = (g: Glow) => (g.x - x) ** 2 + (g.z - z) ** 2
    return inside.sort((a, b) => d(a) - d(b)).slice(0, MAX)
  }
  update(r: THREE.WebGLRenderer, focus: THREE.Vector3, strength: number) {
    U.uLightRect.value.w = strength
    const texel = SPAN / SIZE
    const snap = (v: number) => Math.round((v - SPAN / 2) / (texel * 8)) * texel * 8
    const [x, z] = [snap(focus.x), snap(focus.z)]
    if (strength <= 0 || (!this.dirty && x === this.corner.x && z === this.corner.y)) return
    this.dirty = false
    this.corner.set(x, z)
    U.uLightRect.value.set(x, z, 1 / SPAN, strength)
    const list = this.near(focus.x, focus.z)
    list.forEach((g, i) => {
      this.spots.setXYZW(i, g.x, g.z, g.radius, 0)
      const c = this.color.set(g.color).multiplyScalar(g.power * GAIN)
      this.tints.setXYZ(i, c.r, c.g, c.b)
    })
    this.spots.needsUpdate = this.tints.needsUpdate = true
    this.geometry.instanceCount = list.length
    r.setRenderTarget(this.map)
    r.clear(true, false, false)
    r.render(this.mesh, this.camera)
  }
}
