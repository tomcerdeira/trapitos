import type { Box } from '../../cars/types'
import type { Vec2 } from '../../core/types'
import { nearest } from '../../people/solid'
import { cuadraOf, doorstep } from '../../play/cuadra'
import { BARRIOS } from '../../rules'
import type { City } from '../city'

export const ROOM = 2.5
/** From the player back to the camera at full arm. */
const BACK = [0, 0.75, 1.5, 2.25, 3, 3.75, 4.6]
const FAR = 14

const paths = new WeakMap<City, Vec2[][]>()
/** For each place, the points from where the day starts back to its first camera. */
function startsOf(city: City): Vec2[][] {
  const known = paths.get(city)
  if (known) return known
  const found = BARRIOS.map((b) => {
    const { x, z, heading } = doorstep(city, cuadraOf(city, b))
    return BACK.map((d) => ({ x: x - Math.sin(heading) * d, z: z - Math.cos(heading) * d }))
  })
  paths.set(city, found)
  return found
}
export const startNear = (city: City, p: Vec2): Vec2[] => startsOf(city).find(([q]) => Math.hypot(q.x - p.x, q.z - p.z) < FAR) ?? []
export const atStart = (city: City, p: Vec2, boxes: readonly Box[] = []): boolean =>
  startNear(city, p).some((q) => [p, ...boxes.map((b) => nearest(b, q.x, q.z))].some((c) => Math.hypot(c.x - q.x, c.z - q.z) < ROOM))
