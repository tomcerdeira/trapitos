import * as THREE from 'three'
import type { Carne } from '../../puesto/perro/huesos'
import { campo } from '../../puesto/perro/piel'
import { letra } from '../../puesto/pincel'
import { type Rng, pick } from '../../rules'
import { PELOS, PIEL } from './figuras'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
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
const HAYA = pintura('#4a2a1a', 0.4)
const MARMOL = pintura('#d6d2c8', 0.25)
const CAFE = pintura('#2a1509', 0.2)
const PISO = pintura('#8d7f6c', 0.8)
const CIELO = pintura('#a59c8b', 1)
const CORTINA = pintura('#6f7674', 0.55, 0.4)
export const TOLDOS = ['#27508f', '#27508f', '#1f5a43', '#8a2a26'].map((c) => pintura(c, 0.95))
const FALDON = pintura('#b5522f', 0.95)

export function medioDisco(k: Kit, x: number, y: number, z: number, rx: number, ry: number, p: Pintura, n = 12): void {
  const o = k.malla('liso')
  const c = k.vert(o, x, y, z, 0, 0, 1, 0, 0, p)
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; k.vert(o, x + Math.cos(t) * rx, y + Math.sin(t) * ry, z, 0, 0, 1, 0, 0, p); if (i) o.tri(c, c + i, c + i + 1) }
}
export function cartel(k: Kit, texto: string, x: number, y: number, z: number | ((x: number, y: number) => number), alto: number, p: Pintura = LETRA, grueso = 1.15): void {
  const o = k.malla('liso')
  const largo = [...texto].reduce((s, l) => s + letra(l).ancho, 0) * alto
  const e = Math.min(alto * (0.9 + grueso * 0.087), (alto * anchoCartel(texto, alto)) / largo)
  let cursor = x - (largo / alto) * e * 0.5
  for (const l of texto) {
    const { ancho, puntos, caras } = letra(l)
    const base = o.nv
    for (const [u, v] of puntos) { const [a, b] = [cursor + u * e, y + v * alto]; k.vert(o, a, b, typeof z === 'number' ? z : z(a, b), 0, 0, 1, 0, 0, p) }
    for (const [a, b, c] of caras) {
      const [A, B, C] = [puntos[a], puntos[b], puntos[c]]
      if ((B[0] - A[0]) * (C[1] - A[1]) > (B[1] - A[1]) * (C[0] - A[0])) o.tri(base + a, base + b, base + c)
      else o.tri(base + a, base + c, base + b)
    }
    cursor += ancho * e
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
    k.torno('liso', [[0.19, 0.435], [0.205, 0.44], [0.205, 0.462], [0.185, 0.468], [0.001, 0.456]], 0, 0, 0, HAYA, 14, true)
    for (const s of [-1, 1]) {
      k.tubo('liso', V(s * 0.19, 0, -0.18), V(s * 0.135, 0.44, -0.125), 0.013, HAYA, 6, 0.019)
      k.tubo('liso', V(s * 0.18, 0, 0.23), V(s * 0.15, 0.45, 0.15), 0.013, HAYA, 6, 0.017)
    }
    const arco = (ancho: number, alto: number, r: number) => manga(k, Array.from({ length: 11 }, (_, i): Nudo => { const a = (i / 10) * Math.PI; const h = Math.min(1, Math.sin(a) * 1.25) ** 0.8; return [V(-Math.cos(a) * ancho * (1 + 0.12 * h), 0.45 + (alto - 0.45) * h, 0.15 + 0.085 * h), r] }), HAYA, 5)
    arco(0.17, 0.9, 0.014); arco(0.095, 0.78, 0.01)
    k.torno('liso', [[0.158, 0.22], [0.168, 0.22], [0.168, 0.235], [0.158, 0.235], [0.158, 0.22]], 0, 0, 0.01, HAYA, 12)
  })
}
export function mesaCafe(k: Kit, rng: Rng, x: number, z: number, y: number, gente: number, giro: number | false = rng() * 3): void {
  k.en(x, y, z, giro === false ? Math.PI / 2 : giro, () => {
    k.torno('liso', [[0.23, 0], [0.225, 0.018], [0.12, 0.04], [0.045, 0.075], [0.032, 0.12], [0.03, 0.4], [0.04, 0.43], [0.028, 0.47], [0.03, 0.66], [0.09, 0.725]], 0, 0, 0, HIERRO, 14, true)
    k.torno('liso', [[0.001, 0.725], [0.335, 0.728], [0.345, 0.736], [0.345, 0.75], [0.335, 0.758], [0.001, 0.759]], 0, 0, 0, MARMOL, 20)
    for (const [a, b] of [[0.12, 0.08], [-0.12, -0.1]]) {
      k.torno('liso', [[0.03, 0.759], [0.062, 0.768], [0.06, 0.77], [0.001, 0.766]], a, 0, b, LOZA, 10, true).torno('liso', [[0.02, 0.767], [0.034, 0.79], [0.037, 0.82], [0.033, 0.82], [0.03, 0.81]], a, 0, b, LOZA, 9, true).torno('liso', [[0.032, 0.811], [0.001, 0.812]], a, 0, b, CAFE, 9)
      manga(k, [[V(a + 0.034, 0.808, b), 0.004], [V(a + 0.056, 0.804, b), 0.004], [V(a + 0.03, 0.784, b), 0.004]], LOZA, 4)
    }
    for (let i = 0; i < 2; i++) k.en(0, 0, 0, i * Math.PI, () => { silla(k, 0, 0.7, 0); if (i < gente) sentado(k, rng) })
  })
}
export function sentado(k: Kit, rng: Rng): void {
  k.en(0, -0.42, 0.72, Math.PI, () => persona(k, rng, 0, 0, 0, 0, { izq: [0.04, -0.42, 0.31], der: [-0.05, -0.36, 0.33], sentado: true, mira: rng() * 0.6 - 0.3 }))
}
export function farolMuro(k: Kit, x: number, y: number, z: number): void {
  k.barra('liso', V(x, y + 0.42, z), V(x, y + 0.5, z + 0.42), 0.035, HIERRO).torno('liso', [[0.07, 0], [0.13, 0.3]], x, y, z + 0.42, LAMPARA, 6).torno('liso', [[0.16, 0.3], [0.05, 0.42], [0.01, 0.5]], x, y, z + 0.42, HIERRO, 6)
}

const LONA = pintura('#cfc8b8', 0.95)
export type Color = Pintura | ((fila: number, col: number) => Pintura)
export const tono = (p: Pintura, f: number): Pintura => ({ ...p, c: p.c.clone().multiplyScalar(f) })
const mezcla = (a: Pintura, b: Pintura, t: number): Pintura => ({ ...a, c: a.c.clone().lerp(b.c, t), r: a.r + (b.r - a.r) * t })
/** Smooth surface over rows of points. Seen from outside, columns go right and rows go up. */
export function tela(k: Kit, filas: readonly (readonly P3[])[], p: Color, dorso: Color | null = null): void {
  const o = k.malla('liso')
  const [n, m] = [filas.length, filas[0].length]
  const cerrada = Math.hypot(...[0, 1, 2].map((e) => filas[n >> 1][0][e] - filas[n >> 1][m - 1][e])) < 1e-5
  const normales = filas.map((fila, i) => fila.map((_, j): P3 => {
    const [i0, i1] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)]
    const [j0, j1] = cerrada ? [(j - 1 + m - 1) % (m - 1), (j + 1) % (m - 1)] : [Math.max(0, j - 1), Math.min(m - 1, j + 1)]
    const lado = Math.hypot(...[0, 1, 2].map((e) => fila[j1][e] - fila[j0][e])) > 1e-5 ? fila : filas[i === 0 ? 1 : i - 1]
    const u = V(...lado[j1]).sub(V(...lado[j0]))
    return u.cross(V(...filas[i1][j]).sub(V(...filas[i0][j]))).normalize().toArray()
  }))
  for (const [color, s] of [[p, 1], [dorso, -1]] as const) {
    if (!color) continue
    const base = o.nv
    filas.forEach((fila, i) => fila.forEach(([x, y, z], j) => {
      const [a, b, c] = normales[i][j]
      const e = s < 0 ? -0.004 : 0
      k.vert(o, x + a * e, y + b * e, z + c * e, a * s, b * s, c * s, 0, 0, typeof color === 'function' ? color(i, j) : color)
      if (!i || !j) return
      const v = base + i * m + j
      const w = v - m
      if (s > 0) { o.tri(w - 1, w, v); o.tri(w - 1, v, v - 1) } else { o.tri(w - 1, v, w); o.tri(w - 1, v - 1, v) }
    }))
  }
}
const anillo = (x: number, y: number, z: number, rx: number, rz: number, n: number, onda: (a: number) => number = () => 1): P3[] => Array.from({ length: n + 1 }, (_, j) => {
  const a = ((j % n) / n) * Math.PI * 2
  const [s, c] = [Math.sin(a), Math.cos(a)]
  const q = onda(a) / (Math.abs(s) ** 2.4 + Math.abs(c) ** 2.4) ** (1 / 2.4)
  return [x + s * rx * q, y, z + c * rz * q]
})
type Nudo = readonly [punto: THREE.Vector3, radio: number]
/** Round sleeve that follows its knots. Folds grow where it bends. */
export function manga(k: Kit, nudos: readonly Nudo[], p: Color, seg = 10, arruga = 0, dorso: Color | null = null): void {
  const filas = nudos.map(([q, r], i): P3[] => {
    const t = nudos[Math.min(nudos.length - 1, i + 1)][0].clone().sub(nudos[Math.max(0, i - 1)][0]).normalize()
    const v = t.clone().cross(Math.abs(t.z) > 0.8 ? V(1, 0, 0) : V(0, 0, 1)).normalize()
    const u = v.clone().cross(t)
    return Array.from({ length: seg + 1 }, (_, j) => {
      const a = ((j % seg) / seg) * Math.PI * 2
      const w = r * (1 + arruga * Math.sin(a * 2 + i * 2.1) * (i % 2 ? 1 : -0.6))
      return q.clone().addScaledVector(u, Math.cos(a) * w).addScaledVector(v, Math.sin(a) * w).toArray()
    })
  })
  tela(k, filas, p, dorso)
}
/** Knots along two bones, with a soft bend at the joint. */
export function dosHuesos(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, radios: readonly number[]): Nudo[] {
  const curva = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.55), b, b.clone().lerp(c, 0.45), c])
  return radios.map((r, i) => [curva.getPoint(i / (radios.length - 1)), r])
}

