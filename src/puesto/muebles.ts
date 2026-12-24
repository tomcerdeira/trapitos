import * as THREE from 'three'
import { type P3, type Pintura, pintura } from '../city/hitos/kit'
import type { Rng } from '../rules'
import { type Obra, fleje, lamina } from './obra'
import { ACERO, CRUDO, GOMA, HIERRO, MADERA, NARANJA, NEGRO, REFLECTIVO } from './paleta'

const { PI } = Math

export function cono(o: Obra, x: number, y: number, z: number, giro = 0, inclina = 0) {
  o.en(x, y, z, giro, () => {
    o.caja(0.33, 0.026, 0.33, 'metal', GOMA, [0, 0.023, 0], 0.012)
    for (const a of [-1, 1]) for (const b of [-1, 1]) o.caja(0.05, 0.012, 0.05, 'liso', GOMA, [a * 0.13, 0.006, b * 0.13])
    const r = (h: number) => 0.112 - h * 0.17
    const tramos: [number, number, Pintura, number][] = [[0.05, 0.2, NARANJA, 0], [0.2, 0.3, REFLECTIVO, 0.0015], [0.3, 0.36, NARANJA, 0], [0.36, 0.42, REFLECTIVO, 0.0015], [0.42, 0.53, NARANJA, 0]]
    for (const [a, b, p, e] of tramos) o.torno([[r(a) + e, a], [r(b) + e, b]], 16, 'metal', p, [0, 0, 0])
    o.torno([[0.138, 0.034], [0.136, 0.042], [0.115, 0.047], [r(0.055), 0.062]], 16, 'metal', NARANJA, [0, 0, 0])
    o.torno([[r(0.53), 0.52], [r(0.53) + 0.003, 0.53], [r(0.53) - 0.002, 0.537], [0.013, 0.533], [0.012, 0.42]], 10, 'liso', NARANJA, [0, 0, 0])
  }, inclina)
}

export function silla(o: Obra, x: number, z: number, giro: number, p: Pintura) {
  o.en(x, 0, z, giro, () => {
    const asiento = [0.235, 0.232, 0.205, 0.13, 0, -0.12, -0.2].map((q, i) => Array.from({ length: 9 }, (_, j): P3 => { const u = j / 4 - 1; return [u * (0.222 - i * 0.004), [0.375, 0.415, 0.436, 0.434, 0.424, 0.424, 0.444][i] + 0.014 * u ** 4, q] }))
    o.pieza(lamina(asiento), 'liso', p).pieza(lamina(asiento.map((f) => f.map(([a, b, c]): P3 => [a, b - 0.007, c - 0.004])), true), 'liso', p)
    for (const s of [-1, 1]) {
      o.pieza(fleje([[s * 0.262, 0, 0.262], [s * 0.243, 0.32, 0.222], [s * 0.24, 0.55, 0.205], [s * 0.247, 0.632, 0.15], [s * 0.252, 0.648, 0.03], [s * 0.247, 0.65, -0.1], [s * 0.232, 0.668, -0.215]], [[0.026, 0.038], [0.028, 0.05], [0.03, 0.055], [0.05, 0.022], [0.056, 0.016], [0.05, 0.016], [0.026, 0.03]], 14, 6), 'liso', p)
      o.pieza(fleje([[s * 0.238, 0, -0.285], [s * 0.216, 0.24, -0.228], [s * 0.21, 0.46, -0.2], [s * 0.232, 0.668, -0.215]], [[0.024, 0.036], [0.026, 0.05], [0.026, 0.05], [0.024, 0.034]], 7, 6), 'liso', p)
      o.pieza(fleje([[s * 0.205, 0.4, 0.2], [s * 0.208, 0.408, 0], [s * 0.206, 0.41, -0.2]], [[0.01, 0.045], [0.01, 0.036], [0.01, 0.045]], 4, 4), 'liso', p)
    }
    const arco = Array.from({ length: 15 }, (_, i): P3[] => {
      const a = (i / 14 - 0.5) * Math.PI
      const [c, h, f] = [Math.sin(a) * 0.236, 0.668 + 0.19 * Math.cos(a) ** 0.72, -0.215 - 0.085 * Math.cos(a) ** 0.8]
      return Array.from({ length: 7 }, (__, j): P3 => { const w = ((j % 6) / 6) * Math.PI * 2; const r = 0.026 * Math.cos(w); return [c + Math.sin(a) * r, h + Math.cos(a) * r, f + 0.009 * Math.sin(w)] })
    })
    o.pieza(lamina(arco), 'liso', p)
    for (let i = -3; i <= 3; i++) { const h = 0.85 - Math.abs(i) ** 2.4 * 0.0075; o.pieza(fleje([[i * 0.054, 0.436, -0.192], [i * 0.058, 0.56, -0.222 + Math.abs(i) * 0.005], [i * 0.062, 0.7, -0.258 + Math.abs(i) * 0.005], [i * 0.062, h, -0.293 + Math.abs(i) * 0.008]], [[0.04, 0.011], [0.036, 0.009], [0.036, 0.009], [0.04, 0.009]], 5, 4), 'liso', p) }
  })
}

