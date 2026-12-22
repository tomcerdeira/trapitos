import { type Kit, type P2, type Pintura, pintura } from './kit'
import { PASTO } from './paleta'

/** Curva alrededor del campo: posición y normal hacia afuera. */
export interface Paso { x: number; z: number; nx: number; nz: number }
export interface Bandeja { d0: number; y0: number; d1: number; y1: number; filas: number }

const RAYA = pintura('#f4f4ee', 0.9)
const CESPED_A = pintura('#5f8a3a', 1)
const CESPED_B = pintura('#4e7a30', 1)
const RED = pintura('#ffffff', 0.8)
export const FOCOS = pintura('#f7f7f2', 0.35, 0, '#f2f6ff', 14)

export function ovalo(hx: number, hz: number, exp: number, n: number): Paso[] {
  const p = (t: number): P2 => [Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** exp * hx, Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** exp * hz]
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2 + 0.0007
    const [[x, z], a, b] = [p(t), p(t - 0.02), p(t + 0.02)]
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(dx, dz) || 1
    return { x, z, nx: -dz / l, nz: dx / l }
  })
}

/** Herradura de tres lados con esquinas redondas: el lado recto queda en -z. */
export function herradura(hx: number, hz: number, r: number, tramo = 4): Paso[] {
  const out: Paso[] = []
  const recta = (a: P2, b: P2, nx: number, nz: number) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / tramo)); for (let i = 0; i <= n; i++) out.push({ x: a[0] + ((b[0] - a[0]) * i) / n, z: a[1] + ((b[1] - a[1]) * i) / n, nx, nz }) }
  const curva = (cx: number, cz: number, a0: number, a1: number) => { for (let i = 1; i < 8; i++) { const t = a0 + ((a1 - a0) * i) / 8; out.push({ x: cx + Math.sin(t) * r, z: cz + Math.cos(t) * r, nx: Math.sin(t), nz: Math.cos(t) }) } }
  recta([-hx, -hz], [-hx, hz - r], -1, 0)
  curva(-hx + r, hz - r, -Math.PI / 2, 0)
  recta([-hx + r, hz], [hx - r, hz], 0, 1)
  curva(hx - r, hz - r, 0, Math.PI / 2)
  recta([hx, hz - r], [hx, -hz], 1, 0)
  return out
}

const at = (p: Paso, d: number, y: number): [number, number, number] => [p.x + p.nx * d, y, p.z + p.nz * d]

/** Cinta entre dos líneas paralelas a la curva. `afuera` elige la cara visible. */
export function cinta(k: Kit, c: readonly Paso[], a: P2, b: P2, p: Pintura | ((i: number) => Pintura), afuera = true, key: 'liso' | 'concrete' | 'panel' = 'liso'): void {
  for (let i = 0; i < c.length - 1; i++) {
    const w = typeof p === 'function' ? p(i) : p
    const [q, r] = [c[i], c[i + 1]]
    if (afuera) k.quad(key, at(q, a[0], a[1]), at(r, a[0], a[1]), at(r, b[0], b[1]), at(q, b[0], b[1]), w)
    else k.quad(key, at(r, a[0], a[1]), at(q, a[0], a[1]), at(q, b[0], b[1]), at(r, b[0], b[1]), w)
  }
}

/** Escalones de una tribuna: cada fila con su asiento y su contrahuella. */
export function* grada(k: Kit, c: readonly Paso[], b: Bandeja, asiento: (fila: number, tramo: number) => Pintura, cemento: Pintura): Generator<void> {
  const [dd, dy] = [(b.d1 - b.d0) / b.filas, (b.y1 - b.y0) / b.filas]
  for (let f = 0; f < b.filas; f++) {
    const [d, y] = [b.d0 + dd * f, b.y0 + dy * f]
    cinta(k, c, [d, y], [d + dd, y], (i) => asiento(f, i), false)
    cinta(k, c, [d + dd, y], [d + dd, y + dy * 0.3], cemento, false)
    cinta(k, c, [d + dd, y + dy * 0.3], [d + dd, y + dy], (i) => asiento(f, i), false)
    yield
  }
}