type Pelo = 'corto' | 'rodete' | 'suelto'
const carne = (a: P3, ra: number, b: P3, rb: number, ancho = 1): Carne => ({ h: 'cabeza', a, ra, b, rb, ancho })
const espejo = (f: (s: number) => Carne[]) => [...f(1), ...f(-1)]
/** Skull, jaw, nose, ears and neck in one skin. Origin at the chin, front +z. */
const CRANEO: readonly Carne[] = [
  carne([0, 0.146, -0.032], 0.078, [0, 0.138, 0.012], 0.074, 0.96), carne([0, 0.1, 0.024], 0.06, [0, 0.055, 0.038], 0.044, 0.98), carne([0, 0.019, 0.068], 0.02, [0, 0.03, 0.066], 0.024),
  carne([0, 0.06, -0.026], 0.053, [0, -0.07, -0.034], 0.056), carne([0, 0.124, 0.081], 0.008, [0, 0.086, 0.1], 0.0105), carne([0, 0.053, 0.076], 0.017, [0, 0.041, 0.076], 0.015),
  ...espejo((s) => [
    carne([s * 0.05, 0.06, -0.002], 0.024, [s * 0.014, 0.02, 0.062], 0.019), carne([s * 0.01, 0.131, 0.077], 0.012, [s * 0.046, 0.13, 0.058], 0.012), carne([s * 0.043, 0.089, 0.05], 0.022, [s * 0.03, 0.074, 0.062], 0.018),
    carne([s * 0.044, 0.078, 0.022], 0.031, [s * 0.03, 0.052, 0.04], 0.027), carne([s * 0.011, 0.082, 0.096], 0.008, [s * 0.012, 0.084, 0.088], 0.009),
  ]),
]
const MELENAS: Record<Pelo, readonly Carne[]> = {
  corto: [carne([0, 0.153, -0.036], 0.081, [0, 0.156, 0.012], 0.075, 0.98), carne([0, 0.11, -0.04], 0.07, [0, 0.05, -0.045], 0.054, 1.02)],
  rodete: [carne([0, 0.153, -0.04], 0.083, [0, 0.158, 0.014], 0.075, 0.98), carne([0, 0.11, -0.042], 0.072, [0, 0.05, -0.045], 0.055, 1.02)],
  suelto: [carne([0, 0.153, -0.04], 0.085, [0, 0.159, 0.014], 0.078, 1), ...espejo((s) => [carne([s * 0.055, 0.13, -0.045], 0.044, [s * 0.066, -0.02, -0.052], 0.032, 0.9)]), carne([0, 0.1, -0.075], 0.062, [0, -0.06, -0.085], 0.058, 1.35)],
}
const suave = THREE.MathUtils.smoothstep
const CUMBRE = 0.15
/** Casts one ray from the axis of the head onto its skin. Above the eyes `alto` keeps growing over the dome. */
function rayo(l: readonly Carne[], blando: number, a: number, alto: number): P3 {
  const e = Math.max(0, alto - CUMBRE) / 0.08
  const [y, dx, dy, dz] = [Math.min(alto, CUMBRE), Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
  const eje = y < 0.02 ? -0.03 : -0.01
  let t = 0.15
  for (let i = 0; i < 14; i++) t -= campo(l, dx * t, y + dy * t, eje + dz * t, blando) * 0.9
  return [dx * t, y + dy * t, eje + dz * t]
}
const CIMA = CUMBRE + (Math.PI / 2) * 0.08
const vuelta = (lados: readonly number[]) => [...lados, ...lados.slice(1, -1).map((a) => Math.PI * 2 - a).reverse(), Math.PI * 2]
const CARA = vuelta([0, 0.11, 0.24, 0.42, 0.66, 0.95, 1.4, 2.1, Math.PI])
const caraFilas = [-0.07, -0.005, 0.008, 0.024, 0.038, 0.0445, 0.05, 0.059, 0.076, 0.084, 0.094, 0.108, 0.122, 0.134, 0.15, 0.185]
const NACE: Record<Pelo, readonly P2[]> = {
  corto: [[0, 0.184], [0.35, 0.183], [0.62, 0.186], [0.85, 0.172], [1.02, 0.14], [1.16, 0.1], [1.32, 0.1], [1.45, 0.122], [1.75, 0.122], [1.95, 0.085], [2.3, 0.06], [Math.PI, 0.052]],
  rodete: [[0, 0.188], [0.35, 0.184], [0.62, 0.176], [0.85, 0.164], [1.02, 0.145], [1.16, 0.12], [1.32, 0.115], [1.45, 0.125], [1.75, 0.122], [1.95, 0.09], [2.3, 0.066], [Math.PI, 0.06]],
  suelto: [[0, 0.19], [0.35, 0.182], [0.62, 0.172], [0.8, 0.15], [0.93, 0.105], [1.05, 0.05], [1.18, 0], [1.4, -0.045], [1.75, -0.06], [2.1, -0.064], [2.6, -0.068], [Math.PI, -0.07]],
}
const MECHON = [0, 0.07, 0.2, 0.42, 0.66, 0.86, 1]
/** The hair starts flush with the skin along its own line, so it has no edge. */
function melena(nombre: Pelo): P3[][] {
  const nace = NACE[nombre]
  const giros = vuelta(nace.map(([a]) => a))
  return MECHON.map((v) => giros.map((a, j) => {
    const h = nace[j < nace.length ? j : giros.length - 1 - j][1]
    const [alto, crece] = [h + (CIMA - h) * v, suave(v, 0, nombre === 'suelto' ? 0.07 : 0.2)]
    const p = rayo(CRANEO, 0.028, a, alto)
    const q = rayo(MELENAS[nombre], 0.03, a, alto)
    const raya = nombre === 'corto' ? 0 : 0.004 * suave(0.2 - Math.min(a, Math.PI * 2 - a), 0, 0.2) * suave(alto, 0.19, 0.2)
    return [0, 1, 2].map((e) => p[e] + (q[e] - p[e]) * (nombre === 'suelto' && alto < 0.1 ? 1 : crece) + [Math.sin(a), 0, Math.cos(a)][e] * 0.0022 - (e === 1 ? raya : 0)) as unknown as P3
  }))
}
function mano(k: Kit, s: number, p: Pintura): void {
  const palma = [[-0.03, 0.019, 0.016, 0], [-0.012, 0.025, 0.017, 0], [0.012, 0.034, 0.016, 0.001], [0.034, 0.036, 0.013, 0], [0.044, 0.03, 0.006, -0.002]] as const
  tela(k, palma.map(([z, a, b, y]) => Array.from({ length: 7 }, (_, j): P3 => { const t = ((j % 6) / 6) * Math.PI * 2; return [Math.cos(t) * a, y + Math.sin(t) * b, z] })), p)
  const dedo = (nudos: readonly Nudo[]) => manga(k, nudos, (i) => tono(p, i > 1 ? 1.05 : 0.95), 4)
  for (const d of [-1.5, -0.5, 0.5, 1.5]) { const l = 1 - Math.abs(d - 0.3) * 0.12; dedo([[V(d * 0.0175, 0.002, 0.03), 0.0095], [V(d * 0.018, -0.002, 0.03 + 0.036 * l), 0.0092], [V(d * 0.0175, -0.022, 0.03 + 0.048 * l), 0.0082], [V(d * 0.0165, -0.042, 0.03 + 0.036 * l), 0.0045]]) }
  dedo([[V(s * -0.022, -0.004, -0.012), 0.012], [V(s * -0.038, -0.014, 0.014), 0.0115], [V(s * -0.036, -0.026, 0.044), 0.0055]])
}

export interface Ropa { torso: Pintura; piernas: Pintura; piel: Pintura; pelo: Pintura; pollera?: Pintura; sombrero?: Pintura; delantal?: Pintura; panuelo?: Pintura; chaleco?: Pintura; bota?: Pintura; peinado?: Pelo; barba?: boolean; poncho?: Pintura; gorro?: Pintura; bronce?: boolean }
export interface Postura { izq?: P3; der?: P3; paso?: number; inclina?: number; soloTorso?: boolean; sentado?: boolean; mira?: number }

function pegar(k: Kit, g: THREE.BufferGeometry, color: (x: number, y: number, z: number) => Pintura): void {
  const o = k.malla('liso')
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
  const base = o.nv
  for (let i = 0; i < p.count; i++) k.vert(o, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), 0, 0, color(p.getX(i), p.getY(i), p.getZ(i)))
  for (let i = 0; i < g.index!.count; i += 3) o.tri(base + g.index!.getX(i), base + g.index!.getX(i + 1), base + g.index!.getX(i + 2))
}
const LABIO = pintura('#9a4a40', 0.5)
const GLOBO = new THREE.SphereGeometry(0.0122, 8, 5).rotateX(Math.PI / 2)
const OJO = pintura('#e9e2d8', 0.25)
const IRIS = pintura('#1d120c', 0.12)
let craneo: P3[][] | null = null
const melenas: Partial<Record<Pelo, P3[][]>> = {}
function cabeza(k: Kit, r: Ropa): void {
  const peinado = r.peinado ?? 'corto'
  const piel = tono(r.piel, 0.96)
  craneo ??= caraFilas.map((alto) => CARA.map((a) => rayo(CRANEO, 0.028, a, alto)))
  const filas = craneo
  tela(k, filas, (i, j) => {
    const [x, y, z] = filas[i][j]
    if (r.bronce) return piel
    const boca = suave(0.0095 - Math.abs(y - 0.047), 0, 0.004) * suave(0.027 - Math.abs(x), 0, 0.01) * suave(z, 0.075, 0.085)
    const sombra = r.barba ? suave(0.075 - y + Math.abs(x) * 0.5, 0, 0.02) * suave(z + Math.abs(x) * 0.6, 0.03, 0.05) * suave(y, -0.005, 0.012) : 0
    const rubor = suave(0.03 - Math.hypot(Math.abs(x) - 0.045, y - 0.085), 0, 0.03) * 0.16
    return mezcla(mezcla(mezcla(piel, r.pelo, sombra * 0.6), LABIO, boca * (peinado === 'corto' ? 0.45 : 0.75)), LABIO, rubor)
  })
  const pelos = melenas[peinado] ??= melena(peinado)
  tela(k, pelos, (i, j) => (r.bronce ? piel : mezcla(tono(r.pelo, 0.88 + 0.2 * Math.sin(j * 2.6 + i * 0.7)), piel, i || peinado === 'suelto' ? 0 : 0.45)))
  if (peinado !== 'suelto') for (const s of [-1, 1]) k.con(k.giro(s * 0.0745, 0.1, -0.012, s * 0.35, -0.12), () => tela(k, [[-0.031, 0.006, 0.004], [-0.022, 0.011, 0.008], [0, 0.013, 0.013], [0.018, 0.014, 0.016], [0.029, 0.01, 0.01], [0.032, 0.001, 0.001]].map(([y, a, b]) => anillo(s * (0.004 + y * 0.08), y, 0, a * 0.62, b, 6)), tono(r.piel, 0.9)))
  if (peinado === 'rodete') k.con(k.giro(0, 0.13, -0.128, 0, -1.2), () => tela(k, [[-0.03, 0.02], [-0.018, 0.036], [0.004, 0.041], [0.024, 0.032], [0.034, 0.001]].map(([y, q], i) => anillo(0, y, 0, q, q, 12, (a) => 1 + 0.05 * Math.sin(a * 5 + i))), (i, j) => tono(r.pelo, 0.9 + 0.15 * Math.sin(j * 2 + i * 2))))
  if (r.bronce) return
  for (const s of [-1, 1]) {
    k.con(k.giro(s * 0.0305, 0.1105, 0.0735, s * 0.12, 0.06), () => pegar(k, GLOBO, (_, __, z) => (z > 0.0098 ? IRIS : OJO)))
    tela(k, [0, 1, 2].map((i) => Array.from({ length: 6 }, (_, j): P3 => { const [a, t] = [((j - 2.5) / 2.5) * 1.15, i * 0.38 + 0.3]; return [s * 0.0305 + Math.sin(a) * 0.0145, 0.1105 + Math.sin(t) * 0.0145 * Math.cos(a * 0.8), 0.0735 + Math.cos(a) * Math.cos(t) * 0.0142] })), tono(r.piel, 0.86))
    tela(k, [0, 1].map((i) => Array.from({ length: 6 }, (_, j): P3 => { const u = s > 0 ? j / 5 : 1 - j / 5; return [s * (0.013 + u * 0.036), 0.1335 + Math.sin(u * 2.4) * 0.005 + i * (0.0075 - u * 0.004), 0.092 - u * u * 0.025 - i * 0.002] })), tono(r.pelo, 0.9))
  }
}
const ALA = [[0.108, 0.026], [0.15, 0.012], [0.186, 0.004], [0.19, 0.008], [0.186, 0.012], [0.15, 0.02], [0.104, 0.034], [0.099, 0.1], [0.082, 0.128], [0.04, 0.132], [0.001, 0.12]] as const
function sombreros(k: Kit, r: Ropa): void {
  const { sombrero, gorro } = r
  if (sombrero) k.con(k.giro(0, 0.152, -0.014, 0, -0.06), () => k.con(new THREE.Matrix4().makeScale(0.94, 1, 1.1), () => {
    k.torno('liso', ALA, 0, 0, 0, sombrero, 14, true).torno('liso', [[0.1055, 0.032], [0.1035, 0.052]], 0, 0, 0, tono(sombrero, 0.35), 14)
    k.torno('liso', [[0.001, 0.02], [0.108, 0.02]], 0, 0, 0, tono(sombrero, 0.5), 10)
  }))
  if (gorro) k.con(k.giro(0, 0.158, -0.02, 0, -0.16), () => tela(k, [[0, 0.09], [0.028, 0.093], [0.03, 0.09], [0.055, 0.106], [0.085, 0.1], [0.104, 0.07], [0.108, 0.001]].map(([y, q], i) => anillo(0, y, 0, q * 0.95, q * 1.1, 14, (a) => 1 + (i > 2 && i < 6 ? 0.035 * Math.sin(a * 7) : 0))), gorro))
}