const FRUTAS: Record<'tomate' | 'naranja' | 'lechuga' | 'papa', { colores: Pintura[]; r: number; achata: number }> = {
  tomate: { colores: ['#b81d10', '#cf2a14', '#a3190f', '#c94a1c'].map((c) => pintura(c, 0.28)), r: 0.037, achata: 0.82 },
  naranja: { colores: ['#e8831a', '#ee9526', '#d9751a'].map((c) => pintura(c, 0.5)), r: 0.041, achata: 0.96 },
  lechuga: { colores: ['#5e9132', '#76a83e', '#4c7a2a'].map((c) => pintura(c, 0.7)), r: 0.075, achata: 0.8 },
  papa: { colores: ['#a5814f', '#8f6e42', '#b8925c'].map((c) => pintura(c, 0.95)), r: 0.04, achata: 0.72 },
}
type Fruta = keyof typeof FRUTAS
function lechuga(o: Obra, x: number, y: number, z: number, r: Rng) {
  o.bola(0.05, 'pelo', FRUTAS.lechuga.colores[0], [x, y + 0.03, z], 0.9, 7)
  for (let i = 0; i < 7; i++) {
    const hoja = new THREE.PlaneGeometry(0.1, 0.12, 4, 3)
    const q = hoja.getAttribute('position') as THREE.BufferAttribute
    for (let k = 0; k < q.count; k++) q.setZ(k, 0.03 * (q.getY(k) / 0.06) ** 2 + Math.sin(q.getX(k) * 95 + i) * 0.009)
    hoja.computeVertexNormals()
    const p = FRUTAS.lechuga.colores[i % 3]
    o.en(x, y, z, i * 0.7 + r(), () => { o.pieza(hoja, 'pelo', p, [0, 0.03, 0.035 + i * 0.002, 0, 0.35 + (i % 3) * 0.28]) })
  }
}
export function cajon(o: Obra, x: number, y: number, z: number, giro: number, r: Rng, fruta: Fruta | null, inclina = 0) {
  const [w, h, d] = [0.52, 0.25, 0.34]
  o.en(x, y, z, giro, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.caja(0.032, h, 0.032, 'madera', MADERA, [sx * (w / 2 - 0.028), h / 2, sz * (d / 2 - 0.028)], 0, [0, 0, 0.3, 0.1])
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const [y0, tono] = [0.04 + i * 0.085, r() * 0.6]
      o.caja(w, 0.062, 0.009, 'madera', MADERA, [0, y0, s * (d / 2 - 0.006), 0, 0, (r() - 0.5) * 0.02], 0, [tono, 0.02 + i * 0.25, tono + 0.4, 0.2 + i * 0.25])
      o.caja(0.009, 0.062, d - 0.02, 'madera', MADERA, [s * (w / 2 - 0.006), y0, 0], 0, [tono, 0.02 + i * 0.25, tono + 0.3, 0.2 + i * 0.25])
    }
    for (let i = 0; i < 4; i++) o.caja(w - 0.02, 0.008, 0.074, 'madera', MADERA, [0, 0.012, (i - 1.5) * 0.082], 0, [0, i * 0.25, 0.5, i * 0.25 + 0.2])
    for (const s of [0, PI]) o.en(0, 0, 0, s, () => { o.pieza(new THREE.PlaneGeometry(0.31, 0.15), 'verdura', CRUDO, [0.01, 0.125, d / 2 + 0.0015]) })
    if (!fruta) return
    const f = FRUTAS[fruta]
    if (fruta === 'lechuga') { for (const [a, b] of [[-0.15, -0.06], [0.02, 0.05], [0.16, -0.04], [-0.05, -0.08], [0.15, 0.08], [-0.16, 0.08]]) lechuga(o, a, 0.17, b, r); return }
    o.caja(w - 0.05, 0.02, d - 0.05, 'carton', MADERA, [0, 0.13, 0])
    const [nx, nz] = [Math.floor((w - 0.06) / (f.r * 2)), Math.floor((d - 0.06) / (f.r * 2))]
    for (let k = 0; k < 2; k++) for (let i = 0; i < nx - k; i++) for (let j = 0; j < nz - k; j++) {
      const [a, b] = [(i - (nx - k - 1) / 2) * f.r * 2.02, (j - (nz - k - 1) / 2) * f.r * 2.02]
      if (k ? r() < 0.35 : i > 1 && i < nx - 2 && j && j < nz - 1) continue
      const q = f.r * (0.9 + r() * 0.16)
      o.bola(q, 'liso', f.colores[Math.floor(r() * f.colores.length)], [a + (r() - 0.5) * 0.008, 0.17 + k * f.r * 1.5, b, r() * 6, r() - 0.5], f.achata, k || i === 0 || j === 0 || i === nx - 1 || j === nz - 1 ? 7 : 5)
      if (k && fruta === 'tomate') o.pieza(new THREE.ConeGeometry(0.013, 0.007, 5), 'liso', FRUTAS.lechuga.colores[2], [a, 0.17 + k * f.r * 1.5 + q * f.achata, b])
    }
  }, inclina)
}

