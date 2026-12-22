import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { trim } from '../../look/trim'
import { type Atlas, DECAL_RECTS, type Rect, SIGN_RECTS, makeAtlas } from './atlas'
import { SHAPES } from './kitgeo'
import { KIT, type KitType, STRIDE } from './kitplan'

interface Rule { radius: number; max: number; shadow: boolean; paint: 'metal' | 'card' | 'sign' | 'decal' }
const RULES: Record<KitType, Rule> = {
  balcony: { radius: 160, max: 3600, shadow: true, paint: 'metal' },
  card: { radius: 170, max: 5200, shadow: true, paint: 'card' },
  handrail: { radius: 120, max: 2400, shadow: false, paint: 'metal' },
  console: { radius: 70, max: 2000, shadow: false, paint: 'metal' },
  bars: { radius: 50, max: 160, shadow: true, paint: 'metal' },
  ac: { radius: 110, max: 420, shadow: true, paint: 'metal' },
  awning: { radius: 190, max: 260, shadow: true, paint: 'metal' },
  board: { radius: 215, max: 900, shadow: false, paint: 'sign' },
  blade: { radius: 200, max: 200, shadow: true, paint: 'sign' },
  lamp: { radius: 100, max: 90, shadow: false, paint: 'metal' },
  pots: { radius: 75, max: 260, shadow: false, paint: 'metal' },
  laundry: { radius: 160, max: 220, shadow: true, paint: 'metal' },
  antenna: { radius: 140, max: 420, shadow: false, paint: 'metal' },
  dish: { radius: 120, max: 90, shadow: false, paint: 'metal' },
  decal: { radius: 230, max: 1400, shadow: false, paint: 'decal' },
  baluster: { radius: 95, max: 260, shadow: false, paint: 'metal' },
  meter: { radius: 55, max: 140, shadow: false, paint: 'metal' },
  seat: { radius: 70, max: 90, shadow: true, paint: 'metal' },
  flowers: { radius: 90, max: 420, shadow: false, paint: 'metal' },
}
/** Distancia a la que se piden los datos de una manzana. */
export const KIT_REACH = 420
/** Metros en que una pieza pasa de invisible a entera, y lo que puede correrse el foco sin rearmar las listas. */
const FADE = 14
const SLACK = 12

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
const rects = (list: Rect[]) => `const vec4 RECTS[${list.length}]=vec4[${list.length}](${list.map((r) => `vec4(${r.map((v) => v.toFixed(5)).join(',')})`).join(',')});`