/** Bajo de la bandeja, frente y techo de circulación. */
export function losa(k: Kit, c: readonly Paso[], b: Bandeja, p: Pintura, frente: Pintura): void {
  cinta(k, c, [b.d0, b.y0 - 1.1], [b.d0, b.y0 + 0.9], frente, false)
  cinta(k, c, [b.d0, b.y0 - 1.1], [b.d1, b.y1 - 1.6], p, true, 'concrete')
  cinta(k, c, [b.d0, b.y0 + 0.9], [b.d0 + 0.18, b.y0 + 0.9], frente, false)
}

export function cancha(k: Kit, y: number, fino: boolean, margenX = 5, margenZ = 4): void {
  const [L, A] = [105, 68]
  const franjas = 18
  for (let i = -1; i <= franjas; i++) {
    const x0 = i < 0 ? -L / 2 - margenX : -L / 2 + (L * i) / franjas
    const x1 = i < 0 ? -L / 2 : i === franjas ? L / 2 + margenX : -L / 2 + (L * (i + 1)) / franjas
    const p = i % 2 ? CESPED_A : CESPED_B
    const z = A / 2 + margenZ
    k.quad(fino ? 'grass' : 'liso', [x0, y, z], [x1, y, z], [x1, y, -z], [x0, y, -z], fino ? { ...PASTO, c: PASTO.c.clone().lerp(p.c, 0.55).multiplyScalar(i % 2 ? 1.15 : 0.92) } : p)
  }
  if (!fino) return
  const w = 0.14
  const linea = (x0: number, x1: number, z0: number, z1: number) => k.tramo('liso', Math.min(x0, x1) - w / 2, Math.max(x0, x1) + w / 2, y + 0.01, y + 0.025, Math.min(z0, z1) - w / 2, Math.max(z0, z1) + w / 2, RAYA, 'Y')
  for (const s of [-1, 1]) {
    linea(-L / 2, L / 2, (s * A) / 2, (s * A) / 2)
    linea((s * L) / 2, (s * L) / 2, -A / 2, A / 2)
    for (const [d, h] of [[16.5, 20.16], [5.5, 9.16]]) { linea(s * (L / 2 - d), s * (L / 2 - d), -h, h); for (const q of [-1, 1]) linea(s * (L / 2 - d), (s * L) / 2, q * h, q * h) }
    arco(k, s * (L / 2 - 11), 0, 9.15, y, (t) => Math.sin(t) * s < -5.5 / 9.15)
    arcoDeGol(k, (s * L) / 2, y, s)
  }
  linea(0, 0, -A / 2, A / 2)
  arco(k, 0, 0, 9.15, y, () => true)
}
function arco(k: Kit, cx: number, cz: number, r: number, y: number, ver: (t: number) => boolean) {
  const n = 64
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]
    if (!ver((a + b) / 2)) continue
    const q = (t: number, e: number): [number, number, number] => [cx + Math.sin(t) * (r + e), y + 0.025, cz + Math.cos(t) * (r + e)]
    k.quad('liso', q(a, 0.07), q(b, 0.07), q(b, -0.07), q(a, -0.07), RAYA)
  }
}
function arcoDeGol(k: Kit, x: number, y: number, s: number) {
  for (const z of [-3.66, 3.66]) k.caja('liso', x, y + 1.22, z, 0.12, 2.44, 0.12, RAYA)
  k.caja('liso', x, y + 2.44, 0, 0.12, 0.12, 7.44, RAYA)
  k.quad('calado', [x + s * 2, y, -3.66], [x + s * 2, y, 3.66], [x + s * 1, y + 2.44, 3.66], [x + s * 1, y + 2.44, -3.66], RED)
}