const HOMBRO_Y = 1.4
function brazoVestido(k: Kit, s: number, destino: P3, r: Ropa, vuelto: boolean): void {
  const h = V(s * 0.148, HOMBRO_Y + 0.004, -0.006)
  const palma = V(s * 0.19 + destino[0], HOMBRO_Y + destino[1], destino[2])
  const hacia = palma.clone().sub(h)
  const cuelga = hacia.y < -0.42
  const muneca = palma.clone().addScaledVector(cuelga ? V(0, -1, 0.15).normalize() : hacia.clone().normalize(), -0.06)
  const d = muneca.clone().sub(h)
  const largo = Math.min(d.length(), 0.545)
  d.normalize()
  muneca.copy(h).addScaledVector(d, largo)
  const polo = V(s * (cuelga ? 0.35 : 0.55), -1, cuelga ? -1 : -0.45)
  polo.addScaledVector(d, -polo.dot(d)).normalize()
  const codo = h.clone().addScaledVector(d, largo / 2).addScaledVector(polo, Math.sqrt(Math.max(0, 0.28 ** 2 - (largo / 2) ** 2)))
  const puno = codo.clone().lerp(muneca, vuelto ? 0.12 : 0.93)
  const manga0 = dosHuesos(h, h.clone().lerp(codo, 0.96), puno, vuelto ? [0.045, 0.063, 0.061, 0.056, 0.053, 0.052, 0.052] : [0.045, 0.063, 0.06, 0.054, 0.051, 0.049, 0.045, 0.041, 0.037])
  manga0.unshift([h.clone().addScaledVector(h.clone().sub(codo).normalize(), 0.03), 0.001], [h.clone().addScaledVector(h.clone().sub(codo).normalize(), 0.024), 0.03])
  manga(k, manga0, (i, j) => tono(r.torso, 0.95 + 0.06 * Math.sin(i * 2.3 + j)), 7, 0.07)
  const antebrazo = muneca.clone().sub(codo).normalize()
  manga(k, [[puno.clone().addScaledVector(antebrazo, -0.012), vuelto ? 0.054 : 0.039], [puno.clone().addScaledVector(antebrazo, 0.014), vuelto ? 0.055 : 0.04], [puno.clone().addScaledVector(antebrazo, 0.016), 0.026]], tono(r.torso, 0.88), 7)
  manga(k, [[codo.clone().lerp(muneca, vuelto ? 0.1 : 0.85), 0.043], [codo.clone().lerp(muneca, vuelto ? 0.45 : 0.93), vuelto ? 0.041 : 0.03], [muneca, 0.027], [muneca.clone().addScaledVector(antebrazo, 0.03), 0.026]], r.piel, 7)
  const dedos = cuelga ? V(0, -1, 0.12).normalize() : antebrazo.clone().lerp(palma.clone().sub(muneca).normalize(), 0.5).normalize()
  const dorso = cuelga ? V(s, 0, 0.35) : V(s * 0.45, 0.9, 0.1)
  dorso.addScaledVector(dedos, -dorso.dot(dedos)).normalize()
  const m = new THREE.Matrix4().makeBasis(dorso.clone().cross(dedos), dorso, dedos).setPosition(muneca.clone().addScaledVector(dedos, 0.055))
  k.con(m, () => mano(k, s, r.piel))
}
const SUELA = pintura('#15110f', 0.7)
const CUERO_ZAPATO = pintura('#2a1d16', 0.42)
export function calzado(k: Kit, x: number, y: number, z: number, giro: number, p: Pintura): void {
  k.en(x, y, z, giro, () => {
    const corte = (t: number, alto: number, ancho: number): P3[] => Array.from({ length: 8 }, (_, j) => { const a = ((j % 7) / 7) * Math.PI * 2; return [Math.cos(a) * ancho, 0.016 + Math.max(0, Math.sin(a)) ** 0.8 * alto, t] })
    tela(k, [corte(-0.07, 0.03, 0.004), corte(-0.064, 0.065, 0.03), corte(-0.045, 0.09, 0.037), corte(0, 0.1, 0.04), corte(0.1, 0.06, 0.046), corte(0.16, 0.045, 0.045), corte(0.192, 0.032, 0.032), corte(0.2, 0.002, 0.01)], (i, j) => tono(p, 0.9 + 0.12 * Math.sin(i + j)))
    const suela = [[-0.074, 0.012], [-0.06, 0.036], [0, 0.043], [0.05, 0.04], [0.12, 0.05], [0.17, 0.046], [0.2, 0.026], [0.208, 0.006]] as const
    const lado = [...suela.map(([q, w]): P2 => [w, q]), ...suela.map(([q, w]): P2 => [-w, q]).reverse()]
    k.prisma('liso', [...lado].reverse(), 0, 0.02, SUELA)
  })
}
function piernas(k: Kit, r: Ropa, q: Postura): void {
  const paso = q.paso ?? 0.05
  for (const s of [-1, 1]) {
    const avance = s * paso
    const [cadera, rodilla, tobillo] = q.sentado
      ? [V(s * 0.085, 0.95, 0.02), V(s * 0.115, 0.955, 0.42), V(s * 0.12, 0.5, 0.44)]
      : [V(s * 0.088, 0.92, 0), V(s * 0.1, 0.5, avance * 0.7 + 0.035), V(s * 0.108, 0.085, avance)]
    const p = r.pollera ? r.piel : r.piernas
    const radios = r.pollera ? [0.08, 0.075, 0.064, 0.056, 0.052, 0.053, 0.046, 0.036, 0.032] : r.bota ? [0.092, 0.098, 0.094, 0.086, 0.082, 0.08, 0.078, 0.07, 0.05] : [0.092, 0.09, 0.08, 0.07, 0.064, 0.061, 0.059, 0.057, 0.058]
    const fin = r.bota && !r.pollera ? rodilla.clone().lerp(tobillo, 0.45) : r.pollera ? tobillo : tobillo.clone().add(V(0, -0.03, 0.008))
    manga(k, dosHuesos(cadera, rodilla, fin, radios), (i, j) => tono(p, r.pollera ? 1 : 0.94 + 0.07 * Math.sin(i * 1.9 + j * 1.3)), 8, r.pollera ? 0 : 0.05)
    if (r.bota) manga(k, [[rodilla.clone().lerp(tobillo, 0.24), 0.08], [rodilla.clone().lerp(tobillo, 0.3), 0.078], [rodilla.clone().lerp(tobillo, 0.65), 0.058], [tobillo.clone().add(V(0, 0.05, 0)), 0.045], [tobillo.clone().add(V(0, -0.02, 0.01)), 0.046]], r.bota, 10, 0.03)
    calzado(k, tobillo.x, tobillo.y - 0.085, tobillo.z, s * 0.16, r.bronce ? r.piel : r.bota ?? CUERO_ZAPATO)
  }
}

