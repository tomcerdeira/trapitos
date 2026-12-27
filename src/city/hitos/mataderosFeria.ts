import * as THREE from 'three'
import type { Rng } from '../../rules'
import { caballo, correa } from './animales'
import { PELOS, TELAS } from './figuras'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { HIERRO, MADERA } from './paleta'
import { type Color, PIEL, PLATA, type Ropa, calzado, dosHuesos, gente, manga, persona, puestoFeria, tela, tono } from './santelmoCalle'

const MANEADOR = pintura('#3d2618', 0.6)
function recado(k: Kit, manta: Pintura, cojinillo: Pintura, bronce: boolean): void {
  const capa = (z0: number, z1: number, abre: number, sube: number, p: Color, onda: number) => tela(k, Array.from({ length: 7 }, (_, i) => Array.from({ length: 13 }, (__, j): P3 => {
    const [t, z] = [(j / 6 - 1) * abre, z1 + ((z0 - z1) * i) / 6]
    const borde = i % 6 && j % 12 ? 0 : -0.012
    const r = 1 + sube + borde + onda * Math.sin(i * 2.7 + j * 3.9)
    return [Math.sin(t) * 0.285 * r, 1.12 + Math.cos(t) * 0.33 * r, z]
  })), p)
  capa(-0.42, 0.36, 1.75, 0.045, (i, j) => (bronce || (i !== 1 && i !== 5 && j !== 1 && j !== 11) ? manta : tono(manta, 0.45)), 0.004)
  capa(-0.34, 0.27, 1.25, 0.15, (i, j) => tono(cojinillo, 0.92 + 0.1 * Math.sin(i * 5 + j * 3)), 0.028)
  const cincha = bronce ? manta : MANEADOR
  tela(k, [0.05, 0.1].map((z) => Array.from({ length: 21 }, (_, j): P3 => { const t = ((j % 20) / 20) * Math.PI * 2; return [Math.cos(t) * 0.3, 1.12 + Math.sin(t) * 0.342, z] })), cincha)
  tela(k, [-0.3, -0.12, 0.08, 0.22].map((z, i) => Array.from({ length: 9 }, (_, j): P3 => { const t = (j / 4 - 1) * 1.1; return [Math.sin(t) * 0.2, 1.17 + Math.cos(t) * [0.4, 0.352, 0.36, 0.41][i], -z - 0.06] })), bronce ? manta : tono(MANEADOR, 1.6))
}
interface Gaucho { poncho: Pintura; bombacha: Pintura; bota: Pintura; piel: Pintura; sombrero?: Pintura; cuero: Pintura }
const ESTRIBO = new THREE.TorusGeometry(0.062, 0.008, 5, 14)
const LAZO = new THREE.TorusGeometry(0.17, 0.012, 5, 18)
function montadas(k: Kit, g: Gaucho): void {
  k.en(0, -0.66, 0.04, 0, () => {
    for (const s of [-1, 1]) {
      const [cadera, rodilla, tobillo] = [V(s * 0.1, 1.56, -0.03), V(s * 0.37, 1.25, 0.26), V(s * 0.385, 0.8, 0.13)]
      manga(k, dosHuesos(cadera, rodilla, rodilla.clone().lerp(tobillo, 0.42), [0.11, 0.125, 0.128, 0.12, 0.112, 0.108, 0.098, 0.066]), (i, j) => tono(g.bombacha, 0.95 + 0.07 * Math.sin(i * 2 + j * 1.7)), 9, 0.06)
      manga(k, [[rodilla.clone().lerp(tobillo, 0.24), 0.082], [rodilla.clone().lerp(tobillo, 0.3), 0.08], [rodilla.clone().lerp(tobillo, 0.7), 0.057], [V(s * 0.385, 0.83, 0.135), 0.045], [V(s * 0.385, 0.75, 0.14), 0.045]], g.bota, 9, 0.03)
      calzado(k, s * 0.39, 0.7, 0.14, s * 0.15, g.bota)
    }
  })
}
export function jinete(k: Kit, g: Gaucho, baja: boolean): void {
  const bronce = g.poncho === g.piel
  recado(k, bronce ? g.cuero : ROJO, g.cuero, bronce)
  gente(k, 0, 0.66, -0.04, 0, { torso: bronce ? g.poncho : BLANCO, piernas: g.bombacha, bota: g.bota, piel: g.piel, pelo: bronce ? g.piel : PELOS[0], sombrero: g.sombrero, poncho: g.poncho, panuelo: bronce ? undefined : ROJO, mayor: true, bronce }, { papel: 'jinete', izq: [0.13, -0.33, 0.4], der: [-0.15, -0.31, 0.37], soloTorso: true, mira: 0.15, aparte: (en) => montadas(en, g) })
  for (const s of [-1, 1]) {
    k.en(s * 0.395, 0.745, 0.25, 0, () => k.geo('liso', ESTRIBO, bronce ? g.cuero : PLATA))
    const freno = baja ? V(s * 0.056, 0.86, 1.56) : V(s * 0.056, 1.6, 1.4)
    correa(k, [V(s * 0.05, 1.73, 0.36), V(s * 0.11, baja ? 1.6 : 1.58, 0.85), freno], 0.007, bronce ? g.cuero : MANEADOR)
  }
  for (const [y, z] of [[1.22, -0.44], [1.19, -0.47]]) k.con(k.giro(0.335, y, z, Math.PI / 2, 0.12), () => k.geo('liso', LAZO, bronce ? g.cuero : tono(CUERO, 1.3)))
}

