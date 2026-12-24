import * as THREE from 'three'
import { type Rng, pick } from '../../rules'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { HIERRO, HIERRO_VERDE, MADERA } from './paleta'

export const VERDE = pintura('#1f4034', 0.55, 0.1)
const LETRA = pintura('#f1e3b8', 0.6, 0, '#ffe2a0', 0.9)
export const LAMPARA = pintura('#fff1d2', 0.5, 0, '#ffcf8a', 7)
export const TIZA = pintura('#2a2c2b', 0.9)
const ORO = pintura('#c9983a', 0.32, 0.75)
const LOZA = pintura('#ece6d8', 0.4)
const HOJA = pintura('#3f6b2c', 0.9)
const PINO = pintura('#a87d4c', 0.9)
const FRUTAS = ['#d9441f', '#e88a1c', '#7ba02f', '#e3c02f', '#8e1f2b', '#4a2348', '#c9d17a', '#c2553a'].map((c) => pintura(c, 0.5))
const VIDRIOS = ['#23351f', '#3b1d14', '#5d7a4c', '#8a5a1e', '#1b2417'].map((c) => pintura(c, 0.15, 0.1))
const LOMOS = ['#7a2a22', '#2c4a5e', '#c8b47c', '#3d5a3a', '#54301f', '#b9862f', '#d8cfb8'].map((c) => pintura(c, 0.85))
const FLORES = ['#d8324a', '#f0c63a', '#e8e2ee', '#d977a6', '#e27a2a', '#8a4fa8'].map((c) => pintura(c, 0.8))
const PAREDES = ['#d8c7a0', '#b9c4ae', '#c99a78', '#8e4a3a', '#d9d2c0', '#5e7466'].map((c) => pintura(c, 0.9))
const PISO = pintura('#8d7f6c', 0.8)
const CIELO = pintura('#a59c8b', 1)
const CORTINA = pintura('#6f7674', 0.55, 0.4)
export const TOLDOS = ['#27508f', '#27508f', '#1f5a43', '#8a2a26'].map((c) => pintura(c, 0.95))
const FALDON = pintura('#b5522f', 0.95)

const TRAZOS: Record<string, string> = {
  A: '00051636454 0|0343', B: '00063645443342413000|0333', C: '4536160501103041', D: '00062644422000', E: '46060040|0333', F: '460600|0333', G: '45361605011030414323', H: '0006|4046|0343', I: '2026', J: '0110203136', L: '060040',
  M: '0006234640', N: '00064046', O: '103041453616050110', P: '00063645443303', Q: '103041453616050110|2240', R: '00063645443303|2340', S: '453616050413334241301001', T: '0646|2620', U: '060110304146', V: '062046', X: '0046|0640', Y: '062346|2320', Z: '06460040',
  1: '152620|1030', 7: '064620', 8: '13040516364544331302011030414233', 9: '01103041453616050413 43',
}
export function medioDisco(k: Kit, x: number, y: number, z: number, rx: number, ry: number, p: Pintura, n = 12): void {
  const o = k.malla('liso')
  const c = k.vert(o, x, y, z, 0, 0, 1, 0, 0, p)
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; k.vert(o, x + Math.cos(t) * rx, y + Math.sin(t) * ry, z, 0, 0, 1, 0, 0, p); if (i) o.tri(c, c + i, c + i + 1) }
}
export function cartel(k: Kit, texto: string, x: number, y: number, z: number, alto: number, p: Pintura = LETRA, grueso = 1.15): void {
  const u = alto / 6
  const x0 = x - ((texto.length * 5.5 - 1.5) * u) / 2
  const r = (grueso * u) / 2
  for (const [n, l] of [...texto].entries()) for (const t of (TRAZOS[l] ?? '').replaceAll(' ', '').split('|')) {
    const q = (t.match(/\d\d/g) ?? []).map((s): P2 => [x0 + (n * 5.5 + Number(s[0])) * u, y + Number(s[1]) * u])
    for (let i = 1; i < q.length; i++) {
      const [a, b] = [q[i - 1], q[i]]
      const d = Math.hypot(b[0] - a[0], b[1] - a[1])
      const [ex, ey] = [((b[0] - a[0]) / d) * r, ((b[1] - a[1]) / d) * r]
      k.quad('liso', [a[0] - ex * 0.45 + ey, a[1] - ey * 0.45 - ex, z], [b[0] + ex * 0.45 + ey, b[1] + ey * 0.45 - ex, z], [b[0] + ex * 0.45 - ey, b[1] + ey * 0.45 + ex, z], [a[0] - ex * 0.45 - ey, a[1] - ey * 0.45 + ex, z], p)
    }
  }
}
export const anchoCartel = (texto: string, alto: number) => ((texto.length * 5.5 - 1.5) * alto) / 6

