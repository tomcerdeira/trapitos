import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { auto } from './bomboneraBarrio'
import { dentillos, hiladas, urna, vano } from './clasico'
import { COCHE_L, anden, enlaces, mansarda, ojo, playa, tren, via } from './estacion'
import { balaustrada, columna, cornisa, cupula, ventana } from './fachada'
import { cajon } from './hierros'
import { type Kit, type P2, type P3, V, deUna, pintura } from './kit'
import { BALDOSA, VIDRIO, vidrio } from './paleta'
import { inscripcion } from './plaza'
import type { Hito } from './sitios'

// Retiro Mitre station (1915): the long stone front on the square, the zinc dome and two arched train sheds. Place from OpenStreetMap.
const PIEDRA = pintura('#a6997f', 1)
const CLARA = pintura('#bbaf97', 0.95)
const OSCURA = pintura('#7d735f', 1)
const ZINC = pintura('#6b7884', 0.45, 0.35)
const ZINC_L = pintura('#8f9ba6', 0.45, 0.35)
const TERRAZA = pintura('#96553f', 1)
const NEGRO = pintura('#1d2022', 0.5, 0.2)
const HUECO = pintura('#1a1715', 0.7, 0, '#ffc98a', 0.22)
const CHAPA = pintura('#a29c90', 0.75, 0.15)
const LUCERNA = pintura('#5f6f77', 0.25, 0.3)
const PARED = pintura('#46545b', 0.3, 0.3)
const HERRUMBRE = pintura('#7c4334', 0.8, 0.2)
const VIGA = pintura('#4b4a48', 0.7, 0.4)
const CELESTE = pintura('#1f8fc6', 0.45)
const ASFALTO = pintura('#5a595c', 1)

export const YARDA: P2 = [-58.3803, -34.5847]
const O = { x: 5441, z: -2614, giro: 0.97827 }
/** Center of the low front, the dome and the letters. */
const E = 32
/** Offices from -W to A, low front from A to B, small wing from B to W. */
const [W, A, B] = [121.3, -62, 98]
const [TERRAZA_Y, ALTO, PRETIL] = [8.6, 15.4, 17]
const ATRAS = -4.6

