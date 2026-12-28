import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { anillo, bulto, dentillos, hiladas, urna, vano } from './clasico'
import { buhardilla, mansarda } from './estacion'
import { columna, cornisa, ventana } from './fachada'
import { jardin } from './jardin'
import { type Kit, type P2, type P3, type Pintura, V, deUna, pintura } from './kit'
import { ACERO, HIERRO, VIDRIO, vidrio } from './paleta'
import { banderaQuieta, inscripcion, mastil } from './plaza'
import type { Hito } from './sitios'

// The old Central Post Office of 1928, today Palacio Libertad. Place and size from OpenStreetMap.
const PIEDRA = pintura('#c3baa8', 1)
const CLARA = pintura('#d3cbba', 0.95)
const OSCURA = pintura('#9f9786', 1)
const TEJADO = pintura('#3d444c', 0.6)
const ZINC = pintura('#7f8a8f', 0.6, 0.2)
const CUPULA = pintura('#3b5f7a', 0.16, 0.25, '#2450e0', 0.55)
const NERVIO = pintura('#59666f', 0.5, 0.4)
const ESFERA = pintura('#ece5d2', 0.5, 0, '#fff0cc', 1.2)
const LETRA = pintura('#6f675a', 0.9)
const PUERTA = pintura('#14181b', 0.4, 0, '#ffd195', 0.5)

const O = { x: 5917.3, z: -1211.4, giro: 0.0925 }
/** Heights: ground floor, first cornice, main cornice. Half width, front of the wings, back. */
const [BASE, FAJA, ALTO] = [8, 19.4, 33]
const [W, Z0, Z1] = [38.4, -4.6, -117.5]

/** One wall with its bays; the wall itself is drawn by the body. */
function* muro(k: Kit, x0: number, x1: number, fino: boolean, rng: Rng): Generator<void> {
  const n = Math.round((x1 - x0) / 5.5)
  const paso = (x1 - x0) / n
  k.tramo('liso', x0, x1, 0.1, 1.3, 0, 0.35, OSCURA, 'XxZY').tramo('liso', x0, x1, BASE - 0.5, BASE + 0.3, 0, 0.5, CLARA)
  cornisa(k, x0, x1, FAJA, 0, 0.7, 1.1, CLARA)
  cornisa(k, x0, x1, ALTO - 1.7, 0, 1.4, 1.7, CLARA)
  if (fino) { dentillos(k, x0, x1, ALTO - 1.9, 0, CLARA, 0.9, 0.36); hiladas(k, x0, x1, 1.5, BASE - 0.6, 0, OSCURA, 0.8) }
  for (let i = 0; i < n; i++) {
    const x = x0 + paso * (i + 0.5)
    if (!fino) {
      for (const [y, h, w] of [[0.6, 6, 2.6], [9.4, 4, 1.8], [15, 3.4, 1.8], [21.4, 3.8, 1.8], [26.7, 3.2, 1.8]]) k.caja('liso', x, y + h / 2, 0.03, w, h, 0.05, VIDRIO, 'Z')
      buhardilla(k, x, ALTO + 0.1, -0.7, 2.3, 2.7, 2.4, CLARA, false)
      continue
    }
    vano(k, x, 0.4, 0, 2.7, 6.3, { arco: true, hoja: HIERRO, piedra: PIEDRA, puerta: true, vidrio: vidrio(rng, 0.4), marco: 0.35 })
    vano(k, x, 9.4, 0, 1.8, 4, { hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.4), corona: i % 2 ? 'triangulo' : 'recta' })
    ventana(k, x, 15.2, 0, 1.8, 3, { marco: CLARA, vidrio: vidrio(rng, 0.4), grueso: 0.22 })
    ventana(k, x, 21.5, 0, 1.8, 3.6, { marco: CLARA, vidrio: vidrio(rng, 0.4), grueso: 0.22, fronton: 'recto' })
    ventana(k, x, 26.9, 0, 1.8, 3, { marco: CLARA, vidrio: vidrio(rng, 0.4), grueso: 0.2 })
    buhardilla(k, x, ALTO + 0.1, -0.7, 2.3, 2.7, 2.4, CLARA, true)
    for (const s of [-1, 1]) k.torno('liso', [[0.34, 0], [0.34, 0.4], [0.27, 0.6], [0.24, 9.6], [0.36, 10.2]], x + s * (paso / 2 - 0.75), FAJA + 1.2, 0.2, CLARA, 7)
    if (i % 3 === 2) yield
  }
  for (const x of [x0 + 0.7, x1 - 0.7]) k.tramo('liso', x - 0.7, x + 0.7, FAJA + 1.1, ALTO - 1.6, 0, 0.3, CLARA, 'XxZ')
  yield
}

