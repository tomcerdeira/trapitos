import type * as THREE from 'three'
import { type Kit, type P3, type Pintura, V, pintura } from './kit'
import { ACERO, MADERA } from './paleta'

const BLANCO = pintura('#eceae2', 0.45)
const BORDO = pintura('#6d2119', 0.7)
const NEGRO = pintura('#1b1d1f', 0.6)
const VIDRIO = pintura('#141b20', 0.08, 0.2, '#ffd6a0', 0.6)
const VELA = pintura('#f6f3ea', 0.9)
const LONA = pintura('#e8e2d0', 0.95)
const FUNDAS = ['#22478c', '#1f3d6b', '#2f6e63', '#8d2c2a', '#2b5fa8'].map((c) => pintura(c, 0.9))

const [u, v, q] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
/** Band between two edges, smooth along them. Seen from the front, `a` runs to the right with `b` above. */
export function tira(k: Kit, a: readonly THREE.Vector3[], b: readonly THREE.Vector3[], p: Pintura): void {
  const o = k.malla('liso')
  a.forEach((c, i) => {
    const [i0, i1] = [Math.max(0, i - 1), Math.min(a.length - 1, i + 1)]
    q.crossVectors(u.subVectors(a[i1], a[i0]).add(v.subVectors(b[i1], b[i0])), v.subVectors(b[i], c)).normalize()
    if (!q.lengthSq()) q.crossVectors(u, v.subVectors(b[i ? i - 1 : 1], a[i ? i - 1 : 1])).normalize()
    const n = k.vert(o, c.x, c.y, c.z, q.x, q.y, q.z, 0, 0, p)
    k.vert(o, b[i].x, b[i].y, b[i].z, q.x, q.y, q.z, 0, 0, p)
    if (i) { o.tri(n - 2, n, n + 1); o.tri(n - 2, n + 1, n - 1) }
  })
}

/** Frame-built hull, bow toward +z. `y` is the waterline. */
export function casco(k: Kit, L: number, B: number, alto: number, calado: number, p: Pintura, fondo: Pintura = BORDO, n = 16): void {
  const manga = (t: number) => (B / 2) * Math.min(1, (1 - t) ** 0.62 * 1.9) * Math.min(1, 0.72 + t * 1.5)
  const borda = (t: number) => alto * (0.86 + 0.5 * Math.max(0, t - 0.55) ** 2 * 2.6 + 0.12 * (1 - t) ** 3)
  const at = (t: number, s: number, q: number): P3 => {
    const z = -L / 2 + L * t + (q > 0.99 ? L * 0.02 * t : 0)
    return [s * manga(t) * (q < 0.01 ? 0.45 : q < 0.5 ? 0.92 : 1), q < 0.01 ? -calado : q < 0.5 ? 0.05 : borda(t), z]
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n]
    for (const s of [-1, 1]) for (const [q0, q1, w] of [[0, 0.4, fondo], [0.4, 1, p]] as const) {
      const c: [P3, P3, P3, P3] = [at(a, s, q0), at(b, s, q0), at(b, s, q1), at(a, s, q1)]
      if (s > 0) k.quad('liso', c[1], c[0], c[3], c[2], w)
      else k.quad('liso', c[0], c[1], c[2], c[3], w)
    }
    const y = (t: number) => borda(t) - alto * 0.12
    k.quad('liso', [-manga(b), y(b), -L / 2 + L * b], [manga(b), y(b), -L / 2 + L * b], [manga(a), y(a), -L / 2 + L * a], [-manga(a), y(a), -L / 2 + L * a], MADERA)
  }
  const m = manga(0)
  k.quad('liso', [-m, 0, -L / 2], [m, 0, -L / 2], [m, borda(0), -L / 2], [-m, borda(0), -L / 2], p)
}