export function cubierta(o: Obra, x: number, y: number, z: number, giro: number, inclina = 0) {
  o.en(x, y, z, giro, () => {
    const [R, a] = [0.29, 0.085]
    o.torno([[R - 0.02, 0.012], [R, 0.03], [R + 0.004, 0.085], [R, 0.14], [R - 0.02, 0.158]], 24, 'cubierta', CRUDO, [0, 0, 0])
    const flanco = (s: number): [number, number][] => [[R - 0.02, a + s * 0.073], [R - 0.07, a + s * 0.082], [R - 0.115, a + s * 0.07], [R - 0.13, a + s * 0.05]]
    const BLANQUEADO = pintura('#d9d6cc', 0.9)
    o.torno(flanco(1), 24, 'metal', BLANQUEADO, [0, 0, 0]).torno(flanco(-1).reverse(), 24, 'metal', GOMA, [0, 0, 0])
    o.torno([[R - 0.13, a + 0.05], [R - 0.05, a + 0.03], [R - 0.05, a - 0.03], [R - 0.13, a - 0.05]], 20, 'liso', GOMA, [0, 0, 0])
  }, inclina)
}

export function botella(o: Obra, x: number, y: number, z: number, p: Pintura, tapa: Pintura, alto = 0.24, etiqueta = true) {
  const r = alto * 0.145
  o.torno([[0, 0.001], [r * 0.9, 0], [r, alto * 0.04], [r, alto * 0.58], [r * 0.75, alto * 0.7], [r * 0.36, alto * 0.82], [r * 0.34, alto * 0.95]], 10, 'liso', p, [x, y, z])
  o.cano([x, y + alto * 0.93, z], [x, y + alto, z], r * 0.42, tapa, 'liso', r * 0.42, 8)
  if (etiqueta) o.pieza(new THREE.CylinderGeometry(r * 1.02, r * 1.02, alto * 0.36, 10, 1, true), 'etiqueta', CRUDO, [x, y + alto * 0.32, z, x * 40])
}
export function mate(o: Obra, x: number, y: number, z: number) {
  o.torno([[0, 0], [0.047, 0], [0.05, 0.01], [0.05, 0.24], [0.034, 0.275]], 12, 'metal', pintura('#2d6b52', 0.45, 0.5), [x, y, z]).torno([[0.036, 0.27], [0.036, 0.33], [0.03, 0.337], [0, 0.338]], 12, 'metal', ACERO, [x, y, z])
  o.curva([[x + 0.05, y + 0.22, z], [x + 0.095, y + 0.2, z], [x + 0.095, y + 0.1, z], [x + 0.05, y + 0.07, z]], 0.007, NEGRO, 'liso', 8, 5)
  const [a, b] = [x - 0.13, z + 0.03]
  o.torno([[0, 0], [0.028, 0.004], [0.043, 0.035], [0.038, 0.075], [0.032, 0.09], [0.027, 0.088], [0.03, 0.07]], 11, 'madera', pintura('#7a4423', 0.5), [a, y, b]).torno([[0.03, 0.078], [0, 0.083]], 10, 'pelo', pintura('#6f7d33', 1), [a, y, b])
  o.torno([[0.034, 0.083], [0.036, 0.092], [0.031, 0.093]], 11, 'liso', ACERO, [a, y, b]).cano([a, y + 0.06, b], [a + 0.035, y + 0.165, b - 0.01], 0.0035, ACERO, 'liso', 0.0035, 6)
}
export function mesa(o: Obra, w: number, d: number, h: number, x: number, z: number, tapa: Pintura) {
  o.caja(w, 0.025, d, 'madera', tapa, [x, h - 0.0125, z], 0.006)
  for (const s of [-1, 1]) { o.cano([x + s * (w / 2 - 0.05), h - 0.02, z - d / 2 + 0.04], [x + s * (w / 2 - 0.05), 0, z + d / 2 - 0.04], 0.012, HIERRO); o.cano([x + s * (w / 2 - 0.07), h - 0.02, z + d / 2 - 0.04], [x + s * (w / 2 - 0.07), 0, z - d / 2 + 0.04], 0.012, HIERRO) }
}