function bola(k: Kit, x: number, y: number, z: number, r: number, p: Pintura): void { k.torno('liso', [[r * 0.8, -r * 0.6], [r * 0.85, r * 0.5], [0, r]], x, y, z, p, 5, true) }
const botella = (k: Kit, x: number, y: number, z: number, p: Pintura) => k.caja('liso', x, y + 0.1, z, 0.075, 0.2, 0.06, p, 'XxZ').quad('liso', [x - 0.03, y + 0.2, z + 0.03], [x + 0.03, y + 0.2, z + 0.03], [x + 0.013, y + 0.32, z + 0.01], [x - 0.013, y + 0.32, z + 0.01], p)

export function cuarto(k: Kit, w: number, h: number, d: number, pared: Pintura, piso: Pintura = PISO, cielo: Pintura = CIELO): void {
  const a = w / 2
  k.quad('liso', [-a, 0, -d], [a, 0, -d], [a, h, -d], [-a, h, -d], pared).quad('liso', [-a, 0, 0], [-a, 0, -d], [-a, h, -d], [-a, h, 0], pared).quad('liso', [a, 0, -d], [a, 0, 0], [a, h, 0], [a, h, -d], pared)
  k.quad('liso', [-a, 0, 0], [a, 0, 0], [a, 0, -d], [-a, 0, -d], piso).quad('liso', [-a, h, -d], [a, h, -d], [a, h, 0], [-a, h, 0], cielo)
}
export function colgante(k: Kit, x: number, techo: number, z: number, y: number, r = 0.17): void {
  k.tubo('liso', V(x, y + r, z), V(x, techo, z), 0.012, HIERRO, 4).torno('liso', [[r, 0], [r * 0.75, r * 0.55], [r * 0.2, r]], x, y, z, HIERRO, 10).torno('liso', [[0.001, -r * 0.35], [r * 0.5, -r * 0.1], [r * 0.45, r * 0.2]], x, y, z, LAMPARA, 8, true)
}
function estantes(k: Kit, x0: number, x1: number, y: readonly number[], z: number, p: Pintura, poner: (x: number, y: number) => void, paso: number) {
  for (const s of [x0, x1]) k.tramo('liso', s - 0.03, s + 0.03, 0, y[y.length - 1] + 0.42, z - 0.16, z + 0.16, p, 'XxZ')
  for (const h of y) { k.tramo('liso', x0, x1, h - 0.03, h, z - 0.16, z + 0.16, p, 'ZYy'); for (let x = x0 + paso * 0.6; x < x1 - paso * 0.3; x += paso) poner(x, h) }
}
function cajones(k: Kit, rng: Rng, w: number, filas: number, y0: number, z0: number): void {
  const n = Math.max(1, Math.floor(w / 0.78))
  k.tramo('liso', -w / 2, w / 2, 0, y0 - 0.12, z0 - filas * 0.46, z0, PINO, 'XxZ')
  for (let f = 0; f < filas; f++) for (let i = 0; i < n; i++) {
    const [x, y, z] = [-w / 2 + (w * (i + 0.5)) / n, y0 + f * 0.2, z0 - 0.23 - f * 0.46]
    k.caja('liso', x, y - 0.02, z, w / n - 0.05, 0.2, 0.42, PINO, 'XZY')
    const [p, r] = [pick(rng, FRUTAS), 0.085 + rng() * 0.025]
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) bola(k, x + (a - 1) * 0.22, y + 0.1 + rng() * 0.03, z + (b - 1) * 0.125, r, p)
  }
}
export type Rubro = 'verdura' | 'antiguo' | 'cafe' | 'vinos' | 'fiambre' | 'flores' | 'libros'
const NOMBRES: Record<Rubro, readonly string[]> = {
  verdura: ['VERDULERIA', 'FRUTAS'], antiguo: ['ANTICUARIO', 'ANTICUARIO', 'RELOJES'], cafe: ['CAFE', 'BAR', 'CAFETERIA'], vinos: ['VINOS', 'ALMACEN'], fiambre: ['FIAMBRERIA', 'QUESOS', 'CARNICERIA'], flores: ['FLORES'], libros: ['LIBROS', 'DISCOS'],
}
export function mercaderia(k: Kit, rng: Rng, tipo: Rubro, w: number, h: number, gente = false, leve = false): void {
  const a = w / 2 - 0.15
  const aire = leve ? 1.7 : 1.15
  if (tipo === 'verdura') {
    cajones(k, rng, w - 0.3, leve ? 2 : 3, 0.55, -0.12)
    for (let i = 0; i < 5; i++) { const x = -a + (i + 0.5) * a * 0.4; for (let j = 0; j < (leve ? 0 : 3); j++) bola(k, x, h - 0.5 - j * 0.13, -0.5, 0.065, i % 2 ? LOZA : FRUTAS[4]) }
    estantes(k, -a, a, [1.55, 1.95], -2.1, PINO, (x, y) => bola(k, x, y + 0.1, -2.1, 0.1, pick(rng, i3(x) ? FRUTAS : [HOJA])), 0.24 * aire)
    if (gente) persona(k, rng, a * 0.45, 0, -1.85, 0.2, { izq: [-0.06, -0.3, 0.38], der: [0.05, -0.35, 0.34] })
  } else if (tipo === 'antiguo') {
    estantes(k, -a, a, [0.95, 1.4, 1.85], -2.1, MADERA, (x, y) => { const q = rng(); if (q < 0.45) k.torno('liso', [[0.05, 0], [0.1, 0.1], [0.045, 0.2], [0.07, 0.27]], x, y, -2.08, q < 0.2 ? LOZA : ORO, 7); else if (q < 0.7) k.caja('liso', x, y + 0.11, -2.08, 0.17, 0.22, 0.14, pick(rng, LOMOS), 'XxZY'); else botella(k, x, y, -2.05, pick(rng, VIDRIOS)) }, 0.27 * aire)
    k.caja('liso', -a * 0.35, 0.72, -0.75, a * 1.1, 0.05, 0.6, MADERA)
    for (const s of [-1, 1]) k.caja('liso', -a * 0.35 + s * a * 0.48, 0.35, -0.75, 0.06, 0.7, 0.5, MADERA, 'XxZz')
    k.caja('liso', -a * 0.6, 0.85, -0.75, 0.36, 0.2, 0.34, MADERA).tubo('liso', V(-a * 0.6, 0.95, -0.85), V(-a * 0.6, 1.2, -0.8), 0.025, ORO, 6)
    k.con(k.giro(-a * 0.6, 1.17, -0.82, 0.35, 0.95), () => k.torno('liso', [[0.03, 0], [0.06, 0.16], [0.14, 0.3], [0.29, 0.4]], 0, 0, 0, ORO, 12, true).torno('liso', [[0.29, 0.4], [0.13, 0.3], [0.03, 0.02]], 0, 0, 0, ORO, 12, true))
    k.torno('liso', [[0.09, 0], [0.05, 0.06], [0.03, 0.3]], -a * 0.05, 0.745, -0.7, ORO, 8).torno('liso', [[0.17, 0.28], [0.08, 0.5]], -a * 0.05, 0.745, -0.7, LAMPARA, 10)
    for (const [x, y, q, r] of [[a * 0.5, 1.7, 0.42, 0.56], [a * 0.72, 1, 0.3, 0.38]] as const) k.caja('liso', x, y, -1.2, q + 0.1, r + 0.1, 0.04, ORO, 'XxZY').caja('liso', x, y, -1.17, q, r, 0.03, pick(rng, LOMOS), 'Z')
    if (!leve) silla(k, a * 0.55, -0.7, -0.4)
    colgante(k, a * 0.2, h, -1, h - 0.75, 0.2)
  } else if (tipo === 'cafe') {
    k.tramo('liso', -a, a, 0, 1.05, -2.35, -1.85, MADERA, 'XxZ').tramo('liso', -a - 0.02, a, 1.05, 1.1, -2.4, -1.78, LOZA)
    estantes(k, -a * 0.9, a * 0.9, [1.5, 1.95], -2.24, MADERA, (x, y) => botella(k, x, y, -2.2, pick(rng, VIDRIOS)), 0.13 * aire)
    k.caja('liso', a * 0.5, 1.32, -2.05, 0.6, 0.42, 0.36, ORO)
    for (const s of [-0.5, 0.5]) colgante(k, s * a, h, -0.9, 2.05)
    mesaCafe(k, rng, -a * 0.42, -0.85, 0, gente ? 2 : 0, false)
    if (w > 3 && !leve) mesaCafe(k, rng, a * 0.52, -0.95, 0, 0, false)
  } else if (tipo === 'vinos') {
    estantes(k, -a, a, [0.35, 0.8, 1.25, 1.7, 2.15], -1.1, MADERA, (x, y) => botella(k, x, y, -1.05, pick(rng, VIDRIOS)), 0.135 * aire)
    for (let i = 0; i < 3; i++) k.caja('liso', -a * 0.6 + i * a * 0.55, 0.17, -0.55, 0.42, 0.34, 0.34, PINO, 'XxZY')
    colgante(k, 0, h, -0.6, h - 0.55)
  } else if (tipo === 'fiambre') {
    k.tramo('liso', -a, a, 0, 0.85, -0.75, -0.2, LOZA, 'XxZY').tramo('liso', -a, a, 0.55, 0.62, -0.19, -0.18, FRUTAS[4], 'Z').tramo('liso', -a, a, 1.3, 1.34, -0.75, -0.25, HIERRO)
    for (let x = -a + 0.25; x < a; x += 0.42) k.torno('liso', [[0.15, 0], [0.15, 0.11], [0.001, 0.12]], x, 0.86, -0.45, pick(rng, [FRUTAS[3], FRUTAS[6], LOZA]), 9)
    for (let x = -a + 0.15; x < a; x += 0.21) { const l = 0.3 + rng() * 0.35; k.tubo('liso', V(x, h - 0.45 - l, -1), V(x, h - 0.45, -1), 0.045, pick(rng, [FRUTAS[4], LOMOS[0], FRUTAS[7]]), 6, 0.035) }
    k.tramo('liso', -a, a, h - 0.45, h - 0.42, -1.02, -0.98, HIERRO)
    if (gente) persona(k, rng, -a * 0.2, 0, -1.5, 0, { izq: [0.06, -0.3, 0.36], der: [-0.04, -0.34, 0.34] }, LOZA)
    colgante(k, a * 0.4, h, -0.7, h - 0.7)
  } else if (tipo === 'flores') {
    for (let i = 0; i < 9; i++) {
      const [x, z, b] = [-a + 0.2 + (i % 5) * ((2 * a - 0.4) / 4), -0.35 - Math.floor(i / 5) * 0.55, Math.floor(i / 5) * 0.4]
      const p = pick(rng, FLORES)
      k.torno('liso', [[0.11, b], [0.15, b + 0.32]], x, 0, z, HIERRO_VERDE, 7)
      for (let j = 0; j < (leve ? 5 : 8); j++) bola(k, x + (rng() - 0.5) * 0.36, b + 0.42 + rng() * 0.28, z + (rng() - 0.5) * 0.32, 0.055, j % 3 ? p : HOJA)
    }
    estantes(k, -a, a, [1.4, 1.85], -1.7, PINO, (x, y) => { bola(k, x, y + 0.2, -1.7, 0.15, HOJA); k.torno('liso', [[0.06, 0], [0.085, 0.13]], x, y, -1.7, FRUTAS[7], 7) }, 0.38)
  } else {
    estantes(k, -a, a, [0.3, 0.7, 1.1, 1.5, 1.9], -1.3, MADERA, (x, y) => { const q = 0.2 + rng() * 0.12; k.caja('liso', x, y + q / 2, -1.22, 0.05 * aire, q, 0.16, pick(rng, LOMOS), 'ZY') }, 0.066 * aire)
    k.caja('liso', -a * 0.2, 0.72, -0.55, a * 1.3, 0.06, 0.6, MADERA).caja('liso', -a * 0.2, 0.36, -0.55, a * 1.2, 0.7, 0.5, MADERA, 'XxZ')
    for (let i = 0; i < 6; i++) k.caja('liso', -a * 0.75 + i * a * 0.22, 0.8 + (i % 2) * 0.03, -0.5, 0.2, 0.1 + (i % 2) * 0.06, 0.28, LOMOS[i], 'XxZY')
    colgante(k, 0, h, -0.6, h - 0.7)
  }
}
const i3 = (x: number) => Math.round(x * 4) % 3 !== 0

