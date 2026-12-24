import { type BarrioId, BARRIOS } from '../../rules'
import { type City, type Edge, toMeters } from '../city'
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

export type Species = 'platano' | 'jacaranda' | 'tipa' | 'borracho'
export function speciesFor(zone: BarrioId | null, avenue: boolean, street: number, roll: number): Species {
  const v = roll < 0.12 ? hash(roll * 977 + street) : hash(street * 3 + 1)
  if (zone === 'palermo' || zone === 'recoleta') return v < 0.55 ? 'jacaranda' : v < 0.75 ? 'tipa' : v < 0.88 ? 'borracho' : 'platano'
  if (zone === 'obelisco') return v < 0.4 ? 'jacaranda' : v < 0.7 ? 'platano' : 'borracho'
  if (avenue) return v < 0.35 ? 'platano' : v < 0.6 ? 'tipa' : v < 0.82 ? 'jacaranda' : 'borracho'
  return v < 0.62 ? 'platano' : v < 0.8 ? 'tipa' : 'jacaranda'
}
export const isOldTown = (zone: BarrioId | null): boolean => zone === 'santelmo' || zone === 'boca'
