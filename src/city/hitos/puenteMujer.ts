import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { NIVEL } from '../terrain/agua'
import { manzanaEn } from '../terrain/lugares'
import { fragata, tira, velero } from './barcos'
import { type Kit, type P2, type P3, type Pintura, V, deUna, pintura } from './kit'
import { ACERO, HIERRO, MADERA } from './paleta'
import { type Hito, alMundo } from './sitios'

export const GIRO = 0.1047
const BLANCO = pintura('#f3f3ef', 0.46)
const SOMBRA = pintura('#4d5352', 0.7)
const JUNTA = pintura('#c4c6c1', 0.7)
const CABLE = pintura('#c3c9ca', 0.35, 0.6)
const MAREA = pintura('#3b2c25', 0.85)
const TABLAS = ['#5a4a40', '#4f4139', '#63534a', '#473a33', '#57493f', '#6a5b51'].map((c) => pintura(c, 0.82))
const OJO = pintura('#a8916c', 0.4, 0, '#ff8f2e', 5)
const BALIZA = pintura('#b3261a', 0.4, 0, '#ff2a18', 14)

/** West quay, west pier, pivot, east pier and east quay. */
const [OESTE, PILA_O, PIE, PILA_E, ESTE] = [-90.9, -66, 4, 38, 68.9]
const CABLES = 19
const ANCHO = 3.1
const PRETIL = 0.45
const campana = (x: number, ancho: number) => Math.exp(-(((x - PIE) / ancho) ** 2))
const alto = (x: number) => 0.27 + 2.9 * (1 - ((x - (OESTE + ESTE) / 2) / ((ESTE - OESTE) / 2)) ** 2)
const sur = (x: number) => ANCHO + 0.9 * campana(x, 15)
const interpola = (l: readonly P2[], x: number) => {
  const i = Math.max(0, Math.min(l.length - 2, l.findIndex((p) => p[0] > x) - 1))
  const t = Math.max(0, Math.min(1, (x - l[i][0]) / (l[i + 1][0] - l[i][0])))
  return l[i][1] + (l[i + 1][1] - l[i][1]) * t * t * (3 - 2 * t)
}
/** The north edge swells to carry the mast, which stands outside the walkway. */
const NORTE: P2[] = [[-19, ANCHO], [-4.6, 5.6], [3, 6.8], [12, 5.8], [21, 4.3], [33, ANCHO]]
const norte = (x: number) => (x - PIE < -19 || x - PIE > 33 ? ANCHO : interpola(NORTE, x - PIE))

/** Mast edges from the foot to the tip, in meters from the pivot: lower, ridge and upper, traced from an elevation photo. */
const FILOS: readonly (readonly [P2, P2, P2])[] = [
  [[-5, 0], [6, 0], [30, 0]], [[-3.3, 0.6], [4.7, 1.05], [20, 0.55]], [[-2.6, 1.4], [3.3, 2.1], [13.6, 1.25]], [[-2.4, 2.3], [1.9, 3.25], [9.2, 2.25]],
  [[-2.7, 3.5], [0.2, 4.7], [5.2, 4.25]], [[-4.2, 5.3], [-1.9, 6.35], [1.2, 6.55]], [[-6.5, 7.4], [-4.7, 8.5], [-2.2, 9]], [[-9.7, 10.5], [-8.1, 11.6], [-5.9, 11.95]],
  [[-13.4, 13.8], [-12, 14.75], [-9.9, 14.95]], [[-20.7, 20.2], [-19.7, 20.95], [-18, 21.1]], [[-26.8, 25.9], [-26, 26.4], [-25.2, 26.5]], [[-34.9, 33.2], [-34.7, 33.6], [-34.5, 33.9]],
]
/** North side of the same stations: upper edge height share, and the z of the north and south edges. */
const LADOS: readonly (readonly [number, number, number])[] = [[1, -5.4, -3.2], [0.95, -6.2, -3.15], [0.6, -6.6, -3.12], [0.45, -6.7, -3.1], [0.35, -6.65, -3.05], [0.3, -6.45, -3], [0.28, -6.15, -2.95], [0.26, -5.8, -2.88], [0.25, -5.4, -2.8], [0.25, -4.55, -2.65], [0.25, -3.8, -2.55], [0.25, -2.85, -2.45]]