const PALO = pintura('#c4903f', 0.55)
const TENSO = pintura('#d8d5ca', 0.5)
const CHIMENEA = pintura('#d3942f', 0.55)
const CUBIERTA = pintura('#94795a', 0.85)
const TOLDO = pintura('#ece7da', 0.95, 0, '#ffc27a', 0.35)
const TALLA = pintura('#1f5b3f', 0.5)
const ORO = pintura('#d6a33c', 0.4, 0.4)
const CELESTE = pintura('#78b2dd', 0.85)
const LINEA = pintura('#26292b', 0.9)
const BOMBITA = pintura('#fff3d6', 0.4, 0, '#ffc477', 12)

const regala = (t: number) => 6.2 + 2.1 * Math.max(0, t * 2 - 1) ** 2 + 0.5 * (1 - t) ** 3
/** Hull of the Sarmiento: clipper bow, overhanging counter stern. `t` runs from stern to bow, `y` from the waterline. */
function costado(t: number, y: number, s: number): THREE.Vector3 {
  const q = Math.max(0, Math.min(1, y / 7)) ** 0.8
  const flota = Math.max(0, 1 - Math.max(0, (t - 0.5) / 0.5) ** 2) ** 0.95 * Math.max(0, 1 - (1 - Math.min(1, t / 0.3)) ** 2.4) ** 0.8
  const borda = Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.6) ** 0.85 * (0.4 + 0.6 * Math.min(1, t / 0.2) ** 0.55)
  return V(s * 6.65 * (flota + (borda - flota) * q), y, -38.5 - 3.4 * q + t * (76 + 3.4 * q + 5.2 * Math.max(0, y / 8) ** 1.6))
}
const enBorda = (z: number, s: number) => { const t = Math.max(0, (z + 41.9) / 82.7); return costado(t, regala(t) + 0.1, s) }
function tablazon(k: Kit, fino: boolean) {
  const n = fino ? 44 : 12
  const filas = (fino ? [-1.4, 0, 1.75, 3, 4.4, 5.6] : [-1, 1.75, 4.2]).map((y) => () => y).concat([regala] as never[]) as ((t: number) => number)[]
  const linea = (f: (t: number) => number, s: number) => Array.from({ length: n + 1 }, (_, i) => costado(i / n, f(i / n), s))
  for (const s of [-1, 1]) for (let j = 0; j < filas.length - 1; j++) {
    const [a, b] = [linea(filas[j], s), linea(filas[j + 1], s)]
    const p = j < (fino ? 2 : 1) ? NEGRO : BLANCO
    if (s > 0) tira(k, a.reverse(), b.reverse(), p); else tira(k, a, b, p)
  }
  const [c, d] = [1, -1].map((s) => linea((t) => regala(t) - 0.95, s))
  tira(k, d, c, CUBIERTA)
  const [e, f] = [1, -1].map((s) => filas.map((g) => costado(0, g(0), s)))
  tira(k, f, e, BLANCO)
  if (!fino) return
  for (const s of [-1, 1]) for (const [y, p, w] of [[() => 1.75, BLANCO, 0.07], [() => 4.5, BLANCO, 0.16], [regala, BLANCO, 0.2]] as const) {
    const l = linea(y, s)
    for (let i = 0; i < n; i++) k.barra('liso', l[i], l[i + 1], w, p)
  }
}
/** Flat disc resting on the side of the hull. */
function enCostado(k: Kit, t: number, y: number, s: number, rx: number, ry: number, p: Pintura, sale = 0.03) {
  const c = costado(t, y, s)
  const lado = costado(t + 0.01, y, s).sub(costado(t - 0.01, y, s)).normalize().multiplyScalar(-s)
  const alza = costado(t, y + 0.2, s).sub(costado(t, y - 0.2, s)).normalize()
  const n = V(0, 0, 0).crossVectors(lado, alza).normalize()
  const o = k.malla('liso')
  c.addScaledVector(n, sale)
  const base = k.vert(o, c.x, c.y, c.z, n.x, n.y, n.z, 0, 0, p)
  for (let i = 0; i <= 12; i++) {
    const [u, v] = [Math.cos((i * Math.PI) / 6) * rx, Math.sin((i * Math.PI) / 6) * ry]
    k.vert(o, c.x + lado.x * u + alza.x * v, c.y + alza.y * v, c.z + lado.z * u + alza.z * v, n.x, n.y, n.z, 0, 0, p)
    if (i) o.tri(base, base + i, base + i + 1)
  }
}

