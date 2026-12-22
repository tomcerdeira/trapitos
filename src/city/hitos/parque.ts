import type { Species } from '../streets/zone'
import type { Rng } from '../../rules'
import { type Kit, type P2, V, pintura } from './kit'
import { GRANITO, HIERRO_VERDE, MADERA } from './paleta'

const FAROL = pintura('#fff4de', 0.4, 0, '#ffd49a', 7)
const dentro = (x: number, z: number, p: readonly P2[]): boolean => {
  let hit = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit
  return hit
}

/** Farol de plaza porteño: columna de hierro y globo. */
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
/** Árboles sueltos dentro del polígono, lejos de los claros `[x, z, radio]`. */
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
/** Copas bajas y baratas para la versión lejana. */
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

/** Curva cerrada irregular para lagos y senderos. */
export const mancha = (cx: number, cz: number, rx: number, rz: number, giro: number, n = 40, ruido = 0.12): P2[] => Array.from({ length: n }, (_, i): P2 => {
  const t = -(i / n) * Math.PI * 2
  const r = 1 + ruido * Math.sin(t * 2 + 1) + ruido * 0.7 * Math.cos(t * 3)
  const [a, b] = [Math.cos(t) * rx * r, Math.sin(t) * rz * r]
  return [cx + a * Math.cos(giro) - b * Math.sin(giro), cz + a * Math.sin(giro) + b * Math.cos(giro)]
})
/** Sendero de ancho fijo entre puntos. */
export function sendero(k: Kit, pts: readonly P2[], ancho: number, y = 0.19): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, nz] = [(-(b[1] - a[1]) / l) * ancho * 0.5, ((b[0] - a[0]) / l) * ancho * 0.5]
    k.quad('tiles', [a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz], GRANITO)
  }
}
