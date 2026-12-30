import type { City, Edge } from '../city/city'
import { ARRIVALS } from '../people/arrivals'
import { cuadraOf } from '../play/cuadra'
import { type Barrio, type BarrioId, BARRIOS } from '../rules'

export interface Place { barrio: Barrio; edge: Edge; via?: (typeof ARRIVALS)[BarrioId] }

/** A match needs 120 m of street, about as wide as the one in La Boca. Where the block of the solo game is not like that, this is one close to it. */
const STREETS: Partial<Record<BarrioId, [number, number]>> = {
  mataderos: [-6087, 5409], palermo: [1870, -4292], recoleta: [3434, -3474], obelisco: [4730, -1451],
}
const VIA_REACH = 600

/** Everybody in a room goes to the same place, because the room picks it. */
export function placeOf(city: City, roomId: string): Place {
  const barrio = BARRIOS[parseInt(roomId, 16) % BARRIOS.length]
  const at = STREETS[barrio.id]
  const edge = at ? city.nearestEdge(...at)! : cuadraOf(city, barrio).edge
  const via = ARRIVALS[barrio.id], middle = city.pointOn(edge, edge.length / 2)
  return { barrio, edge, via: Math.hypot(via.x - middle.x, via.z - middle.z) < VIA_REACH ? via : undefined }
}
