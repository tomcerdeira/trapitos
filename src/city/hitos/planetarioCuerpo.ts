import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { conBrillo } from './materiales'
import { ACERO, MADERA } from './paleta'

export const R_DOMO = 11.5
const CY = 12.8
const BASE = 11.7
const LAT0 = Math.asin((BASE - CY) / R_DOMO)
const LAT1 = 1.012
export const R_ARO = 16.6
const VANOS = 48
const LADO = 12.5
const PIE = 23.4
const TERCIO = (Math.PI * 2) / 3
export const VIOLETA = new THREE.Color('#a058ff')
const BLANCA = new THREE.Color('#ffffff')

const PANEL = pintura('#9f9c93', 0.92, 0, '#ffffff', 0.16)
const TRAMA = pintura('#75726a', 0.95, 0, '#a058ff', 0.02)
const TAPA = pintura('#aaa79f', 0.9)
const JUNTA = pintura('#5f5d58', 1)
const CARPINTERIA = pintura('#dfe1df', 0.45, 0.15)
const TECHO = pintura('#7c745c', 0.6, 0.2)
const PUNTAL = pintura('#cfccc3', 0.85)
const SOMBRA = pintura('#1a1e20', 0.25)
const ESCALERA = pintura('#4b4f50', 0.5)
const INTERIOR = pintura('#10161a', 0.07, 0.1, '#ffc890', 0.12)
const INTERIOR_ALTO = pintura('#1b2529', 0.07, 0.1, '#ffdcb0', 0.6)

const luz = (color: string, r: number, led: THREE.Color, f: number): Pintura => pintura(color, r, 0, led, f)
const lerp = THREE.MathUtils.lerp

/** Quad with one paint per corner. */
function pano(k: Kit, clave: 'liso' | 'concrete', p: readonly [P3, P3, P3, P3], w: readonly [Pintura, Pintura, Pintura, Pintura]) {
  const o = k.malla(clave)
  const n = V(...p[1]).sub(V(...p[0])).cross(V(...p[3]).sub(V(...p[0]))).normalize()
  const i = p.map((q, j) => k.vert(o, q[0], q[1], q[2], n.x, n.y, n.z, q[0] / 4, q[1] / 4, w[j]))
  o.tri(i[0], i[1], i[2]); o.tri(i[0], i[2], i[3])
}

