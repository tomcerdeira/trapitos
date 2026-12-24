import type { Rng } from '../../rules'
import { toMeters } from '../city'
import { STYLE, type StyleId } from './styles'

/** A possible style in a zone: weight and floors above the ground floor. */
interface Choice { style: StyleId; weight: number; min: number; max: number }
export interface Zone {
  name: string
  choices: Choice[]
  /** Multiplies the width of the lots. */
  wide: number
  shops: number
  /** 0 pristine, 1 badly worn. */
  wear: number
  /** Patios with grass, trees and pools. */
  green: number
  palette: 'boca' | 'casco' | 'paris' | 'gris' | 'barrio' | 'soho' | 'norte'
  /** What people put on the front: pots by the door and on balconies, flower boxes under windows, chairs outside, awnings over shops. */
  life: { pots: number; boxes: number; seats: number; awnings: number }
}

const { chapa, colonial, frances, racional, balconero, vidrio, dock, ph, galpon } = STYLE
const c = (style: StyleId, weight: number, min: number, max: number): Choice => ({ style, weight, min, max })
const zone = (name: string, palette: Zone['palette'], wide: number, shops: number, wear: number, green: number, choices: Choice[], pots: number, boxes: number, seats: number, awnings: number): Zone => ({ name, palette, wide, shops, wear, green, choices, life: { pots, boxes, seats, awnings } })

const BOCA = zone('boca', 'boca', 1, 0.42, 0.45, 0.25, [c(chapa, 9, 1, 2), c(colonial, 1.6, 0, 1), c(ph, 1.4, 0, 1), c(racional, 0.4, 2, 4), c(galpon, 0.35, 0, 0)], 0.6, 0.54, 0.6, 0.45)
const CASCO = zone('casco', 'casco', 1, 0.5, 0.65, 0.2, [c(colonial, 6, 0, 2), c(frances, 1, 2, 3), c(racional, 0.9, 3, 7), c(ph, 1, 0, 1)], 0.45, 0.32, 0.35, 0.6)
const CENTRO = zone('centro', 'gris', 1.35, 0.85, 0.5, 0.05, [c(racional, 4, 8, 18), c(frances, 3.4, 5, 9), c(vidrio, 0.55, 10, 22), c(colonial, 0.35, 1, 2)], 0.3, 0.12, 0, 0.7)
const ONCE = zone('once', 'gris', 1.1, 0.75, 0.6, 0.12, [c(racional, 3.6, 5, 11), c(frances, 2.3, 3, 6), c(colonial, 1.3, 1, 2), c(balconero, 1.1, 7, 12)], 0.3, 0.16, 0.12, 0.65)
const RECOLETA = zone('recoleta', 'paris', 1.3, 0.4, 0.15, 0.4, [c(frances, 5, 4, 7), c(racional, 1.7, 7, 12), c(balconero, 1.1, 8, 14)], 0.6, 0.3, 0, 0.85)
const PALERMO = zone('palermo', 'soho', 1.05, 0.5, 0.3, 0.6, [c(balconero, 1.6, 5, 11), c(racional, 1.9, 4, 9), c(colonial, 1.8, 0, 1), c(ph, 2, 0, 1), c(frances, 0.7, 2, 4)], 0.65, 0.45, 0.2, 0.85)
const NORTE = zone('norte', 'norte', 1.5, 0.5, 0.15, 0.8, [c(balconero, 5, 8, 20), c(racional, 2, 5, 11), c(ph, 1.6, 0, 1)], 0.6, 0.4, 0, 0.75)
const MEDIO = zone('medio', 'gris', 1.1, 0.5, 0.4, 0.4, [c(racional, 2.2, 3, 9), c(balconero, 1.8, 5, 11), c(ph, 3.4, 0, 1), c(colonial, 1, 0, 1)], 0.4, 0.25, 0.15, 0.55)
const DOCKS = zone('docks', 'paris', 3.4, 0.7, 0.1, 0.3, [c(dock, 1, 3, 3)], 0.6, 0, 0, 0.8)
const TORRES = zone('torres', 'gris', 2.7, 0.5, 0.02, 0.9, [c(vidrio, 3, 14, 40), c(balconero, 2, 10, 26)], 0.5, 0, 0, 0.6)
const BARRIO = zone('barrio', 'barrio', 1, 0.32, 0.5, 0.6, [c(ph, 7.5, 0, 1), c(colonial, 1, 0, 0), c(racional, 0.9, 2, 4), c(galpon, 0.55, 0, 0), c(balconero, 0.22, 4, 8)], 0.5, 0.36, 0.45, 0.55)
const FABRIL = zone('fabril', 'barrio', 1.5, 0.15, 0.85, 0.3, [c(galpon, 4, 0, 1), c(ph, 4, 0, 1), c(racional, 0.5, 1, 3)], 0.3, 0.15, 0.3, 0.4)

