import * as THREE from 'three'
import type { City } from '../city/city'
import type { Vec2 } from '../core/types'
import type { Seat } from '../people/camera'
import { pointIn } from './arenas'
import type { Grid } from './grid'
import type { Field } from './places'
import type { Position, Team } from './socket'

/** Where each player stands: meters from the pole to the middle of the arena, and to the side. */
const WINNERS = [[1.7, 0], [1.1, 1.4], [1.1, -1.4], [0.7, -2.7]] as const
const LOSERS = [[0.5, 3.1], [-0.5, 4], [0.7, 4.3], [-1.4, 3]] as const
const NEAR = [[0, 0], [0.7, 0], [0, 0.7], [0, -0.7], [1.4, 0], [1.4, 0.7], [1.4, -0.7], [2.1, 0], [2.8, 0]] as const
const ROOM = 0.4
const CAMERA = { far: 8.5, near: 5, high: 1.5, turns: 0.16, fov: 46 }
const ANGLES = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6] as const
/** The result covers the left of a wide screen. */
const RESULT_SHIFT = 1.3

/** The winners around their pole, the others next to them, and a camera in front. */
export function podium(city: City, { frame, poles }: Field, grid: Grid, team: Team, winners: readonly number[], losers: readonly number[]) {
  const pole = poles[team], ahead = -Math.sign(pole.x)
  const world = ({ x, z }: Vec2, up: number) => { const at = pointIn(frame, x, z); return new THREE.Vector3(at.x, city.groundAt(at.x, at.z) + up, at.z) }
  const from = (front: number, side: number): Vec2 => ({ x: pole.x + ahead * front, z: pole.z + side })
  /** A point in front of the winners, and how far from there nothing stops the eye. */
  const line = (angle: number, far: number) => from(0.8 + Math.cos(angle) * far, Math.sin(angle) * far)
  const clear = (angle: number) => { let far = CAMERA.far; while (far > CAMERA.near && !grid.isClear(line(angle, 1.2), line(angle, far))) far -= 0.5; return far }
  const { angle, far } = ANGLES.map(angle => ({ angle, far: clear(angle) })).reduce((best, one) => one.far > best.far ? one : best)
  const middle = world(from(0.8, 0), CAMERA.high), front = world(line(angle, 1), CAMERA.high).sub(middle).setY(0).normalize()
  const right = new THREE.Vector3(front.z, 0, -front.x)
  const side = Math.sign(world(from(0.8, 1), 0).sub(middle).dot(right))
  const taken: Vec2[] = []
  const isGood = (at: Vec2) => [[0, 0], [ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].every(([x, z]) => grid.isFree({ x: at.x + x, z: at.z + z })) && taken.every(one => Math.hypot(one.x - at.x, one.z - at.z) > 0.9)
  const stand = (seats: readonly number[], spots: readonly (readonly [number, number])[]) => seats.map((seat, i): Position => {
    const [far, wide] = spots[i], tries = NEAR.map(([x, z]) => from(far + x, (wide + z) * side)), at = tries.find(isGood) ?? tries[0]
    taken.push(at)
    return { seat, ...at, heading: ahead > 0 ? 0 : Math.PI, connected: true }
  })
  const players = [...stand(winners, WINNERS), ...stand(losers, LOSERS)]
  const since = performance.now()
  const shot: Seat['view'] = view => {
    const seconds = (performance.now() - since) / 1000, turn = CAMERA.turns * Math.sin(seconds * 0.35)
    const away = far * (1 - 0.14 * (1 - Math.exp(-seconds * 0.5)))
    view.pos.copy(middle).addScaledVector(front, away * Math.cos(turn)).addScaledVector(right, away * Math.sin(turn))
    view.look.copy(middle).addScaledVector(right, innerWidth > innerHeight ? -RESULT_SHIFT : 0)
    view.look.y += 0.45
    view.fov = CAMERA.fov
  }
  return { players, shot }
}
