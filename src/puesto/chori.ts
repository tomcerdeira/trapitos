import * as THREE from 'three'
import { type P3, pintura } from '../city/hitos/kit'
import { type Rng, seeded } from '../rules'
import { botella, cajon } from './muebles'
import { type Obra, lamina } from './obra'
import { ACERO, AMARILLO, BLANCO, CROMO, CRUDO, FOCO, GOMA, HIERRO, MADERA, MADERA_OSCURA, NEGRO, OXIDO, ROJO, VERDE } from './paleta'
import { type Fogon, bolsaCarbon, bondiola, brasas, brasero, choripan, chorizo, hacerParrillita, morcilla, pan, pinza, provoleta, rejas, tabla, tira, vacio } from './parrilla'

const { PI } = Math
const CHIMI = pintura('#56691f', 0.18)
const CRIOLLA = pintura('#a8341a', 0.2)
const MOSTAZA = pintura('#e0a912', 0.35)
const MAYO = pintura('#f0ead6', 0.35)

function foquito(o: Obra, x: number, y: number, z: number, s = 1) {
  o.cano([x, y, z], [x, y - 0.045 * s, z], 0.014 * s, NEGRO, 'liso', 0.017 * s, 6, false)
  o.pieza(new THREE.SphereGeometry(0.031 * s, 6, 4).scale(1, 1.2, 1), 'liso', FOCO, [x, y - 0.075 * s, z])
}
function panera(o: Obra, x: number, y: number, z: number, r: Rng, n = 9) {
  const MIMBRE = pintura('#c89a5e', 1)
  const tejido = (h: number, i: number, adentro: number): P3[] => Array.from({ length: 29 }, (_, j) => { const a = ((j % 28) / 28) * PI * 2; const q = 0.12 + h * 0.36 - adentro + (i && i < 8 ? 0.005 * ((i + j) % 2 ? 1 : -1) : 0); return [Math.sin(a) * q * 1.35, h, Math.cos(a) * q * 0.92] })
  const alturas = Array.from({ length: 9 }, (_, i) => i * 0.0125)
  o.pieza(lamina(alturas.map((h, i) => tejido(h, i, 0))), 'madera', MIMBRE, [x, y, z]).pieza(lamina([0.05, 0.1].map((h) => tejido(h, 0, 0.012)), true), 'madera', MIMBRE, [x, y, z])
  o.pieza(new THREE.TorusGeometry(0.153, 0.009, 5, 22).rotateX(PI / 2).scale(1.35, 1, 0.92), 'madera', MIMBRE, [x, y + 0.103, z])
  o.caja(0.27, 0.01, 0.18, 'mantel', CRUDO, [x, y + 0.055, z])
  for (let i = 0; i < n; i++) pan(o, x + (r() - 0.5) * 0.12, y + 0.075 + Math.floor(i / 3) * 0.042, z - 0.06 + (i % 3) * 0.058, (r() - 0.5) * 0.7, (r() - 0.5) * 0.25, 0.92)
}
function salsas(o: Obra, x: number, y: number, z: number, paso = 0.085) {
  botella(o, x, y, z, CHIMI, ROJO, 0.27); botella(o, x + paso, y, z + 0.02, CHIMI, ROJO, 0.27); botella(o, x + paso * 2, y, z, CRIOLLA, VERDE, 0.24)
  for (const [i, p] of [MOSTAZA, MAYO].entries()) o.torno([[0, 0], [0.027, 0.002], [0.028, 0.13], [0.02, 0.145], [0.007, 0.19], [0.003, 0.196]], 10, 'liso', p, [x + paso * (2.9 + i * 0.75), y, z + 0.01])
}
function rueda(o: Obra, x: number, z: number, R: number) {
  o.pieza(new THREE.TorusGeometry(R - 0.022, 0.021, 9, 36), 'liso', GOMA, [x, R, z]).pieza(new THREE.TorusGeometry(R - 0.047, 0.009, 6, 36), 'metal', CROMO, [x, R, z]).cano([x, R, z - 0.045], [x, R, z + 0.045], 0.024, HIERRO, 'metal', 0.024, 12)
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; const s = i % 2 ? 0.028 : -0.028; o.cano([x + Math.cos(a + 0.25) * 0.02, R + Math.sin(a + 0.25) * 0.02, z + s], [x + Math.cos(a) * (R - 0.05), R + Math.sin(a) * (R - 0.05), z], 0.0018, CROMO, 'liso', 0.0018, 4, false) }
}
function sombrilla(o: Obra, x: number, y0: number, z: number, y: number, R: number) {
  const GAJOS = 8
  o.cano([x, y0, z], [x, y + 0.42, z], 0.019, BLANCO, 'metal', 0.017, 12).bola(0.028, 'liso', ROJO, [x, y + 0.44, z])
  for (let i = 0; i < GAJOS; i++) {
    const [a0, a1] = [(i / GAJOS) * PI * 2, ((i + 1) / GAJOS) * PI * 2]
    const p = i % 2 ? AMARILLO : ROJO
    const punto = (t: number, a: number): P3 => {
      const u = (a - a0) / (a1 - a0)
      const q = R * t * (1 - 0.05 * Math.sin(u * PI) * t)
      return [Math.cos(a) * q, y + 0.4 * (1 - t ** 1.7) - 0.03 * Math.sin(u * PI) * t, Math.sin(a) * q]
    }
    for (const dentro of [false, true]) {
      const [N, M] = [6, 7]
      const v: number[] = [], uv: number[] = [], ix: number[] = []
      for (let r = 0; r <= M; r++) for (let k = 0; k <= N; k++) {
        const t = r < M ? r / (M - 1) : 1
        const q = punto(t, a0 + ((a1 - a0) * k) / N)
        v.push(q[0], q[1] - (r === M ? 0.085 + 0.022 * Math.cos(k * PI) : 0) - (dentro ? 0.004 : 0), q[2]); uv.push(k / N, r / M)
      }
      for (let r = 0; r < M; r++) for (let k = 0; k < N; k++) { const q = r * (N + 1) + k; const c = [q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1]; ix.push(...(dentro ? c : c.reverse())) }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals()
      o.pieza(g, 'tela', p, [x, 0, z])
    }
    const e = punto(1, a0)
    o.cano([x, y + 0.36, z], [x + e[0] * 0.97, e[1] + 0.005, z + e[2] * 0.97], 0.004, ACERO, 'liso', 0.004, 5, false).cano([x, y + 0.06, z], [x + e[0] * 0.5, y + 0.27, z + e[2] * 0.5], 0.0035, ACERO, 'liso', 0.0035, 5, false)
  }
}
function cajaHierro(o: Obra, x: number, y: number, z: number, w: number, d: number) {
  for (const s of [-1, 1]) {
    o.caja(w, 0.13, 0.012, 'hollin', OXIDO, [x, y - 0.008, z + (s * d) / 2]).caja(0.012, 0.13, d, 'hollin', OXIDO, [x + (s * w) / 2, y - 0.008, z])
    o.cano([x - w / 2, y + 0.058, z + (s * d) / 2], [x + w / 2, y + 0.058, z + (s * d) / 2], 0.009, HIERRO, 'metal', 0.009, 7).cano([x + (s * w) / 2, y + 0.058, z - d / 2], [x + (s * w) / 2, y + 0.058, z + d / 2], 0.009, HIERRO, 'metal', 0.009, 7)
    o.curva([[x + s * (w / 2), y + 0.02, z - 0.07], [x + s * (w / 2 + 0.045), y + 0.026, z - 0.055], [x + s * (w / 2 + 0.045), y + 0.026, z + 0.055], [x + s * (w / 2), y + 0.02, z + 0.07]], 0.008, HIERRO, 'metal', 10, 6)
    for (const t of [-1, 1]) o.caja(0.04, 0.02, 0.04, 'hollin', HIERRO, [x + s * (w / 2 - 0.05), y - 0.078, z + t * (d / 2 - 0.05)])
  }
}
function malacate(o: Obra, x: number, y: number, z: number, w: number, d: number) {
  const [alto, fondo] = [y + 0.56, z - d / 2 - 0.012]
  for (const s of [-1, 1]) {
    o.cano([x + s * (w / 2 + 0.012), y - 0.07, fondo], [x + s * (w / 2 + 0.012), alto + 0.02, fondo], 0.012, HIERRO, 'hollin', 0.012, 8)
    o.cano([x + s * w * 0.42, alto, fondo + 0.012], [x + s * w * 0.42, y + 0.07, z - d / 2 + 0.02], 0.003, ACERO, 'metal', 0.003, 5, false)
    o.torno([[0.012, -0.022], [0.026, -0.02], [0.016, -0.012], [0.016, 0.012], [0.026, 0.02], [0.012, 0.022]], 12, 'metal', HIERRO, [x + s * w * 0.42, alto, fondo, 0, 0, PI / 2])
  }
  o.cano([x - w / 2 - 0.05, alto, fondo], [x + w / 2 + 0.03, alto, fondo], 0.01, HIERRO, 'metal', 0.01, 8)
  o.pieza(new THREE.TorusGeometry(0.085, 0.007, 6, 22).rotateY(PI / 2), 'metal', HIERRO, [x - w / 2 - 0.05, alto, fondo])
  for (let i = 0; i < 3; i++) { const a = (i * PI) / 3; o.cano([x - w / 2 - 0.05, alto - Math.sin(a) * 0.085, fondo - Math.cos(a) * 0.085], [x - w / 2 - 0.05, alto + Math.sin(a) * 0.085, fondo + Math.cos(a) * 0.085], 0.004, HIERRO, 'metal', 0.004, 5, false) }
  o.cano([x - w / 2 - 0.05, alto + 0.08, fondo], [x - w / 2 - 0.11, alto + 0.08, fondo], 0.01, MADERA_OSCURA, 'madera', 0.01, 7)
}
function plancha(o: Obra, x: number, y: number, z: number, w: number, d: number, r: Rng, completa: boolean) {
  cajaHierro(o, x, y, z, w, d)
  brasas(o, x, y - 0.045, z, w - 0.03, d - 0.03, Math.round(w * 105), r)
  const lena = completa ? 0.2 : 0
  rejas(o, x + lena / 2, y + 0.064, z, w - lena, d - 0.01)
  const [n, alto, x0] = [completa ? 6 : Math.floor((w * 0.8) / 0.062), y + 0.085, x - w / 2 + lena + 0.055]
  for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) if (r() > 0.1) chorizo(o, x0 + i * 0.062, alto, z + (f - 0.5) * d * 0.46, (r() - 0.5) * 0.3, r, 0.14)
  pinza(o, x - 0.1, alto + 0.03, z + d * 0.5, 0.04)
  if (!completa) return
  brasero(o, x - w / 2 + 0.1, y - 0.045, z, 0.16, d - 0.06, r)
  malacate(o, x, y, z, w, d)
  for (let i = 0; i < 4; i++) morcilla(o, x + 0.07 + i * 0.054, alto + 0.002, z + d * 0.25, 0.05)
  bondiola(o, x + 0.15, y + 0.108, z - d * 0.24, 0.2, r, 0.92); vacio(o, x + 0.4, y + 0.086, z - d * 0.27, -0.12)
  tira(o, x + 0.4, alto, z + d * 0.02, 0.06); tira(o, x + 0.18, alto, z - d * 0.01, -0.05); provoleta(o, x + 0.35, y + 0.068, z + d * 0.3)
}