type Filos = Record<'bajo' | 'arista' | 'alto' | 'norteAlto' | 'norteBajo', THREE.Vector3[]>
function filos(seg: number): Filos {
  const curva = (f: (i: number) => P3) => new THREE.CatmullRomCurve3(FILOS.map((_, i) => { const [x, y, z] = f(i); return V(PIE + x, y + alto(PIE + Math.max(-3, x)), z) }), false, 'centripetal')
  const puntos = (f: (i: number) => P3) => { const c = curva(f); return Array.from({ length: seg + 1 }, (_, i) => c.getPoint(i / seg)) }
  const cola: P3[] = [[30, 0, -ANCHO], [20, 0.12, -4.45], [12.5, 0.3, -5.55]]
  return {
    bajo: puntos((i) => [...FILOS[i][0], LADOS[i][1] + (LADOS[i][2] - LADOS[i][1]) * 0.12]),
    arista: puntos((i) => [...FILOS[i][1], LADOS[i][2] - 0.34 * (1 - i / 12)]),
    alto: puntos((i) => [...FILOS[i][2], LADOS[i][2]]),
    norteAlto: puntos((i) => cola[i] ?? [0, 1].map((e) => FILOS[i][0][e] + (FILOS[i][2][e] - FILOS[i][0][e]) * LADOS[i][0]).concat(LADOS[i][1]) as unknown as P3),
    norteBajo: puntos((i) => [...FILOS[i][0], LADOS[i][1]]),
  }
}
function mastil(k: Kit, fino: boolean): Filos {
  const f = filos(fino ? 66 : 11)
  for (const [a, b] of [[f.arista, f.bajo], [f.alto, f.arista], [f.norteAlto, f.alto], [f.norteBajo, f.norteAlto], [f.bajo, f.norteBajo]]) tira(k, b, a, BLANCO)
  const [p, q] = [f.alto[f.alto.length - 1], f.norteBajo[f.norteBajo.length - 1]]
  k.tubo('liso', V(p.x, p.y - 0.1, (p.z + q.z) / 2), V(p.x, p.y + 0.55, (p.z + q.z) / 2), 0.05, ACERO, 5).torno('liso', [[0.01, 0], [0.13, 0.08], [0.13, 0.28], [0.01, 0.36]], p.x, p.y + 0.5, (p.z + q.z) / 2, BALIZA, 7)
  return f
}
const enX = (l: THREE.Vector3[], x: number, otro = l): THREE.Vector3 => {
  const i = Math.max(1, l.findIndex((p) => p.x < x))
  return otro[i - 1].clone().lerp(otro[i], (x - l[i - 1].x) / (l[i].x - l[i - 1].x))
}
function tirantes(k: Kit, f: Filos, fino: boolean) {
  for (let i = 0; i < CABLES; i++) {
    const x = PIE - 32.3 + i * 1.62
    const [a, b] = [enX(f.arista, x), enX(f.arista, x, f.bajo)]
    const pie = V(PIE - 63 + i * 2.9, 0, -ANCHO + 0.14)
    pie.y = alto(pie.x) + PRETIL
    if (!fino) { k.barra('liso', a, pie, 0.1, CABLE); continue }
    const dir = a.clone().sub(pie).normalize()
    k.tubo('liso', pie, a, 0.036, CABLE, 5).tubo('liso', pie, pie.clone().addScaledVector(dir, 0.9), 0.075, ACERO, 7, 0.06, true)
    k.tubo('liso', a.clone().addScaledVector(dir, -0.12), a.clone().addScaledVector(dir, 0.42), 0.1, SOMBRA, 7, 0.1, true)
    k.barra('liso', a.clone().lerp(b, 0.04), a.clone().lerp(b, 0.5), 0.075, SOMBRA, 0.05)
  }
}

