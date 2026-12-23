import * as THREE from 'three'
import type { Rng } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import type { Clave } from './materiales'
import { HIERRO_VERDE, VIDRIO } from './paleta'

/** Local frame of a nearly rectangular block: x along the front, +z toward the front street. */
export function manzanaRecta(city: City, lon: number, lat: number, haciaX: number, haciaZ: number) {
  const m = manzanaEn(city, lon, lat)
  const p = contorno(m)
  const mejor = p.map((a, i) => { const b = p[(i + 1) % p.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { l, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l } }).filter((q) => q.l > 25).sort((a, b) => b.nx * haciaX + b.nz * haciaZ - (a.nx * haciaX + a.nz * haciaZ))[0]
  const o = { x: m.cx, z: m.cz, giro: Math.atan2(mejor.nx, mejor.nz) }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = p.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const min = (i: 0 | 1, signo: number) => borde.filter((q) => q[i] * signo > 0).map((q) => Math.abs(q[i])).sort((a, b) => a - b)[0]
  return { m, o, borde, ancho: Math.min(min(0, 1), min(0, -1)) * 2, fondo: Math.min(min(1, 1), min(1, -1)) * 2 }
}

export type Foco = (x: number, y: number, z: number, ny: number) => number
/** Floodlight where each material gets its own strength: textured walls carry a lighter paint than plain moldings. */
export function* iluminar(k: Kit, luz: string, f: Foco, fuerza: Partial<Record<Clave, number>>): Generator<void> {
  for (const c of k.claves) {
    const q = fuerza[c]
    if (q === undefined) continue
    const desde = k.marca()
    desde.set(c, 0)
    yield* k.banoPartes(desde, luz, (x, y, z, ny) => q * f(x, y, z, ny))
  }
}

export interface Vano { arco?: boolean; vidrio?: Pintura; hoja: Pintura; piedra: Pintura; puerta?: boolean; corona?: 'recta' | 'triangulo' | 'clave'; marco?: number }
/** Tall French window or glazed door with its stone surround; `h` includes the arch. */
export function vano(k: Kit, x: number, y: number, z: number, w: number, h: number, v: Vano): void {
  const [r, g] = [w / 2, v.marco ?? 0.28]
  const alto = v.arco ? h - r : h
  const vid = v.vidrio ?? VIDRIO
  k.quad('liso', [x - r, y, z + 0.02], [x + r, y, z + 0.02], [x + r, y + alto, z + 0.02], [x - r, y + alto, z + 0.02], vid)
  const hoja = v.hoja
  for (const [q, a] of [[-r + 0.06, 0.12], [r - 0.06, 0.12], [0, 0.16]]) k.caja('liso', x + q, y + alto / 2, z + 0.06, a, alto, 0.08, hoja, 'XxZ')
  for (const [q, a] of [[0.05, 0.1], [alto * 0.72, 0.13], [alto - 0.06, 0.12]]) k.caja('liso', x, y + q, z + 0.055, w, a, 0.07, hoja, 'ZYy')
  if (v.puerta) for (const s of [-1, 1]) {
    k.caja('liso', x + (s * w) / 4, y + 0.6, z + 0.05, w / 2 - 0.2, 1, 0.05, hoja, 'Z').caja('liso', x + (s * w) / 4, y + alto * 0.36 + 0.5, z + 0.06, 0.14, alto * 0.72 - 1, 0.07, hoja, 'XxZ')
    for (const q of [0.4, 0.56]) k.caja('liso', x + (s * w) / 4, y + alto * q, z + 0.05, w / 2, 0.07, 0.05, hoja, 'Z')
  }
  if (v.arco) {
    const o = k.malla('liso')
    const base = o.nv
    const seg = 10
    k.vert(o, x, y + alto, z + 0.02, 0, 0, 1, 0, 0, vid)
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; k.vert(o, x + Math.cos(a) * r, y + alto + Math.sin(a) * r, z + 0.02, 0, 0, 1, 0, 0, vid); if (i) o.tri(base, base + i, base + i + 1) }
    anillo(k, x, y + alto, z, r - 0.1, r, 0.08, hoja, seg)
    anillo(k, x, y + alto, z, r, r + g * 1.3, 0.26, v.piedra, seg)
    k.caja('liso', x, y + alto + r / 2, z + 0.05, 0.08, r, 0.05, hoja, 'XxZ')
  }
  for (const s of [-1, 1]) k.caja('liso', x + s * (r + g / 2), y + alto / 2, z + 0.13, g, alto, 0.26, v.piedra, 'XxZ')
  if (!v.arco) k.caja('liso', x, y + h + g / 2, z + 0.14, w + g * 2, g, 0.28, v.piedra, 'XxZYy')
  if (!v.puerta) k.caja('liso', x, y - 0.1, z + 0.18, w + g * 2.6, 0.2, 0.36, v.piedra, 'XxZYy')
  const yc = y + h + g
  if (v.corona === 'clave') k.caja('liso', x, y + h + g * 0.6, z + 0.2, 0.42, g * 2.6, 0.4, v.piedra, 'XxZYy')
  if (v.corona === 'recta' || v.corona === 'triangulo') k.caja('liso', x, yc + 0.12, z + 0.25, w + g * 3.6, 0.2, 0.5, v.piedra)
  if (v.corona === 'triangulo') tejadillo(k, x, yc + 0.22, z, w + g * 3.6, w * 0.3, 0.45, v.piedra)
}