function* bajo(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  k.tramo('liso', A, B, TERRAZA_Y - 0.5, TERRAZA_Y, ATRAS, -0.4, PIEDRA, 'Y').tramo('liso', A, B, 0.1, PRETIL, -16, ATRAS, PIEDRA, 'XxZz').tramo('liso', A, B, ALTO, ALTO + 0.1, -16, ATRAS - 0.3, TERRAZA, 'Y')
  // Street floor: the colonnade in the middle, arches and carriage doors on the sides.
  const C = 22
  k.tramo('liso', E - C, E + C, 6.6, TERRAZA_Y - 0.5, ATRAS, -0.6, PIEDRA, 'XxZy').caja('liso', E, 3.6, -2.2, C * 2, 6.4, 0.1, HUECO, 'Z')
  for (let i = 0; i <= 8; i++) {
    const x = E - C + 1 + (i * (C * 2 - 2)) / 8
    columna(k, x, 0.5, -1.4, 0.55, 6.1, CLARA, fino ? 14 : 6)
    if (fino && i < 8) for (const d of [1.6, 2.6, 3.6]) k.tramo('liso', x + d - 0.05, x + d + 0.05, 0.4, 6.6, -2.15, -2.05, NEGRO, 'XxZ')
  }
  if (fino) for (const y of [2.8, 4.8]) k.tramo('liso', E - C, E + C, y - 0.06, y + 0.06, -2.15, -2.05, NEGRO, 'ZYy')
  yield
  const paredes: P2[] = [[A, E - C], [E + C, B]]
  for (const [a, b] of paredes) {
    k.tramo('liso', a, b, 0.1, TERRAZA_Y - 0.5, ATRAS, -0.6, PIEDRA, 'XxZ')
    if (fino) hiladas(k, a, b, 1.2, TERRAZA_Y - 1.2, -0.6, OSCURA, 0.8)
  }
  for (const s of [-1, 1]) for (const [d, w, h] of [[25.5, 3, 5.6], [33, 7.4, 5.4], [40.5, 3, 5.6], [47.5, 2.6, 5], [54, 2.6, 5], [60.5, 2.6, 5], [70, 2.6, 5], [77, 2.6, 5], [84, 2.6, 5]]) {
    const x = E + s * d
    if (x < A + 3 || x > B - 3) continue
    if (!fino) { k.caja('liso', x, 0.3 + h / 2, -0.56, w, h, 0.06, HUECO, 'Z'); continue }
    vano(k, x, 0.3, -0.6, w, h, { arco: w < 7, hoja: NEGRO, piedra: CLARA, puerta: true, vidrio: HUECO, marco: 0.5, corona: w < 7 ? 'clave' : 'recta' })
  }
  cornisa(k, A, B, TERRAZA_Y - 0.8, -0.6, 0.6, 0.8, CLARA)
  if (fino) balaustrada(k, A, B, TERRAZA_Y, -0.5, CLARA, 1.1)
  else k.tramo('liso', A, B, TERRAZA_Y, TERRAZA_Y + 1, -0.7, -0.4, CLARA, 'ZzY')
  yield
  // Upper floor, set back behind the terrace.
  for (const s of [-1, 1]) for (const d of [13, 27, 41, 55, 69, 83]) {
    const x = E + s * d
    if (x < A + 5 || x > B - 5) continue
    for (const [q, w] of [[-3.3, 1.5], [0, 3], [3.3, 1.5]]) {
      if (fino) ventana(k, x + q, TERRAZA_Y + 1.6, ATRAS, w, 3, { marco: CLARA, vidrio: vidrio(rng, 0.5), grueso: 0.22 })
      else k.caja('liso', x + q, TERRAZA_Y + 3.1, ATRAS + 0.03, w, 3, 0.05, VIDRIO, 'Z')
    }
    if (fino && d > 30) ojo(k, x + 7, 13, ATRAS, 0.55, CLARA)
  }
  cornisa(k, A, B, ALTO - 0.7, ATRAS, 0.7, 0.8, CLARA)
  if (fino) {
    dentillos(k, A, B, ALTO - 0.85, ATRAS, CLARA, 0.8, 0.26)
    for (const s of [-1, 1]) balaustrada(k, ...(s < 0 ? [A, E - 9.5] : [E + 9.5, B]) as [number, number], ALTO + 0.1, ATRAS + 0.2, CLARA, 1.5)
  }
  k.tramo('liso', E - 9, E + 9, ALTO, 19.2, -9, ATRAS + 0.5, PIEDRA, 'XxZzY').tramo('liso', E - 5, E + 5, 19.2, 20.8, -9, ATRAS + 0.5, PIEDRA, 'XxZzY').tramo('liso', E - 5, E + 5, TERRAZA_Y, ALTO, ATRAS, ATRAS + 0.5, PIEDRA, 'XxZ')
  k.tramo('liso', E - 9.4, E + 9.4, 19, 19.35, -9.4, ATRAS + 0.9, CLARA).tramo('liso', E - 5.4, E + 5.4, 20.7, 21.1, -9.4, ATRAS + 0.9, CLARA)
  if (fino) vano(k, E, TERRAZA_Y + 1.1, ATRAS + 0.5, 4.2, 6.6, { arco: true, hoja: NEGRO, piedra: CLARA, vidrio: vidrio(rng, 1), marco: 0.6, corona: 'clave' })
  else k.caja('liso', E, TERRAZA_Y + 4.2, ATRAS + 0.53, 4.2, 6, 0.05, VIDRIO, 'Z')
  inscripcion(k, 'F.C.G.MITRE', 17.1, 1.2, 13, NEGRO, (x, y) => [E + x, y, ATRAS + 0.56], 0.95)
  for (const [t, d] of [['ESTACION', -17], ['RETIRO', 17]] as const) inscripcion(k, t, 13.55, 1, 11, NEGRO, (x, y) => [E + d + x, y, ATRAS + 0.06], 1)
  yield
}

