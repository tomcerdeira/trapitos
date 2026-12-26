import * as THREE from 'three'
import { type Rng, pick } from '../../rules'
import { type Kit, type P3, type Pintura, V, pintura } from './kit'
import { type Color, PLATA, manga, tela, tono } from './santelmoCalle'

type Corte = readonly [z: number, y: number, rx: number, ry: number]
interface Cadena { x: number; q: readonly Corte[]; seg: number }
interface Piel { filas: P3[][]; normales: P3[][] }

const [CASCO, MANEADOR] = [pintura('#2b241f', 0.6), pintura('#3d2618', 0.6)]
export const correa = (k: Kit, pts: readonly THREE.Vector3[], r: number, p: Pintura) => manga(k, pts.map((v) => [v, r] as const), p, 4)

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

const UNE = 0.11
const HONDO = 0.1
const PASO = 9
interface Hueso { x: number; tramos: Float64Array; caja: readonly [x: number, y0: number, y1: number, z0: number, z1: number] }
function hueso({ x, q }: Cadena): Hueso {
  const m = UNE * 1.6
  return {
    x, tramos: new Float64Array(q.slice(1).flatMap(([z1, y1, a1, b1], i) => { const [z0, y0, a0, b0] = q[i]; return [z0, y0, z1 - z0, y1 - y0, Math.hypot(z1 - z0, y1 - y0), a0, a1 - a0, b0, b1 - b0] })),
    caja: [m + Math.max(...q.map((c) => c[2])), Math.min(...q.map((c) => c[1] - c[3])) - m, Math.max(...q.map((c) => c[1] + c[3])) + m, Math.min(...q.map((c) => c[0] - c[3])) - m, Math.max(...q.map((c) => c[0] + c[3])) + m],
  }
}
function campo(huesos: readonly Hueso[], x: number, y: number, z: number): number {
  let total = 9
  for (const { x: eje, tramos: s } of huesos) {
    let d = 9
    for (let i = 0; i < s.length; i += PASO) {
      const [pz, py, dz, dy, l] = [z - s[i], y - s[i + 1], s[i + 2], s[i + 3], s[i + 4]]
      const t = Math.min(1, Math.max(0, (pz * dz + py * dy) / (l * l)))
      const [ez, ey] = [pz - dz * t, py - dy * t]
      const rx = Math.max(0.02, s[i + 5] + s[i + 6] * t), ry = Math.max(0.02, s[i + 7] + s[i + 8] * t), r = Math.min(rx, ry)
      const a = (x - eje) / rx, b = (ey * dz - ez * dy) / (l * ry), c = (ez * dz + ey * dy) / (l * r)
      d = Math.min(d, (Math.sqrt(a * a + b * b + c * c) - 1) * r)
    }
    const h = Math.max(0, UNE - Math.abs(total - d)) / UNE
    total = Math.min(total, d) - (h * h * UNE) / 4
  }
  return total
}
function pendiente(huesos: readonly Hueso[], x: number, y: number, z: number, d: number): P3 {
  const [a, b, c] = [campo(huesos, x + 0.004, y, z) - d, campo(huesos, x, y + 0.004, z) - d, campo(huesos, x, y, z + 0.004) - d]
  const l = Math.sqrt(a * a + b * b + c * c) || 1
  return [a / l, b / l, c / l]
}
/** One skin for the whole animal: the points of each part move onto the smooth union of all, and take its normal, so that no joint shows. */
function fundir(partes: readonly Cadena[]): Piel[] {
  const huesos = partes.map(hueso)
  return partes.map(({ x: eje, q, seg }) => {
    const filas = q.map((_, i) => corte(q, i, seg, eje))
    const normales = filas.map((fila) => {
      const salen = fila.slice(0, seg).map(([x, y, z], j): P3 => {
        const cerca = huesos.filter(({ x: e, caja: [m, y0, y1, z0, z1] }) => Math.abs(x - e) < m && y > y0 && y < y1 && z > z0 && z < z1)
        const d = campo(cerca, x, y, z)
        const n = pendiente(cerca, x, y, z, d)
        if (cerca.length < 2 || d < -HONDO) return n
        const [px, py, pz] = [x - n[0] * d, y - n[1] * d, z - n[2] * d]
        const e = campo(cerca, px, py, pz)
        const p: P3 = [px - n[0] * e, py - n[1] * e, pz - n[2] * e]
        fila[j] = p
        return pendiente(cerca, ...p, campo(cerca, ...p))
      })
      fila[seg] = fila[0]
      return [...salen, salen[0]]
    })
    return { filas, normales }
  })
}
const moldes = new Map<string, Piel[]>()
function molde(nombre: string, partes: () => readonly Cadena[]): Piel[] {
  const hecho = moldes.get(nombre) ?? fundir(partes())
  moldes.set(nombre, hecho)
  return hecho
}
const cuero = (k: Kit, { filas, normales }: Piel, p: Color) => tela(k, filas, p, null, normales)

