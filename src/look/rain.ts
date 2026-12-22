import * as THREE from 'three'
import type { Frame, Quality } from '../core/types'
import { U } from '../core/uniforms'
import { NO_REFLECT } from './reflection'

// With MSAA vP can leave ±1 at the edge: without max() the drop subtracts light and leaves black dots.
// Drops and splashes around the camera. Everything moves in the vertex; street lamps light them via the light map.

const COUNT: Record<Quality, number> = { alta: 5200, media: 3000, baja: 1300, minima: 700 }
const SPLASHES: Record<Quality, number> = { alta: 1400, media: 700, baja: 220, minima: 100 }

const COMMON = /* glsl */ `
attribute vec3 seed; varying vec2 vP; varying vec3 vLight;
uniform float uTime, uRain; uniform vec2 uWind; uniform sampler2D uLightMap; uniform vec4 uLightRect; uniform vec3 uAmbient, uEye;
vec3 lampAt(vec3 p) {
  if (uLightRect.w <= 0.0) return vec3(0.0);
  vec2 uv = (p.xz - uLightRect.xy) * uLightRect.z;
  if (min(uv.x, uv.y) < 0.02 || max(uv.x, uv.y) > 0.98) return vec3(0.0);
  return textureLod(uLightMap, uv, 0.0).rgb * uLightRect.w * (1.0 - smoothstep(4.0, 9.0, p.y));
}`
const DROP_VERT = /* glsl */ `
${COMMON}
const vec3 BOX = vec3(30.0, 15.0, 30.0);
void main() {
  float speed = 8.5 + seed.y * 3.0;
  vec3 v = vec3(uWind.x * 2.2, -speed, uWind.y * 2.2);
  vec3 p = seed * BOX + v * uTime;
  p = mod(p - uEye + BOX * 0.5, BOX) - BOX * 0.5 + uEye;
  vec3 to = p - cameraPosition; float dist = length(to);
  vec3 along = normalize(v), side = normalize(cross(along, to));
  float width = max(0.003, dist * 0.0013), len = 0.2 + 0.3 * seed.x;
  vP = position.xy;
  vec3 w = p + along * position.y * len + side * position.x * width;
  float fade = smoothstep(0.5, 2.2, dist) * smoothstep(17.0, 8.0, dist) * step(0.0, p.y) * min(1.0, 0.0055 / width);
  vLight = (uAmbient * 1.1 + lampAt(p) * 0.24) * fade * uRain;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`
const DROP_FRAG = /* glsl */ `varying vec2 vP; varying vec3 vLight;
void main() { float a = max(0.0, 1.0 - vP.x * vP.x) * max(0.0, 1.0 - abs(vP.y)); gl_FragColor = vec4(vLight * a, a * 0.12); }`
const SPLASH_VERT = /* glsl */ `
${COMMON}
void main() {
  float beat = uTime * (2.6 + seed.y) + seed.x * 19.0, age = fract(beat), turn = floor(beat);
  vec2 r = fract(seed.xz * vec2(7.13, 3.71) + turn * vec2(0.618, 0.414));
  vec3 p = vec3((r.x - 0.5) * 26.0, seed.y > 0.5 ? 0.165 : 0.015, (r.y - 0.5) * 26.0);
  p.xz = mod(p.xz - uEye.xz + 13.0, 26.0) - 13.0 + uEye.xz;
  vec3 to = p - cameraPosition; float dist = length(to);
  vec3 side = normalize(vec3(to.z, 0.0, -to.x));
  float s = 0.012 + 0.022 * seed.z * seed.z;
  vP = vec2(position.x, position.y * 0.5 + 0.5);
  vec3 w = p + side * position.x * s * (0.5 + age) + vec3(0.0, vP.y * s * 1.6 * (1.0 - age * age), 0.0);
  vLight = (uAmbient * 1.2 + lampAt(p) * 0.32) * (1.0 - age) * smoothstep(13.0, 6.0, dist) * uRain;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`
const SPLASH_FRAG = /* glsl */ `varying vec2 vP; varying vec3 vLight;
void main() { float crown = smoothstep(0.35, 0.0, abs(vP.y - vP.x * vP.x * 0.85 - 0.08)) * max(0.0, 1.0 - vP.x * vP.x); gl_FragColor = vec4(vLight * crown, crown * 0.15); }`

function strips(vertexShader: string, fragmentShader: string, count: number, uniforms: Record<string, THREE.IUniform>): THREE.Mesh<THREE.InstancedBufferGeometry> {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, () => Math.random()), 3))
  // Premultiplied blend: the drop adds light and barely covers what is behind.
  const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.layers.set(NO_REFLECT)
  mesh.renderOrder = 950
  return mesh
}

export class Rain {
  readonly root = new THREE.Group()
  readonly ambient = { value: new THREE.Color() }
  private eye = { value: new THREE.Vector3() }
  private drops
  private splashes

  constructor() {
    const uniforms = { uAmbient: this.ambient, uEye: this.eye }
    this.drops = strips(DROP_VERT, DROP_FRAG, COUNT.alta, uniforms)
    this.splashes = strips(SPLASH_VERT, SPLASH_FRAG, SPLASHES.alta, uniforms)
    this.root.add(this.drops, this.splashes)
    this.root.name = 'lluvia'
  }
  update(f: Frame, q: Quality, amount: number) {
    this.root.visible = amount > 0.02 && f.altitude < 120
    if (!this.root.visible) return
    const front = f.camera.getWorldDirection(this.eye.value)
    front.multiplyScalar(9).add(f.camera.position)
    U.uWind.value.clampLength(0, 3)
    this.drops.geometry.instanceCount = Math.round(COUNT[q] * Math.min(1, amount + 0.15))
    this.splashes.geometry.instanceCount = SPLASHES[q]
  }
}