const BUSTO = [[0.83, 0.192, 0.138, 0], [0.9, 0.189, 0.134, 0], [0.97, 0.172, 0.12, 0.002], [1.06, 0.155, 0.112, 0.006], [1.16, 0.163, 0.115, 0.008], [1.26, 0.177, 0.122, 0.006], [1.34, 0.186, 0.118, 0], [1.4, 0.183, 0.104, -0.006], [1.44, 0.152, 0.088, -0.012], [1.468, 0.105, 0.075, -0.018], [1.49, 0.069, 0.066, -0.02]] as const
const FONDO = pintura('#2a2523', 0.9)
function frente(y: number, x: number): number {
  const i = Math.max(1, BUSTO.findIndex((q) => q[0] >= y))
  const [a, b] = [BUSTO[i - 1], BUSTO[i]]
  const t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1)
  const [rx, rz, z] = [1, 2, 3].map((e) => a[e] + (b[e] - a[e]) * t)
  return z + rz * Math.max(0, 1 - Math.min(1, Math.abs(x) / rx) ** 2.4) ** (1 / 2.4)
}
function torso(k: Kit, r: Ropa, q: Postura): void {
  const mujer = r.peinado === 'rodete' || r.peinado === 'suelto'
  const pliegue = (y: number, i: number) => (a: number) => 1 + 0.02 * Math.sin(a * 5 + i * 1.7) * suave(1.32 - y, 0, 0.2) + (mujer ? 0.09 * suave(0.075 - Math.abs(y - 1.27), 0, 0.075) * suave(Math.cos(a), 0.3, 0.8) - 0.07 * suave(0.12 - Math.abs(y - 1.07), 0, 0.12) : 0)
  const metida = !!r.pollera || !!r.chaleco || !!r.bota
  tela(k, BUSTO.slice(metida ? 2 : q.sentado ? 1 : 0).map(([y, rx, rz, z], i) => anillo(0, y, z, rx, rz, 14, pliegue(y, i))), (i, j) => tono(r.torso, 0.95 + 0.07 * Math.sin(i * 1.4 + j * 0.9)))
  if (!r.pollera) tela(k, [q.sentado ? [0.885, 0.13, 0.1] : [0.79, 0.1, 0.08], [q.sentado ? 0.9 : 0.84, 0.168, 0.118], [0.92, 0.172, 0.12], [0.955, 0.168, 0.118]].map(([y, rx, rz]) => anillo(0, y, 0, rx, rz, 16)), r.piernas)
  if (r.bronce) return
  for (const s of [-1, 1]) {
    const cuello = tono(r.torso, 1.08)
    tela(k, [0, 1, 2].map((i) => Array.from({ length: 6 }, (_, j): P3 => {
      const a = (s > 0 ? j : j - 5) * 0.629
      const q = [0.07, 0.069, 0.09][i]
      return [Math.sin(a) * q, [1.484, 1.516, 1.476 - Math.max(0, Math.cos(a)) * 0.026][i], -0.02 + Math.cos(a) * (q + (i === 2 ? 0.012 : 0))]
    })), cuello, cuello)
  }
  const tira = r.chaleco ?? r.torso
  if (!r.delantal && !r.poncho) {
    tela(k, Array.from({ length: 7 }, (_, i) => { const y = 0.92 + i * 0.087; return [-0.014, 0.014].map((x): P3 => [x, y, frente(y, x) + 0.007]) }), tono(tira, 0.86))
    for (let i = 0; i < 5; i++) { const y = 0.99 + i * 0.1; k.con(k.giro(0, y, frente(y, 0) + 0.009, 0, Math.PI / 2), () => k.torno('liso', [[0.0065, 0], [0.005, 0.003], [0.0001, 0.003]], 0, 0, 0, LOZA, 7)) }
  }
  if (r.chaleco) chaleco(k, r.chaleco)
  if (metida && !r.pollera) {
    tela(k, [0.925, 0.96].map((y) => anillo(0, y, 0.002, 0.186, 0.134, 18)), tono(r.bota ?? FONDO, 0.8))
    k.con(k.giro(0, 0.942, 0.135, 0, Math.PI / 2), () => k.torno('liso', [[0.032, 0], [0.028, 0.006], [0.0001, 0.007]], 0, 0, 0, PLATA, 12))
  }
}
function chaleco(k: Kit, p: Pintura): void {
  const filas = BUSTO.slice(1, 9).map(([y, rx, rz, z]) => Array.from({ length: 21 }, (_, j): P3 => {
    const abre = 0.12 + Math.max(0, y - 1.14) * 1.7
    const a = abre + (j / 20) * (Math.PI * 2 - abre * 2)
    const [s, c] = [Math.sin(a), Math.cos(a)]
    const q = 1.045 / (Math.abs(s) ** 2.4 + Math.abs(c) ** 2.4) ** (1 / 2.4)
    return [s * rx * q * (y > 1.36 ? 0.93 : 1), y, z + c * (rz + 0.006) * q]
  }))
  tela(k, filas, (i, j) => tono(p, j === 0 || j === 20 ? 0.7 : 0.96 + 0.05 * Math.sin(i + j)), FONDO)
}
function delantal(k: Kit, p: Pintura): void {
  const filas = Array.from({ length: 7 }, (_, i): P3[] => {
    const y = 0.56 + i * 0.135
    const medio = y < 0.98 ? 0.185 : 0.165 - (y - 0.98) * 0.16
    return Array.from({ length: 9 }, (_, j): P3 => { const x = (j / 4 - 1) * medio; return [x, y, (y < 0.92 ? 0.128 - (x / 0.24) ** 2 * 0.09 : frente(y, x) + 0.013) + (y < 0.95 ? 0.01 * Math.sin(x * 48) * (0.95 - y) * 2.2 : 0)] })
  })
  tela(k, filas, (i, j) => tono(p, i === 0 || i === 6 ? 0.82 : 0.96 + 0.04 * Math.sin(i * 2 + j)))
  tela(k, [0.955, 0.985].map((y) => anillo(0, y, 0.003, 0.171, 0.128, 14)), tono(p, 0.84))
  for (const s of [-1, 1]) manga(k, [[V(s * 0.1, 1.36, frente(1.36, 0.1) + 0.012), 0.009], [V(s * 0.088, 1.43, 0.072), 0.009], [V(s * 0.07, 1.492, 0.01), 0.009], [V(s * 0.04, 1.5, -0.075), 0.009]], tono(p, 0.84), 5)
}
const CORDERO = pintura('#d9d0bd', 0.95)
function poncho(k: Kit, p: Pintura, borde: Pintura, ancho = 1, largo = 0): void {
  const filas = [[0.82 - largo, 0.38, 0.29], [0.85 - largo, 0.384, 0.288], [0.86 - largo, 0.383, 0.286], [0.94 - largo * 0.8, 0.375, 0.27], [1.05 - largo * 0.5, 0.35, 0.245], [1.18, 0.315, 0.215], [1.3, 0.265, 0.178], [1.39, 0.212, 0.142], [1.445, 0.15, 0.108], [1.482, 0.09, 0.085], [1.505, 0.077, 0.078]]
  tela(k, filas.map(([y, rx, rz], i) => anillo(0, y, -0.008, rx * ancho, rz, 30, (a) => 1 + 0.07 * Math.sin(a * 6 + 0.8) * suave(7 - i, 0, 7) + 0.03 * Math.sin(a * 11) * suave(5 - i, 0, 5)).map(([x, q, z]): P3 => [x, q - (i < 6 ? 0.12 * (Math.abs(z) / 0.3) * (1 - i / 6) : 0), z])), (i, j) => tono(i < 2 || i === 10 ? borde : p, (j % 15 === 4 ? 0.7 : 0.95) + 0.05 * Math.sin(j * 1.7 + i)), tono(p, 0.55))
}
function pollera(k: Kit, p: Pintura, vuelo = 1): void {
  tela(k, [[0.32, 0.31], [0.33, 0.312], [0.45, 0.285], [0.6, 0.25], [0.75, 0.21], [0.88, 0.196], [0.97, 0.184], [1.03, 0.172]].map(([y, q], i) => anillo(0, y, 0, q * (1 + (vuelo - 1) * suave(1 - y, 0, 0.7)), q * 0.86 * (1 + (vuelo - 1) * suave(1 - y, 0, 0.7)), 36, (a) => 1 + 0.06 * Math.sin(a * 9) * suave(7 - i, 0, 7))), (i, j) => tono(p, (i < 2 ? 0.75 : 0.95) + 0.08 * Math.cos(j * 1.57)), tono(p, 0.55))
}
function panuelo(k: Kit, p: Pintura): void {
  tela(k, [[1.468, 0.088], [1.49, 0.09], [1.512, 0.078]].map(([y, q], i) => anillo(0, y, -0.012, q, q * 1.02, 16, (a) => 1 + 0.05 * Math.sin(a * 6 + i))), p)
  for (const s of [-1, 1]) tela(k, [0, 1, 2, 3].map((i) => [-1, 0, 1].map((j): P3 => [s * 0.012 + s * (3 - i) * 0.013 + j * (0.009 + (3 - i) * 0.008), 1.36 + i * 0.036, 0.1 - (i > 2 ? 0.014 : 0) + (j ? 0 : 0.01)])), p, tono(p, 0.7))
}
/** Whole person in one skin per part: 1.72 m tall, feet at the origin, front +z. */
export function gente(k: Kit, x: number, y: number, z: number, giro: number, r: Ropa, q: Postura = {}): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(q.inclina ?? 0, giro, 0, 'YXZ')).setPosition(x, y, z)
  const mira = q.mira ?? Math.sin(x * 12.7 + z * 7.1) * 0.3
  k.con(m, () => {
    if (!q.soloTorso) piernas(k, r, q)
    torso(k, r, q)
    if (r.pollera) pollera(k, r.pollera, q.paso && Math.abs(q.paso) > 0.1 ? 1.35 : 1)
    if (r.delantal) delantal(k, r.delantal)
    if (r.panuelo) panuelo(k, r.panuelo)
    k.con(k.giro(0, 1.5, 0.008, mira, 0.05), () => { cabeza(k, r); sombreros(k, r) })
    const vuelto = !!r.delantal
    brazoVestido(k, -1, q.izq ?? [-0.06, -0.56, 0.05], r, vuelto)
    brazoVestido(k, 1, q.der ?? [0.06, -0.56, 0.05], r, vuelto)
    if (r.poncho) poncho(k, r.poncho, r.bronce ? r.poncho : CORDERO)
  })
}
const CANO = pintura('#8b9092', 0.42, 0.65)
export const PLATA = pintura('#c9c8c3', 0.26, 0.92)
const LATON = pintura('#a8843f', 0.34, 0.85)
const NEGRO = pintura('#1b1918', 0.45)
const VINILO = pintura('#101012', 0.28)
const [YERBA, CUERO, SUELA_CLARA] = [pintura('#7d8240', 1), pintura('#6e4327', 0.55), pintura('#a3754a', 0.7)]
const CALABAZAS = ['#6b3a1f', '#4a2616', '#8a5a30', '#2c1c16', '#7d2f22'].map((c) => pintura(c, 0.42))
const SIFONES = ['#4f8f9c', '#6aa27c', '#4b6ea0', '#a9c4c0'].map((c) => pintura(c, 0.08, 0.15))
const TAPAS = ['#6e2f2a', '#2f4a5a', '#b49a68', '#3d5140', '#513524', '#8d6a35', '#c4b9a0', '#4b3a55'].map((c) => pintura(c, 0.78))
const [PAPEL, ESFERA] = [pintura('#d8ccb0', 0.95), pintura('#e6dcc4', 0.5)]
const [MASA, DORADA] = [pintura('#d39a4e', 0.6), pintura('#a8652a', 0.6)]
const [QUESO, CASCARA] = [pintura('#e6cf8d', 0.6), pintura('#b98f45', 0.7)]
const SALAMES = ['#7a3a30', '#8d4a3b', '#6a2f29'].map((c) => pintura(c, 0.75))
const DULCES = ['#7a3a16', '#a34a1a', '#8a1f26', '#c98a2a'].map((c) => pintura(c, 0.12))
const PONCHOS = [['#7d2b25', '#1f1a1a'], ['#39434f', '#cfc6b2'], ['#8c6f4c', '#e0d6c0'], ['#2f4438', '#c8b48a'], ['#5c3a2c', '#d2a56a']].map(([a, b]) => [pintura(a, 1), pintura(b, 1)] as const)

