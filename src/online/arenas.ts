import type { City } from '../city/city'
import type { Vec2 } from '../core/types'
import { insideBuilding, overlaps, type NearBoxes } from '../people/solid'
import type { BarrioId } from '../rules'

/** The x axis of an arena goes from one pole to the other. `turn` is its angle, as in the landmarks. */
export interface Frame { x: number; z: number; turn: number }
/** `floor` is the height of a floor that is not the street. */
interface Arena extends Frame { spot: string; halfLength: number; halfWidth: number; floor?: number }

/** The spots of Captura el trapo. The room server has the map of each one in `maps.ts`. After a change here, or in one of these landmarks, run `bun run dev`, go there and copy the answer of `arenaMap('boca')` in the console. */
export const ARENAS: Partial<Record<BarrioId, Arena>> = {
  boca: { spot: 'La Bombonera', x: 6339, z: 2306, turn: -1.10939, halfLength: 52, halfWidth: 32, floor: 0.25 },
  nunez: { spot: 'El Monumental', x: -1433, z: -7757, turn: -1.75159, halfLength: 52, halfWidth: 32, floor: 0.25 },
  obelisco: { spot: 'El Obelisco', x: 4805, z: -1256, turn: 0, halfLength: 48, halfWidth: 32 },
  santelmo: { spot: 'Plaza Dorrego', x: 5702, z: 611.5, turn: 0, halfLength: 40, halfWidth: 27 },
  palermo: { spot: 'El Planetario', x: 2079.5, z: -5067.5, turn: -Math.PI / 4, halfLength: 53, halfWidth: 32, floor: 0.19 },
  recoleta: { spot: 'La Floralis', x: 3676, z: -3722, turn: 0, halfLength: 48, halfWidth: 32, floor: 0.19 },
  mataderos: { spot: 'La Feria de Mataderos', x: -6048.96, z: 5280.96, turn: -Math.PI / 4, halfLength: 46, halfWidth: 32 },
}

export const pointIn = ({ x, z, turn }: Frame, along: number, across: number): Vec2 =>
  ({ x: x + Math.cos(turn) * along + Math.sin(turn) * across, z: z - Math.sin(turn) * along + Math.cos(turn) * across })

export function placeIn({ x, z, turn }: Frame, p: Vec2) {
  const [dx, dz, c, s] = [p.x - x, p.z - z, Math.cos(turn), Math.sin(turn)]
  return { along: dx * c - dz * s, across: dx * s + dz * c }
}

export const floorOf = (arena: Arena) => arena.floor === undefined ? null : {
  y: arena.floor,
  holds(p: Vec2) {
    const { along, across } = placeIn(arena, p)
    return Math.abs(along) <= arena.halfLength && Math.abs(across) <= arena.halfWidth
  },
}

export const CELL = 0.5
const BODY = 0.3

/** One bit for each half meter, row by row. A 1 is a wall. */
export function mapOf(city: City, arena: Arena, near: NearBoxes): string {
  const columns = arena.halfLength * 2 / CELL, rows = arena.halfWidth * 2 / CELL
  const bytes = new Uint8Array(Math.ceil(columns * rows / 8))
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const { x, z } = pointIn(arena, (column + 0.5) * CELL - arena.halfLength, (row + 0.5) * CELL - arena.halfWidth)
    const isWall = insideBuilding(city, x, z, BODY) || city.shore({ x, z }, BODY).hit || near(x, z, 3).some(b => overlaps(b, x, z, BODY))
    const i = row * columns + column
    if (isWall) bytes[i >> 3] |= 1 << (i & 7)
  }
  return btoa(String.fromCharCode(...bytes))
}