const PELAJES = ['#2a2320', '#8a5a3a'].map((c) => pintura(c, 0.95))
const CARETA = pintura('#e9e2d6', 0.95)
const CELESTE = pintura('#7db4dc', 0.9)
const BLANCO = pintura('#f2f0ea', 0.9)
export function banderines(k: Kit, a: THREE.Vector3, b: THREE.Vector3, cae: number): void {
  const n = Math.round(a.distanceTo(b) / 0.42)
  const en = (t: number) => { const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * cae; return p }
  for (let i = 0; i < n; i++) {
    const [p, q, m] = [en(i / n), en((i + 0.8) / n), en((i + 0.4) / n)]
    const c = i % 2 ? BLANCO : CELESTE
    k.barra('liso', p, en((i + 1) / n), 0.012, HIERRO)
    const [u, v, w] = [p, m.setY(m.y - 0.36), q].map((t): P3 => t.toArray())
    k.quad('liso', u, v, v, w, c).quad('liso', w, v, v, u, c)
  }
}

const [NEGRO, CUERO, BOTA, ROJO] = ['#1d1a19', '#6b4426', '#2a1c14', '#9c2f26'].map((c) => pintura(c, 0.85))
const [MANTA, LANA] = [pintura('#96502f', 0.95), pintura('#4c5a50', 0.95)]
export const PUESTOS = [-42, -37.4, -28.4, -23.8, -19.2, 19.2, 23.8, 28.4, 37.4, 42]
export const TECHOS = ['#7c2a26', '#e6dfd0', '#7c2a26', '#2f4d6e'].map((c) => pintura(c, 0.95))
export const MANTELES = ['#8f3a2c', '#c9b48a', '#3c5a48', '#b0a088'].map((c) => pintura(c, 0.95))