function mechon(k: Kit, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ancho: number, lado: THREE.Vector3, p: Pintura): void {
  const curva = new THREE.QuadraticBezierCurve3(a, b, c)
  tela(k, [0, 0.3, 0.65, 1].map((t) => {
    const q = curva.getPoint(t), w = ancho * (t < 0.7 ? 0.8 + 0.4 * t : 1.08 - (t - 0.7) * 3.2)
    return [-1, 0, 1].map((s): P3 => q.clone().addScaledVector(lado, s * w).add(V(s ? 0 : 0.012, 0, s ? 0 : -0.004)).toArray())
  }), p, p)
}
const azar = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x) }

const LOMO: readonly Corte[] = [[-0.88, 1.24, 0.001, 0.001], [-0.86, 1.23, 0.1, 0.13], [-0.8, 1.225, 0.175, 0.22], [-0.68, 1.21, 0.235, 0.285], [-0.5, 1.195, 0.27, 0.315], [-0.3, 1.155, 0.272, 0.305], [-0.05, 1.12, 0.285, 0.315], [0.2, 1.125, 0.278, 0.33], [0.42, 1.16, 0.25, 0.345], [0.6, 1.19, 0.215, 0.315], [0.73, 1.2, 0.16, 0.24], [0.8, 1.2, 0.09, 0.14], [0.83, 1.2, 0.001, 0.001]]
const ERGUIDO: readonly (readonly Corte[])[] = [
  [[0.38, 1.2, 0.12, 0.2], [0.5, 1.3, 0.135, 0.225], [0.62, 1.4, 0.13, 0.225], [0.73, 1.5, 0.115, 0.2], [0.82, 1.58, 0.1, 0.178], [0.97, 1.76, 0.082, 0.142], [1.06, 1.9, 0.07, 0.11]],
  [[0.99, 1.98, 0.02, 0.02], [1.02, 1.965, 0.06, 0.07], [1.12, 1.885, 0.088, 0.13], [1.24, 1.775, 0.074, 0.112], [1.36, 1.655, 0.052, 0.078], [1.45, 1.56, 0.05, 0.068], [1.51, 1.5, 0.047, 0.056], [1.54, 1.47, 0.01, 0.012]],
]
const PASTANDO: readonly (readonly Corte[])[] = [
  [[0.38, 1.2, 0.12, 0.2], [0.55, 1.28, 0.135, 0.22], [0.72, 1.34, 0.128, 0.21], [0.86, 1.37, 0.115, 0.19], [1, 1.39, 0.1, 0.17], [1.24, 1.38, 0.085, 0.138], [1.42, 1.33, 0.07, 0.11]],
  [[1.38, 1.44, 0.02, 0.02], [1.4, 1.4, 0.06, 0.07], [1.46, 1.27, 0.088, 0.13], [1.51, 1.12, 0.074, 0.112], [1.55, 0.97, 0.052, 0.078], [1.58, 0.85, 0.05, 0.068], [1.59, 0.77, 0.047, 0.056], [1.592, 0.73, 0.01, 0.012]],
]
function pata(x: number, z: number, d: number, trasera: boolean, alto = 1, gordo = 1): Cadena {
  const w = trasera ? -0.09 : 0
  const [a, b] = trasera ? [0.155, 0.24] : [0.105, 0.15]
  const q: Corte[] = [[z, 1.2, a * 0.7, b * 0.9], [z + d * 0.15, 1.02, a * 0.85, b], [z + d * 0.4, 0.84, a * 0.62, b * 0.68], [z + d * 0.7 + w, 0.62, 0.052, 0.068], [z + d * 0.78 + w, 0.55, 0.056, 0.066], [z + d * 0.85 + w * 0.9, 0.47, 0.041, 0.047], [z + d * 0.95 + w * 0.75, 0.26, 0.034, 0.042], [z + d * 0.95 + w * 0.65, 0.17, 0.045, 0.052], [z + d * 0.95 + w * 0.6 + 0.025, 0.1, 0.042, 0.048], [z + d * 0.95 + w * 0.6 + 0.03, 0.085, 0.052, 0.062], [z + d * 0.95 + w * 0.6 + 0.045, 0.004, 0.064, 0.08]]
  return { x, seg: 9, q: q.map(([z, y, rx, ry], i) => [z, y * alto, rx * (i > 2 ? gordo : 1), ry * (i > 2 ? gordo : 1)]) }
}
function crines(k: Kit, cuello: readonly Corte[], crin: Pintura): void {
  const cresta = new THREE.CatmullRomCurve3(cuello.map((_, i) => V(...corte(cuello, i, 4, 0)[1])))
  for (let i = 0; i < 34; i++) {
    const [t, r] = [0.27 + (i / 33) * 0.73, azar(i)]
    const raiz = cresta.getPoint(t).add(V((r - 0.5) * 0.02, 0.004, 0))
    const ancho = THREE.MathUtils.lerp(0.165, 0.095, t), largo = 0.2 + 0.12 * azar(i + 50)
    mechon(k, raiz, raiz.clone().add(V(ancho * 0.95, 0.045, 0.01)), raiz.clone().add(V(ancho + 0.035 * r, -largo, 0.02 + 0.05 * azar(i + 90))), 0.03 + 0.012 * r, V(0, 0.35, 0.93), tono(crin, 0.8 + 0.5 * r))
  }
}
function cola(k: Kit, crin: Pintura, [y, z]: readonly [number, number]): void {
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 20)
    const [x, d] = [Math.cos(a) * r, Math.sin(a) * r]
    mechon(k, V(x * 0.028, y + d * 0.02, z), V(x * 0.085, y - 0.02, z - 0.17 + d * 0.05), V(x * 0.07, y - 0.72 - 0.24 * azar(i), z - 0.12 + d * 0.07), 0.044, V(Math.cos(a + 1.2), 0, Math.sin(a + 1.2)), tono(crin, 0.8 + 0.5 * azar(i + 7)))
  }
}
const OJO = new THREE.SphereGeometry(0.023, 8, 6)
const ARGOLLA = new THREE.TorusGeometry(0.02, 0.004, 4, 10)
function cabezaCaballo(k: Kit, cara: readonly Corte[], p: Pintura, crin: Pintura, baja: boolean): void {
  const bronce = p === crin
  const [[z0, y0], [z1, y1]] = [cara[1], cara[5]]
  const l = Math.hypot(z1 - z0, y1 - y0)
  const [tz, ty] = [(z1 - z0) / l, (y1 - y0) / l]
  const en = (s: number, largo: number, alto: number) => V(s, y0 + ty * largo + tz * alto, z0 + tz * largo - ty * alto)
  for (const s of [-1, 1]) {
    const oreja = en(s * 0.045, 0.01, 0.05)
    manga(k, [[oreja, 0.022], [oreja.clone().add(V(s * 0.014, 0.05, 0.004)), 0.027], [oreja.clone().add(V(s * 0.018, 0.1, 0.014)), 0.017], [oreja.clone().add(V(s * 0.012, 0.14, 0.024)), 0.002]], bronce ? p : tono(p, 0.85), 6)
    if (bronce) continue
    k.con(new THREE.Matrix4().setPosition(en(s * 0.07, 0.2, 0.05)), () => k.geo('liso', OJO, CASCO))
    k.con(new THREE.Matrix4().makeScale(0.6, 1, 0.8).setPosition(en(s * 0.04, 0.58, 0.028)), () => k.geo('liso', OJO, CASCO))
    correa(k, [en(s * 0.066, 0.02, 0.07), en(s * 0.096, 0.12, -0.02), en(s * 0.07, 0.4, -0.02), en(s * 0.056, 0.52, -0.02)], 0.008, MANEADOR)
    k.con(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(en(s * 0.058, 0.53, -0.02)), () => k.geo('liso', ARGOLLA, PLATA))
  }
  if (bronce) return
  for (const i of [2, 4]) { const q = corte(cara, i, 11, 0, 0.006); const r = corte(cara, i, 11, 0, 0.009); tela(k, [q, r.map(([x, y, z]): P3 => [x, y + ty * 0.022, z + tz * 0.022])], MANEADOR) }
  if (!baja) for (let i = 0; i < 7; i++) mechon(k, en((i - 3) * 0.012, 0, 0.075), en((i - 3) * 0.018, 0.06, 0.15), en((i - 3) * 0.02, 0.16 + 0.05 * azar(i), 0.13), 0.014, V(1, 0, 0), tono(crin, 0.85 + 0.4 * azar(i)))
}