function matero(k: Kit, x: number, y: number, z: number, p: Pintura, giro: number) {
  k.en(x, y, z, giro, () => {
    k.torno('liso', [[0.02, 0], [0.036, 0.016], [0.044, 0.046], [0.037, 0.076], [0.031, 0.094]], 0, 0, 0, p, 8, true)
    k.torno('liso', [[0.034, 0.088], [0.036, 0.109], [0.028, 0.108]], 0, 0, 0, PLATA, 8, true)
    k.torno('liso', [[0.03, 0.102], [0.001, 0.106]], 0, 0, 0, YERBA, 6)
    manga(k, [[V(0.004, 0.09, 0), 0.0032], [V(0.032, 0.18, 0), 0.003], [V(0.05, 0.196, 0), 0.0036]], PLATA, 3)
  })
}
function termo(k: Kit, x: number, y: number, z: number, p: Pintura) {
  k.torno('liso', [[0.045, 0], [0.047, 0.008], [0.047, 0.2], [0.043, 0.222], [0.031, 0.24]], x, y, z, p, 10, true)
  k.torno('liso', [[0.034, 0.236], [0.035, 0.24], [0.035, 0.29], [0.031, 0.298], [0.001, 0.3]], x, y, z, PLATA, 10)
  manga(k, [[V(x + 0.045, y + 0.19, z), 0.006], [V(x + 0.078, y + 0.18, z), 0.006], [V(x + 0.078, y + 0.09, z), 0.006], [V(x + 0.045, y + 0.08, z), 0.006]], NEGRO, 5)
}
function sifon(k: Kit, x: number, y: number, z: number, p: Pintura) {
  k.torno('liso', [[0.001, 0.002], [0.044, 0], [0.047, 0.012], [0.047, 0.17], [0.041, 0.2], [0.022, 0.232], [0.018, 0.25]], x, y, z, p, 8, true)
  k.torno('liso', [[0.021, 0.246], [0.024, 0.25], [0.016, 0.295], [0.017, 0.308], [0.001, 0.312]], x, y, z, PLATA, 7)
  manga(k, [[V(x, y + 0.29, z), 0.008], [V(x, y + 0.294, z + 0.04), 0.008], [V(x, y + 0.262, z + 0.056), 0.006]], PLATA, 5)
  manga(k, [[V(x, y + 0.306, z - 0.01), 0.006], [V(x, y + 0.322, z - 0.035), 0.006], [V(x, y + 0.3, z - 0.062), 0.004]], PLATA, 5)
}
function quinque(k: Kit, x: number, y: number, z: number) {
  k.torno('liso', [[0.055, 0], [0.057, 0.008], [0.03, 0.022], [0.016, 0.045], [0.022, 0.06], [0.05, 0.085], [0.054, 0.108], [0.038, 0.13], [0.026, 0.138], [0.028, 0.155]], x, y, z, LATON, 8, true)
  k.torno('liso', [[0.022, 0.152], [0.036, 0.185], [0.034, 0.21], [0.02, 0.245], [0.018, 0.315]], x, y, z, ESFERA, 8, true)
}
function libros(k: Kit, x: number, y: number, z: number, n: number, rng: Rng, giro: number) {
  let alto = y
  for (let i = 0; i < n; i++) {
    const [w, d, h] = [0.13 + rng() * 0.05, 0.19 + rng() * 0.04, 0.022 + rng() * 0.022]
    k.en(x, alto, z, giro + (rng() - 0.5) * 0.5, () => {
      const p = pick(rng, TAPAS)
      k.tramo('liso', -w / 2, w / 2, 0, 0.003, -d / 2, d / 2, p, 'XxZz').tramo('liso', -w / 2, w / 2, h - 0.003, h, -d / 2, d / 2, p).tramo('liso', -w / 2, w / 2 - 0.006, 0.003, h - 0.003, -d / 2 + 0.005, d / 2 - 0.005, PAPEL, 'XZz')
      manga(k, [[V(-w / 2, h / 2, d / 2), h / 2], [V(-w / 2, h / 2, -d / 2), h / 2]], p, 6)
    })
    alto += h
  }
}
function vinilos(k: Kit, x: number, y: number, z: number, rng: Rng) {
  k.tramo('liso', x - 0.17, x + 0.17, y, y + 0.012, z - 0.12, z + 0.14, PINO, 'XxZzY')
  for (const q of [z - 0.12, z + 0.14]) for (const h of [0.03, 0.09, 0.15]) k.tramo('liso', x - 0.17, x + 0.17, y + h - 0.022, y + h + 0.022, q - 0.005, q + 0.005, PINO)
  for (const s of [-1, 1]) k.tramo('liso', x + s * 0.17 - 0.005, x + s * 0.17 + 0.005, y, y + 0.17, z - 0.12, z + 0.14, PINO)
  for (let i = 0; i < 7; i++) k.con(k.giro(x + (rng() - 0.5) * 0.012, y + 0.166, z - 0.09 + i * 0.031, 0, -0.2), () => k.caja('liso', 0, 0, 0, 0.305, 0.305, 0.005, i === 6 ? TAPAS[1] : pick(rng, TAPAS), 'ZYXx'))
  k.con(k.giro(x + 0.03, y + 0.2, z + 0.112, 0, Math.PI / 2 - 0.2), () => k.torno('liso', [[0.15, 0], [0.148, 0.002], [0.052, 0.002]], 0, 0, 0, VINILO, 18).torno('liso', [[0.052, 0.0025], [0.001, 0.0026]], 0, 0, 0, TAPAS[0], 10))
}
function gramofono(k: Kit, x: number, y: number, z: number) {
  k.tramo('liso', x - 0.15, x + 0.15, y, y + 0.018, z - 0.15, z + 0.15, MADERA).tramo('liso', x - 0.135, x + 0.135, y + 0.018, y + 0.12, z - 0.135, z + 0.135, tono(MADERA, 1.35), 'XxZz').tramo('liso', x - 0.15, x + 0.15, y + 0.12, y + 0.135, z - 0.15, z + 0.15, MADERA)
  k.torno('liso', [[0.118, 0.137], [0.116, 0.143], [0.001, 0.144]], x, y, z, VINILO, 18).torno('liso', [[0.04, 0.1445], [0.001, 0.145]], x, y, z, TAPAS[0], 12)
  manga(k, [[V(x + 0.03, y + 0.155, z + 0.05), 0.009], [V(x + 0.06, y + 0.2, z - 0.06), 0.011], [V(x + 0.03, y + 0.25, z - 0.15), 0.014], [V(x, y + 0.36, z - 0.13), 0.018]], LATON, 7)
  k.con(k.giro(x, y + 0.35, z - 0.14, -0.25, 0.95), () => {
    const petalo = (r: number, h: number, i: number) => anillo(0, h, 0, r, r, 14, (a) => 1 + 0.018 * i * Math.abs(Math.sin(a * 3.5)))
    const campana = [[0.018, 0], [0.03, 0.08], [0.055, 0.17], [0.1, 0.25], [0.17, 0.305], [0.205, 0.312]].map(([r, h], i) => petalo(r, h, i))
    tela(k, campana, (i, j) => tono(LATON, i > 4 ? 0.8 : j % 2 ? 1 : 0.84), (i) => tono(i < 3 ? NEGRO : LATON, 0.9))
  })
  manga(k, [[V(x + 0.135, y + 0.07, z), 0.005], [V(x + 0.19, y + 0.07, z), 0.005], [V(x + 0.195, y + 0.02, z + 0.02), 0.005]], PLATA, 5)
}
function tetera(k: Kit, x: number, y: number, z: number) {
  k.torno('liso', [[0.13, 0.004], [0.15, 0.008], [0.152, 0.012], [0.128, 0.008], [0.001, 0.007]], x, y, z, PLATA, 14, true)
  k.torno('liso', [[0.03, 0.01], [0.034, 0.02], [0.062, 0.045], [0.066, 0.078], [0.046, 0.112], [0.04, 0.118], [0.03, 0.13], [0.008, 0.138], [0.011, 0.15], [0.001, 0.156]], x, y, z, PLATA, 9, true)
  manga(k, [[V(x + 0.055, y + 0.055, z), 0.011], [V(x + 0.09, y + 0.075, z), 0.008], [V(x + 0.112, y + 0.118, z), 0.006]], PLATA, 7)
  manga(k, [[V(x - 0.05, y + 0.1, z), 0.005], [V(x - 0.1, y + 0.106, z), 0.005], [V(x - 0.102, y + 0.05, z), 0.005], [V(x - 0.056, y + 0.045, z), 0.005]], NEGRO, 6)
  for (const s of [-1, 1]) k.torno('liso', [[0.012, 0.008], [0.026, 0.02], [0.028, 0.045], [0.026, 0.045], [0.02, 0.018]], x + s * 0.085, y, z + 0.075, PLATA, 7, true)
}
function telefono(k: Kit, x: number, y: number, z: number, giro: number) {
  k.en(x, y, z, giro, () => {
    tela(k, [[0, 0.1, 0.088], [0.02, 0.098, 0.085], [0.05, 0.08, 0.066], [0.08, 0.055, 0.042], [0.095, 0.05, 0.034], [0.096, 0.001, 0.001]].map(([h, a, b]) => anillo(0, h, -h * 0.25, a, b, 10)), NEGRO)
    k.con(k.giro(0, 0.045, 0.055, 0, 0.85), () => { k.torno('liso', [[0.04, 0], [0.038, 0.008], [0.016, 0.009], [0.001, 0.01]], 0, 0, 0, PLATA, 12); for (let i = 0; i < 7; i++) k.torno('liso', [[0.006, 0.0105], [0.0001, 0.0106]], Math.sin(i * 0.75) * 0.028, 0, Math.cos(i * 0.75) * 0.028, NEGRO, 4) })
    manga(k, [[V(-0.105, 0.105, -0.022), 0.024], [V(-0.085, 0.112, -0.022), 0.023], [V(-0.06, 0.126, -0.022), 0.011], [V(0, 0.132, -0.022), 0.011], [V(0.06, 0.126, -0.022), 0.011], [V(0.085, 0.112, -0.022), 0.023], [V(0.105, 0.105, -0.022), 0.024]], NEGRO, 6)
  })
}
function marcoViejo(k: Kit, x: number, y: number, w: number, h: number, p: Pintura, rng: Rng, tipo: number) {
  k.con(k.giro(x, y, FONDO_Z + 0.02, 0, 0.05), () => {
    const perfil = [[0, 0.012], [0.012, 0.024], [0.03, 0.026], [0.042, 0.014], [0.05, 0.008]] as const
    for (const [a, b, g] of [[w, h, 0], [h, w, 1], [w, h, 2], [h, w, 3]] as const) k.con(new THREE.Matrix4().makeRotationZ((g * Math.PI) / 2), () => tela(k, perfil.map(([e, c]) => [-1, 1].map((s): P3 => [s * (a / 2 - e), -b / 2 + e, c])), (i) => tono(p, [0.7, 1.05, 0.8, 1.1, 0.6][i])))
    const [a, b] = [w - 0.09, h - 0.09]
    if (tipo === 0) tela(k, [0, 0.35, 0.42, 0.5, 1].map((v) => Array.from({ length: 9 }, (_, j): P3 => [(j / 8 - 0.5) * a, (v - 0.5) * b, 0.006])), (i, j) => mezcla(mezcla(TELA_CIELO, PAPEL, i === 3 ? 0.7 : 0.1), i < 2 ? HOJA : HIERRO, i < 3 ? 0.55 + 0.3 * Math.sin(j * 2.1 + w * 40) : 0))
    else if (tipo === 1) k.caja('liso', 0, 0, 0.004, a, b, 0.004, ESPEJO, 'Z')
    else {
      k.caja('liso', 0, 0, 0.004, a, b, 0.004, tono(MADERA, 1.2), 'Z')
      const r = Math.min(a, b) * 0.44
      k.con(k.giro(0, 0, 0.007, 0, Math.PI / 2), () => k.torno('liso', [[r + 0.012, 0], [r + 0.008, 0.012], [r, 0.008]], 0, 0, 0, LATON, 16).torno('liso', [[r, 0.006], [0.001, 0.007]], 0, 0, 0, ESFERA, 14))
      for (let i = 0; i < 12; i++) k.con(new THREE.Matrix4().makeRotationZ((i * Math.PI) / 6), () => k.caja('liso', 0, r * 0.84, 0.0155, 0.006, r * (i % 3 ? 0.1 : 0.2), 0.001, NEGRO, 'Z'))
      const hora = rng() * 6
      for (const [l, g, e] of [[0.72, hora * 12, 0.006], [0.5, hora, 0.009]] as const) k.con(new THREE.Matrix4().makeRotationZ(g), () => k.caja('liso', 0, r * l * 0.42, 0.017, e, r * l, 0.001, NEGRO, 'Z'))
    }
  })
}
const TELA_CIELO = pintura('#9aa6a2', 0.7)
const ESPEJO = pintura('#aebabd', 0.06, 0.95)
const FONDO_Z = -0.79
function ponchoColgado(k: Kit, x: number, y: number, [p, raya]: readonly [Pintura, Pintura]) {
  const cortes = [0, 0.045, 0.05, 0.085, 0.09, 0.16, 0.165, 0.2, 0.205, 0.6, 1]
  tela(k, cortes.map((v) => Array.from({ length: 11 }, (_, j): P3 => { const u = j / 10 - 0.5; return [x + u * (0.36 + 0.05 * (1 - v)), y - 0.72 + v * 0.72, FONDO_Z + 0.055 + 0.02 * Math.sin(u * 21 + x * 9) * (1.15 - v * 0.75)] })), (i, j) => tono([2, 3, 6, 7].includes(i) ? raya : p, 0.95 + 0.07 * Math.sin(j * 1.7)))
  k.tubo('liso', V(x - 0.21, y, FONDO_Z + 0.055), V(x + 0.21, y, FONDO_Z + 0.055), 0.011, PINO, 7, 0.011, true)
}
function cintos(k: Kit, x: number, y: number, rng: Rng) {
  for (let i = 0; i < 4; i++) {
    const [u, p, l] = [x + (i - 1.5) * 0.062, pick(rng, [CUERO, SUELA_CLARA, NEGRO, CUERO]), 0.62 + rng() * 0.12]
    tela(k, [0, 0.03, 0.5, 1].map((v) => [-1, 0, 1].map((s): P3 => [u + s * (v ? 0.02 : 0.012), y - l + v * l, FONDO_Z + 0.05 + 0.012 * Math.sin(v * 4 + i) + (s ? 0 : 0.003)])), p)
    k.tubo('liso', V(u - 0.027, y + 0.012, FONDO_Z + 0.06), V(u + 0.027, y + 0.012, FONDO_Z + 0.06), 0.005, PLATA, 4).tubo('liso', V(u - 0.027, y - 0.03, FONDO_Z + 0.06), V(u + 0.027, y - 0.03, FONDO_Z + 0.06), 0.005, PLATA, 4)
    for (const s of [-1, 1]) k.tubo('liso', V(u + s * 0.027, y - 0.032, FONDO_Z + 0.06), V(u + s * 0.027, y + 0.014, FONDO_Z + 0.06), 0.005, PLATA, 4)
  }
}
function facon(k: Kit, x: number, y: number, z: number, giro: number) {
  k.en(x, y + 0.012, z, giro, () => {
    k.con(new THREE.Matrix4().makeScale(1, 0.5, 1), () => k.con(k.giro(0, 0, 0, 0, Math.PI / 2), () => k.torno('liso', [[0.001, -0.115], [0.012, -0.11], [0.0135, -0.06], [0.011, -0.012], [0.02, -0.006], [0.02, 0.002]], 0, 0, 0, PLATA, 6).torno('liso', [[0.0142, -0.085], [0.0142, -0.05]], 0, 0, 0, LATON, 6)))
    k.quad('liso', [-0.013, 0.004, 0], [-0.011, 0.001, 0.17], [0.002, 0.001, 0.225], [0.002, 0.005, 0], ACERO_HOJA).quad('liso', [0.002, 0.005, 0], [0.002, 0.001, 0.225], [0.011, 0.001, 0.15], [0.013, 0.001, 0], tono(ACERO_HOJA, 0.75))
  })
}
const ACERO_HOJA = pintura('#d3d6d7', 0.16, 0.95)
function empanada(k: Kit, x: number, y: number, z: number, giro: number, p: Pintura) {
  k.en(x, y, z, giro, () => {
    const N = 7
    const borde = (t: number, r: number, h: number): P3 => { const a = t * Math.PI; return [Math.cos(a) * r, h, -Math.sin(a) * r * 0.82 + 0.018] }
    tela(k, [[0.067, 0.002, 0.002], [0.066, 0.013, 0.004], [0.045, 0.03, 0], [0.012, 0.04, 0]].map(([r, h, pliegue]) => Array.from({ length: N + 1 }, (_, j) => borde(j / N, r + pliegue * (j % 2 ? 1 : -1), h + pliegue * (j % 2)))), (i, j) => mezcla(p, DORADA, i === 1 ? 0.85 : i > 1 ? 0.35 + 0.3 * Math.sin(j * 2.4 + x * 30) : 0.1))
    tela(k, [[0.002, 0.022], [0.022, 0.025], [0.04, 0.006]].map(([h, q]) => Array.from({ length: 5 }, (_, j): P3 => { const u = j / 2 - 1; return [u * (0.064 - h * 0.7), h, q * (1 - u * u * 0.35)] })), p)
  })
}
function tabla(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  k.tramo('liso', x - w / 2, x + w / 2, y + 0.004, y + 0.022, z - d / 2, z + d / 2, tono(PINO, 0.85))
}
function hormaQueso(k: Kit, x: number, y: number, z: number, r: number, giro: number) {
  const h = r * 0.62
  k.en(x, y, z, giro, () => {
    k.torno('liso', [[r, 0], [r * 1.02, h * 0.5], [r, h * 0.92], [r * 0.94, h], [0.001, h]], 0, 0, 0, CASCARA, 13, false, 0.45, Math.PI * 2 - 0.45)
    for (const s of [-1, 1]) { const [a, b] = [Math.sin(0.45) * r * s, Math.cos(0.45) * r]; if (s > 0) k.quad('liso', [a, 0, b], [0, 0, 0], [0, h, 0], [a, h, b], QUESO); else k.quad('liso', [0, 0, 0], [a, 0, b], [a, h, b], [0, h, 0], QUESO) }
  })
}
function salame(k: Kit, x: number, y: number, z: number, l: number, p: Pintura, dir: P3 = [0, -1, 0]) {
  const d = V(...dir)
  manga(k, [0, 0.07, 0.3, 0.65, 0.93, 1].map((t, i): Nudo => [V(x, y, z).addScaledVector(d, t * l), [0.004, 0.022, 0.03, 0.029, 0.021, 0.004][i]]), (i, j) => tono(p, 0.95 + 0.2 * Math.sin(j * 2.7 + i * 1.9)), 5, 0.04)
  if (dir[1]) k.tubo('liso', V(x, y + 0.09, z), V(x, y, z), 0.002, PAPEL, 4)
}
function frasco(k: Kit, x: number, y: number, z: number, p: Pintura, tapa: Pintura) {
  k.torno('liso', [[0.034, 0], [0.037, 0.006], [0.037, 0.075], [0.03, 0.09]], x, y, z, p, 8, true).torno('liso', [[0.0375, 0.022], [0.0375, 0.058]], x, y, z, PAPEL, 5, false, -0.9, 0.9)
  tela(k, [[0.082, 0.046], [0.094, 0.034], [0.104, 0.033], [0.108, 0.001]].map(([h, r], i) => anillo(x, y + h, z, r, r, 8, (a) => 1 + (i ? 0 : 0.12 * Math.sin(a * 4)))), tapa)
}
function fuente(k: Kit, x: number, y: number, z: number, rng: Rng) {
  tabla(k, x, y, z, 0.42, 0.27)
  for (let i = 0; i < 7; i++) empanada(k, x - 0.135 + (i % 4) * 0.09 + (i > 3 ? 0.045 : 0), y + 0.023, z + (i > 3 ? -0.06 : 0.065), Math.PI + (rng() - 0.5) * 0.7, mezcla(MASA, DORADA, rng() * 0.4))
}

