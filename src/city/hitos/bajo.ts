import type { Box } from '../../cars/types'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { GRANITO, HIERRO_VERDE, MADERA, PASTO } from './paleta'
import { arboleda, banco, camino, copasLejos, farol } from './parque'
import type { Hito } from './sitios'

// Parque del Bajo, behind the Casa Rosada. Paths in world meters, taken from OpenStreetMap and cut at the street that the game has in the middle.
const O = { x: 5960, z: -985 }
const o = ([x, z]: P2): P2 => [x - O.x, z - O.z]
const PASEOS = ([
  [[6003, -855], [6014, -868], [6022, -879], [6008, -907], [5987, -936], [5974, -950], [5949, -973]],
  [[6028, -848], [6027, -896], [6025, -919], [6020, -969], [6018, -998], [6014, -1034], [6004, -1059], [5992, -1075], [5985, -1080]],
] as P2[][]).map((s) => s.map(o))
const SENDAS = ([
  [[5987, -936], [5982, -995], [5975, -1077]], [[6025, -919], [6000, -918]], [[6022, -942], [5986, -944]], [[6020, -969], [5984, -970]],
  [[6028, -862], [6048, -876], [6056, -897], [6049, -996], [6017, -1012]],
  [[5907, -960], [5919, -989], [5916, -1007], [5914, -1033], [5911, -1068], [5940, -1070]], [[5914, -1033], [5888, -1037]], [[5914, -1033], [5937, -1035]],
] as P2[][]).map((s) => s.map(o))
const MESAS = ([[5996, -959], [6004, -957], [6012, -960], [5994, -978], [6003, -980], [6012, -977], [6036, -902], [6043, -904], [6036, -894]] as P2[]).map(o)
const KIOSCO = { x: 6044 - O.x, z: -884 - O.z, ancho: 7, largo: 9, alto: 3.4 }

const SENDA = pintura('#c9bfae', 1)
const SENDA_LEJOS = pintura('#b3aa9b', 1)
const CESPED = pintura('#6f8a3e', 1)
const MURO = pintura('#e8e4da', 0.9)
const VIDRIO = pintura('#39474d', 0.1, 0.35)
const LONAS = ['#e9e2d3', '#b5473a', '#e9e2d3', '#3f6b52'].map((c) => pintura(c, 0.95))

function suelo(k: Kit, bordes: readonly P2[][], fino: boolean): void {
  for (const b of bordes) k.piso(fino ? 'grass' : 'liso', b, 0.18, fino ? PASTO : CESPED)
  for (const [i, s] of [...PASEOS, ...SENDAS].entries()) camino(k, fino ? 'concrete' : 'liso', s, [i < PASEOS.length ? 5 : 3], fino ? SENDA : SENDA_LEJOS, 0.21 + i * 0.004)
  const { x, z, ancho, largo, alto } = KIOSCO
  k.caja('liso', x, 0.18 + alto / 2, z, ancho, alto, largo, MURO).caja('liso', x, alto + 0.3, z, ancho + 2, 0.25, largo + 2, GRANITO).caja('liso', x - ancho / 2, 1.9, z, 0.08, 1.6, largo - 2, VIDRIO)
  for (const [i, [a, b]] of MESAS.entries()) k.tubo('liso', V(a, 0.2, b), V(a, 2.6, b), 0.05, GRANITO, 5).torno('liso', [[1.5, 0], [0.01, 0.55]], a, 2.25, b, LONAS[i % 4], 8, true)
}
/** Points every 5 m on the paths, so that no tree grows on them. */
const claros = [...PASEOS.map((s) => [s, 6] as const), ...SENDAS.map((s) => [s, 4] as const)].flatMap(([s, r]) => s.slice(1).flatMap((b, i) => {
  const a = s[i]
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)
  return Array.from({ length: n + 1 }, (_, j): [number, number, number] => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, r])
})).concat(MESAS.map(([x, z]) => [x, z, 4]), [[KIOSCO.x, KIOSCO.z, 9]])
const FAROLES = PASEOS.flatMap((s) => s.slice(1, -1)).map(([x, z]): P2 => [x + 3.4, z]).concat(([[5922, -1008], [5920, -1050]] as P2[]).map(o))
const COPAS = [70, 20]

export function parqueDelBajo(city: City): Hito {
  const manzanas = [manzanaEn(city, -58.3685, -34.6063), manzanaEn(city, -58.36947, -34.60587)]
  const bordes = manzanas.map((m) => contorno(m).map(o))
  const verdes = bordes.map((b) => encoger(b, 4))
  return {
    id: 'parque-del-bajo', ...O, giro: 0, radio: 130, manzanas,
    luces: FAROLES.map(([x, z]) => ({ x: O.x + x, z: O.z + z, radius: 15, color: '#ffd7a0', power: 0.8 })),
    lejos(k) {
      suelo(k, bordes, false)
      for (const [i, v] of verdes.entries()) copasLejos(k, v, COPAS[i], claros, seeded(2017 + i))
    },
    *cerca(k) {
      suelo(k, bordes, true)
      yield
      for (const [i, v] of verdes.entries()) arboleda(k, v, COPAS[i], claros, ['tipa', 'platano', 'platano', 'jacaranda'], seeded(2017 + i), [6, 10])
      for (const [x, z] of FAROLES) { farol(k, x, z, 0.2); banco(k, x, z + 4, -Math.PI / 2, 0.2) }
      yield
      for (const [x, z] of MESAS) {
        k.torno('liso', [[0.5, 0.72], [0.5, 0.77], [0.01, 0.77]], x, 0.2, z, MADERA, 12)
        for (const s of [-1, 1]) k.caja('liso', x + s * 0.95, 0.64, z, 0.42, 0.05, 0.42, MADERA).caja('liso', x + s * 1.14, 0.9, z, 0.04, 0.5, 0.42, MADERA).caja('liso', x + s * 0.95, 0.42, z, 0.06, 0.44, 0.06, HIERRO_VERDE)
      }
      yield
    },
  }
}

export const solidosDelBajo = (): Box[] => [
  { x: O.x + KIOSCO.x, z: O.z + KIOSCO.z, heading: 0, halfWidth: KIOSCO.ancho / 2, halfLen: KIOSCO.largo / 2 },
  ...MESAS.map(([x, z]): Box => ({ x: O.x + x, z: O.z + z, heading: 0, halfWidth: 1.15, halfLen: 0.5, low: true, top: 1 })),
]