function carrito(o: Obra, r: Rng): Fogon {
  const [w, d, z, base, alto] = [1.55, 0.5, 0.42, 0.42, 0.92]
  o.caja(w, alto - base, d, 'metal', ROJO, [0, (base + alto) / 2, z], 0.012)
  for (const s of [0, PI]) o.en(0, 0, z, s, () => { o.pieza(new THREE.PlaneGeometry(1.12, 0.448), 'carro', CRUDO, [0, (base + alto) / 2, d / 2 + 0.003]); for (const t of [-1, 1]) o.pieza(new THREE.PlaneGeometry(0.17, 0.44), 'panel', CRUDO, [t * 0.665, (base + alto) / 2, d / 2 + 0.003], [0.3, 0, 0.7, 1]) })
  for (const s of [-1, 1]) { o.caja(w + 0.03, 0.02, 0.02, 'metal', CROMO, [0, base, z + (s * d) / 2], 0.005).caja(w + 0.05, 0.026, 0.026, 'metal', CROMO, [0, alto, z + (s * d) / 2], 0.007) }
  o.caja(w + 0.04, 0.016, d + 0.03, 'metal', ACERO, [0, alto, z], 0.005)
  for (const t of [-1, 1]) { rueda(o, 0.42, z + t * 0.29, 0.3); o.curva([[-0.76, 0.8, z + t * 0.2], [-0.93, 0.86, z + t * 0.2], [-1.03, 0.94, z + t * 0.2]], 0.014, CROMO, 'metal', 10).cano([-0.62, base, z + t * 0.19], [-0.66, 0, z + t * 0.19], 0.018, HIERRO, 'metal') }
  o.cano([-1.03, 0.94, z - 0.21], [-1.03, 0.94, z + 0.21], 0.017, MADERA_OSCURA, 'madera', 0.017, 10)
  plancha(o, -0.38, alto + 0.095, z, 0.7, 0.4, r, false)
  tabla(o, 0.2, alto + 0.008, z + 0.08, 0.1, r)
  panera(o, 0.56, alto + 0.008, z - 0.04, r)
  salsas(o, 0.1, alto + 0.008, z - 0.18, 0.07)
  o.cano([0.05, base - 0.02, z], [0.05, alto + 0.2, z], 0.03, ACERO, 'metal', 0.03, 12)
  sombrilla(o, 0.05, alto, z, 2.22, 1.02)
  for (const x of [-0.5, 0.5]) { o.curva([[0.05 + Math.sign(x) * 0.05, 2.5, z], [x * 0.7, 2.36, z + 0.04], [x, 2.18, z + 0.05]], 0.004, NEGRO); foquito(o, x, 2.18, z + 0.05, 1.3) }
  bolsaCarbon(o, -1.12, 0.32, 0.5, r)
  cajon(o, 1.12, 0, z, 0.08, r, 'lechuga')
  cajon(o, 1.12, 0.26, z, -0.05, r, 'tomate')
  return { x: -0.38, y: alto + 0.05, z, ancho: 0.62 }
}

