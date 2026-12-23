import { type Kit, type P2, type P3, type Pintura, pintura } from './kit'
import type { Clave } from './materiales'
import { PASTO } from './paleta'

/** Curve around the pitch: position and outward normal. */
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

/** Three-sided horseshoe with round corners: the straight side is at -z. */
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

/** Ribbon between two lines parallel to the curve. `afuera` picks the visible face. */
export function cinta(k: Kit, c: readonly Paso[], a: P2, b: P2, p: Pintura | ((i: number) => Pintura), afuera = true, key: Clave = 'liso'): void {
  for (let i = 0; i < c.length - 1; i++) {
    const w = typeof p === 'function' ? p(i) : p
    const [q, r] = [c[i], c[i + 1]]
    if (afuera) k.quad(key, at(q, a[0], a[1]), at(r, a[0], a[1]), at(r, b[0], b[1]), at(q, b[0], b[1]), w)
    else k.quad(key, at(r, a[0], a[1]), at(q, a[0], a[1]), at(q, b[0], b[1]), at(r, b[0], b[1]), w)
  }
}

/** Steps of a stand: each row with its seat and riser. Without `cemento` the riser is one piece. */
export function* grada(k: Kit, c: readonly Paso[], b: Bandeja, asiento: (fila: number, tramo: number) => Pintura, cemento: Pintura | null): Generator<void> {
  const [dd, dy] = [(b.d1 - b.d0) / b.filas, (b.y1 - b.y0) / b.filas]
  for (let f = 0; f < b.filas; f++) {
    const [d, y] = [b.d0 + dd * f, b.y0 + dy * f]
    cinta(k, c, [d, y], [d + dd, y], (i) => asiento(f, i), false)
    if (cemento) cinta(k, c, [d + dd, y], [d + dd, y + dy * 0.3], cemento, false)
    cinta(k, c, [d + dd, cemento ? y + dy * 0.3 : y], [d + dd, y + dy], (i) => asiento(f, i), false)
    yield
  }
}

/** Underside of the tier, front and concourse roof. */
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
export function arcoDeGol(k: Kit, x: number, y: number, s: number) {
  for (const z of [-3.66, 3.66]) k.caja('liso', x, y + 1.22, z, 0.12, 2.44, 0.12, RAYA)
  k.caja('liso', x, y + 2.44, 0, 0.12, 0.12, 7.44, RAYA)
  k.quad('calado', [x + s * 2, y, -3.66], [x + s * 2, y, 3.66], [x + s * 1, y + 2.44, 3.66], [x + s * 1, y + 2.44, -3.66], RED)
}

/** `quad` whose color changes from its lower edge to its upper one. */
export function degrade(k: Kit, key: Clave, a: P3, b: P3, c: P3, d: P3, abajo: Pintura, arriba: Pintura): void {
  const o = k.quad(key, a, b, c, d, abajo).malla(key)
  for (const v of [o.nv - 2, o.nv - 1]) o.c.set([arriba.c.r, arriba.c.g, arriba.c.b].map((x) => Math.min(1, x) * 65535), v * 4)
}

/** Strokes on a 4 x 6 grid, two digits per point; `|` lifts the pen and `*` closes the line. */
const TRAZOS: Record<string, string> = {
  A: '0005163645 40|0343', B: '000636454433424130*|0333', E: '46060040|0333', I: '2026', L: '060040', M: '0006234640', N: '00064046', O: '1030414536160501*',
  P: '00063645443303', R: '00063645443303|2340', T: '0646|2620', U: '060110304146',
  0: '1030414536160501*', 1: '142620|1030', 2: '051636454400 40', 3: '05163645443342413010 01', 4: '30360242', 5: '460603334241301001', 6: '4536160501103041423303', 7: '064620', 8: '130405163645443342413010 0102*|1333', 9: '0110304145361605041343',
}
/** Text facing +z centered on `x`, with the baseline at `y`. */
export function letrero(k: Kit, texto: string, x: number, y: number, z: number, alto: number, p: Pintura, fondo = 0, grueso = 1.1): void {
  const u = alto / 6
  const x0 = x - ((texto.length * 5.6 - 1.6) * u) / 2
  for (const [n, l] of [...texto].entries()) for (const t of (TRAZOS[l] ?? '').replaceAll(' ', '').split('|')) {
    const pts = (t.match(/\d\d/g) ?? []).map((q): P2 => [x0 + (n * 5.6 + Number(q[0])) * u, y + Number(q[1]) * u])
    trazo(k, t.endsWith('*') ? [...pts, pts[0]] : pts, t.endsWith('*'), z, (grueso * u) / 2, fondo, p)
  }
}
function trazo(k: Kit, pts: readonly P2[], cerrado: boolean, z: number, r: number, fondo: number, p: Pintura) {
  const dir = pts.slice(1).map((b, i): P2 => { const [dx, dy] = [b[0] - pts[i][0], b[1] - pts[i][1]]; const l = Math.hypot(dx, dy); return [dx / l, dy / l] })
  const lado = pts.map((_, i): P2 => {
    const [a, b] = [dir[i - 1] ?? (cerrado ? dir[dir.length - 1] : dir[0]), dir[i] ?? (cerrado ? dir[0] : dir[dir.length - 1])]
    const l = Math.max(0.4, 1 + a[0] * b[0] + a[1] * b[1])
    return [(-(a[1] + b[1]) / l) * r, ((a[0] + b[0]) / l) * r]
  })
  const en = (i: number, s: number, e: number): P3 => [pts[i][0] + lado[i][0] * s, pts[i][1] + lado[i][1] * s, z - e]
  for (let i = 0; i < dir.length; i++) {
    k.quad('liso', en(i, -1, 0), en(i + 1, -1, 0), en(i + 1, 1, 0), en(i, 1, 0), p)
    if (!fondo) continue
    k.quad('liso', en(i, -1, 0), en(i, -1, fondo), en(i + 1, -1, fondo), en(i + 1, -1, 0), p).quad('liso', en(i, 1, fondo), en(i, 1, 0), en(i + 1, 1, 0), en(i + 1, 1, fondo), p)
    if (!cerrado && !i) k.quad('liso', en(0, -1, 0), en(0, 1, 0), en(0, 1, fondo), en(0, -1, fondo), p)
    if (!cerrado && i === dir.length - 1) k.quad('liso', en(i + 1, 1, 0), en(i + 1, -1, 0), en(i + 1, -1, fondo), en(i + 1, 1, fondo), p)
  }
}