const COLUMNAS = 180
const mercator = (e: number) => Math.asinh(Math.tan(e))
/** Pierced concrete shell: one texture tile covers two courses of six-hole panels. */
export function* cascara(k: Kit, seg: number, filas: number, p = PANEL): Generator<void> {
  const o = k.malla('liso')
  const mancha = (a: number, e: number) => 0.9 + 0.07 * Math.sin(a * 3 + 1) * Math.sin(e * 4 + a) + 0.07 * Math.sin(a * 41 + Math.sin(a * 13) * 2) * (0.4 + e * 0.5)
  for (let j = 0; j <= filas; j++) for (let i = 0; i <= seg; i++) {
    const [a, e] = [(i / seg) * Math.PI * 2, lerp(LAT0, LAT1, j / filas)]
    const n = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    k.vert(o, n.x * R_DOMO, CY + n.y * R_DOMO, n.z * R_DOMO, n.x, n.y, n.z, ((i / seg) * COLUMNAS) / 6, (mercator(e) * COLUMNAS) / (Math.PI * 16), { ...p, c: p.c.clone().multiplyScalar(mancha(a, e)) })
    if (!i || !j) continue
    const q = o.nv - 1
    const b = q - seg - 1
    o.tri(b - 1, b, q); o.tri(b - 1, q, q - 1)
    if (i === seg && j % 6 === 0) yield
  }
}
function trama(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 384; c.height = 512
  const g = c.getContext('2d')!
  const rng = seeded(1966)
  g.fillStyle = '#f0eee9'; g.fillRect(0, 0, 384, 512)
  for (let i = 0; i < 9000; i++) { g.fillStyle = rng() < 0.5 ? 'rgba(60,56,48,.10)' : 'rgba(255,255,255,.16)'; g.fillRect(rng() * 384, rng() * 512, 1 + rng() * 3, 1 + rng() * 3) }
  g.strokeStyle = 'rgba(52,49,44,.85)'; g.lineWidth = 3
  const raya = (x0: number, y0: number, x1: number, y1: number) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
  for (const y of [0, 256, 512]) raya(0, y, 384, y)
  for (const x of [0, 384]) raya(x, 0, x, 256)
  raya(192, 256, 192, 512)
  const rombo = (x: number, y: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.fill() }
  for (let j = 0; j <= 16; j++) for (let i = 0; i <= 6; i++) {
    const [x, y] = [(i + (j % 2 ? 0.5 : 0)) * 64, j * 32]
    rombo(x, y, 22, '#8d8981'); rombo(x, y - 3, 18.5, '#17181a')
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** The LED system: everything painted with it takes this color, which drifts slowly. */
const uLed = { value: VIOLETA.clone() }
const COLORES = ['#c050ff', '#5560ff', '#ff4fd8', '#d8c0ff'].map((c) => new THREE.Color(c))
const PASO_COLOR = 24
export function moverLed(t: number): void {
  const q = t / PASO_COLOR
  const n = COLORES.length
  uLed.value.copy(COLORES[Math.floor(q) % n]).lerp(COLORES[(Math.floor(q) + 1) % n], THREE.MathUtils.smoothstep(q % 1, 0.6, 1))
}
/** `tenido`: the light also takes the color of the texture. */
const conLed = (m: THREE.MeshStandardMaterial, tenido: boolean) => conBrillo(m, tenido ? 'led-t' : 'led', (s) => {
  s.uniforms.uLed = uLed
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uLed;\nvoid main() {').replace('vBrillo * uNight', `vBrillo * uLed * ${tenido ? 'diffuseColor.rgb * ' : ''}uNight`)
})
let hechos: { cascara: THREE.Material; led: THREE.Material } | null = null
export const materiales = () => (hechos ??= {
  cascara: conLed(new THREE.MeshStandardMaterial({ vertexColors: true, map: trama(), roughness: 1, metalness: 1 }), true),
  led: conLed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), false),
})

const FOCO_LED = new THREE.CircleGeometry(0.15, 7).translate(0, 0, 0.05)
/** Parts washed by the LEDs: the two bands of the ring, the soffit, the three legs and the points on the dome. */
export function* iluminado(k: Kit, fino: boolean, led = BLANCA): Generator<void> {
  const seg = fino ? 96 : 32
  const [BANDA, FILO] = [luz('#d8d8d3', 0.5, led, 1.05), luz('#c3c2bc', 0.6, led, 0.55)]
  k.torno('liso', [[16.1, 6.56], [R_ARO, 6.7]], 0, 0, 0, FILO, seg).torno('liso', [[R_ARO, 6.7], [R_ARO, 7.26], [16.4, 7.34]], 0, 0, 0, BANDA, seg)
  k.torno('liso', [[16.3, 10.36], [R_ARO, 10.42], [R_ARO, 11.12]], 0, 0, 0, BANDA, seg).torno('liso', [[R_ARO, 11.12], [R_ARO + 0.05, 11.14], [R_ARO + 0.05, 11.24], [16.3, 11.3]], 0, 0, 0, FILO, seg)
  k.torno('liso', [[9, 6.36], [16.1, 6.56]], 0, 0, 0, luz('#a5a299', 0.95, led, 0.22), seg)
  yield
  for (let i = 0; i < 3; i++) { k.en(0, 0, 0, TERCIO * (i + 0.5), () => pata(k, fino, led)); yield }
  const PUNTO = luz('#c8c096', 0.4, led, 13)
  for (let j = 0; j < 10; j++) {
    const e = lerp(-0.03, 0.95, j / 9)
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-e, ((i + (j % 2) / 2) / 36) * Math.PI * 2, 0, 'YXZ'))
      m.setPosition(V(0, 0, R_DOMO).applyMatrix4(m).add(V(0, CY, 0)))
      if (fino) k.con(m, () => k.geo('liso', FOCO_LED, PUNTO))
      else k.con(m, () => k.quad('liso', [-0.13, -0.13, 0.05], [0.13, -0.13, 0.05], [0.13, 0.13, 0.05], [-0.13, 0.13, 0.05], PUNTO))
    }
    if (j % 2) yield
  }
}
/** Arched concrete leg along +z: as wide as a side of the hexagon at the top, narrow at the foot. */
function pata(k: Kit, fino: boolean, led: THREE.Color) {
  const [nt, nu] = fino ? [18, 4] : [6, 1]
  const corte = (t: number) => ({ z: lerp(LADO - 1.4, PIE, t), y: 6.95 * (1 - t ** 1.8), w: 1.75 + 5.5 * (1 - t) ** 2.3, e: 1.05 - 0.3 * t })
  const o = k.malla('liso')
  const tono = (t: number, u: number, cara: number): Pintura => {
    const mancha = 0.86 + 0.1 * Math.sin(u * 9 + t * 4) * Math.sin(t * 13) + 0.06 * Math.sin(u * 31 + Math.sin(t * 9)) - 0.12 * (Math.abs(u) > 0.9 ? 1 : 0) - 0.16 * Math.max(0, t - 0.75)
    const p = luz('#aca89c', 0.95, led, (cara < 0 ? 0.35 : 0.6) * (0.35 + 0.75 * t))
    return { ...p, c: p.c.multiplyScalar(mancha * (cara < 0 ? 0.85 : 1)) }
  }
  for (const cara of [1, -1]) {
    const base = o.nv
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) {
      const [t, u] = [j / nt, (i / nu) * 2 - 1]
      const [c, d] = [corte(t), corte(t + 0.01)]
      const n = V(0, d.z - c.z, c.y - d.y).normalize().multiplyScalar(cara)
      k.vert(o, u * c.w, c.y - (cara < 0 ? c.e : 0), c.z, 0, n.y, n.z, 0, 0, tono(t, u, cara))
      if (!i || !j) continue
      const q = base + j * (nu + 1) + i
      const b = q - nu - 1
      if (cara > 0) { o.tri(b - 1, q, b); o.tri(b - 1, q - 1, q) } else { o.tri(b - 1, b, q); o.tri(b - 1, q, q - 1) }
    }
  }
  for (const s of [-1, 1]) for (let j = 0; j < nt; j++) {
    const [a, b] = [corte(j / nt), corte((j + 1) / nt)]
    const [p, q] = [tono(j / nt, s, 1), tono((j + 1) / nt, s, 1)]
    const l: [P3, P3, P3, P3] = [[s * a.w, a.y - a.e, a.z], [s * b.w, b.y - b.e, b.z], [s * b.w, b.y, b.z], [s * a.w, a.y, a.z]]
    if (s < 0) pano(k, 'liso', l, [p, q, q, p]); else pano(k, 'liso', [l[1], l[0], l[3], l[2]], [q, p, p, q])
  }
}