const ALZA: P3 = [0.1, 0.42, 0.2]
function panuelito(k: Kit): void {
  tela(k, [0, 1].map((i) => [-1, 0, 1].map((j): P3 => [-0.19 - ALZA[0] + j * (0.07 - 0.05 * i), 1.52 + 0.28 * i, ALZA[2] + 0.03])), BLANCO, BLANCO)
}
function pareja(k: Kit): void {
  const baila = (giro: number, r: Ropa) => k.en(0, 0, 0, giro, () => gente(k, 0, 0, -0.75, 0, r, { papel: 'zamba', izq: ALZA, der: [0.02, -0.38, -0.12], paso: 0.12, mira: 0, aparte: panuelito }))
  baila(Math.PI / 2 - 0.2, { torso: BLANCO, piernas: NEGRO, bota: BOTA, chaleco: CUERO, panuelo: ROJO, piel: PIEL[1], pelo: PELOS[0], sombrero: NEGRO })
  baila(-Math.PI / 2 - 0.2, { torso: BLANCO, piernas: tono(ROJO, 0.5), piel: PIEL[2], pelo: PELOS[1], pollera: tono(ROJO, 0.7), peinado: 'rodete' })
}
function bombo(k: Kit): void {
  k.con(new THREE.Matrix4().makeRotationZ(0.95).setPosition(-0.06, 1.02, 0.33), () => {
    k.torno('liso', [[0.185, -0.2], [0.19, 0], [0.185, 0.2]], 0, 0, 0, CUERO, 18, true)
    for (const s of [-1, 1]) {
      k.torno('liso', [[0.198, s * 0.17 - 0.02], [0.204, s * 0.17 - 0.016], [0.204, s * 0.17 + 0.016], [0.198, s * 0.17 + 0.02]], 0, 0, 0, tono(MADERA, 1.3), 18)
      k.torno('liso', s > 0 ? [[0.2, 0.188], [0.194, 0.208], [0.17, 0.212], [0.001, 0.208]] : [[0.001, -0.208], [0.17, -0.212], [0.194, -0.208], [0.2, -0.188]], 0, 0, 0, PARCHE, 18, true)
    }
    const nudo = (i: number) => { const a = (i / 16) * Math.PI * 2; return V(Math.sin(a) * 0.2, i % 2 ? 0.16 : -0.16, Math.cos(a) * 0.2) }
    for (let i = 0; i < 16; i++) k.barra('liso', nudo(i), nudo(i + 1), 0.007, PARCHE)
  })
  correa(k, [V(0.09, 1.16, 0.2), V(0.15, 1.34, 0.17), V(0.1, 1.5, 0), V(-0.06, 1.42, -0.17), V(-0.17, 1.1, -0.15), V(-0.2, 0.98, 0.16)], 0.013, MANEADOR)
}
const CAJA_GUITARRA: readonly P2[] = [[-0.24, 0.001], [-0.234, 0.06], [-0.212, 0.115], [-0.18, 0.153], [-0.13, 0.178], [-0.08, 0.166], [-0.03, 0.132], [0.02, 0.116], [0.07, 0.123], [0.12, 0.137], [0.17, 0.128], [0.2, 0.098], [0.215, 0.05], [0.218, 0.001]]
function guitarra(k: Kit): void {
  const lado = (s: number, z: number) => CAJA_GUITARRA.map(([x, w]): P3 => [x, s * w, z])
  tela(k, [lado(-1, 0.05), lado(1, 0.05)], ABETO)
  tela(k, [lado(-1, -0.05).reverse(), lado(1, -0.05).reverse()], tono(MADERA, 1.2))
  tela(k, [-0.05, -0.046, 0.046, 0.05].map((z) => [...lado(-1, z), ...lado(1, z).reverse().slice(1)]), (i) => (i % 3 ? tono(MADERA, 1.35) : BOTA))
  k.con(k.giro(0.055, 0, 0.0505, 0, Math.PI / 2), () => k.torno('liso', [[0.058, 0.0005], [0.046, 0.001]], 0, 0, 0, CUERO, 18).torno('liso', [[0.046, 0.001], [0.001, 0.0012]], 0, 0, 0, NEGRO, 16))
  k.tramo('liso', -0.14, -0.115, -0.07, 0.07, 0.05, 0.06, BOTA).tramo('liso', 0.11, 0.6, -0.027, 0.027, 0.05, 0.058, BOTA, 'XYyZ').tramo('liso', 0.2, 0.6, -0.025, 0.025, 0.028, 0.05, MADERA, 'XYyz')
  k.con(new THREE.Matrix4().makeRotationY(0.22).setPosition(0.6, 0, 0.044), () => {
    k.tramo('liso', 0, 0.17, -0.036, 0.036, -0.01, 0.01, tono(MADERA, 1.2))
    for (const x of [0.04, 0.085, 0.13]) for (const s of [-1, 1]) k.tubo('liso', V(x, s * 0.034, 0), V(x, s * 0.058, 0), 0.006, PARCHE, 5)
  })
  for (let i = 0; i < 6; i++) k.barra('liso', V(-0.128, (i - 2.5) * 0.0095, 0.062), V(0.6, (i - 2.5) * 0.0075, 0.06), 0.0016, PLATA)
}
const [PARCHE, ABETO] = [pintura('#d8c8a6', 0.85), pintura('#c08a4a', 0.35)]
function musicos(k: Kit): void {
  gente(k, 0, 0, 0, 0, { torso: BLANCO, piernas: NEGRO, bota: BOTA, chaleco: CUERO, panuelo: ROJO, piel: PIEL[2], pelo: PELOS[0], sombrero: NEGRO }, { papel: 'bombo', izq: [0.21, -0.12, 0.28], der: [-0.02, -0.25, 0.34], mira: -0.2 })
  bombo(k)
  k.en(1.3, 0, 0, -0.25, () => {
    gente(k, 0, 0, 0, 0, { torso: LANA, piernas: TELAS[2], bota: BOTA, panuelo: BLANCO, piel: PIEL[1], pelo: PELOS[1], mayor: true, sombrero: CUERO }, { papel: 'guitarra', izq: [0.12, -0.32, 0.29], der: [0.24, -0.2, 0.22], paso: 0.1, mira: 0.35 })
    k.con(new THREE.Matrix4().makeRotationZ(0.3).setPosition(-0.07, 1.04, 0.19), () => guitarra(k))
    correa(k, [V(0.17, 1.14, 0.17), V(0.14, 1.35, 0.15), V(0.1, 1.48, 0.06), V(0.02, 1.47, -0.1), V(-0.13, 1.25, -0.14), V(-0.2, 1.05, -0.06), V(-0.27, 0.98, 0.12)], 0.012, BOTA)
  })
}