function* domo(k: Kit, fino: boolean): Generator<void> {
  const [z, r] = [-20.6, 9.8]
  k.tramo('liso', E - 11, E + 11, ALTO, 20.4, z - 11, z + 11, PIEDRA, 'XxZz').tramo('liso', E - 11.5, E + 11.5, 20.4, 21, z - 11.5, z + 11.5, CLARA)
  k.torno('liso', [[r + 0.5, 0], [r + 0.5, 1.5], [r, 1.7]], E, 21, z, ZINC, fino ? 32 : 14)
  const y = fino ? cupula(k, E, 22.7, z, r, 9.8, ZINC, ZINC_L, 16, 40) : (k.torno('liso', [[r, 0], [r * 0.9, 4.2], [r * 0.6, 7.9], [2, 9.6]], E, 22.7, z, ZINC, 16, true), 32.3)
  k.torno('liso', [[3, -0.8], [3, 0], [2.6, 0.2], [2.6, 0.9], [2, 1], [1.8, 4.2], [2.4, 4.4], [2.2, 4.9], [1.4, 6.1], [0.5, 6.8], [0.6, 7.4], [0.1, 8.4]], E, y, z, ZINC, fino ? 16 : 8)
  k.tubo('liso', V(E, y + 8, z), V(E, y + 15, z), 0.09, NEGRO, 5)
  if (!fino) return
  for (let i = 0; i < 8; i++) k.en(E, 0, z, (i * Math.PI) / 4, () => { k.caja('liso', 0, y + 2.5, 1.9, 0.8, 2.4, 0.08, VIDRIO, 'Z'); if (i % 2 === 0) ojo(k, 0, 25.6, r - 0.25, 0.8, ZINC_L) })
  for (const s of [-1, 1]) for (const t of [-1, 1]) urna(k, E + s * 10.2, 21, z + t * 10.2, 3.4, ZINC)
  yield
}

/** Front of the office wings: a floor of arches and rows of windows, centered on x = 0. */
function* oficina(k: Kit, largo: number, pisos: number, fino: boolean, rng: Rng): Generator<void> {
  const n = Math.max(2, Math.round(largo / 5))
  const alto = 5.4 + pisos * 3.65
  for (let i = 0; i < n; i++) {
    const x = -largo / 2 + (largo * (i + 0.5)) / n
    if (fino) vano(k, x, 0.4, 0, 2.5, 4.3, { arco: true, hoja: NEGRO, piedra: CLARA, puerta: true, vidrio: vidrio(rng, 0.5), marco: 0.4 })
    else k.caja('liso', x, 2.4, 0.04, 2.5, 4, 0.06, HUECO, 'Z')
    for (let p = 0; p < pisos; p++) {
      const y = 6.3 + p * 3.65
      if (fino) ventana(k, x, y, 0, 1.5, 2.3, { marco: CLARA, vidrio: vidrio(rng, 0.45), fronton: p === 1 ? 'triangulo' : undefined, grueso: 0.2 })
      else k.caja('liso', x, y + 1.15, 0.04, 1.5, 2.3, 0.05, VIDRIO, 'Z')
    }
    if (i % 4 === 3) yield
  }
  const r = largo / 2
  k.tramo('liso', -r, r, 5.2, 5.6, 0, 0.4, CLARA)
  if (fino) hiladas(k, -r, r, 1, 5, 0, OSCURA, 0.75)
  cornisa(k, -r, r, alto - 0.6, 0, 0.9, 1, CLARA)
  yield
}