const VIDRIOS = [['#1c2629', '#2c3a3e'], ['#8d979a', '#a9b1b1'], ['#1a2225', '#263033'], ['#4a3a2c', '#5c4733'], ['#7f8a8e', '#9aa3a5']].map(([a, b]) => [a, b] as const)
const INTERIORES = [['#ffd6a4', 0.35], ['#fff0d8', 1.5], ['#ffd8a8', 0.12], ['#ffc08a', 0.8], ['#fff4e4', 0.7]] as const
function galeria(k: Kit, i: number, rng: Rng, fino: boolean) {
  const a = ((i + 0.5) / VANOS) * Math.PI * 2
  const [w, z] = [Math.tan(Math.PI / VANOS) * 16.32, 16.32]
  const t = Math.floor(rng() * VIDRIOS.length)
  const [[c0, c1], [lum, f]] = [VIDRIOS[t], INTERIORES[t]]
  const p = (c: string, q: number) => pintura(c, 0.09, 0.1, lum, f * q * (0.1 + rng() * 0.55))
  k.en(0, 0, 0, a, () => {
    pano(k, 'liso', [[-w, 7.3, z], [w, 7.3, z], [w, 8.28, z], [-w, 8.28, z]], [p('#171d1f', 0.5), p('#171d1f', 0.5), p('#2b2a27', 0.8), p('#2b2a27', 0.8)])
    pano(k, 'liso', [[-w, 8.28, z], [w, 8.28, z], [w, 10.4, z], [-w, 10.4, z]], [p(c0, 0.8), p(c0, 0.8), p(c1, 1.3), p(c1, 1.3)])
    if (!fino) return
    if (t === 1 || t === 4) for (let j = 0; j < 7; j++) k.caja('liso', -w + ((j + 0.5) * w * 2) / 7, 9.34, z + 0.004, 0.05, 2.1, 0.004, pintura('#c4cac9', 0.2, 0, lum, 0.5), 'Z')
    k.caja('liso', w, 8.85, z + 0.03, 0.1, 3.1, 0.14, CARPINTERIA, 'XxZ').caja('liso', 0, 8.28, z + 0.02, w * 2, 0.07, 0.1, CARPINTERIA, 'ZYy').caja('liso', 0, 7.36, z + 0.02, w * 2, 0.06, 0.1, CARPINTERIA, 'ZY').caja('liso', 0, 10.34, z + 0.02, w * 2, 0.07, 0.1, CARPINTERIA, 'Zy')
    if (i % 2) k.caja('liso', 0, 9.86, z + 0.02, w * 2, 0.06, 0.09, CARPINTERIA, 'ZYy')
    for (const [y, h] of [[6.98, 0.54], [10.77, 0.68]]) k.caja('liso', w, y, R_ARO * Math.cos(Math.PI / VANOS) + 0.035, 0.022, h, 0.02, JUNTA, 'XxZ')
  })
}

