import type { City } from '../city/city'
import { slotsOf } from '../city/slots'
import { ARRIVALS } from '../people/arrivals'
import type { Barrio, BarrioId } from '../rules'
import { type Cuadra, near } from './world'

/** Sidewalk point where each day starts: next to the famous place, with a clear view of it. */
const START: Record<BarrioId, [number, number]> = {
  boca: [6375.31, 2712.66], santelmo: [5586, 461], palermo: [2161, -4992], nunez: [-1548, -7871],
  recoleta: [3586, -3643], madero: [6400, -707], mataderos: [-6308, 4712], obelisco: [4811, -1433],
}
/** Half of the longest block: farther spots are not yours. */
const REACH = 100

export function cuadraOf(city: City, barrio: Barrio): Cuadra {
  const [x, z] = START[barrio.id]
  const edge = city.nearestEdge(x, z)!
  const at = city.pointOn(edge, city.onEdge(edge, x, z).t)
  return { barrio, edge, slots: slotsOf(city, edge).filter((s) => near(s, at) < REACH), ...at }
}

/** Where the trapito appears, looking at the famous place. La Boca looks down its painted street instead. */
export function doorstep(city: City, c: Cuadra): { x: number; z: number; heading: number } {
  const e = c.edge
  const { t, side } = city.onEdge(e, ...START[c.barrio.id])
  const p = city.pointOn(e, t, Math.sign(side) * (e.road / 2 + 0.9))
  const to = ARRIVALS[c.barrio.id]
  const k = e.dx > 0 ? 1 : -1
  return { ...p, heading: c.barrio.id === 'boca' ? Math.atan2(e.dx * k, e.dz * k) : Math.atan2(to.x - p.x, to.z - p.z) }
}