export function* feria(k: Kit, rng: Rng, y: number, libre: (x: number, z: number) => boolean): Generator<void> {
  for (const [i, x] of PUESTOS.entries()) {
    if (!libre(x, -3)) continue
    puestoFeria(k, rng, x, -4.6, y, 0, TECHOS[i % 4], MANTELES[i % 4], i % 3 === 1 ? 'comida' : 'artesania')
    if (!(i % 2)) persona(k, rng, x - 0.5, y, -2.6, Math.PI + 0.3)
    yield
  }
  k.en(9.5, y, -6, -0.3, () => pareja(k))
  k.en(14, y, -8.6, -0.5, () => musicos(k))
  for (const [x, z, a] of [[6.6, -3.6, 2.3], [11.6, -3, 3.5]]) persona(k, rng, x, y, z, a, { papel: 'mira' })
  yield
  k.en(-9.6, y, -5.4, 0.7, () => { caballo(k, PELAJES[0], NEGRO, false, 0.8); jinete(k, { poncho: MANTA, bombacha: NEGRO, bota: BOTA, piel: PIEL[1], sombrero: NEGRO, cuero: CARETA }, false) })
  k.en(-14.2, y, -8.4, -0.5, () => { caballo(k, PELAJES[1], NEGRO, false, 0.2); recado(k, MANTA, CARETA, false)
    for (const s of [-1, 1]) correa(k, [V(s * 0.056, 1.6, 1.4), V(s * 0.12, 1.47, 0.9), V(s * 0.135, 1.44, 0.66), V(s * 0.08, 1.57, 0.52), V(0, 1.61, 0.47)], 0.007, MANEADOR)
  })
  gente(k, -14.35, y, -6.8, 0.3, { torso: CARETA, piernas: TELAS[2], bota: BOTA, chaleco: NEGRO, panuelo: ROJO, piel: PIEL[0], pelo: PELOS[0], sombrero: NEGRO, mayor: true }, { papel: 'peon' })
  yield
}
export const adentro = (pts: readonly P2[], x: number, z: number, margen: number): boolean =>
  pts.every((a, i) => { const b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / l < -margen })