const [MEDIO, FRENTE_Z, ATRAS_Z] = [1.35, 0.85, -0.85]
const [CABALLETE, ALERO, NUCA] = [2.62, 2.36, 2.17]
function lona(k: Kit, p: Pintura, titulo: string, letra: Pintura): void {
  const PANOS = 6
  const pano = (i: number) => tono(p, i % 2 ? 0.94 : 1.03)
  for (let n = 0; n < PANOS; n++) {
    const ancho = 2 * (MEDIO + 0.1)
    const x = (j: number) => -ancho / 2 + ((n + j / 2) * ancho) / PANOS
    const comba = (u: number, t: number) => 0.035 * Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.cos((u / MEDIO) * Math.PI)) + 0.007 * Math.cos((u / ancho) * PANOS * Math.PI * 2) * Math.sin(t * Math.PI)
    const agua = (z1: number, y1: number, s: number) => Array.from({ length: 4 }, (_, i) => Array.from({ length: 3 }, (__, j): P3 => { const t = s > 0 ? 1 - i / 3 : i / 3; const u = x(j); return [u, CABALLETE + (y1 - CABALLETE) * t - comba(u, t), z1 * t] }))
    tela(k, agua(FRENTE_Z + 0.33, ALERO, 1), pano(n), tono(pano(n), 0.62))
    tela(k, agua(ATRAS_Z - 0.12, NUCA, -1), pano(n), tono(pano(n), 0.62))
    const u = x(0)
    if (n) for (const [z1, y1] of [[FRENTE_Z + 0.33, ALERO], [ATRAS_Z - 0.12, NUCA]] as const) for (let i = 0; i < 3; i++) { const q = (t: number) => V(u, CABALLETE + (y1 - CABALLETE) * t - comba(u, t) + 0.003, z1 * t); k.barra('liso', q(i / 3), q((i + 1) / 3), 0.012, tono(p, 0.72), 0.004) }
  }
  const cae = (x: number, y: number) => FRENTE_Z + 0.335 + 0.05 * (ALERO - y) * Math.sin(x * 9) + 0.02 * (ALERO - y)
  const N = 26
  const faldon = [-0.245, -0.231, -0.23, 0].map((h, i) => Array.from({ length: N + 1 }, (_, j): P3 => { const x = (j / N - 0.5) * 2 * (MEDIO + 0.1); const y = ALERO + h + (i < 2 ? 0.045 * (1 - Math.abs(Math.sin((j / N) * Math.PI * 9))) : 0); return [x, y, cae(x, y)] }))
  tela(k, faldon, (i, j) => (i < 2 ? letra : tono(p, 0.96 + 0.04 * Math.sin(j * 0.6))), tono(p, 0.6))
  cartel(k, titulo, 0, ALERO - 0.158, (x, y) => cae(x, y) + 0.006, 0.125, letra)
  for (const s of [-1, 1]) tela(k, [[ATRAS_Z - 0.12, NUCA], [0, CABALLETE], [FRENTE_Z + 0.33, ALERO]].flatMap(([z, y], i, l) => { const sig = l[i + 1]; return (sig ? [0, 0.5] : [0]).map((t) => { const [zz, yy] = sig ? [z + (sig[0] - z) * t, y + (sig[1] - y) * t - (t ? 0.03 : 0)] : [z, y]; return [0.004, -0.1].map((h): P3 => [s * (MEDIO + 0.1), yy + h, zz]) }) }), tono(p, 0.9), tono(p, 0.6))
}
function armazon(k: Kit): void {
  const tubo = (a: P3, b: P3, r = 0.019) => k.tubo('liso', V(...a), V(...b), r, CANO, 6)
  for (const s of [-1, 1]) {
    const x = s * MEDIO
    for (const [z, h] of [[ATRAS_Z, NUCA + 0.03], [FRENTE_Z, ALERO + 0.05]] as const) {
      tubo([x, 0, z], [x, h, z])
      k.torno('liso', [[0.045, 0.006], [0.024, 0.01], [0.024, 0.05]], x, 0, z, tono(CANO, 0.75), 8).torno('liso', [[0.027, -0.035], [0.027, 0.03]], x, h - 0.03, z, tono(CANO, 0.7), 6)
    }
    tubo([x, NUCA, ATRAS_Z], [x, CABALLETE - 0.035, 0], 0.015); tubo([x, CABALLETE - 0.035, 0], [x, ALERO + 0.02, FRENTE_Z], 0.015)
    tubo([x, 1.9, FRENTE_Z], [x - s * 0.32, ALERO - 0.01, FRENTE_Z], 0.012); tubo([x, 1.25, ATRAS_Z], [x, 1.25, FRENTE_Z], 0.013)
  }
  for (const [y, z] of [[NUCA, ATRAS_Z], [CABALLETE - 0.035, 0], [ALERO, FRENTE_Z]]) tubo([-MEDIO, y, z], [MEDIO, y, z], 0.016)
}
function telon(k: Kit, p: Pintura): void {
  const filas = [0.05, 0.8, NUCA - 0.02].map((y) => Array.from({ length: 25 }, (_, j): P3 => [(j / 24 - 0.5) * 2 * (MEDIO - 0.01), y, ATRAS_Z + 0.012 + 0.02 * Math.sin(j * 1.35) * (1.15 - y / 2.3) + 0.012 * Math.sin(y * 3 + j * 0.4)]))
  tela(k, filas, (i, j) => tono(p, 0.93 + 0.06 * Math.sin(j * 1.35 + i)), (i, j) => tono(LONA, (j % 6 === 0 ? 0.8 : 0.94) - (i ? 0 : 0.16)))
  for (let i = 0; i < 6; i++) { const x = -MEDIO + 0.1 + i * 0.5; k.torno('liso', [[0.021, -0.012], [0.021, 0.012]], x, NUCA, ATRAS_Z, LONA, 6) }
}
const [MESA_Y, ESCALON] = [0.82, 1.03]
function mantelLargo(k: Kit, p: Pintura, guarda: Pintura): void {
  const [a, z0, z1, r] = [MEDIO - 0.03, 0.02, 0.76, 0.04]
  const contorno: P2[] = [[-a, z0], [-a, 0.25], [-a, 0.5], [-a, z1 - r], [-a + r * 0.3, z1 - r * 0.3], ...Array.from({ length: 29 }, (_, i): P2 => [-a + r + ((2 * a - 2 * r) * i) / 28, z1]), [a - r * 0.3, z1 - r * 0.3], [a, z1 - r], [a, 0.5], [a, 0.25], [a, z0]]
  const alturas = [0.05, 0.085, 0.09, 0.16, 0.165, 0.77, 0.808, MESA_Y]
  const medio = contorno.length - 1
  tela(k, alturas.map((y, i) => contorno.map(([x, z], j): P3 => {
    const cae = (MESA_Y - y) / MESA_Y
    const onda = 0.008 + cae * (0.035 + 0.026 * Math.sin(j * 1.3) + 0.012 * Math.sin(j * 2.9 + 1))
    const lado = Math.abs(j - medio / 2) > 14.5 ? Math.sign(j - medio / 2) : 0
    const adentro = i === alturas.length - 1 ? -0.012 : 0
    return [x + lado * (onda + adentro), y + 0.012 * Math.sin(j * 0.5) * cae, z + (lado ? 0 : onda + adentro)]
  })), (i, j) => tono(i === 2 || i === 3 ? guarda : p, 0.93 + 0.09 * Math.sin(j * 1.3) * (1 - i / 11)))
  tela(k, [z1, 0.4, z0].map((z) => Array.from({ length: 5 }, (_, j): P3 => [(j / 2 - 1) * a, MESA_Y, z])), tono(p, 1.03))
  tela(k, [[0.32, MESA_Y], [0.306, MESA_Y + 0.1], [0.3, ESCALON - 0.01], [0.29, ESCALON], [0.02, ESCALON], [0.015, MESA_Y - 0.25]].map(([z, y], i) => Array.from({ length: 13 }, (_, j): P3 => [(j / 6 - 1) * (a - 0.06), y, z + (i < 2 ? 0.007 * Math.sin(j * 1.3) * (2 - i) : 0)])), (i, j) => tono(p, 0.9 + (i > 2 ? 0.12 : 0) + 0.04 * Math.sin(j * 1.3)))
  for (const s of [-1, 1]) k.caja('liso', s * (a - 0.06), (MESA_Y + ESCALON) / 2, 0.16, 0.002, ESCALON - MESA_Y - 0.004, 0.27, tono(p, 0.85), s > 0 ? 'X' : 'x')
}
function feriante(k: Kit, rng: Rng, cocina: boolean, x: number) {
  const mujer = rng() < 0.45
  const camisa = pick(rng, cocina ? [LOZA, CAMISAS[0]] : CAMISAS)
  gente(k, x, 0, -0.32, rng() * 0.5 - 0.25, {
    piel: pick(rng, PIEL), pelo: pick(rng, PELOS), piernas: pick(rng, PANTALONES), torso: camisa, peinado: mujer ? 'rodete' : 'corto', barba: !mujer && rng() < 0.5,
    delantal: cocina ? LOZA : pick(rng, DELANTALES), sombrero: cocina || mujer ? undefined : pick(rng, FIELTROS), gorro: cocina ? LOZA : undefined, panuelo: !cocina && rng() < 0.6 ? pick(rng, TAPAS) : undefined,
  }, { izq: [0.05, -0.33, 0.33], der: [-0.02, -0.29, 0.35], paso: 0.03 })
}
const CAMISAS = ['#c9c2b2', '#7f93a3', '#5b6a58', '#8c5a48', '#3f4a5c', '#b8a47e'].map((c) => pintura(c, 0.88))
const PANTALONES = ['#2b3240', '#3a3a3c', '#5d5140', '#27221f', '#46505c'].map((c) => pintura(c, 0.92))
const DELANTALES = ['#5a4030', '#39463c', '#33404f', '#7d6a4c'].map((c) => pintura(c, 0.9))
const FIELTROS = ['#3a2c22', '#1f1c1b', '#7a6248', '#4d4a42'].map((c) => pintura(c, 0.95))
export function persona(k: Kit, rng: Rng, x: number, y: number, z: number, giro: number, pose: Postura = {}, torso = pick(rng, CAMISAS)): void {
  const mujer = rng() < 0.45
  gente(k, x, y, z, giro, { torso, piernas: pick(rng, PANTALONES), piel: pick(rng, PIEL), pelo: pick(rng, PELOS), peinado: mujer ? (rng() < 0.5 ? 'suelto' : 'rodete') : 'corto', barba: !mujer && rng() < 0.35 }, pose)
}

