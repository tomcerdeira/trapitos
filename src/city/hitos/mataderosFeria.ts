import * as THREE from 'three'
import { type Rng, pick } from '../../rules'
import { PELOS, PIEL, TELAS } from './figuras'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { HIERRO, MADERA } from './paleta'
import { type Color, PLATA, type Ropa, calzado, dosHuesos, gente, manga, persona, puestoFeria, tela, tono } from './santelmoCalle'

type Corte = readonly [z: number, y: number, rx: number, ry: number]
function corte(q: readonly Corte[], i: number, seg: number, x: number, holgura = 0): P3[] {
  const [z, y, rx, ry] = q[i]
  const [a, b] = [q[Math.max(0, i - 1)], q[Math.min(q.length - 1, i + 1)]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [tz, ty] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  return Array.from({ length: seg + 1 }, (_, j) => {
    const t = ((j % seg) / seg) * Math.PI * 2
    const [c, s] = [Math.cos(t) * (rx + holgura), Math.sin(t) * (ry + holgura)]
    return [x + c, y + tz * s, z - ty * s]
  })
}
function loft(k: Kit, q: readonly Corte[], p: Color, seg = 12, x = 0): void {
  tela(k, q.map((_, i) => corte(q, i, seg, x)), p)
}
const correa = (k: Kit, pts: readonly THREE.Vector3[], r: number, p: Pintura) => manga(k, pts.map((v) => [v, r] as const), p, 4)

const LOMO: readonly Corte[] = [[-0.88, 1.24, 0.001, 0.001], [-0.84, 1.23, 0.13, 0.17], [-0.72, 1.21, 0.22, 0.27], [-0.55, 1.2, 0.275, 0.325], [-0.3, 1.155, 0.275, 0.315], [0, 1.12, 0.285, 0.325], [0.25, 1.13, 0.275, 0.335], [0.48, 1.17, 0.25, 0.345], [0.66, 1.2, 0.2, 0.3], [0.78, 1.2, 0.12, 0.2], [0.83, 1.2, 0.001, 0.001]]
const ERGUIDO: readonly (readonly Corte[])[] = [
  [[0.38, 1.2, 0.12, 0.2], [0.62, 1.4, 0.135, 0.235], [0.82, 1.58, 0.105, 0.185], [0.97, 1.76, 0.085, 0.145], [1.06, 1.9, 0.07, 0.11]],
  [[0.99, 1.98, 0.02, 0.02], [1.02, 1.965, 0.06, 0.07], [1.12, 1.885, 0.09, 0.132], [1.24, 1.775, 0.076, 0.118], [1.36, 1.655, 0.055, 0.082], [1.45, 1.56, 0.05, 0.068], [1.51, 1.5, 0.047, 0.056], [1.54, 1.47, 0.01, 0.012]],
]
const PASTANDO: readonly (readonly Corte[])[] = [
  [[0.38, 1.2, 0.12, 0.2], [0.72, 1.34, 0.13, 0.215], [1, 1.39, 0.1, 0.175], [1.24, 1.38, 0.085, 0.14], [1.42, 1.33, 0.07, 0.11]],
  [[1.38, 1.44, 0.02, 0.02], [1.4, 1.4, 0.06, 0.07], [1.46, 1.27, 0.09, 0.132], [1.51, 1.12, 0.076, 0.118], [1.55, 0.97, 0.055, 0.082], [1.58, 0.85, 0.05, 0.068], [1.59, 0.77, 0.047, 0.056], [1.592, 0.73, 0.01, 0.012]],
]
const [CASCO, MANEADOR] = [pintura('#2b241f', 0.6), pintura('#3d2618', 0.6)]
function pata(k: Kit, x: number, z: number, d: number, trasera: boolean, p: Pintura, bronce: boolean): void {
  const w = trasera ? -0.09 : 0
  const [a, b] = trasera ? [0.155, 0.24] : [0.105, 0.15]
  const q: Corte[] = [[z, 1.2, a * 0.7, b * 0.9], [z + d * 0.15, 1.02, a * 0.85, b], [z + d * 0.4, 0.84, a * 0.62, b * 0.68], [z + d * 0.7 + w, 0.62, 0.052, 0.068], [z + d * 0.78 + w, 0.55, 0.056, 0.066], [z + d * 0.85 + w * 0.9, 0.47, 0.041, 0.047], [z + d * 0.95 + w * 0.75, 0.26, 0.034, 0.042], [z + d * 0.95 + w * 0.65, 0.17, 0.045, 0.052], [z + d * 0.95 + w * 0.6 + 0.025, 0.1, 0.042, 0.048], [z + d * 0.95 + w * 0.6 + 0.03, 0.085, 0.052, 0.062], [z + d * 0.95 + w * 0.6 + 0.045, 0.004, 0.064, 0.08]]
  loft(k, q, (i) => (bronce ? p : i > 8 ? CASCO : tono(p, i > 5 ? 0.62 : 1)), 9, x)
}
function crines(k: Kit, cuello: readonly Corte[], crin: Pintura, baja: boolean): void {
  const alto = (i: number): P3 => { const [z, y, , ry] = cuello[i]; return baja ? [0, y + ry * 0.97, z] : [0, y + ry * 0.7, z - ry * 0.68] }
  const filas = [...cuello.keys()].map((i): P3[] => {
    const [x, y, z] = alto(i)
    return [-0.02, 0.012, 0.055, 0.085, 0.1].map((d, j) => [x + d + (j > 1 ? cuello[i][2] * 0.55 : 0), y + [-0.02, 0.025, -0.03, -0.12, -0.2][j] * (1 - i * 0.06), z + [0, 0, 0.01, 0.03, 0.05][j] + 0.012 * Math.sin(i * 4 + j)])
  })
  const p = (i: number, j: number) => tono(crin, 0.85 + 0.2 * Math.sin(i * 2.3 + j))
  tela(k, [...filas].reverse(), p, p)
  loft(k, [[-0.82, 1.4, 0.03, 0.03], [-0.92, 1.36, 0.055, 0.06], [-0.99, 1.2, 0.065, 0.075], [-1.02, 0.95, 0.075, 0.085], [-1.01, 0.68, 0.06, 0.07], [-0.99, 0.5, 0.012, 0.02]], p, 8)
}
function cabezaCaballo(k: Kit, cara: readonly Corte[], p: Pintura, crin: Pintura, baja: boolean): void {
  const bronce = p === crin
  loft(k, cara, (i) => (bronce ? p : tono(p, i > 5 ? 0.6 : 1)), 11)
  const [[z0, y0], [z1, y1]] = [cara[1], cara[5]]
  const l = Math.hypot(z1 - z0, y1 - y0)
  const [tz, ty] = [(z1 - z0) / l, (y1 - y0) / l]
  const en = (s: number, largo: number, alto: number) => V(s, y0 + ty * largo + tz * alto, z0 + tz * largo - ty * alto)
  for (const s of [-1, 1]) {
    const oreja = en(s * 0.045, 0.01, 0.05)
    manga(k, [[oreja, 0.022], [oreja.clone().add(V(s * 0.014, 0.05, 0.004)), 0.027], [oreja.clone().add(V(s * 0.018, 0.1, 0.014)), 0.017], [oreja.clone().add(V(s * 0.012, 0.14, 0.024)), 0.002]], bronce ? p : tono(p, 0.85), 6)
    if (bronce) continue
    k.con(new THREE.Matrix4().setPosition(en(s * 0.072, 0.2, 0.05)), () => k.geo('liso', OJO, CASCO))
    k.con(new THREE.Matrix4().makeScale(0.6, 1, 0.8).setPosition(en(s * 0.04, 0.58, 0.028)), () => k.geo('liso', OJO, CASCO))
    correa(k, [en(s * 0.062, 0.02, 0.07), en(s * 0.092, 0.12, -0.02), en(s * 0.066, 0.4, -0.02), en(s * 0.052, 0.52, -0.02)], 0.008, MANEADOR)
    k.con(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(en(s * 0.056, 0.53, -0.02)), () => k.geo('liso', ARGOLLA, PLATA))
  }
  if (bronce) return
  for (const i of [2, 4]) { const q = corte(cara, i, 11, 0, 0.004); const r = corte(cara, i, 11, 0, 0.006); tela(k, [q, r.map(([x, y, z]): P3 => [x, y + ty * 0.022, z + tz * 0.022])], MANEADOR) }
  if (!baja) manga(k, [[en(0, -0.02, 0.09), 0.03], [en(0, 0.08, 0.135), 0.028], [en(0.01, 0.2, 0.125), 0.004]], crin, 6)
}
const OJO = new THREE.SphereGeometry(0.02, 7, 5)
const ARGOLLA = new THREE.TorusGeometry(0.02, 0.004, 4, 10)

export function caballo(k: Kit, p: Pintura, crin: Pintura, baja: boolean, paso: number, seg = 14): void {
  const [cuello, cara] = baja ? PASTANDO : ERGUIDO
  loft(k, LOMO, (i, j) => tono(p, 0.96 + 0.06 * Math.sin((j / seg) * Math.PI * 2) + 0.02 * Math.sin(i * 2)), seg)
  loft(k, cuello, p, seg)
  cabezaCaballo(k, cara, p, crin, baja)
  crines(k, cuello, crin, baja)
  for (const [x, z, d] of [[-0.14, 0.55, 0.3], [0.14, 0.55, -0.12], [-0.15, -0.6, -0.26], [0.15, -0.6, 0.2]] as const) pata(k, x, z, d * paso, z < 0, p, p === crin)
}

/** Blankets, sheepskin and girth that follow the back of the horse. */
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
interface Gaucho { poncho: Pintura; bombacha: Pintura; bota: Pintura; piel: Pintura; sombrero: Pintura; cuero: Pintura }
const ESTRIBO = new THREE.TorusGeometry(0.062, 0.008, 5, 14)
const LAZO = new THREE.TorusGeometry(0.17, 0.012, 5, 18)
export function jinete(k: Kit, g: Gaucho, baja: boolean): void {
  const bronce = g.poncho === g.piel
  recado(k, bronce ? g.cuero : ROJO, g.cuero, bronce)
  gente(k, 0, 0.66, -0.04, 0, { torso: bronce ? g.poncho : BLANCO, piernas: g.bombacha, bota: g.bota, piel: g.piel, pelo: bronce ? g.piel : PELOS[0], sombrero: g.sombrero, poncho: g.poncho, panuelo: bronce ? undefined : ROJO, bronce }, { izq: [0.13, -0.33, 0.4], der: [-0.15, -0.31, 0.37], soloTorso: true, mira: 0.15 })
  for (const s of [-1, 1]) {
    const [cadera, rodilla, tobillo] = [V(s * 0.1, 1.56, -0.03), V(s * 0.37, 1.25, 0.26), V(s * 0.385, 0.8, 0.13)]
    manga(k, dosHuesos(cadera, rodilla, rodilla.clone().lerp(tobillo, 0.42), [0.11, 0.125, 0.128, 0.12, 0.112, 0.108, 0.098, 0.066]), (i, j) => tono(g.bombacha, 0.95 + 0.07 * Math.sin(i * 2 + j * 1.7)), 9, 0.06)
    manga(k, [[rodilla.clone().lerp(tobillo, 0.24), 0.082], [rodilla.clone().lerp(tobillo, 0.3), 0.08], [rodilla.clone().lerp(tobillo, 0.7), 0.057], [V(s * 0.385, 0.83, 0.135), 0.045], [V(s * 0.385, 0.75, 0.14), 0.045]], g.bota, 9, 0.03)
    calzado(k, s * 0.39, 0.7, 0.14, s * 0.15, g.bota)
    k.en(s * 0.395, 0.745, 0.25, 0, () => k.geo('liso', ESTRIBO, bronce ? g.cuero : PLATA))
    const freno = baja ? V(s * 0.056, 0.86, 1.56) : V(s * 0.056, 1.6, 1.4)
    correa(k, [V(s * 0.05, 1.73, 0.36), V(s * 0.11, baja ? 1.6 : 1.58, 0.85), freno], 0.007, bronce ? g.cuero : MANEADOR)
  }
  for (const [y, z] of [[1.22, -0.44], [1.19, -0.47]]) k.con(k.giro(0.335, y, z, Math.PI / 2, 0.12), () => k.geo('liso', LAZO, bronce ? g.cuero : tono(CUERO, 1.3)))
}

const PELAJES = ['#5b3423', '#2a2320', '#8a5a3a', '#d9cbb6'].map((c) => pintura(c, 0.95))
const CARETA = pintura('#e9e2d6', 0.95)
export function vaca(k: Kit, rng: Rng, x: number, z: number): void {
  const p = pick(rng, PELAJES)
  k.en(x, 0.18, z, rng() * 6.28, () => {
    loft(k, [[-0.86, 1.1, 0.12, 0.16], [-0.7, 1.08, 0.27, 0.32], [-0.1, 1, 0.34, 0.4], [0.5, 1.05, 0.27, 0.36], [0.78, 1.12, 0.14, 0.22], [1.02, 1.2, 0.12, 0.17]], p, 8)
    loft(k, [[0.98, 1.32, 0.12, 0.13], [1.14, 1.2, 0.11, 0.12], [1.36, 0.98, 0.075, 0.08], [1.4, 0.94, 0.05, 0.05]], CARETA, 6)
    k.caja('liso', 0, 1.34, 0.98, 0.46, 0.06, 0.09, p)
    for (const [a, b] of [[-0.17, -0.62], [0.17, -0.62], [-0.17, 0.52], [0.17, 0.52]]) k.tubo('liso', V(a, 0.9, b), V(a, 0, b), 0.1, p, 5, 0.045)
  })
}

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

function bailarin(k: Kit, x: number, giro: number, r: Ropa, alza: P3, otra: P3): void {
  gente(k, x, 0, 0, giro, r, { der: alza, izq: otra, paso: 0.16, mira: 0.15 })
  k.en(x, 0, 0, giro, () => {
    const [a, b, c] = [0.19 + alza[0], 1.4 + alza[1], alza[2] + 0.03]
    tela(k, [0, 1, 2, 3, 4].map((i) => [-2, -1, 0, 1, 2].map((j): P3 => { const cae = 1 - i / 4; return [a + j * (0.012 + 0.058 * cae) + 0.09 * cae * cae, b - 0.3 * cae + 0.018 * j * cae, c + 0.035 * Math.sin(j * 1.9 + i) * cae] })), BLANCO, tono(BLANCO, 0.85))
  })
}
function pareja(k: Kit): void {
  bailarin(k, -0.75, Math.PI / 2 - 0.3, { torso: BLANCO, piernas: NEGRO, bota: BOTA, chaleco: CUERO, panuelo: ROJO, piel: PIEL[1], pelo: PELOS[0], sombrero: NEGRO, barba: true }, [0.1, 0.42, 0.2], [-0.02, -0.38, -0.12])
  bailarin(k, 0.75, -Math.PI / 2 - 0.3, { torso: BLANCO, piernas: ROJO, piel: PIEL[2], pelo: PELOS[1], pollera: tono(ROJO, 0.7), peinado: 'rodete' }, [0.1, 0.42, 0.2], [-0.2, -0.46, 0.1])
}
function bombo(k: Kit): void {
  k.con(new THREE.Matrix4().makeRotationZ(-0.95).setPosition(0.06, 1.02, 0.33), () => {
    k.torno('liso', [[0.185, -0.2], [0.19, 0], [0.185, 0.2]], 0, 0, 0, CUERO, 18, true)
    for (const s of [-1, 1]) {
      k.torno('liso', [[0.198, s * 0.17 - 0.02], [0.204, s * 0.17 - 0.016], [0.204, s * 0.17 + 0.016], [0.198, s * 0.17 + 0.02]], 0, 0, 0, tono(MADERA, 1.3), 18)
      k.torno('liso', s > 0 ? [[0.2, 0.188], [0.194, 0.208], [0.17, 0.212], [0.001, 0.208]] : [[0.001, -0.208], [0.17, -0.212], [0.194, -0.208], [0.2, -0.188]], 0, 0, 0, PARCHE, 18, true)
    }
    const nudo = (i: number) => { const a = (i / 16) * Math.PI * 2; return V(Math.sin(a) * 0.2, i % 2 ? 0.16 : -0.16, Math.cos(a) * 0.2) }
    for (let i = 0; i < 16; i++) k.barra('liso', nudo(i), nudo(i + 1), 0.007, PARCHE)
  })
  correa(k, [V(-0.09, 1.16, 0.2), V(-0.15, 1.34, 0.12), V(-0.1, 1.49, 0), V(0.06, 1.4, -0.12), V(0.17, 1.1, -0.1), V(0.2, 0.98, 0.16)], 0.013, MANEADOR)
  for (const [a, b] of [[V(-0.16, 1.13, 0.4), V(0.12, 1.24, 0.34)], [V(0.4, 1.12, 0.32), V(0.2, 1.17, 0.36)]]) k.tubo('liso', a, b, 0.009, PINO, 6, 0.011).geo('liso', new THREE.SphereGeometry(0.022, 7, 5).translate(b.x, b.y, b.z), PARCHE)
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
const PINO = pintura('#a87d4c', 0.9)
function musicos(k: Kit): void {
  gente(k, 0, 0, 0, 0, { torso: BLANCO, piernas: NEGRO, bota: BOTA, chaleco: CUERO, panuelo: ROJO, piel: PIEL[2], pelo: PELOS[0], sombrero: NEGRO }, { izq: [0.02, -0.27, 0.4], der: [0.21, -0.28, 0.32], mira: 0.2 })
  bombo(k)
  k.en(1.3, 0, 0, -0.25, () => {
    gente(k, 0, 0, 0, 0, { torso: LANA, piernas: TELAS[2], bota: BOTA, panuelo: BLANCO, piel: PIEL[1], pelo: PELOS[1], barba: true, sombrero: CUERO }, { izq: [0.12, -0.32, 0.29], der: [0.24, -0.2, 0.22], paso: 0.1, mira: 0.35 })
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
  for (const [x, z, a] of [[6.6, -3.6, 2.3], [11.6, -3, 3.5]]) persona(k, rng, x, y, z, a)
  yield
  k.en(-9.6, y, -5.4, 0.7, () => { caballo(k, PELAJES[1], NEGRO, false, 0.8); jinete(k, { poncho: MANTA, bombacha: NEGRO, bota: BOTA, piel: PIEL[1], sombrero: NEGRO, cuero: CARETA }, false) })
  k.en(-14.2, y, -8.4, -0.5, () => { caballo(k, PELAJES[2], NEGRO, false, 0.2); recado(k, MANTA, CARETA, false) })
  gente(k, -14.35, y, -6.8, 0.3, { torso: CARETA, piernas: TELAS[2], bota: BOTA, chaleco: NEGRO, panuelo: ROJO, piel: PIEL[0], pelo: PELOS[0], sombrero: NEGRO, barba: true }, { izq: [-0.15, -0.2, 0.15] })
  correa(k, [V(-14.63, y + 1.2, -6.58), V(-14.8, y + 1.18, -6.82), V(-14.91, y + 1.44, -7.08)], 0.009, CUERO)
  yield
}
export const adentro = (pts: readonly P2[], x: number, z: number, margen: number): boolean =>
  pts.every((a, i) => { const b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / l < -margen })