/** Flat ring sector standing on the wall: arches and round frames. */
export function anillo(k: Kit, x: number, y: number, z: number, r0: number, r1: number, fondo: number, p: Pintura, seg = 10, a0 = 0, a1 = Math.PI): void {
  const at = (i: number, r: number, e: number): [number, number, number] => { const a = a0 + ((a1 - a0) * i) / seg; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + e] }
  for (let i = 0; i < seg; i++) k.quad('liso', at(i, r0, fondo), at(i, r1, fondo), at(i + 1, r1, fondo), at(i + 1, r0, fondo), p).quad('liso', at(i, r1, fondo), at(i, r1, 0), at(i + 1, r1, 0), at(i + 1, r1, fondo), p).quad('liso', at(i, r0, 0), at(i, r0, fondo), at(i + 1, r0, fondo), at(i + 1, r0, 0), p)
}

/** Pediment with raised rim and sunken field. */
export function tejadillo(k: Kit, x: number, y: number, z: number, w: number, h: number, fondo: number, p: Pintura, campo = p): void {
  const r = w / 2
  k.quad('liso', [x - r, y, z + fondo * 0.45], [x + r, y, z + fondo * 0.45], [x, y + h, z + fondo * 0.45], [x, y + h, z + fondo * 0.45], campo)
  for (const s of [-1, 1]) k.barra('liso', V(x + s * r, y + h * 0.05, z + fondo / 2), V(x, y + h * 1.03, z + fondo / 2), Math.min(0.5, h * 0.22), p, fondo)
}

export function pilastra(k: Kit, x: number, y: number, z: number, w: number, h: number, p: Pintura, sale = 0.24): void {
  k.caja('liso', x, y + h / 2, z + sale / 2, w, h, sale, p, 'XxZ').caja('liso', x, y + 0.25, z + sale / 2 + 0.05, w + 0.16, 0.5, sale + 0.1, p, 'XxZY')
  k.caja('liso', x, y + h - 0.12, z + sale / 2 + 0.08, w + 0.24, 0.24, sale + 0.16, p, 'XxZYy').caja('liso', x, y + h - 0.6, z + sale / 2 + 0.04, w + 0.1, 0.6, sale + 0.08, p, 'XxZy')
}

/** Row of small blocks under a cornice. */
export function dentillos(k: Kit, x0: number, x1: number, y: number, z: number, p: Pintura, paso = 0.62, lado = 0.3): void {
  const n = Math.max(1, Math.round((x1 - x0) / paso))
  for (let i = 0; i < n; i++) k.caja('liso', x0 + ((x1 - x0) * (i + 0.5)) / n, y, z + lado * 0.6, lado, lado, lado * 1.2, p, 'XxZy')
}
/** Shadow lines of the ashlar courses. */
export function hiladas(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, p: Pintura, paso = 0.62): void {
  for (let y = y0; y < y1; y += paso) k.quad('liso', [x0, y, z + 0.012], [x1, y, z + 0.012], [x1, y + 0.045, z + 0.012], [x0, y + 0.045, z + 0.012], p)
}