/** Roof with four curved sides and a flat top, like a squared dome. */
function cupulon(k: Kit, x: number, z: number, a: number, b: number, y: number, h: number, mete: number, p: Pintura, nervio: Pintura | null, seg: number): void {
  const anillos = Array.from({ length: seg + 1 }, (_, i) => { const t = ((i / seg) * Math.PI) / 2; return { m: mete * (1 - Math.cos(t)), y: y + h * Math.sin(t) } })
  const caras = (i: number, s: number): [P3, P3] => {
    const { m, y: q } = anillos[i]
    const [u, v] = [a - m, b - m]
    const e: P2[] = [[-u, v], [u, v], [u, -v], [-u, -v]]
    const [f, g] = [e[s], e[(s + 1) % 4]]
    return [[x + f[0], q, z + f[1]], [x + g[0], q, z + g[1]]]
  }
  for (let i = 0; i < seg; i++) for (let s = 0; s < 4; s++) {
    const [[p0, p1], [q0, q1]] = [caras(i, s), caras(i + 1, s)]
    k.quad('liso', p0, p1, q1, q0, p)
    if (!nervio) continue
    const n = Math.round((s % 2 ? b : a) / 1.1)
    for (let j = 0; j <= n; j++) { const at = (u: P3, v: P3) => V(u[0] + ((v[0] - u[0]) * j) / n, u[1], u[2] + ((v[2] - u[2]) * j) / n); k.barra('liso', at(p0, p1), at(q0, q1), 0.13, nervio) }
    k.barra('liso', V(...p0), V(...p1), 0.13, nervio)
  }
  k.tramo('liso', x - a + mete - 0.3, x + a - mete + 0.3, y + h - 0.1, y + h + 0.5, z - b + mete - 0.3, z + b - mete + 0.3, ZINC, 'XxZzY')
}