export function local(k: Kit, rng: Rng, tipo: Rubro, w: number, h: number, gente = false, leve = false, nombre = pick(rng, NOMBRES[tipo])): void {
  cuarto(k, w, h, 2.5, tipo === 'fiambre' ? LOZA : pick(rng, PAREDES))
  mercaderia(k, rng, tipo, w, h - 0.45, gente, leve)
  const a = w / 2
  for (const s of [-1, 1]) k.caja('liso', s * (a - 0.05), h / 2, -0.06, 0.1, h, 0.12, VERDE, 'XxZz')
  k.tramo('liso', -a, a, h - 0.42, h, -0.1, 0.06, VERDE)
  cartel(k, nombre, 0, h - 0.33, 0.065, Math.min(0.24, (0.24 * (w - 0.5)) / anchoCartel(nombre, 0.24)))
  if (tipo === 'verdura' || tipo === 'flores') return
  const p = a - 0.95
  k.tramo('liso', -a, p, 0, 0.42, -0.08, 0, VERDE, 'XZY')
  for (const x of [p, -a + (p + a) / 2]) k.caja('liso', x, (h - 0.42) / 2, -0.04, 0.07, h - 0.42, 0.08, VERDE, 'XxZz')
  k.tramo('liso', -a, p, h - 1, h - 0.95, -0.07, -0.01, VERDE)
}
export function cortina(k: Kit, w: number, y0: number, y1: number, p: Pintura = CORTINA): void {
  k.quad('liso', [-w / 2, y0, -0.12], [w / 2, y0, -0.12], [w / 2, y1, -0.12], [-w / 2, y1, -0.12], p)
  for (let y = y0 + 0.05; y < y1; y += 0.2) k.caja('liso', 0, y, -0.1, w, 0.1, 0.05, p, 'ZYy')
  k.tramo('liso', -w / 2, w / 2, y0, y0 + 0.1, -0.12, -0.04, VERDE)
}
export function toldo(k: Kit, w: number, y: number, z: number, vuelo: number, p: Pintura, faldon: Pintura = FALDON): void {
  const [a, b, f] = [w / 2, y - vuelo * 0.62, z + vuelo]
  k.quad('liso', [-a, b, f], [a, b, f], [a, y, z], [-a, y, z], p).quad('liso', [a, b - 0.02, f], [-a, b - 0.02, f], [-a, y - 0.02, z], [a, y - 0.02, z], p)
  const n = Math.round(w / 0.32)
  for (let i = 0; i < n; i++) { const [x0, x1] = [-a + (w * i) / n, -a + (w * (i + 1)) / n]; const m = (x1 - x0) * 0.22; for (const s of [1, -1]) { const q = [[x0 + m, b - 0.24, f], [x1 - m, b - 0.24, f], [x1, b, f], [x0, b, f]] as const; if (s > 0) k.quad('liso', ...q, faldon); else k.quad('liso', q[1], q[0], q[3], q[2], faldon) } }
  for (const s of [-1, 1]) k.barra('liso', V(s * (a - 0.05), b, f - 0.03), V(s * (a - 0.05), b + 0.1, z), 0.03, HIERRO)
}

