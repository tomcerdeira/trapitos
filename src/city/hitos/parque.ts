import * as THREE from 'three'
import type { Species } from '../streets/zone'
import type { Rng } from '../../rules'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { GRANITO, HIERRO_VERDE, MADERA } from './paleta'

const FAROL = pintura('#fff4de', 0.4, 0, '#ffd49a', 7)
const dentro = (x: number, z: number, p: readonly P2[]): boolean => {
  let hit = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit
  return hit
}

/** Buenos Aires plaza lamp: iron post and globe. */
export function farol(k: Kit, x: number, z: number, y = 0.15): void {
  k.torno('liso', [[0.17, 0], [0.16, 0.35], [0.08, 0.5], [0.055, 0.7], [0.045, 3.2], [0.09, 3.3], [0.12, 3.42]], x, y, z, HIERRO_VERDE, 10)
  k.torno('liso', [[0.1, 0], [0.2, 0.14], [0.21, 0.27], [0.13, 0.42], [0.001, 0.47]], x, y + 3.42, z, FAROL, 12, true)
}
export function banco(k: Kit, x: number, z: number, giro: number, y = 0.15): void {
  k.en(x, y, z, giro, () => {
    for (let i = 0; i < 4; i++) k.caja('liso', 0, 0.44, -0.2 + i * 0.13, 1.7, 0.035, 0.1, MADERA)
    for (let i = 0; i < 3; i++) k.caja('liso', 0, 0.6 + i * 0.14, -0.3 - i * 0.03, 1.7, 0.1, 0.03, MADERA)
    for (const s of [-0.7, 0.7]) k.caja('liso', s, 0.22, 0, 0.06, 0.44, 0.45, HIERRO_VERDE).barra('liso', V(s, 0.4, -0.26), V(s, 0.95, -0.38), 0.06, HIERRO_VERDE)
  })
}
/** Loose trees inside the polygon, away from the clearings `[x, z, radio]`. */
export function arboleda(k: Kit, pts: readonly P2[], n: number, claros: readonly [number, number, number][], tipos: readonly Species[], rng: Rng, alto: [number, number] = [8, 14]): void {
  const [xs, zs] = [pts.map((p) => p[0]), pts.map((p) => p[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  for (let i = 0; i < n * 4 && n > 0; i++) {
    const [x, z] = [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)]
    if (!dentro(x, z, pts) || claros.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) continue
    k.arbol(x, z, alto[0] + rng() * (alto[1] - alto[0]), tipos[Math.floor(rng() * tipos.length)])
    n--
  }
}
/** Low, cheap canopies for the far version. */
export function copasLejos(k: Kit, pts: readonly P2[], n: number, claros: readonly [number, number, number][], rng: Rng): void {
  const [xs, zs] = [pts.map((p) => p[0]), pts.map((p) => p[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  for (let i = 0; i < n * 4 && n > 0; i++) {
    const [x, z] = [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)]
    if (!dentro(x, z, pts) || claros.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) continue
    const r = 3 + rng() * 2.6
    k.torno('liso', [[r * 0.5, 2.2], [r, 4.4], [r * 0.85, 7], [0.01, 9]], x, 0, z, VERDES[Math.floor(rng() * VERDES.length)], 6, true)
    n--
  }
}
const VERDES = ['#3f5226', '#4a5f2c', '#364a22', '#55672f'].map((c) => pintura(c, 1))

/** Irregular closed curve for lakes and paths. */
export const mancha = (cx: number, cz: number, rx: number, rz: number, giro: number, n = 40, ruido = 0.12): P2[] => Array.from({ length: n }, (_, i): P2 => {
  const t = -(i / n) * Math.PI * 2
  const r = 1 + ruido * Math.sin(t * 2 + 1) + ruido * 0.7 * Math.cos(t * 3)
  const [a, b] = [Math.cos(t) * rx * r, Math.sin(t) * rz * r]
  return [cx + a * Math.cos(giro) - b * Math.sin(giro), cz + a * Math.sin(giro) + b * Math.cos(giro)]
})
/** Fixed-width path between points. */
export function sendero(k: Kit, pts: readonly P2[], ancho: number, y = 0.19): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, nz] = [(-(b[1] - a[1]) / l) * ancho * 0.5, ((b[0] - a[0]) / l) * ancho * 0.5]
    k.quad('tiles', [a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz], GRANITO)
  }
}

/** Path of variable width that follows a line, without gaps at the bends. */
export function camino(k: Kit, clave: 'tiles' | 'cobble' | 'concrete', pts: readonly P2[], anchos: readonly number[], p: Pintura, y = 0.2): void {
  const lado = pts.map((q, i): [P2, P2] => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const w = (anchos[i] ?? anchos[anchos.length - 1]) / 2
    const [nx, nz] = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w]
    return [[q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz]]
  })
  k.piso(clave, [...lado.map((q) => q[0]), ...lado.map((q) => q[1]).reverse()], y, p)
}
const OSCURO = ['#34452a', '#3d5030', '#28361f'].map((c) => pintura(c, 0.95))
const CORTEZA = pintura('#5b4c3e', 1)
const HOJA = ['#4d6334', '#5b7040', '#3f5429'].map((c) => pintura(c, 0.7))
const JUNCO = ['#8a8a4e', '#6f7a3f', '#a39a5c'].map((c) => pintura(c, 0.9))
const BOLA = new THREE.IcosahedronGeometry(1, 1)
const NUCLEO = new THREE.IcosahedronGeometry(1, 0)
const PIEDRA_BASE = new THREE.SphereGeometry(1, 9, 6)

