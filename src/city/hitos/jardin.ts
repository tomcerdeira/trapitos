import { seeded } from '../../rules'
import type { City } from '../city'
import type { Species } from '../streets/zone'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { type Kit, type P2, type Pintura, pintura } from './kit'
import { PASTO } from './paleta'
import { arboleda, banco, camino, copasLejos, dentro, farol } from './parque'
import type { Hito } from './sitios'

// A public garden: lawn, paths, trees, lamps and benches. All places are world meters.
export interface Jardin {
  id: string
  x: number
  z: number
  radio: number
  /** One point, lon and lat, inside each block of the garden. */
  puntos: readonly P2[]
  sendas: readonly { pts: readonly P2[]; w: number }[]
  copas: number
  tipos: readonly Species[]
  alto: readonly [number, number]
  faroles: readonly P2[]
  semilla: number
  /** Round places with no trees: x, z, radius. */
  claros?: readonly (readonly [number, number, number])[]
  extra?(k: Kit, fino: boolean): void
}
const SENDA = pintura('#c9bfae', 1)
const SENDA_LEJOS = pintura('#b3aa9b', 1)
const CESPED: Pintura = pintura('#6f8a3e', 1)

export function jardin(city: City, j: Jardin): Hito {
  const o = ([x, z]: P2): P2 => [x - j.x, z - j.z]
  const manzanas = j.puntos.map(([lon, lat]) => manzanaEn(city, lon, lat))
  const bordes = manzanas.map((m) => contorno(m).map(o))
  const sendas = j.sendas.map((s) => ({ pts: s.pts.map(o), w: s.w }))
  const claros = [...(j.claros ?? []).map(([x, z, r]) => [x - j.x, z - j.z, r] as const), ...sendas.flatMap(({ pts, w }) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i]
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)
    return Array.from({ length: n + 1 }, (_, q) => [a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, w / 2 + 2] as const)
  }))]
  const faroles = j.faroles.map(o)
  const area = (p: readonly P2[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
  const total = bordes.reduce((s, b) => s + area(b), 0)
  const suelo = (k: Kit, fino: boolean) => {
    for (const b of bordes) k.piso(fino ? 'grass' : 'liso', b, 0.18, fino ? PASTO : CESPED)
    for (const [i, s] of sendas.entries()) camino(k, fino ? 'concrete' : 'liso', s.pts, [s.w], fino ? SENDA : SENDA_LEJOS, 0.2 + i * 0.003)
    j.extra?.(k, fino)
  }
  return {
    id: j.id, x: j.x, z: j.z, giro: 0, radio: j.radio, cercania: 0.6, manzanas,
    luces: j.faroles.slice(0, 8).map(([x, z]) => ({ x, z, radius: 15, color: '#ffd7a0', power: 0.8 })),
    lejos(k) {
      suelo(k, false)
      for (const [i, b] of bordes.entries()) copasLejos(k, encoger(b, 3), Math.round((j.copas * area(b)) / total), claros, seeded(j.semilla + i))
    },
    *cerca(k) {
      suelo(k, true)
      yield
      for (const [i, b] of bordes.entries()) arboleda(k, encoger(b, 3), Math.round((j.copas * area(b)) / total), claros, j.tipos, seeded(j.semilla + i), [...j.alto])
      for (const [x, z] of faroles) { farol(k, x, z, 0.2); if (bordes.some((b) => dentro(x, z + 2.5, b))) banco(k, x, z + 2.5, -Math.PI / 2, 0.2) }
      yield
    },
  }
}