/** The middle of the south front: giant columns in pairs, the clock and the glass dome. */
function* centro(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const M = 14.8
  k.tramo('liso', -M, M, 0.1, 38.6, -9, -1.6, PIEDRA, 'XxZY').tramo('liso', -M, M, 0.1, FAJA + 0.6, -1.7, 0, PIEDRA, 'XxZY')
  k.tramo('liso', -M, M, BASE - 0.5, BASE + 0.3, 0, 0.5, CLARA)
  cornisa(k, -M, M, FAJA - 0.3, 0, 0.7, 1.1, CLARA)
  for (const x of [-8.7, 0, 8.7]) {
    if (fino) {
      vano(k, x, 0.4, 0, 3.4, 6.7, { arco: true, hoja: HIERRO, piedra: PIEDRA, puerta: true, vidrio: PUERTA, marco: 0.5 })
      vano(k, x, 9.2, 0, 2.7, 8.4, { hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.8), corona: 'recta', marco: 0.4 })
      vano(k, x, 21, -1.6, 2.4, 6, { hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.8), corona: 'recta' })
      ventana(k, x, 29.6, -1.6, 2.2, 3, { marco: CLARA, vidrio: vidrio(rng, 0.5) })
    } else for (const [y, h, w, z] of [[0.5, 6.5, 3.4, 0], [9.2, 8.4, 2.7, 0], [21, 6, 2.4, -1.6], [29.6, 3, 2.2, -1.6]]) k.caja('liso', x, y + h / 2, z + 0.03, w, h, 0.05, VIDRIO, 'Z')
  }
  // Two shields between the tall windows.
  for (const x of [-4.4, 4.4, -12.9, 12.9]) if (fino) { k.con(k.giro(x, 14, 0, 0, 0).scale(V(0.8, 1.1, 1)), () => anillo(k, 0, 0, 0, 0.85, 1.15, 0.3, CLARA, 16, 0, Math.PI * 2)); bulto(k, x, 14, 0, 0.62, 0.85, 0.2, OSCURA); k.caja('liso', x, 15.5, 0.15, 1.2, 0.35, 0.3, CLARA) }
  yield
  for (const x of [-12, -5.4, -3.4, 3.4, 5.4, 12]) columna(k, x, FAJA + 0.8, -0.65, 0.82, 14, CLARA, fino ? 16 : 7)
  for (const s of [-1, 1]) k.tramo('liso', s * 14 - 0.8, s * 14 + 0.8, FAJA + 0.8, 34.2, -1.6, 0.1, CLARA, 'XxZ')
  k.tramo('liso', -M, M, 34.2, 36.9, -1.8, 0.2, CLARA)
  inscripcion(k, 'PALACIO LIBERTAD', 35, 1.2, 20, LETRA, (x, y) => [x, y, 0.24])
  cornisa(k, -M, M, 36.9, 0.2, 1.5, 1.8, CLARA)
  if (fino) dentillos(k, -M, M, 36.7, 0.2, CLARA, 0.8, 0.4)
  yield
  // Attic, clock and dome.
  k.tramo('liso', -M + 0.4, M - 0.4, 38.6, 41.6, -28, -1, PIEDRA, 'XxZzY')
  if (fino) for (const x of [-11.8, -9.6, -7.4, 7.4, 9.6, 11.8]) k.caja('liso', x, 40, -0.97, 1, 1.3, 0.05, vidrio(rng, 0.4), 'Z')
  cornisa(k, -M + 0.4, M - 0.4, 41.2, -1, 0.5, 0.6, CLARA)
  cupulon(k, 0, -14.4, 13.4, 12.6, 41.7, 8, 5.6, CUPULA, fino ? NERVIO : null, fino ? 8 : 4)
  k.tramo('liso', -4.7, 4.7, 41.6, 46.4, -4, -0.9, PIEDRA, 'XxZ')
  anillo(k, 0, 46.3, -0.9, 0.001, 3.7, 0.02, PIEDRA, fino ? 20 : 8)
  anillo(k, 0, 46.3, -3.4, 3.4, 4.5, 2.9, CLARA, fino ? 20 : 8)
  for (const s of [-1, 1]) { k.tramo('liso', s * 4.1 - 0.7, s * 4.1 + 0.7, 41.7, 46.3, -0.9, -0.3, CLARA, 'XxZY').tramo('liso', s * 4.3 - 1.1, s * 4.3 + 1.1, 46.1, 46.7, -1.4, 0, CLARA); if (fino) urna(k, s * 13.2, 41.8, -1.6, 3, CLARA) }
  anillo(k, 0, 46.3, -0.86, 0.001, 1.75, 0.05, ESFERA, fino ? 24 : 8, 0, Math.PI * 2)
  if (fino) {
    anillo(k, 0, 46.3, -0.86, 1.75, 2.15, 0.25, CLARA, 24, 0, Math.PI * 2)
    k.barra('liso', V(0, 46.3, -0.74), V(0.6, 47, -0.74), 0.14, HIERRO, 0.04).barra('liso', V(0, 46.3, -0.74), V(-0.35, 47.6, -0.74), 0.1, HIERRO, 0.04)
    for (const x of [-1.2, 0, 1.2]) k.caja('liso', x, 43, -0.87, 0.75, 1.6, 0.05, vidrio(rng, 1), 'Z')
  }
  for (const s of [-1, 1]) k.torno('liso', [[0.35, 0], [0.12, 0.8], [0.2, 1.2], [0.02, 3.4]], s * 7.4, 50.1, -7.6, ZINC, 7)
  yield
}

function* palacio(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  k.tramo('liso', -W, W, 0.1, ALTO, Z1, Z0, PIEDRA, 'XxZz')
  mansarda(k, [-W + 0.5, W - 0.5, Z1 + 0.5, Z0 - 0.5], ALTO, 5.6, 2.8, TEJADO, ZINC)
  // Modern halls that stand over the old courtyard.
  k.tramo('liso', -17, 17, 38.5, 43, -82, -40, ACERO, 'XxZzY').tramo('liso', -12, 12, 38.5, 41, -104, -86, ZINC, 'XxZzY')
  if (fino) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.tramo('liso', s * 8 - 5, s * 8 + 5, 43, 43.5, -80 + i * 6.6, -76 + i * 6.6, VIDRIO, 'XxZzY')
  yield* centro(k, fino, rng)
  for (const [a, b] of [[-W, -14.8], [14.8, W]]) yield* k.enPartes(0, 0, Z0, 0, muro(k, a, b, fino, rng))
  const fondo = (Z0 - Z1) / 2
  for (const s of [-1, 1]) yield* k.enPartes(s * W, 0, (Z0 + Z1) / 2, (s * Math.PI) / 2, muro(k, -fondo, fondo, fino, rng))
  yield* k.enPartes(0, 0, Z1, Math.PI, muro(k, -W, W, fino, rng))
  // Two small slate domes at the back corners.
  for (const s of [-1, 1]) {
    k.tramo('liso', s * 31.6 - 6.4, s * 31.6 + 6.4, ALTO, 37, Z1 + 0.4, Z1 + 13.2, PIEDRA, 'XxZzY')
    cornisa(k, s * 31.6 - 6.4, s * 31.6 + 6.4, 36.4, Z1 + 13.2, 0.4, 0.6, CLARA)
    cupulon(k, s * 31.6, Z1 + 6.8, 6.2, 6.2, 37, 5.6, 3.6, TEJADO, fino ? ZINC : null, fino ? 6 : 3)
  }
  yield
}