/** Irregular boulder half sunk in the ground. */
export function roca(k: Kit, x: number, y: number, z: number, r: number, p: Pintura, rng: Rng, clave: 'concrete' | 'liso' = 'concrete'): void {
  const g = PIEDRA_BASE.clone()
  const a = g.getAttribute('position')
  const [f, h] = [rng() * 9, 0.55 + rng() * 0.3]
  for (let i = 0; i < a.count; i++) {
    const [u, v, w] = [a.getX(i), a.getY(i), a.getZ(i)]
    const q = r * (1 + 0.2 * Math.sin(u * 3 + f) + 0.16 * Math.sin(w * 4 + f * 2) + 0.12 * Math.sin(v * 5 + f) + 0.07 * Math.sin(u * 11 + w * 9 + f))
    a.setXYZ(i, u * q * 1.25, v * q * h, w * q)
  }
  g.computeVertexNormals()
  k.en(x, y + r * h * 0.45, z, rng() * 6, () => k.geo(clave, g, p, 1))
  g.dispose()
}
/** Parana pine: bare trunk and umbrella crown of dark tufts. */
export function araucaria(k: Kit, x: number, z: number, h: number, rng: Rng, fino: boolean): void {
  k.tubo('liso', V(x, 0, z), V(x, h * 0.94, z), 0.42, CORTEZA, fino ? 9 : 5, 0.16)
  const pisos = fino ? 7 : 3
  for (let j = 0; j < pisos; j++) {
    const t = j / (pisos - 1)
    const [y, r] = [h * (0.5 + 0.42 * t), h * (0.3 - 0.17 * t * t)]
    const n = fino ? 8 - Math.floor(t * 3) : 4
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + j * 0.7 + rng() * 0.4
      const q = r * (0.75 + rng() * 0.35)
      const [px, pz] = [x + Math.sin(a) * q, z + Math.cos(a) * q]
      if (fino) k.tubo('liso', V(x, y - 0.4, z), V(px, y + 0.5, pz), 0.12, CORTEZA, 4, 0.05)
      if (!fino) { k.con(new THREE.Matrix4().makeScale(2.5, 1.7, 2.5).setPosition(px, y + 0.9, pz), () => k.geo('liso', BOLA, OSCURO[i % 3])); continue }
      for (let s = 0; s < 4; s++) penacho(k, px + (s ? rng() - 0.5 : 0) * 2.6, y + 0.4 + rng() * 0.9, pz + (s ? rng() - 0.5 : 0) * 2.6, 0.75 + rng() * 0.5, rng)
    }
  }
}
/** Tuft of stiff leaves around a dark core. */
function penacho(k: Kit, x: number, y: number, z: number, r: number, rng: Rng) {
  const o = k.malla('liso')
  k.con(new THREE.Matrix4().makeScale(r * 0.6, r * 0.42, r * 0.6).setPosition(x, y, z), () => k.geo('liso', NUCLEO, OSCURO[2]))
  for (let i = 0; i < 12; i++) {
    const [a, e] = [i * 2.4 + rng(), -0.25 + (i / 12) * 1.7]
    const n = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    const [c, d] = [Math.cos(a) * 0.2 * r, -Math.sin(a) * 0.2 * r]
    const p = OSCURO[i % 3]
    const v = [[n.x * 0.3 * r + c, n.y * 0.25 * r, n.z * 0.3 * r + d], [n.x * 0.3 * r - c, n.y * 0.25 * r, n.z * 0.3 * r - d], [n.x * r * 1.15, n.y * r * 0.85, n.z * r * 1.15]].map((q) => k.vert(o, x + q[0], y + q[1], z + q[2], n.x * 0.6, n.y * 0.6 + 0.5, n.z * 0.6, 0, 0, p))
    o.tri(v[0], v[1], v[2]); o.tri(v[0], v[2], v[1])
  }
}
function hojaLarga(k: Kit, x: number, y: number, z: number, a: number, largo: number, sube: number, cae: number, w: number, p: Pintura, n = 4) {
  const q = (i: number) => { const t = i / n; return { r: largo * t * (1 - 0.15 * t), y: y + sube * t - cae * t * t, w: w * (1 - t * 0.92) * (i ? 1 : 0.6) } }
  const [s, c] = [Math.sin(a), Math.cos(a)]
  for (let i = 0; i < n; i++) {
    const [u, v] = [q(i), q(i + 1)]
    const P = (e: { r: number; y: number; w: number }, l: number): [number, number, number] => [x + s * e.r + c * e.w * l, e.y, z + c * e.r - s * e.w * l]
    k.quad('liso', P(u, -1), P(u, 1), P(v, 1), P(v, -1), p).quad('liso', P(u, 1), P(u, -1), P(v, -1), P(v, 1), p)
  }
}
/** Flax bush, or reeds for the edge of the water. */
export function mata(k: Kit, x: number, z: number, h: number, rng: Rng, junco = false): void {
  const n = junco ? 26 : 30
  const tonos = junco ? JUNCO : HOJA
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2
    const r = junco ? rng() * 1.8 : 0.1
    hojaLarga(k, x + Math.sin(a * 3) * r, 0.15, z + Math.cos(a * 5) * r, a, junco ? 0.3 : h * (0.4 + rng() * 0.5), h * (1 + rng() * 0.5), junco ? 0 : h * 0.5, junco ? 0.03 : 0.12, tonos[Math.floor(rng() * 3)], junco ? 1 : 2)
  }
}
export function palmera(k: Kit, x: number, z: number, h: number, rng: Rng): void {
  k.tubo('liso', V(x, 0, z), V(x + 0.3, h, z), 0.24, CORTEZA, 9, 0.17)
  for (let i = 0; i < 26; i++) hojaLarga(k, x + 0.3, h - 0.1, z, i * 2.4, 2.8 + rng(), 2.4 - (i / 26) * 2.6, 2.6 + rng(), 0.32, HOJA[i % 3], 5)
}