interface Arbolado { z: number; alto: number; e: number }
const PALOS: readonly Arbolado[] = [{ z: 20, alto: 48, e: 1 }, { z: -6, alto: 49, e: 1 }, { z: -26, alto: 40, e: 0.78 }]
const tope = ({ z, alto }: Arbolado) => V(0, alto, z - alto * 0.02)
/** Mast in three lengths with its fighting top, crosstrees, four yards and shrouds. */
function palo(k: Kit, a: Arbolado, fino: boolean) {
  const { z, alto, e } = a
  const h = (f: number) => alto * f
  const en = (y: number, dz = 0) => V(0, y, z - y * 0.02 + dz)
  const seg = fino ? 9 : 5
  k.tubo('liso', en(4.5), en(h(0.42)), 0.42 * e, PALO, seg, 0.34 * e).tubo('liso', en(h(0.33), 0.55), en(h(0.7), 0.5), 0.27 * e, PALO, seg, 0.2 * e).tubo('liso', en(h(0.64), 0.2), en(alto), 0.17 * e, PALO, seg, 0.06)
  const vergas = [[0.32, 13], [0.51, 10], [0.7, 7.2], [0.86, 4.8]].map(([f, w]) => [h(f), w * e] as const)
  k.en(0, 0, z, fino ? 0.24 : 0.2, () => {
    for (const [y, w] of vergas) for (const s of [-1, 1]) k.tubo('liso', V(0, y, 0.75 - y * 0.02), V(s * w, y, 0.75 - y * 0.02), 0.2 * e, PALO, fino ? 7 : 4, 0.09)
  })
  k.torno('liso', [[0.5, 0], [1.6 * e, 0.35], [1.6 * e, 0.5], [0.3, 0.52]], 0, h(0.35), z - h(0.35) * 0.02 + 0.2, NEGRO, fino ? 14 : 6)
  if (!fino) return
  k.caja('liso', 0, h(0.66), z - h(0.66) * 0.02 + 0.3, 2.4 * e, 0.1, 0.9, NEGRO)
  k.tubo('liso', V(0, 9.5, z - 0.9), V(0, h(0.3) + 2, z - 10 * e), 0.17, PALO, 6, 0.09).tubo('liso', V(0, 9, z - 0.8), V(0, 9.6, z - 9 * e), 0.15, PALO, 6, 0.1)
  const cabo = (p: THREE.Vector3, q: THREE.Vector3, w = 0.035) => k.barra('liso', p, q, w, LINEA)
  for (const s of [-1, 1]) {
    const pie = (i: number) => enBorda(z - 4.4 + i * 0.95, s)
    const punta = V(s * 0.75, h(0.355), z - h(0.355) * 0.02)
    for (let i = 0; i < 6; i++) cabo(pie(i), punta, 0.045)
    for (let i = 1; i < 11; i++) cabo(pie(0).lerp(punta, i / 11.5), pie(5).lerp(punta, i / 11.5), 0.025)
    const alta = V(s * 0.35, h(0.66), z - h(0.66) * 0.02 + 0.2)
    const cofa = (i: number) => V(s * 1.5 * e, h(0.362), z - h(0.36) * 0.02 - 0.5 + i * 0.55)
    for (let i = 0; i < 3; i++) cabo(cofa(i), alta)
    for (let i = 1; i < 7; i++) cabo(cofa(0).lerp(alta, i / 7.5), cofa(2).lerp(alta, i / 7.5), 0.022)
    cabo(V(s * 1.1 * e, h(0.665), z - 0.5), en(h(0.93)))
    cabo(enBorda(z - 6, s), en(h(0.68))); cabo(enBorda(z - 7, s), en(h(0.93)))
    for (const [y, w] of vergas) cabo(V(s * w * 0.97, y + 0.1, z + 0.75 - y * 0.02 - s * w * 0.24), en(y + 3.4 * e), 0.025)
  }
}
const PUNTA = V(0, 18.2, 61)
function baupres(k: Kit, fino: boolean) {
  k.tubo('liso', V(0, 6.9, 36), V(0, 12.1, 47.8), 0.5, PALO, fino ? 12 : 6, 0.4, true).tubo('liso', V(0, 11.3, 45.2), PUNTA, 0.3, TENSO, fino ? 10 : 5, 0.13)
  if (!fino) return
  const cabo = (a: THREE.Vector3, b: THREE.Vector3, w = 0.035) => k.barra('liso', a, b, w, LINEA)
  k.barra('liso', V(0, 11.9, 47.4), V(0, 7.6, 48.6), 0.14, PALO).barra('liso', V(-3.6, 11.5, 47), V(3.6, 11.5, 47), 0.14, PALO)
  for (const t of [0.35, 0.7, 1]) cabo(V(0, 7.7, 48.5), V(0, 11.8, 46.8).lerp(PUNTA, t))
  cabo(V(0, 7.7, 48.5), V(0, 3, 39.6))
  for (const s of [-1, 1]) {
    const [a, b] = [V(s * 3.5, 11.5, 47), V(s * 0.1, 17.9, 60.6)]
    cabo(a, b); cabo(a, costado(0.93, 7, s))
    for (let i = 1; i < 12; i++) { const t = i / 13; const q = V(0, 12, 47.6).lerp(PUNTA, t); cabo(a.clone().lerp(b, t), V(0, q.y - 0.9 * (1 - t), q.z), 0.022) }
    for (let i = 1; i < 4; i++) cabo(V(s * 3.5, 11.5, 47).lerp(V(0, 11.2, 47), i / 4), b, 0.022)
  }
}
function toldo(k: Kit, z0: number, z1: number, y: number) {
  const n = 4
  const puntos = (x: number, dy: number) => Array.from({ length: n * 6 + 1 }, (_, i) => { const u = i / 6; return V(x, y + dy - 0.16 * Math.abs(Math.sin(u * Math.PI)), z0 + ((z1 - z0) * i) / (n * 6)) })
  const [a, b, c] = [puntos(-5.4, 0), puntos(0, 1.5), puntos(5.4, 0)]
  tira(k, a, b, TOLDO); tira(k, b, c, TOLDO); tira(k, b, a, TOLDO); tira(k, c, b, TOLDO)
  for (const x of [-5.4, 5.4]) for (let i = 0; i <= n * 2; i++) k.barra('liso', V(x, 5.4, z0 + ((z1 - z0) * i) / (n * 2)), V(x, y - 0.1, z0 + ((z1 - z0) * i) / (n * 2)), 0.05, BLANCO)
}
function lancha(k: Kit, x: number, z: number, s: number) {
  k.en(x, 8.1, z, 0, () => { casco(k, 7.4, 2, 0.95, 0.55, BLANCO, BLANCO, 7); k.caja('liso', 0, 0.82, 0, 1.5, 0.06, 5.4, TOLDO, 'Y') })
  for (const d of [-2.5, 2.5]) {
    const arco = (t: number) => V(x - s * 1.5 + s * Math.sin(t) * 1.7, 9.3 + (1 - Math.cos(t)) * 0.9 + t * 0.35, z + d)
    k.tubo('liso', V(x - s * 1.5, 5.4, z + d), arco(0), 0.09, BLANCO, 6)
    for (let i = 0; i < 5; i++) k.tubo('liso', arco((i * Math.PI) / 7), arco(((i + 1) * Math.PI) / 7), 0.08, BLANCO, 6)
    k.barra('liso', arco((5 * Math.PI) / 7), V(x, 9, z + d), 0.04, LINEA)
  }
}
const ventilador = (k: Kit, x: number, z: number, h: number) => k.tubo('liso', V(x, 5.2, z), V(x, 5.2 + h, z), 0.24, BLANCO, 8).con(k.giro(x, 5.3 + h, z + 0.12, 0, 1.1), () => { k.torno('liso', [[0.24, -0.35], [0.3, 0], [0.48, 0.42]], 0, 0, 0, BLANCO, 10, true).torno('liso', [[0.01, 0.3], [0.45, 0.4]], 0, 0, 0, PORTA, 10) })
const PORTA = pintura('#7c2f22', 0.7)

