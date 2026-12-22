import { type City, toMeters } from '../city/city'
import { slotsOf } from '../city/slots'
import type { Barrio, BarrioId } from '../rules'
import { type Cuadra, near } from './world'

/** What the trapito works near in each barrio: the first view should be the postcard. */
const POSTAL: Record<BarrioId, [number, number]> = {
  boca: [-58.3627, -34.6388], santelmo: [-58.3716, -34.6205], palermo: [-58.413, -34.5735], nunez: [-58.4498, -34.5475],
  recoleta: [-58.391, -34.5872], madero: [-58.3635, -34.6085], mataderos: [-58.503, -34.6585], obelisco: [-58.3828, -34.6037],
}

/** Each barrio's block: the nearby stretch with the most spots, without being a huge avenue. */
export function cuadraOf(city: City, barrio: Barrio): Cuadra {
  const at = toMeters(...POSTAL[barrio.id])
  const wide = barrio.id === 'obelisco' ? 40 : 24
  const score = (id: number) => {
    const e = city.edges[id]
    const mid = city.pointOn(e, e.length / 2)
    return slotsOf(city, e).length - near(mid, at) / 22
  }
  const options = city.edgesNear(at.x, at.z, 260).filter((e) => e.width < wide && e.length < 190 && slotsOf(city, e).length >= 8)
  const edge = options.sort((p, q) => score(q.id) - score(p.id))[0] ?? city.nearestEdge(at.x, at.z, 500)!
  const mid = city.pointOn(edge, edge.length / 2)
  return { barrio, edge, slots: slotsOf(city, edge), x: mid.x, z: mid.z }
}

/** Where the trapito appears: on the west sidewalk with the afternoon sun behind, facing the lit facades. */
export function doorstep(city: City, c: Cuadra): { x: number; z: number; heading: number } {
  const e = c.edge
  const p = city.pointOn(e, e.length * 0.5, (e.dz > 0 ? 1 : -1) * (e.road / 2 + 0.9))
  const k = e.dx > 0 ? 1 : -1
  return { ...p, heading: Math.atan2(e.dx * k, e.dz * k) }
}
