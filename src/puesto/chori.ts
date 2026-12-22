import * as THREE from 'three'
import { type P3, pintura } from '../city/hitos/kit'
import { type Rng, seeded } from '../rules'
import { botella, cajon } from './muebles'
import type { Obra } from './obra'
import { ACERO, AMARILLO, BLANCO, CROMO, CRUDO, FOCO, GOMA, HIERRO, MADERA, MADERA_OSCURA, NEGRO, OXIDO, ROJO, VERDE } from './paleta'
import { type Fogon, bolsaCarbon, bondiola, brasas, choripan, chorizo, hacerParrillita, morcilla, pan, pinza, rejas, tabla } from './parrilla'

const { PI } = Math
const CHIMI = pintura('#56691f', 0.18)
const CRIOLLA = pintura('#a8341a', 0.2)
const MOSTAZA = pintura('#e0a912', 0.35)
const MAYO = pintura('#f0ead6', 0.35)

/** Lámpara de filamento con portalámparas. */
export function foquito(o: Obra, x: number, y: number, z: number, s = 1) {
  o.cano([x, y, z], [x, y - 0.045 * s, z], 0.014 * s, NEGRO, 'liso', 0.017 * s, 8)
  o.pieza(new THREE.SphereGeometry(0.031 * s, 12, 9).scale(1, 1.2, 1), 'liso', FOCO, [x, y - 0.075 * s, z])
}
/** Canasto de mimbre con pan. */
function panera(o: Obra, x: number, y: number, z: number, r: Rng, n = 9) {
  const MIMBRE = pintura('#c89a5e', 1)
  for (let i = 0; i < 6; i++) o.pieza(new THREE.TorusGeometry(0.125 + i * 0.006, 0.0095, 6, 26).rotateX(PI / 2).scale(1.35, 1, 0.92), 'madera', MIMBRE, [x, y + 0.01 + i * 0.017, z])
  o.caja(0.27, 0.01, 0.18, 'mantel', CRUDO, [x, y + 0.055, z])
  for (let i = 0; i < n; i++) pan(o, x + (r() - 0.5) * 0.12, y + 0.075 + Math.floor(i / 3) * 0.042, z - 0.06 + (i % 3) * 0.058, (r() - 0.5) * 0.7, (r() - 0.5) * 0.25, 0.92)
}
/** Salsas: chimi, criolla, mostaza y mayonesa. */
function salsas(o: Obra, x: number, y: number, z: number, paso = 0.085) {
  botella(o, x, y, z, CHIMI, ROJO, 0.27); botella(o, x + paso, y, z + 0.02, CHIMI, ROJO, 0.27); botella(o, x + paso * 2, y, z, CRIOLLA, VERDE, 0.24)
  for (const [i, p] of [MOSTAZA, MAYO].entries()) o.torno([[0, 0], [0.027, 0.002], [0.028, 0.13], [0.02, 0.145], [0.007, 0.19], [0.003, 0.196]], 14, 'liso', p, [x + paso * (2.9 + i * 0.75), y, z + 0.01])
}
function rueda(o: Obra, x: number, z: number, R: number) {
  o.pieza(new THREE.TorusGeometry(R - 0.022, 0.021, 9, 36), 'liso', GOMA, [x, R, z]).pieza(new THREE.TorusGeometry(R - 0.047, 0.009, 6, 36), 'metal', CROMO, [x, R, z]).cano([x, R, z - 0.045], [x, R, z + 0.045], 0.024, HIERRO, 'metal', 0.024, 12)
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; const s = i % 2 ? 0.028 : -0.028; o.cano([x + Math.cos(a + 0.25) * 0.02, R + Math.sin(a + 0.25) * 0.02, z + s], [x + Math.cos(a) * (R - 0.05), R + Math.sin(a) * (R - 0.05), z], 0.0018, CROMO, 'liso', 0.0018, 4, false) }
}
/** Sombrilla de gajos con flecos. */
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
/** Parrilla encastrada: bandeja, brasas, reja y la carne. */
function plancha(o: Obra, x: number, y: number, z: number, w: number, d: number, r: Rng, completa: boolean) {
  for (const s of [-1, 1]) o.caja(w, 0.11, 0.014, 'hollin', OXIDO, [x, y, z + (s * d) / 2]).caja(0.014, 0.11, d, 'hollin', OXIDO, [x + (s * w) / 2, y, z])
  brasas(o, x, y - 0.045, z, w - 0.03, d - 0.03, Math.round(w * 210), r)
  rejas(o, x, y + 0.064, z, w, d)
  const [n, alto] = [Math.floor((w * (completa ? 0.5 : 0.8)) / 0.062), y + 0.085]
  for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) if (r() > 0.1) chorizo(o, x - w / 2 + 0.055 + i * 0.062, alto, z + (f - 0.5) * d * 0.46, (r() - 0.5) * 0.3, r, 0.14)
  if (completa) { bondiola(o, x + w * 0.16, y + 0.112, z - d * 0.2, 0.3, r); bondiola(o, x + w * 0.36, y + 0.108, z - d * 0.17, -0.2, r, 0.9); for (let i = 0; i < 5; i++) morcilla(o, x + w * 0.1 + i * 0.056, alto + 0.002, z + d * 0.26, 0.05) }
  pinza(o, x - 0.1, alto + 0.03, z + d * 0.5, 0.04)
}