/** Cross-section of the deck: parapets, leaning fascias and shallow keel. */
function* tablero(k: Kit, fino: boolean): Generator<void> {
  const n = fino ? 80 : 24
  const xs = Array.from({ length: n + 1 }, (_, i) => OESTE + ((ESTE - OESTE) * i) / n)
  const linea = (z: (x: number) => number, y: (x: number) => number) => xs.map((x) => V(x, alto(x) + y(x), z(x)))
  const panza = (x: number) => -1.42 - 0.3 * campana(x, 16)
  const bulto = (x: number) => Math.min(1, norte(x) - ANCHO)
  const s = [linea((x) => sur(x) - 0.35, () => 0), linea((x) => sur(x) - 0.35, () => PRETIL), linea(sur, () => PRETIL), linea((x) => sur(x) - 0.5, () => -0.62), linea(() => 1.15, panza)]
  const o = [linea(() => 0.35 - ANCHO, () => 0), linea(() => 0.35 - ANCHO, () => PRETIL), linea(() => -ANCHO, () => PRETIL), linea((x) => -norte(x), (x) => PRETIL * (1 - bulto(x))), linea((x) => 0.5 - norte(x), () => -0.62), linea((x) => -1.15 - 0.4 * (norte(x) - ANCHO), panza)]
  for (let i = 0; i < s.length - 1; i++) tira(k, s[i + 1], s[i], BLANCO)
  for (let i = 0; i < o.length - 1; i++) tira(k, o[i], o[i + 1], BLANCO)
  tira(k, o[o.length - 1], s[s.length - 1], BLANCO)
  tira(k, linea((x) => sur(x) - 0.35, () => (fino ? -0.02 : 0)), linea(() => 0.35 - ANCHO, () => (fino ? -0.02 : 0)), fino ? HIERRO : TABLAS[0])
  yield
  if (!fino) return
  yield* piso(k)
  for (const x of [PILA_O, PILA_E]) for (const [a, b] of [[s[2], s[3]], [s[3], s[4]], [o[3], o[4]], [o[4], o[5]]]) junta(k, xs, a, b, x, 0.07, SOMBRA)
  for (let x = OESTE + 6; x < ESTE - 4; x += 8.2) for (const [a, b] of [[s[2], s[3]], [s[3], s[4]], [o[3], o[4]], [o[4], o[5]]]) junta(k, xs, a, b, x, 0.022, JUNTA)
  yield
}
function junta(k: Kit, xs: number[], a: THREE.Vector3[], b: THREE.Vector3[], x: number, w: number, p = SOMBRA) {
  const i = Math.min(xs.length - 2, Math.floor((x - xs[0]) / (xs[1] - xs[0])))
  const t = (x - xs[i]) / (xs[i + 1] - xs[i])
  k.barra('liso', a[i].clone().lerp(a[i + 1], t), b[i].clone().lerp(b[i + 1], t), w, p, 0.012)
}
/** Crosswise boards in four runs with their joints in line. */
function* piso(k: Kit): Generator<void> {
  const rng = seeded(1912)
  const n = Math.floor((ESTE - OESTE) / 0.19)
  for (let i = 0; i < n; i++) {
    const [a, b] = [OESTE + i * 0.19 + 0.012, OESTE + (i + 1) * 0.19 - 0.012]
    const [z0, z1] = [0.36 - ANCHO, sur(a) - 0.36]
    for (let j = 0; j < 4; j++) {
      const [p, q] = [z0 + ((z1 - z0) * j) / 4 + 0.012, z0 + ((z1 - z0) * (j + 1)) / 4 - 0.012]
      k.quad('liso', [a, alto(a), q], [b, alto(b), q], [b, alto(b), p], [a, alto(a), p], TABLAS[Math.floor(rng() * TABLAS.length)])
    }
    if (i % 90 === 89) yield
  }
  yield
}
function* baranda(k: Kit): Generator<void> {
  const n = Math.round((ESTE - OESTE - 3) / 1.45)
  for (const s of [-1, 1]) {
    const pie = (x: number) => V(x, alto(x) + PRETIL, s > 0 ? sur(x) - 0.13 : 0.13 - ANCHO)
    const mano = (x: number, t: number) => pie(x).add(V(0.1 * t, 0.62 * t, -s * 0.24 * t))
    for (let i = 0; i <= n; i++) {
      const x = OESTE + 1.5 + ((ESTE - OESTE - 3) * i) / n
      const [a, b, c] = [pie(x), mano(x, 0.35), mano(x, 0.97)]
      k.barra('liso', a, b, 0.05, ACERO, 0.17).barra('liso', b, c, 0.045, ACERO, 0.1).caja('liso', a.x, a.y + 0.012, a.z, 0.3, 0.024, 0.13, ACERO, 'XxZzY')
      if (i === n) continue
      const x1 = x + (ESTE - OESTE - 3) / n
      k.tubo('liso', mano(x, 1), mano(x1, 1), 0.042, ACERO, 7).tubo('liso', mano(x, 0.52), mano(x1, 0.52), 0.02, ACERO, 5)
      if (i % 2) k.con(new THREE.Matrix4().makeRotationX(s > 0 ? Math.PI : 0).setPosition(x + 0.7, alto(x + 0.7) + 0.22, s > 0 ? sur(x + 0.7) - 0.355 : 0.355 - ANCHO), () => { disco(k, 0.115, 0.155, 0.004, SOMBRA); disco(k, 0.095, 0.13, 0.008, OJO) })
      if (i % 30 === 29) yield
    }
    yield
  }
}
function disco(k: Kit, rx: number, ry: number, z: number, p: Pintura) {
  const o = k.malla('liso')
  const c = k.vert(o, 0, 0, z, 0, 0, 1, 0, 0, p)
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * Math.PI * 2
    k.vert(o, Math.cos(t) * rx, Math.sin(t) * ry, z, 0, 0, 1, 0, 0, p)
    if (i) o.tri(c, c + i, c + i + 1)
  }
}