function silla(k: Kit, x: number, z: number, giro: number): void {
  k.en(x, 0, z, giro, () => {
    k.caja('liso', 0, 0.45, 0, 0.4, 0.04, 0.4, MADERA)
    for (const s of [-0.18, 0.18]) k.caja('liso', s, 0.45, 0.18, 0.035, 0.9, 0.035, MADERA, 'XxZz').caja('liso', s, 0.22, -0.18, 0.035, 0.44, 0.035, MADERA, 'XxZz')
    for (const y of [0.64, 0.82]) k.caja('liso', 0, y, 0.19, 0.38, 0.08, 0.02, MADERA)
  })
}
export function mesaCafe(k: Kit, rng: Rng, x: number, z: number, y: number, gente: number, giro: number | false = rng() * 3): void {
  k.en(x, y, z, giro === false ? Math.PI / 2 : giro, () => {
    k.torno('liso', [[0.24, 0], [0.22, 0.03], [0.035, 0.06], [0.035, 0.72], [0.34, 0.73], [0.34, 0.76], [0.01, 0.765]], 0, 0, 0, MADERA, 12)
    k.torno('liso', [[0.035, 0], [0.04, 0.07]], 0.12, 0.765, 0.08, LOZA, 6).torno('liso', [[0.035, 0], [0.04, 0.07]], -0.12, 0.765, -0.1, LOZA, 6)
    for (let i = 0; i < 2; i++) k.en(0, 0, 0, i * Math.PI, () => { silla(k, 0, 0.7, 0); if (i < gente) sentado(k, rng) })
  })
}
export function sentado(k: Kit, rng: Rng): void {
  const [t, q] = [pick(rng, TELAS), pick(rng, TELAS)]
  for (const s of [-0.1, 0.1]) k.tubo('liso', V(s, 0.52, 0.72), V(s, 0.52, 0.3), 0.075, q, 8, 0.06).tubo('liso', V(s, 0.52, 0.3), V(s, 0.06, 0.26), 0.055, q, 8, 0.045)
  k.en(0, -0.42, 0.72, Math.PI, () => figura(k, 0, 0, 0, 0, { torso: t, piernas: q, piel: pick(rng, PIEL), pelo: pick(rng, PELOS) }, { izq: [0.06, -0.4, 0.34], der: [-0.06, -0.36, 0.36], soloTorso: true }))
}
export function persona(k: Kit, rng: Rng, x: number, y: number, z: number, giro: number, pose: Parameters<typeof figura>[6] = {}, torso = pick(rng, TELAS)): void {
  figura(k, x, y, z, giro, { torso, piernas: pick(rng, TELAS), piel: pick(rng, PIEL), pelo: pick(rng, PELOS) }, pose)
}
export function farolMuro(k: Kit, x: number, y: number, z: number): void {
  k.barra('liso', V(x, y + 0.42, z), V(x, y + 0.5, z + 0.42), 0.035, HIERRO).torno('liso', [[0.07, 0], [0.13, 0.3]], x, y, z + 0.42, LAMPARA, 6).torno('liso', [[0.16, 0.3], [0.05, 0.42], [0.01, 0.5]], x, y, z + 0.42, HIERRO, 6)
}