export function toldo(o: Obra, w: number, y0: number, z0: number, y1: number, z1: number) {
  const N = 32
  for (const dentro of [false, true]) {
    const filas = 5
    const v: number[] = [], uv: number[] = [], ix: number[] = []
    for (let r = 0; r <= filas + 1; r++) for (let i = 0; i <= N; i++) {
      const [u, t] = [i / N, Math.min(1, r / filas)]
      const fleco = r > filas
      const onda = Math.abs(Math.sin(u * PI * 16))
      v.push((u - 0.5) * w, y0 + (y1 - y0) * t + 0.05 * Math.sin(t * PI) - 0.012 * Math.sin(u * PI * 8) ** 2 * Math.sin(t * PI) - (fleco ? 0.1 + onda * 0.06 : 0) - (dentro ? 0.004 : 0), z0 + (z1 - z0) * t + (fleco ? 0.012 * Math.sin(u * 50) : 0))
      uv.push(u, 1 - r / (filas + 1))
    }
    for (let r = 0; r <= filas; r++) for (let i = 0; i < N; i++) { const q = r * (N + 1) + i; const c = [q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2]; ix.push(...(dentro ? c.reverse() : c)) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals()
    o.pieza(g, 'toldo', CRUDO)
  }
}
export function guirnalda(o: Obra, a: P3, b: P3, cuelga: number, n: number) {
  const p = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - cuelga * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
  o.curva(Array.from({ length: 9 }, (_, i) => p(i / 8)), 0.004, NEGRO, 'liso', 16, 4)
  for (let i = 0; i < n; i++) foquito(o, ...p((i + 0.5) / n))
}
export function heladerita(o: Obra, x: number, z: number, giro: number) {
  const [AZUL, GRIS] = [pintura('#2b608f', 0.55), pintura('#d7d5cd', 0.55)]
  const caja = (cortes: readonly P3[]) => lamina(cortes.map(([y, w, d]) => Array.from({ length: 21 }, (_, j): P3 => {
    const a = ((j % 20) / 20) * PI * 2 + PI / 4
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const q = 1 / (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (1 / 7)
    return [s * q * w, y, c * q * d]
  })))
  o.en(x, 0, z, giro, () => {
    o.pieza(caja([[0.012, 0.215, 0.13], [0.022, 0.225, 0.138], [0.13, 0.235, 0.147], [0.137, 0.23, 0.142], [0.15, 0.23, 0.142], [0.157, 0.238, 0.15], [0.325, 0.25, 0.16]]), 'liso', AZUL)
    o.pieza(caja([[0.325, 0.256, 0.166], [0.33, 0.266, 0.176], [0.375, 0.266, 0.176], [0.39, 0.255, 0.166], [0.392, 0.235, 0.146], [0.384, 0.225, 0.138], [0.384, 0.001, 0.001]]), 'liso', GRIS)
    o.curva([[-0.262, 0.28, 0], [-0.292, 0.3, 0], [-0.29, 0.4, 0.05], [-0.2, 0.43, 0.09], [0.2, 0.43, 0.09], [0.29, 0.4, 0.05], [0.292, 0.3, 0], [0.262, 0.28, 0]], 0.009, GRIS, 'liso', 16, 5)
    for (const s of [-1, 1]) o.torno([[0, 0.016], [0.02, 0.013], [0.022, 0]], 12, 'liso', GRIS, [s * 0.25, 0.283, 0, 0, 0, (-s * PI) / 2])
    o.caja(0.06, 0.05, 0.014, 'liso', GRIS, [0, 0.325, 0.176], 0.005).cano([0.17, 0.045, 0.143], [0.17, 0.045, 0.166], 0.012, GRIS, 'liso', 0.012, 9)
    o.pieza(new THREE.PlaneGeometry(0.19, 0.076), 'carro', CRUDO, [0, 0.235, 0.1595, 0, 0.055])
  })
}
function puestoGrande(o: Obra, r: Rng): Fogon {
  const [w, d, z, alto] = [2.5, 0.6, 0.42, 0.98]
  const ZF = z + d / 2
  o.caja(w, 0.045, d + 0.08, 'madera', MADERA, [0, alto, z], 0.01)
  o.pieza(new THREE.PlaneGeometry(1.86, 0.6975), 'filete', CRUDO, [0, 0.55, ZF + 0.012]).caja(w - 0.04, 0.78, 0.018, 'madera', MADERA_OSCURA, [0, 0.55, ZF - 0.004])
  for (const s of [-1, 1]) {
    o.pieza(new THREE.PlaneGeometry(0.28, 0.7), 'panel', CRUDO, [s * 1.085, 0.55, ZF + 0.012], [0.3, 0, 0.7, 1])
    o.caja(0.03, 0.8, d, 'madera', MADERA_OSCURA, [s * (w / 2 - 0.02), 0.55, z]).pieza(new THREE.PlaneGeometry(d - 0.06, d - 0.06), 'panel', CRUDO, [s * (w / 2 - 0.004), 0.58, z, (s * PI) / 2])
    for (const zz of [z - d / 2, ZF]) o.cano([s * (w / 2 + 0.015), 0, zz], [s * (w / 2 + 0.015), zz > z ? 2.36 : 2.62, zz], 0.02, BLANCO, 'metal', 0.02, 10)
  }
  o.caja(w - 0.1, 0.02, d - 0.08, 'madera', MADERA_OSCURA, [0, 0.24, z]); cajon(o, -0.78, 0.25, z - 0.06, 0, r, 'papa'); cajon(o, -0.18, 0.25, z - 0.06, 0.05, r, 'tomate'); heladerita(o, 0.75, z - 0.03, 0)
  toldo(o, w + 0.22, 2.66, z - d / 2 - 0.06, 2.34, ZF + 0.5)
  for (const zz of [z - d / 2, ZF + 0.44]) o.cano([-w / 2 - 0.06, zz > z ? 2.355 : 2.62, zz], [w / 2 + 0.06, zz > z ? 2.355 : 2.62, zz], 0.014, BLANCO, 'metal', 0.014, 8)
  for (const s of [-1, 1]) o.cano([s * (w / 2 + 0.015), 2.02, ZF], [s * (w / 2 + 0.015), 2.35, ZF + 0.43], 0.012, BLANCO, 'metal', 0.012, 8)
  plancha(o, -0.62, alto + 0.108, z - 0.02, 1.1, 0.46, r, true)
  tabla(o, 0.22, alto + 0.022, z + 0.1, 0.06, r); choripan(o, 0.2, alto + 0.022, z - 0.12, 0.2, r); panera(o, 0.68, alto + 0.022, z + 0.04, r, 10); salsas(o, 0.94, alto + 0.022, z + 0.16, 0.062)
  o.caja(0.16, 0.12, 0.14, 'mantel', CRUDO, [1.12, alto + 0.082, z - 0.12], 0.01)
  for (let i = 0; i < 8; i++) o.cano([0.3 + i * 0.012, alto + 0.12, z - 0.2], [0.3 + i * 0.012, alto + 0.022, z - 0.2], 0.022, BLANCO, 'liso', 0.017, 8)
  o.pieza(new THREE.PlaneGeometry(1.5, 0.6), 'carro', CRUDO, [0, 0.6, z - d / 2 - 0.014, PI]).caja(1.56, 0.66, 0.012, 'madera', MADERA_OSCURA, [0, 0.6, z - d / 2])
  guirnalda(o, [-w / 2 - 0.06, 2.3, ZF + 0.42], [w / 2 + 0.06, 2.3, ZF + 0.42], 0.07, 9)
  guirnalda(o, [-w / 2, 2.55, z - d / 2 + 0.05], [w / 2, 2.55, z - d / 2 + 0.05], 0.1, 6)
  return { x: -0.62, y: alto + 0.063, z: z - 0.02, ancho: 1 }
}
function pizarron(o: Obra, x: number, z: number, giro: number) {
  const cara = () => {
    o.caja(0.44, 0.9, 0.012, 'madera', MADERA, [0, 0, 0]).pieza(new THREE.PlaneGeometry(0.42, 0.56), 'menu', CRUDO, [0, 0.14, 0.0095]).pieza(new THREE.PlaneGeometry(0.42, 0.13), 'carro', CRUDO, [0, -0.235, 0.0095], [0.15, 0.2, 0.85, 0.8])
    for (const t of [-1, 1]) o.caja(0.04, 1.03, 0.026, 'madera', MADERA_OSCURA, [t * 0.228, -0.012, 0.002])
    for (const h of [0.44, -0.155, -0.32]) o.caja(0.42, 0.036, 0.022, 'madera', MADERA_OSCURA, [0, h, 0.003])
    o.caja(0.24, 0.012, 0.034, 'madera', MADERA_OSCURA, [0, -0.134, 0.024]).cano([-0.08, -0.123, 0.026], [-0.02, -0.123, 0.03], 0.0045, BLANCO, 'liso', 0.0045, 6)
  }
  o.en(x, 0, z, giro, () => {
    for (const s of [0, PI]) o.en(0, 0, 0, s, () => { o.en(0, 0.515, 0.115, 0, cara, -0.2); o.pieza(new THREE.PlaneGeometry(0.44, 0.9), 'madera', MADERA_OSCURA, [0, 0.515, 0.106, PI, 0.2]) })
    for (const s of [-1, 1]) { o.cano([s * 0.16, 0.98, 0], [s * 0.16 + 0.05, 0.98, 0], 0.012, ACERO, 'metal', 0.012, 8); o.curva([[s * 0.235, 0.3, 0.15], [s * 0.235, 0.24, 0], [s * 0.235, 0.3, -0.15]], 0.0035, ACERO, 'metal', 8, 4) }
  })
}

export function hacerChori(o: Obra, nivel: number): Fogon {
  const r = seeded(77 + nivel)
  if (nivel === 1) return hacerParrillita(o, r)
  if (nivel === 2) return carrito(o, r)
  pizarron(o, 1.6, 0.42, 0.5)
  return puestoGrande(o, r)
}