function pila(k: Kit, x: number, z: number, r0: number, r1: number, techo: number, fino: boolean, capitel = 0) {
  const seg = fino ? 36 : 10
  const base = NIVEL + 0.95
  const r = (y: number) => r0 + ((r1 - r0) * (y - NIVEL)) / (techo - NIVEL)
  k.torno('liso', [[r(NIVEL - 1.5), NIVEL - 1.5], [r(base), base]], x, 0, z, MAREA, seg)
  const perfil: P2[] = [[r(base), base]]
  if (fino) for (let y = base + 0.42; y < techo - 0.6; y += 0.42) perfil.push([r(y), y], [r(y) - 0.035, y + 0.012], [r(y) - 0.035, y + 0.035], [r(y), y + 0.047])
  perfil.push([r(techo - 0.45), techo - 0.45], [r(techo) + capitel, techo])
  k.torno('liso', perfil, x, 0, z, BLANCO, seg)
  if (fino) for (let i = 0; i < 4; i++) k.torno('liso', [[r(NIVEL) + 0.02, 0], [r(NIVEL) + 0.06, 0.05], [r(NIVEL) + 0.02, 0.1]], x, NIVEL + 0.1 + i * 0.2, z, MAREA, seg)
}
/** Lone pier where the open span comes to rest, a quarter turn from the west pier. */
function apoyo(k: Kit, fino: boolean) {
  const z = PIE - PILA_O
  pila(k, PIE, z, 1.25, 1.25, -0.55, fino)
  k.torno('liso', [[1.25, -0.95], [2.9, 0.15], [3.2, 0.25], [3.2, 0.62], [2.9, 0.7], [0.01, 0.6]], PIE, 0, z, BLANCO, 8)
  if (fino) k.caja('liso', PIE, 0.72, z, 3.2, 0.28, 1.1, SOMBRA).caja('liso', PIE, 0.9, z, 2.6, 0.1, 0.8, ACERO)
}
function extremos(k: Kit, fino: boolean) {
  for (const [x, d] of [[OESTE, 1], [ESTE, -1]]) {
    const y = alto(x + d * 4.5) - 1.3
    const perfil = ([a, b]: P2) => new THREE.Vector2(a * d, b)
    const bloque = ([[0, NIVEL - 1], [3.4, NIVEL - 1], [5, y], [5, y + 0.45], [0, y + 0.45]] as P2[]).map(perfil)
    k.recorte('liso', new THREE.Shape(bloque), 5.2, x + d * 0.55, 0, -2.6, BLANCO)
    if (!fino) continue
    for (const s of [-1, 1]) {
      const z = s * (ANCHO - 0.175)
      const remate = ([[-0.1, -0.3], [1.9, -0.3], [1.9, 0.44], [1.45, 0.62], [1.15, 0.92], [0.85, 1.08], [0.35, 1.08], [-0.1, 0.85]] as P2[]).map(perfil)
      k.recorte('liso', new THREE.Shape(remate), 0.42, x, alto(x), z - 0.21, BLANCO)
      for (let i = 0; i < 4; i++) k.caja('liso', x + d * 0.6, alto(x) + 0.32 + i * 0.13, z - s * 0.225, 0.85, 0.035, 0.05, ACERO)
    }
    k.caja('liso', x + d * 0.12, alto(x) - 0.12, 0, 0.26, 0.26, ANCHO * 2 - 0.7, ACERO)
    k.tubo('liso', V(x + d * 2.3, alto(x), ANCHO - 0.62), V(x + d * 2.3, alto(x) + 1, ANCHO - 0.62), 0.09, BLANCO, 8, 0.09, true)
    for (let i = 0; i < 7; i++) k.tubo('liso', V(x + d * 2.3, alto(x) + 1 + i * 0.5, ANCHO - 0.62 - i * 0.05), V(x + d * 2.3, alto(x) + 1.5 + i * 0.5, ANCHO - 0.67 - i * 0.05), 0.045, i % 2 ? BLANCO : ROJO, 6)
  }
}
const ROJO = pintura('#b3322a', 0.6)