function carrito(o: Obra, r: Rng): Fogon {
  const [w, d, z, base, alto] = [1.55, 0.5, 0.42, 0.42, 0.92]
  o.caja(w, alto - base, d, 'metal', ROJO, [0, (base + alto) / 2, z], 0.012)
  for (const s of [0, PI]) o.en(0, 0, z, s, () => { o.pieza(new THREE.PlaneGeometry(1.12, 0.448), 'carro', CRUDO, [0, (base + alto) / 2, d / 2 + 0.003]); for (const t of [-1, 1]) o.pieza(new THREE.PlaneGeometry(0.17, 0.44), 'panel', CRUDO, [t * 0.665, (base + alto) / 2, d / 2 + 0.003], [0.3, 0, 0.7, 1]) })
  for (const s of [-1, 1]) { o.caja(w + 0.03, 0.02, 0.02, 'metal', CROMO, [0, base, z + (s * d) / 2], 0.005).caja(w + 0.05, 0.026, 0.026, 'metal', CROMO, [0, alto, z + (s * d) / 2], 0.007) }
  o.caja(w + 0.04, 0.016, d + 0.03, 'metal', ACERO, [0, alto, z], 0.005)
  for (const t of [-1, 1]) { rueda(o, 0.42, z + t * 0.29, 0.3); o.curva([[-0.76, 0.8, z + t * 0.2], [-0.93, 0.86, z + t * 0.2], [-1.03, 0.94, z + t * 0.2]], 0.014, CROMO, 'metal', 10).cano([-0.62, base, z + t * 0.19], [-0.66, 0, z + t * 0.19], 0.018, HIERRO, 'metal') }
  o.cano([-1.03, 0.94, z - 0.21], [-1.03, 0.94, z + 0.21], 0.017, MADERA_OSCURA, 'madera', 0.017, 10)
  plancha(o, -0.38, alto + 0.05, z, 0.7, 0.4, r, false)
  tabla(o, 0.2, alto + 0.008, z + 0.08, 0.1, r)
  panera(o, 0.56, alto + 0.008, z - 0.04, r)
  salsas(o, 0.1, alto + 0.008, z - 0.18, 0.07)
  o.cano([0.05, base - 0.02, z], [0.05, alto + 0.2, z], 0.03, ACERO, 'metal', 0.03, 12)
  sombrilla(o, 0.05, alto, z, 2.22, 1.02)
  for (const x of [-0.5, 0.5]) { o.curva([[0.05 + Math.sign(x) * 0.05, 2.5, z], [x * 0.7, 2.36, z + 0.04], [x, 2.18, z + 0.05]], 0.004, NEGRO); foquito(o, x, 2.18, z + 0.05, 1.3) }
  bolsaCarbon(o, -1.12, 0.32, 0.5, r)
  cajon(o, 1.12, 0, z, 0.08, r, 'lechuga')
  cajon(o, 1.12, 0.26, z, -0.05, r, 'tomate')
  return { x: -0.38, y: alto + 0.02, z, ancho: 0.62 }
}

