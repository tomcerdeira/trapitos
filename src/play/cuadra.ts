import { type City, toMeters } from '../city/city'
import { slotsOf } from '../city/slots'
import type { Barrio, BarrioId } from '../rules'
import { type Cuadra, near } from './world'

/** Cerca de qué trabaja el trapito en cada barrio: que la primera vista sea la postal. */
const POSTAL: Record<BarrioId, [number, number]> = {
  boca: [-58.3627, -34.6388], santelmo: [-58.3716, -34.6205], palermo: [-58.413, -34.5735], nunez: [-58.4498, -34.5475],
  recoleta: [-58.391, -34.5872], madero: [-58.3635, -34.6085], mataderos: [-58.503, -34.6585], obelisco: [-58.3828, -34.6037],
}

/** La cuadra de cada barrio: el tramo cercano con más lugares, sin que sea una avenida enorme. */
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

/** Dónde aparece el trapito: en la vereda del oeste y con el sol de la tarde a la espalda, frente a las fachadas iluminadas. */
export function doorstep(city: City, c: Cuadra): { x: number; z: number; heading: number } {
  const e = c.edge
  const p = city.pointOn(e, e.length * 0.5, (e.dz > 0 ? 1 : -1) * (e.road / 2 + 0.9))
  const k = e.dx > 0 ? 1 : -1
  return { ...p, heading: Math.atan2(e.dx * k, e.dz * k) }
}