function mesaAntiguo(k: Kit, rng: Rng, gira: number): void {
  const [alto, bajo] = [ESCALON, MESA_Y]
  gramofono(k, gira * 0.92, bajo, 0.53)
  vinilos(k, gira * -0.92, bajo, 0.55, rng)
  tetera(k, gira * 0.42, bajo, 0.54)
  telefono(k, gira * -0.42, bajo, 0.5, 0.3 * gira)
  libros(k, 0, bajo, 0.52, 3, rng, 0.4)
  for (let i = 0; i < 3; i++) sifon(k, gira * (-1.12 + i * 0.15), alto, 0.14 + (i % 2) * 0.04, SIFONES[i])
  quinque(k, gira * 0.62, alto, 0.16); quinque(k, gira * -0.42, alto, 0.17)
  libros(k, gira * 1.02, alto, 0.16, 4, rng, 0.2)
  k.torno('liso', [[0.035, 0], [0.04, 0.01], [0.062, 0.07], [0.058, 0.12], [0.03, 0.165], [0.026, 0.19], [0.038, 0.21]], gira * 0.36, alto, 0.16, tono(LOZA, 0.95), 10, true)
  const cuadros = [[-0.98, 1.66, 0.46, 0.56, 1], [-0.42, 1.78, 0.42, 0.34, 0], [0.16, 1.7, 0.34, 0.34, 2], [0.62, 1.82, 0.36, 0.3, 0], [1.06, 1.62, 0.36, 0.5, 2]] as const
  for (const [i, [x, y, w, h, tipo]] of cuadros.entries()) marcoViejo(k, x * gira, y, w, h, i % 2 ? tono(MADERA, 1.3) : LATON, rng, tipo)
}
function mesaMates(k: Kit, rng: Rng, gira: number): void {
  for (let i = 0; i < 6; i++) matero(k, gira * (-1.12 + i * 0.175), MESA_Y, 0.47 + (i % 2) * 0.13, CALABAZAS[i % 5], rng() * 6)
  for (let i = 0; i < 4; i++) matero(k, gira * (0.5 + i * 0.175), ESCALON, 0.15 + (i % 2) * 0.05, CALABAZAS[(i + 2) % 5], rng() * 6)
  for (let i = 0; i < 3; i++) termo(k, gira * (-1.08 + i * 0.16), ESCALON, 0.16, [VERDE, tono(PLATA, 0.8), TAPAS[0]][i])
  tela(k, [[0.7, 0.003], [0.55, 0.004], [0.4, 0.003]].map(([z, y]) => Array.from({ length: 5 }, (_, j): P3 => [gira * 0.52 + (j / 2 - 1) * 0.36, MESA_Y + y, z])), tono(FRUTAS[4], 0.55))
  for (let i = 0; i < 5; i++) facon(k, gira * 0.52 + (i - 2) * 0.13, MESA_Y + 0.004, 0.5, 0.1 * Math.sin(i * 3))
  k.en(gira * 1.1, MESA_Y, 0.52, 0.2, () => {
    tela(k, [[0, 0.1, 0.06], [0.02, 0.108, 0.066], [0.12, 0.104, 0.062], [0.2, 0.1, 0.055], [0.205, 0.09, 0.045]].map(([y, a, b]) => anillo(0, y, 0, a, b, 18)), (i, j) => tono(CUERO, 0.95 + 0.06 * Math.sin(i + j)), NEGRO)
    manga(k, [[V(-0.095, 0.17, 0), 0.007], [V(-0.08, 0.3, 0), 0.007], [V(0, 0.345, 0), 0.007], [V(0.08, 0.3, 0), 0.007], [V(0.095, 0.17, 0), 0.007]], tono(CUERO, 0.75), 6)
  })
  for (const [i, x] of [-1.08, -0.62, 0.62].entries()) ponchoColgado(k, x * gira, 2, PONCHOS[(i + (rng() * 5 | 0)) % 5])
  cintos(k, gira * 1.07, 1.96, rng)
}
function mesaComida(k: Kit, rng: Rng, gira: number): void {
  for (const u of [-0.98, -0.46, 0.06]) fuente(k, gira * u, MESA_Y, 0.55, rng)
  tabla(k, gira * 0.72, MESA_Y, 0.54, 0.62, 0.3)
  hormaQueso(k, gira * 0.56, MESA_Y + 0.022, 0.52, 0.12, 0.4); hormaQueso(k, gira * 0.84, MESA_Y + 0.022, 0.51, 0.1, -0.5)
  for (let i = 0; i < 3; i++) salame(k, gira * 0.72 - 0.1, MESA_Y + 0.05 + (i === 2 ? 0.045 : 0), 0.61 + (i % 2) * 0.055 + (i === 2 ? 0.028 : 0), 0.24, SALAMES[i], [1, 0, 0])
  for (let i = 0; i < 6; i++) frasco(k, gira * (0.34 + i * 0.115), ESCALON, 0.13 + (i % 2) * 0.06, DULCES[i % 4], [CORTE_ROJO, LOZA, VERDE][i % 3])
  hormaQueso(k, gira * -0.62, ESCALON, 0.16, 0.11, 0.2); hormaQueso(k, gira * -0.62, ESCALON + 0.07, 0.16, 0.1, 2.5)
  for (const s of [0, 1]) hormaQueso(k, gira * (-0.95 - s * 0.2), ESCALON, 0.16, 0.085, 3 + s)
  k.tubo('liso', V(-1.2, 2.02, FONDO_Z + 0.05), V(1.2, 2.02, FONDO_Z + 0.05), 0.014, PINO, 8, 0.014, true)
  for (let i = 0; i < 9; i++) if (i !== 4) salame(k, -1.08 + i * 0.27, 1.93, FONDO_Z + 0.05, 0.28 + rng() * 0.14, pick(rng, SALAMES))
}
const CORTE_ROJO = pintura('#9b3a30', 0.95)

export function puestoFeria(k: Kit, rng: Rng, x: number, z: number, y: number, giro: number, techo: Pintura, mantel: Pintura, tipo: 'antiguo' | 'artesania' | 'comida'): void {
  k.en(x, y, z, giro, () => {
    const gira = rng() < 0.5 ? -1 : 1
    armazon(k)
    lona(k, techo, { antiguo: 'ANTIGÜEDADES', artesania: 'MATES Y CUEROS', comida: 'EMPANADAS' }[tipo], techo.c.g > 0.4 ? VERDE : LOZA)
    telon(k, tono(mantel, 0.9))
    mantelLargo(k, mantel, mantel.c.g > 0.4 ? CORTE_ROJO : tono(LOZA, 0.85))
    if (tipo === 'antiguo') mesaAntiguo(k, rng, gira)
    else if (tipo === 'artesania') mesaMates(k, rng, gira)
    else mesaComida(k, rng, gira)
    feriante(k, rng, tipo === 'comida', gira * 0.08)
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
