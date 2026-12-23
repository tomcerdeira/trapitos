import type * as THREE from 'three'
import type { Frame, System, Vec2 } from '../core/types'
import type { Puesta } from '../ropa'
import type { Box, Car } from '../cars/types'
import type { Baked } from './bake'
import type { Seat } from './camera'
import type { FolkName } from './clips'
import type { Slot } from '../city/slots'

export type Gesture = 'silbar' | 'dale' | 'adelante' | 'izquierda' | 'derecha' | 'ahi' | 'cobrar' | 'festejo' | 'bronca' | 'latigazo' | 'charla' | 'mate'
export type PlayerMode = 'libre' | 'guiar' | 'quieto' | 'manejar'

export interface Player extends System {
  readonly pos: THREE.Vector3
  heading: number
  readonly speed: number
  mode: PlayerMode
  /** A gesture. Guiding ones are held while requested every frame; the rest run once. */
  gesture(g: Gesture): void
  /** Looks toward a point while not walking. */
  face(p: Vec2 | null): void
  /** Got hit from `from`: bends over, steps back and loses control for a moment. */
  hurt(from: Vec2): void
  /** Hands up, ready to fight. */
  guard(on: boolean): void
  /** Turns to `at` and steps in, to hit it. */
  lunge(at: Vec2): void
  teleport(x: number, z: number, heading: number): void
  /** Trapo and sneakers from 0 to 4 according to upgrades, and the clothes worn. */
  setGear(trapo: number, zapatillas: number, puesta?: Puesta): void
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export type NpcRole = 'peaton' | 'chorro' | 'rival' | 'policia' | 'conductor' | 'jefe'
export interface Npc { readonly id: number; role: NpcRole; x: number; z: number; heading: number; readonly root: THREE.Object3D; mood: 'camina' | 'corre' | 'quieto' | 'trabaja' | 'golpe' | 'festeja' | 'habla' | 'guardia' | 'trapazo' | 'cae' }
export interface Crowd extends System {
  /** Pedestrians that walk on their own along the sidewalks around `focus`. */
  setDensity(n: number): void
  positions(): Vec2[]
  /** Match day: most of the new pedestrians are fans on the way to `goal`, or back from it. null is an ordinary day. */
  setFans(goal: (Vec2 & { away: boolean }) | null): void
  /** Animated body of a character, once it is ready. */
  baked(name: FolkName): Baked | null
  /** A character controlled by the game. */
  spawn(role: NpcRole, x: number, z: number): Npc
  /** Walks or runs avoiding walls and cars. Returns true on arrival. */
  goTo(npc: Npc, to: Vec2, speed: number): boolean
  /** Moves a character without walking: it gives ground or steps in. */
  push(npc: Npc, dx: number, dz: number): void
  /** Dust that a hit knocks out. */
  burst(at: Vec2 & { y: number }, dir: Vec2): void
  remove(npc: Npc): void
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export interface CameraRig {
  update(f: Frame, look: { dx: number; dy: number; zoom: number }): void
  /** Behind the player, with spring and wall collision. */
  follow(p: Player): void
  /** Low, cinematic framing: the car, the spot, the curb and the player are visible. */
  guide(p: Player, car: Car, slot: Slot): void
  drive(car: Car): void
  /** Slow orbit over the city. */
  sky(center: Vec2, altitude: number): void
  /** Flies from where it is to behind the player, without a cut. With `via` it first passes by that place, at `y` meters of height. Resolves on arrival. */
  dive(p: Player, seconds: number, via?: Vec2 & { y: number }): Promise<void>
  /** Rises, crosses the city and descends at another point. `mid` is called at the highest point. */
  travel(p: Player, to: Vec2 & { heading: number }, mid: () => void): Promise<void>
  /** Goes to look at something from a seat, over the roofs. Resolves on arrival. */
  watch(seat: Seat): Promise<void>
  /** Comes back from the seat to behind the player. */
  leave(p: Player): Promise<void>
  /** Camera heading: movement is relative to this. */
  readonly yaw: number
  /** Someone to keep in frame while following the player: the camera turns to them on its own. */
  foe: Vec2 | null
  shake(k: number): void
  /** Directional hit (from the hitter to the receiver): the camera gives way to that side and comes back. `k` from 0 to 1. */
  punch(dir: Vec2, k: number): void
  free(on: boolean): void
}