/** Training frigate of 1897, moored at the west quay of Dique 3 with her bow to the bridge. 85 m with three masts and two funnels. */
export function* fragata(k: Kit, fino: boolean): Generator<void> {
  const desde = k.marca()
  tablazon(k, fino)
  for (const [z, h] of [[6.4, 14.6], [2.2, 14.2]]) k.tubo('liso', V(0, 5, z), V(0, h, z - 0.2), 1.12, CHIMENEA, fino ? 20 : 8, 1.08).tubo('liso', V(0, h, z - 0.2), V(0, h - 0.6, z - 0.2), 1.14, NEGRO, fino ? 20 : 8, 1.14).tubo('liso', V(0, h - 0.5, z - 0.2), V(0, h - 0.48, z - 0.2), 1.08, NEGRO, fino ? 20 : 8, 1.08, true)
  k.caja('liso', 0, 6.6, 12, 6.4, 3, 6, BLANCO).caja('liso', 0, 8.18, 12, 11, 0.16, 5, MADERA).caja('liso', 0, 9.3, 12.6, 3.4, 2.2, 3, MADERA).caja('liso', 0, 6.3, -15, 5, 2, 9, BLANCO)
  yield
  for (const p of PALOS) { palo(k, p, fino); yield }
  baupres(k, fino)
  if (!fino) {
    for (const [z0, z1] of [[-37, -13], [-1, 0]]) if (z1 - z0 > 5) k.caja('liso', 0, 8.6, (z0 + z1) / 2, 10.6, 0.8, z1 - z0, TOLDO)
    k.bano(desde, '#ffe3b8', luzBarco)
    return
  }
  toldo(k, -37.5, -11, 8.5); toldo(k, 23.5, 30, 9)
  yield
  for (const s of [-1, 1]) {
    for (let i = 0; i < 30; i++) enCostado(k, 0.09 + i * 0.0275, 3.05, s, 0.2, 0.2, i % 4 ? NEGRO : VIDRIO)
    for (let i = 0; i < 12; i++) enCostado(k, 0.05 + i * 0.022, 5.15, s, 0.24, 0.24, i % 3 ? VIDRIO : NEGRO)
    for (let i = 0; i < 9; i++) enCostado(k, 0.56 + i * 0.038, 5.2 + i * 0.05, s, 0.2, 0.2, NEGRO)
    for (const t of [0.905, 0.93]) { enCostado(k, t, 5.6, s, 0.62, 0.5, ACERO); enCostado(k, t, 5.6, s, 0.5, 0.38, NEGRO, 0.06) }
    for (let i = 0; i < 9; i++) { enCostado(k, 0.905 + i * 0.0105, 7.05 + i * 0.05, s, 0.62, 0.42, TALLA, 0.05); enCostado(k, 0.905 + i * 0.0105, 7.05 + i * 0.05, s, 0.24, 0.24, ORO, 0.09) }
    for (const z of [-7.5, 1, 9]) lancha(k, s * 6.1, z, s)
    for (const [x, z, h] of [[2.6, 15.8, 3.6], [2.4, 4.4, 4.4], [2.6, -1.6, 4], [2.5, -10, 3.2]]) ventilador(k, s * x, z, h)
    for (let i = 0; i < 26; i++) { const [a, b] = [0, 1].map((e) => { const t = 0.02 + (i + e) * 0.0115; return costado(t, regala(t), s) }); for (const y of [0.45, 0.9]) k.barra('liso', V(a.x, a.y + y, a.z), V(b.x, b.y + y, b.z), 0.03, BLANCO); k.barra('liso', a, V(a.x, a.y + 0.9, a.z), 0.04, BLANCO) }
  }
  yield
  k.en(0, 0, 0, 0, () => {
    const proa = costado(1, 7.4, 1)
    k.tubo('liso', V(0, 6.6, proa.z - 0.2), V(0, 8.6, proa.z + 0.9), 0.3, TALLA, 7, 0.22).torno('liso', [[0.01, 0], [0.24, 0.2], [0.2, 0.45], [0.01, 0.6]], 0, 8.5, proa.z + 0.95, ORO, 7, true)
  })
  pasarela(k)
  const cabo = (a: THREE.Vector3, b: THREE.Vector3, w = 0.04) => k.barra('liso', a, b, w, LINEA)
  const [t, m, r] = PALOS
  const alt = (p: Arbolado, f: number) => V(0, p.alto * f, p.z - p.alto * f * 0.02)
  for (const [f, q] of [[0.36, 0.02], [0.66, 0.3], [0.72, 0.62], [0.93, 0.98]]) cabo(alt(t, f), V(0, 11.8, 46.8).lerp(PUNTA, q), 0.05)
  for (const [p, q] of [[m, t], [r, m]]) { cabo(alt(p, 0.36), V(0, 6, q.z - 1)); cabo(alt(p, 0.66), alt(q, 0.35)); cabo(alt(p, 0.93), alt(q, 0.68)) }
  for (const [x, y, z, a, c] of [[5, 6.6, 34, 10.2, 30], [6, 6.2, 26, 10.2, 12], [5.6, 6, -30, 10.2, -20], [4.2, 6, -39, 10.2, -46]]) for (let i = 0; i < 6; i++) { const e = (u: number) => V(x + (a - x) * u, y + (2.2 - y) * u - Math.sin(u * Math.PI) * 0.9, z + (c - z) * u); cabo(e(i / 6), e((i + 1) / 6), 0.07) }
  yield
  k.bano(desde, '#ffe3b8', luzBarco)
  guirnalda(k, [PUNTA, ...PALOS.map(tope), V(0, 8, -42)])
  bandera(k)
}
const luzBarco = (_x: number, y: number) => (y < 6 ? 0.34 : 0.3 * Math.max(0.3, 1 - y / 60))
/** Strings of bulbs from the jib-boom to the stern over the mastheads, as she is lit at night. */
function guirnalda(k: Kit, pts: readonly THREE.Vector3[]) {
  for (let j = 0; j < pts.length - 1; j++) {
    const [a, b] = [pts[j], pts[j + 1]]
    const n = Math.round(a.distanceTo(b) / 1.15)
    const at = (i: number) => { const q = a.clone().lerp(b, i / n); q.y -= Math.sin((i / n) * Math.PI) * (j === 1 || j === 2 ? 2.4 : 1.2); return q }
    for (let i = 0; i < n; i++) { const [p, q] = [at(i), at(i + 1)]; k.barra('liso', p, q, 0.022, LINEA).caja('liso', p.x, p.y - 0.1, p.z, 0.13, 0.17, 0.13, BOMBITA) }
  }
}
function bandera(k: Kit) {
  k.tubo('liso', V(0, 6, -41), V(0, 11.6, -43), 0.06, BLANCO, 6)
  const at = (u: number, v: number): P3 => [Math.sin(u * 5) * 0.16 * u, 11.3 - v * 1.5 - u * 0.3, -42.95 - u * 2.4 + v * 0.5]
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const q: [P3, P3, P3, P3] = [at(i / 6, (j + 1) / 3), at((i + 1) / 6, (j + 1) / 3), at((i + 1) / 6, j / 3), at(i / 6, j / 3)]; const p = j === 1 ? BLANCO : CELESTE; k.quad('liso', ...q, p).quad('liso', q[1], q[0], q[3], q[2], p) }
}
/** Gangway down to the quay on the starboard side. */
function pasarela(k: Kit) {
  const [a, b] = [V(7.6, 5.5, 4), V(9.5, 2.15, -7)]
  k.barra('liso', a, b, 1.3, MADERA, 0.12).caja('liso', 7, 5.45, 4.4, 1.6, 0.12, 1.6, MADERA)
  for (const s of [-0.66, 0.66]) {
    const p = (t: number, y: number) => { const q = a.clone().lerp(b, t); return V(q.x + s, q.y + y, q.z) }
    const lona: [P3, P3, P3, P3] = [p(0, 0.05), p(1, 0.05), p(1, 0.95), p(0, 0.95)].map((q): P3 => [q.x, q.y, q.z]) as never
    k.quad('liso', ...lona, BLANCO).quad('liso', lona[1], lona[0], lona[3], lona[2], BLANCO)
    k.barra('liso', p(0, 1.05), p(1, 1.05), 0.05, ACERO)
    for (let i = 0; i <= 6; i++) k.barra('liso', p(i / 6, 0), p(i / 6, 1.05), 0.05, ACERO)
  }
}