const borde = (x: number) => 3.1 + Math.max(0, Math.abs(x) - 2.5) * 0.76
/** Glazed prow in V along +z, with its two stairs behind the glass. */
function proa(k: Kit, fino: boolean) {
  const conc = fino ? 'concrete' : 'liso'
  const z = LADO - 0.2
  const n = fino ? 18 : 6
  for (let i = 0; i < n; i++) {
    const [a, b] = [lerp(-6.9, 6.9, i / n), lerp(-6.9, 6.9, (i + 1) / n)]
    pano(k, 'liso', [[a, borde(a), z], [b, borde(b), z], [b, 6.52, z], [a, 6.52, z]], [INTERIOR, INTERIOR, INTERIOR_ALTO, INTERIOR_ALTO])
    if (fino && i) k.tramo('liso', a - 0.035, a + 0.035, borde(a), 6.52, z, z + 0.12, CARPINTERIA, 'XxZ')
  }
  for (const s of [-1, 1]) {
    k.barra(conc, V(s * 7.3, 6.72, LADO), V(s * 2.4, 2.98, LADO), 0.5, PUNTAL, 0.5)
    k.barra(conc, V(s * 2.3, 3, 10.9), V(s * 4.3, 0.1, 10.9), 3, PUNTAL, 0.45)
    if (!fino) continue
    k.barra('liso', V(s * 1.3, 3.5, z + 0.012), V(s * 5.2, 6.4, z + 0.012), 0.02, ESCALERA, 0.4)
    for (const h of [0.75, 1.1]) k.barra('liso', V(s * 0.9, 3.4 + h, z + 0.014), V(s * 4, 5.7 + h * 0.72, z + 0.014), 0.02, h > 1 ? MADERA : ACERO, 0.05)
  }
  k.tramo(conc, -2.6, 2.6, 2.75, 3.12, 8.5, LADO + 0.25, PUNTAL)
  pano(k, 'liso', [[-3.9, 0.2, 9.7], [3.9, 0.2, 9.7], [3.9, 2.75, 9.7], [-3.9, 2.75, 9.7]], [INTERIOR, INTERIOR, INTERIOR_ALTO, INTERIOR_ALTO])
  if (!fino) return
  for (let i = 0; i <= 8; i++) k.caja('liso', -3.8 + i * 0.95, 1.48, 9.74, 0.06, 2.55, 0.1, CARPINTERIA, 'XxZ')
  k.caja('liso', 0, 2.2, 9.74, 7.7, 0.07, 0.1, CARPINTERIA, 'Zy')
  k.tramo('liso', -0.95, 0.95, 3.12, 5.7, z, z + 0.55, SOMBRA, 'XxZY')
  for (const x of [-0.95, 0.1, 0.95]) k.caja('liso', x, 4.4, z + 0.56, 0.08, 2.6, 0.08, CARPINTERIA)
  for (const y of [3.16, 5.7]) k.caja('liso', 0, y, z + 0.3, 2, 0.09, 0.64, CARPINTERIA)
}

