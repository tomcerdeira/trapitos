import * as THREE from 'three'
import { BANDEJAS, C } from '../city/hitos/bombonera'
import { shareUniforms } from '../core/uniforms'
import { type Rng, seeded } from '../rules'

// Thousands of fans: one instanced mesh of simple bodies that the GPU makes jump. They are only seen from afar.

const PITCH = 0.62
const SHIRTS = [['#0d318f', 0.62], ['#0d318f', 0.12], ['#e2a100', 0.13], ['#e8e4da', 0.07], ['#1b1d24', 0.06]] as const
const SKIN = ['#c98f6b', '#b57c58', '#e0ac88', '#8d5a3c']
export interface Mood { /** 0 to 1. */ heat: { value: number }; /** Floodlights, from 0 to 1. */ flood: { value: number }; /** Paper in the air, from 0 to 1. */ paper: { value: number } }

function* seats(rng: Rng): Generator<{ x: number; y: number; z: number; turn: number }> {
  for (const b of BANDEJAS) {
    const [dd, dy] = [(b.d1 - b.d0) / b.filas, (b.y1 - b.y0) / b.filas]
    for (let f = 0; f < b.filas; f++) for (let i = 0; i + 1 < C.length; i++) {
      const d = b.d0 + dd * (f + 0.45)
      const [p, q] = [C[i], C[i + 1]]
      const [ax, az, bx, bz] = [p.x + p.nx * d, p.z + p.nz * d, q.x + q.nx * d, q.z + q.nz * d]
      const n = Math.floor(Math.hypot(bx - ax, bz - az) / PITCH)
      for (let j = 0; j < n; j++) {
        // The stairways stay clear.
        if ((i % 4 === 3 && j < 1) || (i % 4 === 2 && j === n - 1)) continue
        const k = (j + 0.5 + (rng() - 0.5) * 0.5) / n
        yield { x: ax + (bx - ax) * k, y: b.y0 + dy * f, z: az + (bz - az) * k, turn: Math.atan2(-(p.nx + q.nx), -(p.nz + q.nz)) }
      }
    }
  }
  // The boxes, on the straight side.
  for (const y of [3.05, 5.4, 10, 14.6, 19.2]) for (let x = -54; x < 54; x += 0.9 + rng()) yield { x, y, z: -43, turn: 0 }
}

/** Legs, chest, head and two arms that only go up when there is a reason. `part`: 0 legs, 1 shirt, 2 skin, 3 arms. */
function body(): THREE.BufferGeometry {
  const pos: number[] = []
  const part: number[] = []
  const index: number[] = []
  const tube = (w: number, d: number, y0: number, y1: number, k: number, x = 0, top = true) => {
    const o = pos.length / 3
    for (const y of [y0, y1]) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + sx * w, y, sz * d); part.push(k) }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; index.push(o + i, o + i + 4, o + j, o + j, o + i + 4, o + j + 4) }
    if (top) index.push(o + 4, o + 7, o + 5, o + 5, o + 7, o + 6)
  }
  tube(0.17, 0.11, 0, 0.82, 0, 0, false)
  tube(0.22, 0.13, 0.8, 1.42, 1)
  tube(0.09, 0.1, 1.44, 1.7, 2)
  for (const s of [-1, 1]) {
    const o = pos.length / 3
    for (const [x, y] of [[-0.05, 0.85], [0.05, 0.85], [0.05, 1.4], [-0.05, 1.4]]) { pos.push(s * 0.27 + x, y, 0.02); part.push(3) }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export const LEAP = /* glsl */`
uniform float uHeat; uniform float uTime;
float leap(float phase) { return pow(abs(sin(uTime * 3.6 + phase)), 1.6) * (0.03 + 0.34 * uHeat * uHeat); }
`

/** Fans in random order: with a lower count the stands are emptier, not half full. */
export function createStands(count: number, mood: Mood): THREE.InstancedMesh {
  const rng = seeded(1905)
  const all = [...seats(rng)]
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
  const n = Math.min(count, all.length)
  const g = body()
  const shirt = new Float32Array(n * 4)
  const skin = new Float32Array(n * 3)
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 })
  mat.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, { uHeat: mood.heat, uFlood: mood.flood })
    s.vertexShader = s.vertexShader.replace('void main() {', `attribute float part; attribute vec4 aShirt; attribute vec3 aSkin; varying vec3 vCloth; varying float vBand;${LEAP}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float beat = fract(aShirt.a) * 6.2832;
      // Behind the goal they all jump to the same drum.
      float phase = instanceMatrix[3].x < -50.0 ? beat * 0.12 : beat;
      transformed.y += leap(phase);
      float up = part > 2.5 ? smoothstep(0.35, 0.8, uHeat + fract(aShirt.a * 7.0) * 0.35) : 0.0;
      transformed.y += up * 0.68;
      transformed.x += up * sin(uTime * 3.6 + phase) * 0.09 * step(1.2, position.y);
      vBand = aShirt.a > 1.0 && part > 0.5 && part < 1.5 ? position.y : 0.0;
      vCloth = part < 0.5 ? vec3(0.012, 0.016, 0.035) : part < 1.5 ? aShirt.rgb : part < 2.5 ? aSkin : mix(aSkin, aShirt.rgb, 0.35);`)
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vCloth; varying float vBand; uniform float uFlood;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vBand > 1.05 && vBand < 1.22 ? vec3(0.7, 0.35, 0.0) : vCloth;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood * 0.75;')
  }
  mat.customProgramCacheKey = () => 'tribuna'
  const mesh = new THREE.InstancedMesh(g, mat, n)
  const [m, q, one, up, c] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()]
  const at = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const s = all[i]
    const h = 0.93 + rng() * 0.14
    mesh.setMatrixAt(i, m.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn + (rng() - 0.5) * 0.5), one.set(h, h, h)))
    let r = rng()
    const k = SHIRTS.findIndex(([, w]) => (r -= w) < 0)
    c.set(SHIRTS[Math.max(0, k)][0]).multiplyScalar(0.8 + rng() * 0.4)
    // Above 1 the shirt has the yellow band.
    shirt.set([c.r, c.g, c.b, (k === 0 ? 1 : 0) + rng() * 0.99], i * 4)
    c.set(SKIN[Math.floor(rng() * SKIN.length)])
    skin.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('aShirt', new THREE.InstancedBufferAttribute(shirt, 4))
  g.setAttribute('aSkin', new THREE.InstancedBufferAttribute(skin, 3))
  mesh.frustumCulled = false
  return mesh
}