function* alas(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const H = 20
  // Offices around a yard, on the corner of Av. del Libertador.
  for (const [x0, x1, z0, z1] of [[-W, A, -15, -0.6], [-W, -105, -57, -15]] as const) k.tramo('liso', x0, x1, 0.1, H, z0, z1, PIEDRA, 'XxZz')
  mansarda(k, [-W, A, -15, -0.6], H + 0.3, 4.4, 2.6, ZINC, ZINC_L)
  mansarda(k, [-W, -105, -57, -12], H + 0.3, 4.4, 2.6, ZINC, ZINC_L)
  yield* k.enPartes((A - W) / 2, 0, -0.6, 0, oficina(k, W + A, 4, fino, rng))
  yield* k.enPartes(-W, 0, -28.8, -Math.PI / 2, oficina(k, 56.4, 4, fino, rng))
  k.tramo('liso', B, W, 0.1, 16.4, -24, -0.6, PIEDRA, 'XxZz')
  mansarda(k, [B, W, -24, -0.6], 16.7, 4.4, 2.6, ZINC, ZINC_L)
  yield* k.enPartes((B + W) / 2, 0, -0.6, 0, oficina(k, W - B, 3, fino, rng))
  yield* k.enPartes(W, 0, -12.3, Math.PI / 2, oficina(k, 23.4, 3, fino, rng))
  for (const [x, y] of [[A - 4, 28], [B + 4, 24.4]]) {
    k.tramo('liso', x - 4, x + 4, 0.1, y, -9, -0.5, PIEDRA, 'XxZz').tramo('liso', x - 4.5, x + 4.5, y - 0.2, y + 0.5, -9.5, 0, CLARA).tramo('liso', x - 3.7, x + 3.7, y + 0.5, y + 1.4, -8.7, -0.8, PIEDRA)
    for (const q of [-2, 0, 2]) k.caja('liso', x + q, y - 1.8, -0.46, 0.9, 1.4, 0.06, VIDRIO, 'Z')
    for (const h of [7, 11, 15]) if (fino) ventana(k, x, h, -0.5, 1.4, 2.4, { marco: CLARA, vidrio: vidrio(rng, 0.5) })
  }
  yield
}

/** The great hall across the end of the platforms. */
function hall(k: Kit): void {
  const [x0, x1, z0, z1, y] = [-71, 77, -60, -16, 13]
  k.tramo('liso', x0, x1, 0.1, y, z0, z1, PIEDRA, 'XxZz').tramo('liso', x0, x1, y - 0.1, y, z0, z1, TERRAZA, 'Y').tramo('liso', x1, 91, 0.1, 9, -60, -15, PIEDRA)
  const [c, r, n] = [-44, 12.5, 10]
  const at = (i: number, x: number, d = 0): P3 => { const a = (Math.PI * i) / n; return [x, y + 0.6 + Math.sin(a) * (6.4 + d), c + Math.cos(a) * (r + d)] }
  for (let i = 0; i < n; i++) k.quad('liso', at(i, x0 + 2), at(i, x1 - 2), at(i + 1, x1 - 2), at(i + 1, x0 + 2), ZINC_L)
  for (const [x, s] of [[x0 + 2, -1], [x1 - 2, 1]]) for (let i = 0; i < n; i++) { const [a, b] = s > 0 ? [at(i, x), at(i + 1, x)] : [at(i + 1, x), at(i, x)]; k.quad('liso', [x, y, a[2]], [x, y, b[2]], b, a, PIEDRA) }
  for (let x = x0 + 9; x < x1 - 4; x += 11.4) for (let i = 1; i < n - 1; i++) k.quad('liso', at(i, x, 0.25), at(i, x + 3, 0.25), at(i + 1, x + 3, 0.25), at(i + 1, x, 0.25), i % 4 ? LUCERNA : ZINC)
}