const LONA = pintura('#cfc8b8', 0.95)
const CANO = pintura('#7d8486', 0.45, 0.5)
const MASA = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.087, 0.044, 0.038)
function empanadas(k: Kit, x: number, y: number, z: number, p: Pintura) {
  k.torno('liso', [[0.1, 0], [0.145, 0.024], [0, 0.016]], x, y, z, LOZA, 10)
  for (const s of [-1, 1]) {
    k.con(new THREE.Matrix4().makeTranslation(x, y + 0.02, z + s * 0.05), () => k.geo('liso', MASA, p))
    for (let j = -2; j <= 2; j++) bola(k, x + j * 0.031, y + 0.063 - j * j * 0.003, z + s * 0.05, 0.014, PINO)
  }
}

function matero(k: Kit, x: number, y: number, z: number, p: Pintura) {
  k.torno('liso', [[0.036, 0], [0.064, 0.05], [0.058, 0.09], [0.043, 0.11]], x, y, z, p, 9, true)
  k.torno('liso', [[0.045, 0.105], [0.046, 0.122], [0.039, 0.122]], x, y, z, ORO, 9)
  k.torno('liso', [[0.04, 0.12], [0, 0.124]], x, y, z, HOJA, 9)
  k.tubo('liso', V(x, y + 0.11, z), V(x + 0.052, y + 0.244, z), 0.006, CANO, 5)
}