const PLACES: [Zone, number, number, number][] = [
  [BOCA, -58.363, -34.6345, 950], [FABRIL, -58.375, -34.647, 900], [FABRIL, -58.402, -34.652, 1100],
  [CASCO, -58.3725, -34.6205, 800], [CASCO, -58.378, -34.6275, 800], [ONCE, -58.3855, -34.62, 700],
  [CENTRO, -58.376, -34.604, 950], [CENTRO, -58.3816, -34.6037, 800], [CENTRO, -58.3745, -34.5975, 650],
  [ONCE, -58.395, -34.6075, 1000], [ONCE, -58.407, -34.6075, 900], [RECOLETA, -58.393, -34.5905, 1050], [RECOLETA, -58.385, -34.593, 600], [ONCE, -58.404, -34.596, 800],
  [PALERMO, -58.4117, -34.584, 900], [PALERMO, -58.427, -34.586, 1300], [NORTE, -58.418, -34.5785, 800], [NORTE, -58.437, -34.5745, 900],
  [NORTE, -58.4575, -34.5615, 1300], [NORTE, -58.4498, -34.5525, 900], [NORTE, -58.463, -34.549, 900], [MEDIO, -58.486, -34.574, 1000],
  [MEDIO, -58.44, -34.619, 1300], [MEDIO, -58.42, -34.614, 900], [MEDIO, -58.446, -34.599, 900], [MEDIO, -58.463, -34.628, 900],
  [DOCKS, -58.3668, -34.6125, 330], [DOCKS, -58.3672, -34.606, 330], [TORRES, -58.361, -34.6135, 520], [TORRES, -58.361, -34.606, 480], [TORRES, -58.36, -34.62, 420],
]
const SPOTS = PLACES.map(([zone, lon, lat, r]) => ({ zone, r, ...toMeters(lon, lat) }))

/** Dominant zone of a block. Borders between barrios blend block by block. */
export function zoneAt(x: number, z: number, rng: Rng): Zone {
  let [best, d] = [BARRIO, 1 + rng() * 0.2]
  for (const s of SPOTS) {
    const q = Math.hypot(s.x - x, s.z - z) / s.r + rng() * 0.18
    if (q < d) { d = q; best = s.zone }
  }
  return best
}

export function choose(zone: Zone, rng: Rng, avenue: boolean): { style: StyleId; floors: number } {
  const total = zone.choices.reduce((s, k) => s + k.weight * lean(k, avenue), 0)
  let r = rng() * total
  const pick = zone.choices.find((k) => (r -= k.weight * lean(k, avenue)) <= 0) ?? zone.choices[0]
  // Most near the minimum and a few quite tall: that breaks up the skyline
  const span = Math.pow(rng(), avenue ? 0.8 : 1.5) * (pick.max - pick.min + 0.99)
  return { style: pick.style, floors: Math.floor(pick.min + span) }
}
/** On avenues the tall buildings dominate. */
const lean = (k: Choice, avenue: boolean) => (avenue && k.max >= 4 ? 3 : 1)