function* puente(k: Kit, fino: boolean): Generator<void> {
  const f = mastil(k, fino)
  yield
  tirantes(k, f, fino)
  yield
  yield* tablero(k, fino)
  if (fino) yield* baranda(k)
  else for (const z of [0.35 - ANCHO, ANCHO - 0.35]) for (let i = 0; i < 12; i++) { const [a, b] = [0, 1].map((e) => OESTE + ((ESTE - OESTE) * (i + e)) / 12); k.barra('liso', V(a, alto(a) + 1.05, z > 0 ? sur(a) - 0.35 : z), V(b, alto(b) + 1.05, z > 0 ? sur(b) - 0.35 : z), 0.08, ACERO) }
  pila(k, PIE, -1.1, 2.5, 3.4, alto(PIE) - 1.45, fino)
  for (const x of [PILA_O, PILA_E]) pila(k, x, 0, 1.25, 1.35, alto(x) - 1.38, fino, 0.4)
  yield
  extremos(k, fino)
}
/** Cold floodlights from the quays: strongest at the foot of the mast, softer on the boards. */
const foco = (x: number, y: number, z: number, ny: number) => (ny > 0.95 && y < 3.4 ? 0.1 : (0.34 + 0.5 * campana(x, 32)) * (y > 4 ? 1.12 - y * 0.012 : 1) * (ny > 0.1 ? 0.72 : ny < -0.7 ? 0.8 : 1) * (z < -3.4 ? 0.85 : 1))
const LUZ = '#d6f3df'

export function puenteDeLaMujer(city: City): Hito {
  const m = manzanaEn(city, -58.365, -34.6086)
  const o = { x: m.cx + 5, z: m.cz - 66, giro: GIRO }
  const muelle = (z: number) => 68.2 - z * 0.01125
  const barco = (k: Kit, fino: boolean) => k.enPartes(-82.4, NIVEL, 126, Math.PI, fragata(k, fino))
  return {
    id: 'puente-mujer', ...o, radio: 95, hundido: true, manzanas: [m],
    luces: [[-70, 0], [-40, 0], [-9, 0], [25, 0], [60, 0]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 16, color: '#dfe8ff', power: 0.9 })),
    lejos(k) {
      deUna(puente(k, false))
      k.bano(new Map(), LUZ, foco)
      apoyo(k, false)
      deUna(barco(k, false))
    },
    *cerca(k) {
      yield* puente(k, true)
      yield
      yield* k.banoPartes(new Map(), LUZ, foco)
      apoyo(k, true)
      yield
      yield* barco(k, true)
      yield
      const rng = seeded(2001)
      for (let i = 0; i < 8; i++) {
        const [z, L] = [150 + i * 9.5, 9 + rng() * 4]
        velero(k, muelle(z) - 1.4 - L / 2, z, Math.PI / 2, L, NIVEL)
        if (i % 2 === 0) k.caja('liso', muelle(z) - 6, NIVEL + 0.35, z - 4.75, 11.6, 0.3, 1.4, MADERA)
      }
      yield
    },
  }
}