function feriante(k: Kit, rng: Rng, cocina: boolean) {
  const delantal = cocina ? LOZA : pick(rng, LOMOS)
  const piel = pick(rng, PIEL)
  k.en(rng() - 0.5, 0, -0.35, rng() * 0.45 - 0.225, () => {
    figura(k, 0, 0, 0, 0, { piel, pelo: pick(rng, PELOS), piernas: TIZA, torso: pick(rng, TELAS), sombrero: cocina ? undefined : PINO },
      { soloTorso: true, izq: [0.08, -0.24, 0.36], der: [-0.04, -0.31, 0.33] })
    k.quad('liso', [-0.17, 0.8, 0.13], [0.17, 0.8, 0.13], [0.115, 1.35, 0.13], [-0.115, 1.35, 0.13], delantal)
    for (const s of [-1, 1]) {
      k.barra('liso', V(s * 0.09, 1.34, 0.126), V(s * 0.07, 1.47, 0.045), 0.025, delantal)
      k.caja('liso', s * 0.038, 1.651, 0.12, 0.02, 0.012, 0.01, TIZA)
    }
    k.caja('liso', 0, 1.597, 0.12, 0.046, 0.008, 0.008, LOMOS[4])
    if (cocina) k.torno('liso', [[0.118, 0], [0.12, 0.09], [0.084, 0.112], [0, 0.118]], 0, 1.695, 0, LOZA, 12)
  })
}