const ESFERA = new THREE.SphereGeometry(1, 8, 6)
export const bulto = (k: Kit, x: number, y: number, z: number, rx: number, ry: number, rz: number, p: Pintura, giro = 0): void => { k.con(new THREE.Matrix4().makeRotationZ(giro).scale(new THREE.Vector3(rx, ry, rz)).setPosition(x, y, z), () => k.geo('liso', ESFERA, p)) }
/** Carved panel crowded with small figures. */
export function relieve(k: Kit, x: number, y: number, z: number, w: number, h: number, p: Pintura, fondo: Pintura, rng: Rng): void {
  k.caja('liso', x, y, z + 0.03, w, h, 0.06, fondo, 'Z')
  for (const s of [-1, 1]) k.caja('liso', x, y + (s * h) / 2, z + 0.1, w + 0.2, 0.16, 0.2, p).caja('liso', x + (s * w) / 2, y, z + 0.1, 0.16, h, 0.2, p, 'XxZ')
  const n = Math.max(3, Math.round(w / 0.62))
  for (let i = 0; i < n; i++) {
    const q = x - w / 2 + (w * (i + 0.5)) / n
    const [cae, a] = [(rng() - 0.5) * 0.9, h * (0.2 + rng() * 0.05)]
    bulto(k, q, y - h * 0.04, z + 0.1, 0.17, a, 0.14, p, cae)
    bulto(k, q - Math.sin(cae) * a * 1.25, y - h * 0.04 + Math.cos(cae) * a * 1.25, z + 0.12, 0.12, 0.13, 0.12, p)
    for (const s of [-1, 1]) k.barra('liso', V(q + s * 0.05, y - h * 0.14, z + 0.12), V(q + s * (0.1 + rng() * 0.2), y - h * 0.42, z + 0.1), 0.1, p)
    k.barra('liso', V(q, y + h * 0.08, z + 0.14), V(q + (rng() - 0.5) * 0.7, y + h * (rng() * 0.36 - 0.02), z + 0.12), 0.08, p)
  }
}
export function urna(k: Kit, x: number, y: number, z: number, h: number, p: Pintura, seg = 10): void {
  k.caja('liso', x, y + h * 0.16, z, h * 0.5, h * 0.32, h * 0.5, p, 'XxZzY')
  k.torno('liso', [[0.09, 0.32], [0.07, 0.42], [0.24, 0.55], [0.29, 0.7], [0.2, 0.8], [0.25, 0.84], [0.12, 0.92], [0.001, 1]].map(([r, q]): P2 => [r * h, q * h]), x, y, z, p, seg)
}

const GLOBO = pintura('#fff4de', 0.4, 0, '#ffd49a', 7)
/** Cast iron post with arms and globes, as on the steps of the old palaces. */
export function candelabro(k: Kit, x: number, y: number, z: number, h: number, brazos = 3, p = HIERRO_VERDE): void {
  k.torno('liso', [[0.28, 0], [0.26, 0.18], [0.14, 0.32], [0.17, 0.6], [0.08, 0.85], [0.06, h * 0.72], [0.12, h * 0.75], [0.05, h * 0.8], [0.04, h - 0.3]], x, y, z, p, 9)
  const globo = (a: number, b: number, c: number) => k.torno('liso', [[0.09, 0], [0.2, 0.12], [0.21, 0.26], [0.12, 0.42], [0.001, 0.47]], a, b, c, GLOBO, 9, true)
  globo(x, y + h - 0.3, z)
  for (let i = 0; i < brazos; i++) {
    const a = (i / brazos) * Math.PI * 2 + Math.PI / 2
    const [s, c] = [Math.cos(a) * 0.62, Math.sin(a) * 0.62]
    k.barra('liso', V(x, y + h * 0.74, z), V(x + s, y + h * 0.7, z + c), 0.05, p).barra('liso', V(x + s, y + h * 0.7, z + c), V(x + s, y + h * 0.78, z + c), 0.05, p)
    globo(x + s, y + h * 0.78, z + c)
  }
}

/** Standing figure in stone or bronze, robed, with one raised arm. */
export function estatua(k: Kit, x: number, y: number, z: number, h: number, p: Pintura, brazo = 1): void {
  const u = h / 1.8
  k.torno('liso', [[0.26, 0], [0.24, 0.3], [0.2, 0.8], [0.17, 1], [0.23, 1.3], [0.19, 1.44], [0.07, 1.5], [0.07, 1.56]].map(([r, q]): P2 => [r * u, q * u]), x, y, z, p, 9, true)
  bulto(k, x, y + 1.66 * u, z, 0.12 * u, 0.15 * u, 0.13 * u, p)
  k.tubo('liso', V(x + brazo * 0.2 * u, y + 1.36 * u, z), V(x + brazo * 0.42 * u, y + 1.7 * u, z + 0.12 * u), 0.06 * u, p, 6).tubo('liso', V(x - brazo * 0.2 * u, y + 1.36 * u, z), V(x - brazo * 0.3 * u, y + 0.95 * u, z + 0.14 * u), 0.06 * u, p, 6)
}