const FLAGS = 46
/** Flags waving among the people. */
export function createFlags(mood: Mood): THREE.InstancedMesh {
  const rng = seeded(1940)
  const all = [...seats(rng)].filter((s) => s.z > -30)
  const g = new THREE.PlaneGeometry(2.6, 1.7, 8, 3).translate(1.3, 3.3, 0)
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 })
  mat.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, { uHeat: mood.heat, uFlood: mood.flood })
    s.vertexShader = s.vertexShader.replace('void main() {', `varying vec2 vFlag;${LEAP}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFlag = uv;
      float own = instanceMatrix[3].x + instanceMatrix[3].z;
      float lean = sin(uTime * (1.4 + uHeat) + own) * 0.55;
      transformed.z += sin(uTime * 6.0 + own + position.x * 2.4) * 0.22 * uv.x;
      transformed.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * transformed.xy;`)
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vFlag; uniform float uFlood;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = abs(vFlag.y - 0.5) < 0.17 ? vec3(0.78, 0.4, 0.0) : vec3(0.006, 0.03, 0.27);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood * 0.8;')
  }
  mat.customProgramCacheKey = () => 'banderas'
  const mesh = new THREE.InstancedMesh(g, mat, FLAGS)
  const m = new THREE.Matrix4()
  for (let i = 0; i < FLAGS; i++) { const s = all[Math.floor(rng() * all.length)]; mesh.setMatrixAt(i, m.makeRotationY(s.turn).setPosition(s.x, s.y, s.z)) }
  mesh.frustumCulled = false
  return mesh
}

const PAPERS = 2200
/** Torn paper thrown from the stands when the teams come out and at each goal. */
export function createPapers(mood: Mood): THREE.InstancedMesh {
  const rng = seeded(1981)
  const g = new THREE.PlaneGeometry(0.13, 0.08)
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 })
  mat.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, { uPaper: mood.paper, uFlood: mood.flood })
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uTime; uniform float uPaper; varying float vTone;\nvoid main() {')
      .replace('#include <begin_vertex>', `vec3 seed = instanceMatrix[3].xyz;
      float own = fract(seed.x * 3.17 + seed.z * 1.73);
      vTone = own;
      float a = uTime * (3.0 + own * 4.0) + own * 40.0;
      vec3 transformed = own < uPaper ? vec3(position.x * cos(a), position.y, position.x * sin(a)) : vec3(0.0);
      transformed.y -= mod(uTime * (1.1 + own) + own * 60.0, 30.0);
      transformed.x += sin(uTime * 0.9 + own * 30.0) * 1.6;`)
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vTone; uniform float uFlood;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = fract(vTone * 9.0) < 0.6 ? vec3(0.85) : fract(vTone * 9.0) < 0.8 ? vec3(0.8, 0.45, 0.0) : vec3(0.02, 0.07, 0.4);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood;')
  }
  mat.customProgramCacheKey = () => 'papelitos'
  const mesh = new THREE.InstancedMesh(g, mat, PAPERS)
  const m = new THREE.Matrix4()
  for (let i = 0; i < PAPERS; i++) mesh.setMatrixAt(i, m.makeTranslation((rng() - 0.5) * 128, 30 + rng() * 2, -26 + rng() * 74))
  mesh.frustumCulled = false
  return mesh
}
