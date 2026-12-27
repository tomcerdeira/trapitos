import { type BarrioId, BARRIOS } from '../../rules'
import { type City, type Edge, toMeters } from '../city'
import { CENSO } from './censo'
import { hash } from './noise'

const CENTERS = BARRIOS.map((b) => ({ id: b.id, ...toMeters(b.lon, b.lat) }))
const REACH = 1100

export function barrioAt(x: number, z: number): BarrioId | null {
  let best: BarrioId | null = null
  let d = REACH
  for (const c of CENTERS) { const q = Math.hypot(c.x - x, c.z - z); if (q < d) { d = q; best = c.id } }
  return best
}

export const nights = {
  boca:      { warm: '#ff9149', cool: '#ffe1a3', until: 22.5 },
  mataderos: { warm: '#ffac57', cool: '#ffdbad', until: 20.5 },
  santelmo:  { warm: '#ffbc72', cool: '#ffecc0', until: 23 },
  palermo:   { warm: '#ff9282', cool: '#ebccff', until: 24 },
  nunez:     { warm: '#ffcd91', cool: '#d3eaff', until: 21.5 },
  recoleta:  { warm: '#ffcf99', cool: '#fff1db', until: 22 },
  madero:    { warm: '#ffdbb4', cool: '#b7dcff', until: 23.5 },
  obelisco:  { warm: '#ffaa65', cool: '#d9daff', until: 24 },
} satisfies Record<BarrioId, { warm: string; cool: string; until: number }>

export const isAvenue = (e: Edge): boolean => e.width >= 22
export function isCobble(city: City, e: Edge): boolean {
  const p = city.nodes[e.a]
  const zone = barrioAt(p.x, p.z)
  const luck = hash(e.street + 5)
  if (zone === 'santelmo') return e.width < 14.5
  if (zone === 'boca') return e.width < 16.5 && luck < 0.72
  return e.width < 18 && luck < 0.07
}

export const SPECIES = ['platano', 'jacaranda', 'tipa', 'borracho', 'fresno', 'ficus'] as const
export type Species = (typeof SPECIES)[number]
type Mix = readonly (readonly [Species, number])[]
const STREET: Mix = [['fresno', 0.5], ['platano', 0.72], ['ficus', 0.86], ['tipa', 0.94], ['jacaranda', 1]]
const PARK: Mix = [['tipa', 0.3], ['platano', 0.5], ['fresno', 0.66], ['ficus', 0.8], ['borracho', 0.9], ['jacaranda', 1]]
const pick = (mix: Mix, v: number): Species => mix.find(([, until]) => v < until)![0]
export const parkTree = (roll: number): Species => pick(PARK, roll)
const digit = (at: number): number => { const c = CENSO.charCodeAt(at); return c > 96 ? c - 71 : c > 64 ? c - 65 : c > 47 ? c + 4 : c === 45 ? 62 : 63 }
/** The tree the real street has here, or null where it has none. `roll` 0 to 1. */
export function streetTree(edge: Edge | null, street: number, roll: number): Species | null {
  if (!edge || CENSO[edge.id * 2] === '.') return pick(STREET, roll < 0.2 ? hash(roll * 977 + street) : hash(street * 3 + 1))
  const [pair, much] = [digit(edge.id * 2), digit(edge.id * 2 + 1)]
  const fill = (much >> 2) / 3
  if (roll >= fill) return null
  return SPECIES[roll / fill < ((much & 3) + 0.5) / 4 ? pair >> 3 : pair & 7]
}
export const isOldTown = (zone: BarrioId | null): boolean => zone === 'santelmo' || zone === 'boca'