type Fade = { value: THREE.Vector4 }
/** Cada pieza aparece punteada según su distancia al foco (`xyz`) y el radio de su tipo (`w`). */
function fadeIn(s: Shader, fade: Fade) {
  s.uniforms.uKit = fade
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uKit; varying float vKit;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 kitAt=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz-uKit.xyz; kitAt.y=max(-kitAt.y-12.,0.); vKit=clamp((uKit.w-length(kitAt))/${FADE}.,0.,1.);`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKit;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vKit<.999 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vKit) discard;')
}
type Compile = (s: Shader) => void
function patch<M extends THREE.Material>(m: M, key: string, fade: Fade, compile: Compile = () => {}): M {
  m.onBeforeCompile = (s) => { shareUniforms(s); compile(s); fadeIn(s, fade) }
  m.customProgramCacheKey = () => key
  return m
}
const uvFrom = (list: Rect[]) => (s: Shader) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aExtra;\n${rects(list)}`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvec4 rc=RECTS[int(aExtra+.5)]; vMapUv=rc.xy+uv*rc.zw;')
}
const glow = (code: string): Compile => (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform float uPower;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${code}`) }
const railing: Compile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aExtra;').replace('#include <uv_vertex>', '#include <uv_vertex>\nfloat metros=length(instanceMatrix[abs(normal.z)>.5?0:2].xyz); vMapUv=vec2(uv.x*metros,(uv.y+3.-aExtra)*.25);')
}
/** Un material por tipo, porque cada uno tiene su radio; el programa se comparte por pintura. */
function materialOf(paint: Rule['paint'], a: Atlas, fade: Fade): THREE.MeshStandardMaterial {
  const make = (p: THREE.MeshStandardMaterialParameters, compile: Compile) => patch(new THREE.MeshStandardMaterial(p), `kit-${paint}`, fade, compile)
  if (paint === 'metal') return make({ vertexColors: true, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide }, glow('totalEmissiveRadiance+=max(vColor.rgb-1.5,0.)*1.6*uNight*uPower; diffuseColor.rgb=min(diffuseColor.rgb,vec3(.9));'))
  if (paint === 'card') return make({ map: a.rails, vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }, railing)
  if (paint === 'sign') return make({ map: a.signs, roughness: 0.42 }, (s) => { uvFrom(SIGN_RECTS)(s); glow('totalEmissiveRadiance+=diffuseColor.rgb*(.12+diffuseColor.rgb)*.7*uNight*uPower;')(s) })
  return make({ map: a.decals, roughness: 0.85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, uvFrom(DECAL_RECTS))
}
function shadowOf(paint: Rule['paint'], a: Atlas, fade: Fade): THREE.MeshDepthMaterial {
  const rail = paint === 'card'
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, ...(rail ? { map: a.rails, alphaTest: 0.42 } : {}) })
  return patch(d, `kit-sombra-${rail}`, fade, rail ? railing : undefined)
}

export interface KitBlock { x: number; z: number; radius: number; lists: Map<KitType, Float32Array> }

/** Piezas chicas instanciadas cerca del jugador. Se rearman de a un tipo por cuadro. */
export class Kit {
  readonly root = new THREE.Group()
  private readonly meshes = new Map<KitType, THREE.InstancedMesh>()
  private readonly fades = new Map<KitType, Fade>()
  /** Hasta dónde llegó la última lista de cada tipo. */
  private readonly filled = new Map<KitType, number>()
  /** La escala más grande de cada lista. */
  private readonly sizes = new Map<KitType, number>()
  private pending: KitType[] = []

  constructor() {
    const atlas = makeAtlas()
    for (const type of KIT) {
      const rule = RULES[type]
      const fade: Fade = { value: new THREE.Vector4() }
      this.fades.set(type, fade)
      const g = SHAPES[type]()
      g.setAttribute('aExtra', new THREE.InstancedBufferAttribute(new Float32Array(rule.max), 1).setUsage(THREE.DynamicDrawUsage))
      const m = new THREE.InstancedMesh(g, materialOf(rule.paint, atlas, fade), rule.max)
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(rule.max * 3), 3)
      if (rule.shadow) m.customDepthMaterial = shadowOf(rule.paint, atlas, fade)
      m.count = 0
      m.visible = false
      m.castShadow = rule.shadow
      m.receiveShadow = true
      m.frustumCulled = false // las piezas rodean al jugador
      m.geometry.computeBoundingSphere()
      const ball = m.geometry.boundingSphere!
      trim(m, () => (ball.center.length() + ball.radius) * (this.sizes.get(type) ?? 1))
      if (rule.paint === 'decal') m.renderOrder = 1
      this.meshes.set(type, m)
      this.root.add(m)
    }
  }
  refill() { this.pending = [...KIT] }
  hide() { for (const m of this.meshes.values()) m.visible = false }

  /** `x, z`: centro. `reach` achica los radios en calidades bajas; `ring`, hasta dónde se ve la fachada detallada. */
  update(blocks: readonly KitBlock[], x: number, z: number, reach: number) {
    for (let i = 0; i < 2; i++) { const type = this.pending.shift(); if (type) this.fill(type, blocks, x, z, reach) }
  }
  /** Va en cada cuadro: las piezas entran y salen de a poco mientras el foco se mueve. */
  fade(x: number, y: number, z: number, ring: number, dt: number) {
    for (const [type, { value }] of this.fades) {
      const goal = Math.min(ring, (this.filled.get(type) ?? 0) - SLACK)
      value.set(x, y, z, goal > value.w ? Math.min(goal, value.w + dt * 150) : Math.max(goal, value.w - dt * 40))
      const m = this.meshes.get(type)!
      m.visible = m.count > 0 && value.w > Math.max(0, y - 12)
    }
  }
  /** Radio en el que entran todas las piezas sin pasar el tope: si sobran, se achica parejo en vez de cortar al azar. */
  private limit(type: KitType, blocks: readonly KitBlock[], x: number, z: number, radius: number): { far: number; starts: Uint32Array } {
    const rings = new Uint16Array(Math.ceil(radius) + 1)
    for (const b of blocks) {
      const l = b.lists.get(type)
      if (l) for (let i = 0; i < l.length; i += STRIDE) { const d = Math.hypot(l[i + 12] + b.x - x, l[i + 14] + b.z - z); if (d < radius) rings[Math.floor(d)]++ }
    }
    // Dónde empieza cada anillo de un metro: la lista queda de cerca a lejos (look/trim).
    const starts = new Uint32Array(rings.length)
    let sum = 0
    for (let i = 0; i < rings.length; i++) { starts[i] = sum; sum += rings[i]; if (sum > RULES[type].max) return { far: i, starts } }
    return { far: radius, starts }
  }
  private fill(type: KitType, blocks: readonly KitBlock[], x: number, z: number, reach: number) {
    const mesh = this.meshes.get(type)!
    const { radius } = RULES[type]
    const extra = mesh.geometry.attributes.aExtra as THREE.InstancedBufferAttribute
    const [mat, col, ext] = [mesh.instanceMatrix.array, mesh.instanceColor!.array, extra.array]
    const { far, starts } = this.limit(type, blocks, x, z, radius * reach)
    let count = 0
    let size = 1
    for (const b of blocks) {
      const l = b.lists.get(type)
      const [ox, oz] = [b.x - x, b.z - z]
      if (!l || Math.hypot(ox, oz) - b.radius > far) continue
      for (let i = 0; i < l.length; i += STRIDE) {
        const [px, pz] = [l[i + 12] + ox, l[i + 14] + oz]
        const d = Math.hypot(px, pz)
        if (d >= far) continue
        const n = starts[Math.floor(d)]++
        count++
        size = Math.max(size, Math.hypot(l[i], l[i + 1], l[i + 2]), l[i + 5], Math.hypot(l[i + 8], l[i + 9], l[i + 10]))
        for (let k = 0; k < 16; k++) mat[n * 16 + k] = l[i + k]
        mat[n * 16 + 12] = px
        mat[n * 16 + 14] = pz
        col[n * 3] = l[i + 16]; col[n * 3 + 1] = l[i + 17]; col[n * 3 + 2] = l[i + 18]
        ext[n] = l[i + 19]
      }
    }
    mesh.count = count
    this.sizes.set(type, size)
    this.filled.set(type, far)
    mesh.position.set(x, 0, z)
    for (const a of [mesh.instanceMatrix, mesh.instanceColor!, extra]) { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true }
  }
}
