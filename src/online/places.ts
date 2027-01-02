import type { City, Edge } from '../city/city'
import { ARRIVALS } from '../people/arrivals'
import { cuadraOf } from '../play/cuadra'
import { type BarrioId, barrioById } from '../rules'
import { ARENAS, floorOf, type Frame } from './arenas'
import type { ArenaMap, GameId } from './socket'

interface Site { id: BarrioId; name: string; frame: Frame; via?: (typeof ARRIVALS)[BarrioId] }
export interface Block extends Site { kind: 'cuadra'; edge: Edge }
export interface Field extends Site, ArenaMap { kind: 'cancha'; floor: City['floor']; halfLength: number; halfWidth: number }
export type Place = Block | Field

/** A match needs 120 m of street, about as wide as the one in La Boca. Where the block of the solo game is not like that, this is one close to it. */
const STREETS: Partial<Record<BarrioId, [number, number]>> = {
  mataderos: [-6087, 5409], palermo: [1870, -4292], recoleta: [3434, -3474], obelisco: [4730, -1451],
}
const VIA_REACH = 600

export function placeOf(city: City, id: BarrioId, game: GameId, { poles, cars, pads, lanes, walls }: Partial<ArenaMap>): Place {
  if (game === 'captura-el-trapo') {
    const arena = ARENAS[id]!
    return { id, name: arena.spot, frame: arena, via: ARRIVALS[id], kind: 'cancha', floor: floorOf(arena), halfLength: arena.halfLength, halfWidth: arena.halfWidth, poles: poles!, cars: cars!, pads: pads!, lanes: lanes!, walls: walls! }
  }
  const barrio = barrioById(id), at = STREETS[id]
  const edge = at ? city.nearestEdge(...at)! : cuadraOf(city, barrio).edge
  const via = ARRIVALS[id], middle = city.pointOn(edge, edge.length / 2)
  return { id, name: barrio.name, kind: 'cuadra', edge, frame: { ...middle, turn: Math.atan2(-edge.dz, edge.dx) }, via: Math.hypot(via.x - middle.x, via.z - middle.z) < VIA_REACH ? via : undefined }
}