export function velero(k: Kit, x: number, z: number, giro: number, L: number, nivel: number, navegando = false): void {
  k.en(x, nivel, z, giro, () => {
    casco(k, L, L * 0.29, L * 0.1, 0.5, BLANCO, NEGRO, 8)
    k.caja('liso', 0, L * 0.13, L * 0.05, L * 0.15, L * 0.06, L * 0.32, BLANCO).caja('liso', 0, L * 0.135, L * 0.05, L * 0.155, L * 0.025, L * 0.28, VIDRIO, 'Xx')
    k.tubo('liso', V(0, L * 0.1, L * 0.08), V(0, L * 1.25, L * 0.06), 0.09, ACERO, 6, 0.05).tubo('liso', V(0, L * 0.21, L * 0.06), V(0, L * 0.2, -L * 0.38), 0.13, LONA, 6)
    if (navegando) for (const [a, b, c] of [[[0, L * 0.24, L * 0.04], [L * 0.05, L * 0.24, -L * 0.38], [0, L * 1.2, L * 0.05]], [[0, L * 0.12, L * 0.48], [L * 0.07, L * 0.2, L * 0.02], [0, L * 1.05, L * 0.07]]] as [P3, P3, P3][]) k.quad('liso', a, b, c, c, VELA).quad('liso', b, a, c, c, VELA)
    if (!navegando) {
      const funda = FUNDAS[Math.floor(L * 7) % FUNDAS.length]
      k.tubo('liso', V(0, L * 0.235, L * 0.05), V(0, L * 0.21, -L * 0.37), 0.2, funda, 7, 0.13, true).tubo('liso', V(0, L * 0.15, L * 0.46), V(0, L * 1.08, L * 0.1), 0.09, funda, 6, 0.05)
      for (const y of [0.6, 0.85]) k.barra('liso', V(-L * 0.055, L * y, L * 0.065), V(L * 0.055, L * y, L * 0.065), 0.05, ACERO)
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
        const p = (j: number) => { const t = j / 7; return V(s * L * 0.137 * Math.min(1, (1 - t) ** 0.62 * 1.9) * Math.min(1, 0.72 + t * 1.5), L * 0.1 + 0.62, -L / 2 + L * 0.98 * t) }
        k.barra('liso', p(i), p(i + 1), 0.025, ACERO).barra('liso', p(i), p(i).add(V(0, -0.62, 0)), 0.03, ACERO)
      }
    }
    for (const q of [V(0, L * 0.1, L * 0.49), V(0, L * 0.1, -L * 0.48), V(L * 0.12, L * 0.1, 0), V(-L * 0.12, L * 0.1, 0)]) k.barra('liso', q, V(0, L * 1.2, L * 0.06), 0.025, ACERO)
  })
}
/** Freighter for the access channel, 190 m. */
export function carguero(k: Kit, color: Pintura): void {
  casco(k, 190, 30, 13, 2, color, BORDO, 14)
  const tonos = ['#8a3b2c', '#2f5d86', '#b98a34', '#5d6a63', '#a7a49b'].map((c) => pintura(c, 0.8))
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) k.caja('liso', -10.5 + j * 7, 15 + ((i * 3 + j) % 3) * 1.3, -42 + i * 13.5, 6.6, 7 + ((i * 3 + j) % 3) * 2.6, 12.4, tonos[(i * 2 + j * 3) % 5])
  k.caja('liso', 0, 22, -72, 27, 22, 15, BLANCO).caja('liso', 0, 31, -64.3, 25, 2, 0.4, VIDRIO).tubo('liso', V(0, 30, -82), V(0, 42, -83), 3, color, 10, 2.7, true)
}