export function caballo(k: Kit, p: Pintura, crin: Pintura, baja: boolean, paso: number, seg = 14): void {
  const [cuello, cara] = baja ? PASTANDO : ERGUIDO
  const bronce = p === crin
  const [lomo, cogote, cabeza, ...patas] = molde(`caballo ${baja} ${paso} ${seg}`, () => [
    { x: 0, q: LOMO, seg }, { x: 0, q: cuello, seg }, { x: 0, q: cara, seg: 11 },
    ...([[-0.14, 0.55, 0.3], [0.14, 0.55, -0.12], [-0.15, -0.6, -0.26], [0.15, -0.6, 0.2]] as const).map(([x, z, d]) => pata(x, z, d * paso, z < 0)),
  ])
  cuero(k, lomo, p)
  cuero(k, cogote, p)
  cuero(k, cabeza, (i) => (bronce ? p : tono(p, i > 5 ? 0.6 : 1)))
  for (const q of patas) cuero(k, q, (i) => (bronce ? p : i > 8 ? CASCO : tono(p, i > 5 ? 0.62 : 1)))
  cabezaCaballo(k, cara, p, crin, baja)
  crines(k, cuello, crin)
  cola(k, crin, [1.38, -0.87])
}

const PELAJES = ['#5b3423', '#2a2320', '#8a5a3a', '#d9cbb6'].map((c) => pintura(c, 0.95))
const [CARETA, UBRE, ASTA] = [pintura('#e9e2d6', 0.95), pintura('#c99a88', 0.8), pintura('#cfc3a2', 0.5)]
const BARRIL: readonly Corte[] = [[-0.94, 1.12, 0.001, 0.001], [-0.91, 1.12, 0.14, 0.15], [-0.78, 1.1, 0.25, 0.26], [-0.5, 1.06, 0.29, 0.31], [-0.15, 1, 0.335, 0.37], [0.2, 1.01, 0.32, 0.37], [0.5, 1.05, 0.26, 0.35], [0.72, 1.1, 0.19, 0.28], [0.85, 1.13, 0.001, 0.001]]
const PESCUEZO: readonly Corte[] = [[0.45, 1.12, 0.15, 0.27], [0.72, 1.17, 0.13, 0.24], [0.92, 1.24, 0.105, 0.18], [1.06, 1.3, 0.095, 0.13]]
const HOCICO: readonly Corte[] = [[0.99, 1.41, 0.02, 0.02], [1.03, 1.39, 0.1, 0.065], [1.12, 1.31, 0.112, 0.115], [1.2, 1.22, 0.094, 0.105], [1.28, 1.13, 0.08, 0.09], [1.34, 1.06, 0.086, 0.085], [1.385, 1.01, 0.07, 0.062], [1.4, 0.995, 0.01, 0.01]]