/** Toldo a rayas: chapa curva de tela con guarda festoneada. */
function toldo(o: Obra, w: number, y0: number, z0: number, y1: number, z1: number) {
  const N = 32
  for (const dentro of [false, true]) {
    const filas = 8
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
/** Guirnalda de foquitos entre dos puntos. */
function guirnalda(o: Obra, a: P3, b: P3, cuelga: number, n: number) {
  const p = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - cuelga * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
  o.curva(Array.from({ length: 9 }, (_, i) => p(i / 8)), 0.004, NEGRO, 'liso', 24, 5)
  for (let i = 0; i < n; i++) foquito(o, ...p((i + 0.5) / n))
}
function heladerita(o: Obra, x: number, z: number, giro: number) {
  o.en(x, 0, z, giro, () => { o.caja(0.5, 0.32, 0.32, 'metal', pintura('#2767a8', 0.5), [0, 0.18, 0], 0.03).caja(0.53, 0.07, 0.35, 'metal', BLANCO, [0, 0.37, 0], 0.025).curva([[-0.26, 0.3, 0], [-0.3, 0.42, 0.06], [0, 0.45, 0.1], [0.3, 0.42, 0.06], [0.26, 0.3, 0]], 0.01, BLANCO) })
}
function puestoGrande(o: Obra, r: Rng): Fogon {
  const [w, d, z, alto] = [2.5, 0.6, 0.42, 0.98]
  const ZF = z + d / 2
  o.caja(w, 0.045, d + 0.08, 'madera', MADERA, [0, alto, z], 0.01)
  o.pieza(new THREE.PlaneGeometry(1.86, 0.6975), 'filete', CRUDO, [0, 0.55, ZF + 0.006]).caja(w - 0.04, 0.78, 0.018, 'madera', MADERA_OSCURA, [0, 0.55, ZF - 0.004])
  for (const s of [-1, 1]) {
    o.pieza(new THREE.PlaneGeometry(0.28, 0.7), 'panel', CRUDO, [s * 1.085, 0.55, ZF + 0.006], [0.3, 0, 0.7, 1])
    o.caja(0.03, 0.8, d, 'madera', MADERA_OSCURA, [s * (w / 2 - 0.02), 0.55, z]).pieza(new THREE.PlaneGeometry(d - 0.06, d - 0.06), 'panel', CRUDO, [s * (w / 2 - 0.004), 0.58, z, (s * PI) / 2])
    for (const zz of [z - d / 2, ZF]) o.cano([s * (w / 2 + 0.015), 0, zz], [s * (w / 2 + 0.015), zz > z ? 2.36 : 2.62, zz], 0.02, BLANCO, 'metal', 0.02, 10)
  }
  o.caja(w - 0.1, 0.02, d - 0.08, 'madera', MADERA_OSCURA, [0, 0.24, z]); cajon(o, -0.78, 0.25, z - 0.06, 0, r, 'papa'); cajon(o, -0.18, 0.25, z - 0.06, 0.05, r, 'tomate'); heladerita(o, 0.75, z - 0.03, 0)
  toldo(o, w + 0.22, 2.66, z - d / 2 - 0.06, 2.34, ZF + 0.5)
  for (const zz of [z - d / 2, ZF + 0.44]) o.cano([-w / 2 - 0.06, zz > z ? 2.355 : 2.62, zz], [w / 2 + 0.06, zz > z ? 2.355 : 2.62, zz], 0.014, BLANCO, 'metal', 0.014, 8)
  for (const s of [-1, 1]) o.cano([s * (w / 2 + 0.015), 2.02, ZF], [s * (w / 2 + 0.015), 2.35, ZF + 0.43], 0.012, BLANCO, 'metal', 0.012, 8)
  plancha(o, -0.62, alto + 0.075, z - 0.02, 1.1, 0.46, r, true)
  o.caja(1.14, 0.34, 0.012, 'hollin', OXIDO, [-0.62, alto + 0.2, z - d / 2 + 0.02])
  tabla(o, 0.22, alto + 0.022, z + 0.1, 0.06, r); choripan(o, 0.2, alto + 0.022, z - 0.12, 0.2, r); panera(o, 0.68, alto + 0.022, z + 0.04, r, 12); salsas(o, 0.94, alto + 0.022, z + 0.16, 0.062)
  o.caja(0.16, 0.12, 0.14, 'mantel', CRUDO, [1.12, alto + 0.082, z - 0.12], 0.01)
  for (let i = 0; i < 8; i++) o.cano([0.3 + i * 0.012, alto + 0.12, z - 0.2], [0.3 + i * 0.012, alto + 0.022, z - 0.2], 0.022, BLANCO, 'liso', 0.017, 10)
  o.pieza(new THREE.PlaneGeometry(1.5, 0.6), 'carro', CRUDO, [0, 0.6, z - d / 2 - 0.008, PI]).caja(1.56, 0.66, 0.012, 'madera', MADERA_OSCURA, [0, 0.6, z - d / 2])
  guirnalda(o, [-w / 2 - 0.06, 2.3, ZF + 0.42], [w / 2 + 0.06, 2.3, ZF + 0.42], 0.07, 9)
  guirnalda(o, [-w / 2, 2.55, z - d / 2 + 0.05], [w / 2, 2.55, z - d / 2 + 0.05], 0.1, 6)
  return { x: -0.62, y: alto + 0.03, z: z - 0.02, ancho: 1 }
}
/** Pizarrón de caballete, en la punta del puesto. */
function pizarron(o: Obra, x: number, z: number, giro: number) {
  o.en(x, 0, z, giro, () => {
    for (const s of [0, PI]) o.en(0, 0, 0, s, () => o.en(0, 0.5, 0.115, 0, () => { o.caja(0.48, 0.86, 0.02, 'madera', MADERA, [0, 0, 0], 0.005).pieza(new THREE.PlaneGeometry(0.42, 0.56), 'menu', CRUDO, [0, 0.09, 0.0115]).pieza(new THREE.PlaneGeometry(0.42, 0.13), 'carro', CRUDO, [0, -0.29, 0.0115], [0.15, 0.2, 0.85, 0.8]); for (const t of [-1, 1]) o.caja(0.035, 0.98, 0.022, 'madera', MADERA_OSCURA, [t * 0.235, -0.01, 0.002]) }, -0.2))
  })
}

export function hacerChori(o: Obra, nivel: number): Fogon {
  const r = seeded(77 + nivel)
  if (nivel === 1) return hacerParrillita(o, r)
  if (nivel === 2) return carrito(o, r)
  pizarron(o, 1.6, 0.42, 0.5)
  return puestoGrande(o, r)
}