export function puestoFeria(k: Kit, rng: Rng, x: number, z: number, y: number, giro: number, tela: Pintura, mantel: Pintura, tipo: 'antiguo' | 'artesania' | 'comida'): void {
  k.en(x, y, z, giro, () => {
    const [a, b] = [1.35, 0.85]
    for (const s of [-1, 1]) for (const [q, h] of [[-b, 2.15], [b, 2.35]]) k.caja('liso', s * a, h / 2, q, 0.045, h, 0.045, CANO, 'XxZz')
    const [p, q]: [[number, number, number][], [number, number, number][]] = [[[-a - 0.12, 2.35, b + 0.35], [a + 0.12, 2.35, b + 0.35], [a + 0.12, 2.62, 0], [-a - 0.12, 2.62, 0]], [[a + 0.12, 2.15, -b - 0.1], [-a - 0.12, 2.15, -b - 0.1], [-a - 0.12, 2.62, 0], [a + 0.12, 2.62, 0]]]
    for (const [c, d, e, f] of [p, q]) { k.quad('liso', c, d, e, f, tela); const g = (v: typeof c): [number, number, number] => [v[0], v[1] - 0.015, v[2]]; k.quad('liso', g(d), g(c), g(f), g(e), tela) }
    k.caja('liso', 0, 2.24, b + 0.35, 2 * a + 0.24, 0.24, 0.015, tela, 'Zz').quad('liso', [-a, 0, -b], [a, 0, -b], [a, 2.15, -b], [-a, 2.15, -b], mantel).quad('liso', [a, 0, -b - 0.01], [-a, 0, -b - 0.01], [-a, 2.15, -b - 0.01], [a, 2.15, -b - 0.01], LONA)
    k.tramo('liso', -a, a, 0.02, 0.82, 0.05, 0.75, mantel, 'XxZzY').tramo('liso', -a * 0.95, a * 0.95, 0.82, 1.05, 0.05, 0.3, mantel, 'XxZY')
    const ribete = tela.c.g > 0.4 ? VERDE : LOZA
    const titulo = tipo === 'comida' ? 'EMPANADAS' : tipo === 'artesania' ? 'MATES' : 'ANTICUARIO'
    cartel(k, titulo, 0, 2.17, b + 0.362, 0.14, ribete)
    for (const s of [-1, 1]) {
      k.caja('liso', s * 1.11, 2.24, b + 0.362, 0.46, 0.016, 0.004, ribete, 'Z')
      k.barra('liso', V(s * a, 1.8, b), V(s * 0.92, 2.35, b), 0.03, CANO)
    }
    for (let i = 0; i < 16; i++) {
      const [f, u] = [i % 2, -a + 0.15 + (i * (2 * a - 0.3)) / 15]
      const [h, w] = [f ? 1.05 : 0.82, f ? 0.17 : 0.52]
      if (tipo === 'antiguo') { if (i % 5 === 2) k.torno('liso', [[0.05, 0], [0.055, 0.2], [0.02, 0.27], [0.03, 0.34]], u, h, w, pick(rng, [VIDRIOS[2], TELAS[0], LOZA]), 6); else if (i % 3 === 0) k.torno('liso', [[0.04, 0], [0.09, 0.08], [0.04, 0.17]], u, h, w, pick(rng, [ORO, LOZA]), 7); else k.caja('liso', u, h + 0.07, w, 0.13, 0.14, 0.12, pick(rng, LOMOS), 'XxZY') }
      else if (tipo === 'artesania') {
        if (i % 3) matero(k, u, h, w, pick(rng, [FRUTAS[7], LOMOS[4], LOMOS[5], FRUTAS[4]]))
        else k.torno('liso', [[0.06, 0], [0.06, 0.23], [0.045, 0.26], [0.045, 0.33], [0, 0.33]], u, h, w, pick(rng, LOMOS), 8).torno('liso', [[0.061, 0.215], [0.061, 0.24]], u, h, w, CANO, 8)
      } else empanadas(k, u, h, w, pick(rng, [LOMOS[2], LOMOS[5], PINO]))
    }
    const borde = mantel.c.g > 0.4 ? VERDE : LOZA
    for (const h of [0.1, 0.67, 0.76]) k.caja('liso', 0, h, 0.752, 2 * a, 0.032, 0.005, borde, 'Z')
    for (let i = -4; i <= 4; i++) {
      const u = i * 0.3
      k.quad('liso', [u - 0.12, 0.38, 0.754], [u, 0.2, 0.754], [u + 0.12, 0.38, 0.754], [u, 0.56, 0.754], borde)
      k.quad('liso', [u - 0.07, 0.38, 0.756], [u, 0.28, 0.756], [u + 0.07, 0.38, 0.756], [u, 0.48, 0.756], tela)
    }
    feriante(k, rng, tipo === 'comida')
    for (let i = 0; i < 5; i++) {
      const u = -a + 0.3 + i * 0.52
      if (tipo === 'comida') {
        k.tubo('liso', V(u, 1.87, -0.78), V(u, 1.65, -0.78), 0.009, CANO, 5)
        k.tubo('liso', V(u, 1.58, -0.82), V(u, 1.58, -0.76), 0.1, TIZA, 10, 0.12, true)
      } else if (tipo === 'antiguo') {
        k.caja('liso', u, 1.62, -0.82, 0.36, 0.44, 0.04, ORO, 'Z')
        k.caja('liso', u, 1.62, -0.795, 0.3, 0.38, 0.01, LOMOS[i], 'Z')
        k.tubo('liso', V(u, 1.62, -0.79), V(u, 1.62, -0.78), 0.113, LOZA, 12, 0.113, true)
        k.barra('liso', V(u, 1.62, -0.77), V(u - 0.058, 1.66, -0.77), 0.014, TIZA)
        k.barra('liso', V(u, 1.62, -0.77), V(u + 0.036, 1.7, -0.77), 0.012, TIZA)
      } else {
        k.caja('liso', u, 1.62, -0.82, 0.34, 0.75, 0.02, pick(rng, LOMOS), 'Z')
        for (const h of [1.32, 1.38, 1.87, 1.93]) k.caja('liso', u, h, -0.805, 0.34, 0.026, 0.01, LONA, 'Z')
      }
    }
  })
}
const FAROL_LUZ = pintura('#fff1d6', 0.4, 0, '#ffd49a', 6)
export function farolDoble(k: Kit, x: number, z: number, y: number, giro = 0): void {
  k.en(x, y, z, giro, () => {
    k.torno('liso', [[0.2, 0], [0.19, 0.3], [0.1, 0.42], [0.085, 0.9], [0.055, 1], [0.045, 3.1], [0.08, 3.16], [0.03, 3.6]], 0, 0, 0, HIERRO_VERDE, 9)
    for (const s of [-1, 1]) {
      k.barra('liso', V(0, 3.15, 0), V(s * 0.42, 3.3, 0), 0.04, HIERRO_VERDE).torno('liso', [[0.08, 0], [0.16, 0.34]], s * 0.42, 3.32, 0, FAROL_LUZ, 6).torno('liso', [[0.2, 0.34], [0.07, 0.48], [0.02, 0.6]], s * 0.42, 3.32, 0, HIERRO_VERDE, 6)
      for (let i = 0; i < 3; i++) { const t = (i / 3) * Math.PI * 2; k.barra('liso', V(s * 0.42 + Math.sin(t) * 0.085, 3.32, Math.cos(t) * 0.085), V(s * 0.42 + Math.sin(t) * 0.17, 3.66, Math.cos(t) * 0.17), 0.018, HIERRO_VERDE) }
    }
  })
}
export function guirnalda(k: Kit, a: THREE.Vector3, b: THREE.Vector3, n: number, cae: number): void {
  let antes = a
  for (let i = 1; i <= n; i++) { const t = i / n; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * cae; k.barra('liso', antes, p, 0.012, HIERRO); if (i < n) k.torno('liso', [[0.02, -0.1], [0.045, -0.05], [0.015, 0]], p.x, p.y, p.z, LAMPARA, 5); antes = p }
}