export function vaca(k: Kit, rng: Rng, x: number, z: number): void {
  const p = pick(rng, PELAJES)
  const overa = rng() < 0.4
  const [f, g] = [rng() * 6, rng() * 6]
  k.en(x, 0.18, z, rng() * 6.28, () => {
    const [barril, pescuezo, hocico, ...patas] = molde('vaca', () => [
      { x: 0, q: BARRIL, seg: 12 }, { x: 0, q: PESCUEZO, seg: 10 }, { x: 0, q: HOCICO, seg: 8 },
      ...([[-0.17, 0.5, 0.1], [0.17, 0.5, -0.06], [-0.17, -0.62, -0.08], [0.17, -0.62, 0.12]] as const).map(([x, z, d]) => pata(x, z, d, z < 0, 0.86, 1.18)),
    ])
    const mancha = ({ filas }: Piel, i: number, j: number) => {
      const [x, y, z] = filas[i][j]
      return overa && Math.sin(z * 4.3 + f) + Math.sin(x * 7 + y * 4 + g) > 0.35 ? CARETA : p
    }
    cuero(k, barril, (i, j) => mancha(barril, i, j))
    cuero(k, pescuezo, (i, j) => mancha(pescuezo, i, j))
    cuero(k, hocico, (i, j) => (i > 5 ? UBRE : i < 2 ? p : overa ? mancha(hocico, i, j) : CARETA))
    for (const q of patas) cuero(k, q, (i, j) => (i > 8 ? CASCO : i > 5 ? CARETA : mancha(q, i, j)))
    for (const s of [-1, 1]) {
      manga(k, [[V(s * 0.07, 1.42, 1.02), 0.02], [V(s * 0.15, 1.44, 1.01), 0.017], [V(s * 0.205, 1.48, 1.04), 0.011], [V(s * 0.21, 1.54, 1.07), 0.002]], ASTA, 6)
      tela(k, [[0.08, 1.375, 0.018], [0.15, 1.37, 0.042], [0.22, 1.345, 0.034], [0.26, 1.325, 0.004]].map(([a, y, w]) => [-1, 0, 1].map((t): P3 => [s * a, y + t * w * s, 1 - (t ? 0 : 0.014)])), p, p)
      k.con(new THREE.Matrix4().setPosition(s * 0.1, 1.31, 1.16), () => k.geo('liso', OJO, CASCO))
    }
    k.con(new THREE.Matrix4().makeScale(5, 4, 6).setPosition(0, 0.7, -0.42), () => k.geo('liso', OJO, UBRE))
    manga(k, [[V(0, 1.32, -0.9), 0.03], [V(0, 1.24, -0.99), 0.022], [V(0.01, 0.9, -1), 0.014], [V(0.02, 0.66, -0.99), 0.013]], p, 6)
    for (let i = 0; i < 4; i++) mechon(k, V(0.02, 0.68, -0.99), V(0.02 + 0.04 * Math.cos(i * 1.6), 0.56, -0.99 + 0.04 * Math.sin(i * 1.6)), V(0.02, 0.44, -0.99), 0.02, V(Math.sin(i * 1.6), 0, Math.cos(i * 1.6)), tono(p, 0.7))
  })
}