const [ALERO, CIMA, Z0, Z1] = [8, 24.5, -314, -60]
const NAVES: readonly P2[] = [[-20.8, 28.4], [28.4, 77.6]]
function* nave(k: Kit, x0: number, x1: number, fino: boolean): Generator<void> {
  const [c, w, n] = [(x0 + x1) / 2, (x1 - x0) / 2, 18]
  const at = (i: number, z: number, d = 0): P3 => { const a = (Math.PI * i) / n; return [c - Math.cos(a) * (w - d), ALERO + Math.sin(a) * (CIMA - ALERO - d), z] }
  for (let i = 0; i < n; i++) {
    const p = i % 6 === 3 || i % 6 === 2 ? LUCERNA : CHAPA
    k.quad('liso', at(i, Z1), at(i + 1, Z1), at(i + 1, Z0), at(i, Z0), p).quad('liso', at(i + 1, Z1, 0.12), at(i, Z1, 0.12), at(i, Z0, 0.12), at(i + 1, Z0, 0.12), p)
  }
  k.tramo('liso', c - 2.2, c + 2.2, CIMA - 0.1, CIMA + 1.5, Z0 + 3, Z1 - 3, CHAPA)
  yield
  if (fino) for (let z = Z0 + 0.6; z < Z1; z += 12.7) {
    for (let i = 0; i < n; i++) k.barra('liso', V(...at(i, z, 0.3)), V(...at(i + 1, z, 0.3)), 0.35, VIGA, 0.3).barra('liso', V(...at(i, z, 1.7)), V(...at(i + 1, z, 1.7)), 0.25, VIGA, 0.2).barra('liso', V(...at(i, z, i % 2 ? 0.3 : 1.7)), V(...at(i + 1, z, i % 2 ? 1.7 : 0.3)), 0.12, VIGA)
    cajon(k, V(x0 + 0.9, 1, z), V(x0 + 0.9, ALERO + 1, z), 0.9, VIGA, 1.6)
    yield
  }
  // Glass end walls above the trains, with a rust colored arch and crest.
  for (const [z, s] of [[Z0, -1], [Z1 + 0.2, 1]]) {
    for (let i = 1; i < n - 1; i++) {
      const [a, b] = [at(i, z, 0.2), at(i + 1, z, 0.2)]
      const y = ALERO + 1.4 + 2 * (1 - (((i + 0.5) / n) * 2 - 1) ** 2)
      for (const cara of [1, -1]) { const [p, q] = cara > 0 ? [a, b] : [b, a]; k.quad('liso', [p[0], y, z + cara * 0.05], [q[0], y, z + cara * 0.05], q, p, PARED) }
      if (fino) { k.barra('liso', V(a[0], y, z + s * 0.1), V(...a), 0.16, VIGA); k.barra('liso', V(a[0], y, z + s * 0.1), V(b[0], y, z + s * 0.1), 0.3, VIGA, 0.4) }
    }
    if (s < 0) for (let i = 0; i < n; i++) k.barra('liso', V(...at(i, z - 0.2, -0.2)), V(...at(i + 1, z - 0.2, -0.2)), 0.6, HERRUMBRE, 0.9)
  }
  k.torno('liso', [[3.4, 0], [3, 1], [1.4, 1.8], [0.4, 3.2], [0.05, 3.4]], c, CIMA + 0.3, Z0, HERRUMBRE, 8)
  yield
}

/** Centers and widths of the nine platforms, platform 9 first. */
const PLATAFORMAS: readonly P2[] = [[-17.8, 4.4], [-8.4, 4.8], [2.8, 9], [14.6, 5], [28.2, 11.4], [40.6, 6.6], [52, 8.4], [63.8, 7.2], [74.2, 6]]
const VIAS = PLATAFORMAS.slice(1).map(([x, w], i) => (PLATAFORMAS[i][0] + PLATAFORMAS[i][1] / 2 + x - w / 2) / 2)
const TRENES = [[0, 6], [2, 7], [3, 4], [5, 7], [6, 5]] as const
const SALIDA = -400