/** Everything that keeps its own color at night. */
export function* cuerpo(k: Kit, fino: boolean): Generator<void> {
  const conc = fino ? 'concrete' : 'liso'
  const seg = fino ? 72 : 24
  const rng = seeded(1966)
  const R = R_DOMO
  const cap: P2[] = Array.from({ length: fino ? 9 : 4 }, (_, i, l = fino ? 8 : 3) => { const e = lerp(LAT1, Math.PI / 2, i / l); return [Math.max(0.0001, Math.cos(e) * R), CY + Math.sin(e) * R] })
  k.torno(conc, cap, 0, 0, 0, TAPA, seg, true)
  k.torno('liso', [[16.3, 11.3], [11.9, 11.62], [11.9, 11.85], [11.35, 11.9]], 0, 0, 0, TECHO, seg)
  if (!fino) yield* cascara(k, 28, 8, TRAMA)
  yield
  for (let i = 0; i < VANOS; i++) { galeria(k, i, rng, fino); if (i % 8 === 7) yield }
  for (let i = 0; i < 6; i++) k.en(0, 0, 0, (i * Math.PI) / 3, () => {
    pano(k, 'liso', [[-5.7, 0.2, 9.5], [5.7, 0.2, 9.5], [5.7, 6.4, 9.5], [-5.7, 6.4, 9.5]], [SOMBRA, SOMBRA, INTERIOR, INTERIOR])
    if (fino && i % 2) for (let j = 0; j <= 10; j++) k.caja('liso', -5.6 + j * 1.12, 3.3, 9.55, 0.07, 6.2, 0.1, CARPINTERIA, 'XxZ')
  })
  yield
  for (let i = 0; i < 3; i++) { k.en(0, 0, 0, i * TERCIO, () => proa(k, fino)); yield }
  k.tubo('liso', V(0, CY + R, 0), V(0, CY + R + 1.1, 0), 0.05, ACERO, 6, 0.02)
  if (!fino) return
  for (const e of [LAT1 + 0.01, 1.2, 1.38]) k.torno('liso', [[Math.cos(e) * R + 0.02, CY + Math.sin(e) * R], [Math.cos(e + 0.006) * R + 0.02, CY + Math.sin(e + 0.006) * R + 0.01]], 0, 0, 0, JUNTA, 72)
  for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; k.barra('liso', V(Math.sin(a) * 16.2, 11.33, Math.cos(a) * 16.2), V(Math.sin(a) * 11.9, 11.65, Math.cos(a) * 11.9), 0.05, TECHO, 0.08) }
}