const LUZ = '#fff0d4'
const foco = (_x: number, y: number, _z: number, ny: number) => (ny > 0.8 ? 0.05 : 0.14 + 0.42 * Math.exp(-(y % 19.4) / 7) + (y > 38 ? 0.25 : 0))
export function correo(city: City): Hito {
  const [c, s] = [Math.cos(O.giro), Math.sin(O.giro)]
  return {
    id: 'correo', ...O, radio: 90, cercania: 0.6, manzanas: [manzanaEn(city, -58.36948, -34.60359)],
    luces: [[-30, 4], [-10, 6], [10, 6], [30, 4], [-46, -40], [-46, -80], [46, -40], [46, -80]].map(([x, z]) => ({ x: O.x + c * x + s * z, z: O.z - s * x + c * z, radius: 17, color: '#ffdca6', power: 0.9 })),
    lejos(k) { deUna(palacio(k, false, seeded(1928))); k.bano(new Map(), LUZ, foco) },
    *cerca(k) { yield* palacio(k, true, seeded(1928)); yield* k.banoPartes(new Map(), LUZ, foco) },
  }
}

const BLANCO = pintura('#e8e6df', 0.6)
const FLORES = ['#6d63b8', '#8a7fd0', '#e6e4ee'].map((c) => pintura(c, 0.9))
const TALLO = pintura('#4c6a30', 0.9)
/** Plazoleta Bouchard, in front, and the walk along the east side. */
export const plazaDelCorreo = (city: City): Hito => jardin(city, {
  id: 'plaza-del-correo', x: 5935, z: -1180, radio: 110, puntos: [[-58.36936, -34.6048], [-58.36868, -34.6035]],
  sendas: [
    { pts: [[5876, -1171], [5962, -1180]], w: 5 }, { pts: [[5884, -1170], [5889, -1150], [5886, -1120], [5890, -1092]], w: 4 },
    { pts: [[5958, -1178], [5957, -1144], [5947, -1096]], w: 4 }, { pts: [[5890, -1128], [5955, -1134]], w: 3 },
    { pts: [[5977, -1224], [5987, -1331]], w: 7 },
  ],
  copas: 26, tipos: ['tipa', 'platano', 'jacaranda'], alto: [7, 12], semilla: 1928,
  faroles: [[5894, -1168], [5918, -1171], [5942, -1174], [5892, -1132], [5952, -1138], [5891, -1100], [5943, -1104], [5984, -1250], [5988, -1290]],
  // The lawn in the middle stays open, so the palace is in full view.
  claros: [[5918, -1152, 26], [5924, -1112, 14], [5905, -1160, 16], [5940, -1160, 14]],
  extra(k, fino) {
    k.en(5921 - 5935, 0, -1131 + 1180, 0, () => { mastil(k, 0, 0, 16, BLANCO, fino ? 10 : 5); if (fino) banderaQuieta(k, { x: 0, y: 13, z: 0, giro: 0.4, ancho: 4, alto: 2.5, tipo: 'argentina' }) })
    if (!fino) return
    const rng = seeded(7)
    for (let i = 0; i < 340; i++) {
      const [x, z, h] = [-44 + rng() * 66, 12 + rng() * 3.5, 0.6 + rng() * 0.4]
      k.barra('liso', V(x, 0.15, z), V(x, h, z), 0.03, TALLO).torno('liso', [[0.02, 0], [0.11, 0.05], [0.1, 0.13], [0.001, 0.18]], x, h - 0.05, z, FLORES[i % 3], 6, true)
    }
  },
})