function* andenes(k: Kit, fino: boolean, curvas: readonly P2[][]): Generator<void> {
  playa(k, -24, 82, -494, Z1)
  k.tramo('liso', -20.6, 77.4, 0.15, 1.15, Z1 - 5, Z1, BALDOSA, 'zY')
  for (const [i, [x, w]] of PLATAFORMAS.entries()) anden(k, x, w, i % 2 ? Z0 - 62 : Z0 - 4, Z1 - 5, fino)
  yield
  for (const x of VIAS) { via(k, [[x, Z1 - 6], [x, Z0]], false); via(k, [[x, Z0], [x, SALIDA]], fino) }
  yield
  for (const c of curvas) { via(k, c, fino); yield }
  for (const [i, n] of TRENES) { tren(k, VIAS[i], Z1 - 8 - (i % 3) * COCHE_L, n, fino, CELESTE); yield }
  // Side walls of the sheds: stone below, glass above.
  for (const [x, s] of [[-20.8, -1], [77.6, 1]]) {
    k.tramo('liso', x - 0.4, x + 0.4, 0.1, 3.4, Z0, Z1, PIEDRA, 'XxzY').tramo('liso', x - 0.15, x + 0.15, 3.4, ALERO + 0.4, Z0, Z1, PARED, 'Xx')
    for (let z = Z0 + 0.6; z < Z1; z += 12.7) k.tramo('liso', x - 0.7, x + 0.7, 0.1, ALERO + 0.6, z - 0.7, z + 0.7, z < Z0 + 2 ? CLARA : PIEDRA, 'XxZzY')
    k.tramo('liso', x + s * 0.2 - 0.5, x + s * 0.2 + 0.5, ALERO + 0.2, ALERO + 0.8, Z0, Z1, OSCURA)
  }
  yield
}

/** Parking lot between this station and the next one. */
function* playon(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  k.piso('liso', [[92, -26], [118, -26], [128, -60], [128, -215], [84, -215], [84, -62], [92, -62]], 0.2, ASFALTO)
  if (!fino) return
  for (const x of [91, 107, 122]) for (let z = -205; z < -66; z += 2.8) if (rng() < 0.6) auto(k, x, z, Math.PI / 2 + (rng() < 0.5 ? Math.PI : 0), rng)
  yield
}

export const LUZ = '#ffd9a0'
const foco = (_x: number, y: number, z: number, ny: number) => (z < -34 ? (y < 9 ? 0.1 : 0) : y > 21 ? 0.3 : ny > 0.8 ? 0.05 : 0.12 + 0.5 * Math.exp(-(y % 8.6) / 5))

export function retiroMitre(city: City): Hito {
  const curvas = enlaces(city, ...YARDA, O, VIAS.map((x) => ({ x, z: SALIDA, giro: 0 })))
  const [c, s] = [Math.cos(O.giro), Math.sin(O.giro)]
  const todo = function* (k: Kit, fino: boolean): Generator<void> {
    const rng = seeded(1915)
    yield* bajo(k, fino, rng)
    yield* domo(k, fino)
    yield* alas(k, fino, rng)
    hall(k)
    yield
    for (const [a, b] of NAVES) yield* nave(k, a, b, fino)
    yield* andenes(k, fino, curvas)
    yield* playon(k, fino, rng)
  }
  return {
    id: 'retiro-mitre', ...O, radio: 150, cercania: 0.5, manzanas: [manzanaEn(city, ...YARDA)],
    luces: [-100, -70, -40, -10, 20, 50, 80, 110].map((x) => ({ x: O.x + c * x + s * 4, z: O.z - s * x + c * 4, radius: 18, color: LUZ, power: 0.8 })),
    lejos(k) { deUna(todo(k, false)); k.bano(new Map(), LUZ, foco) },
    *cerca(k) {
      yield* todo(k, true)
      yield* k.banoPartes(new Map(), LUZ, foco)
      for (const z of [-75, -100, -125, -150, -175, -200]) k.arbol(-34, z, 8 + (z % 3), 'platano')
    },
  }
}
