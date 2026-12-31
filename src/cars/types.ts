import type { Matrix4 } from 'three'
import type { LateModel } from '../assets'
import type { Roads } from './lanes'
import type { Piel } from './piel'
import type { VehicleKey, VehicleModel } from './vehicles'
import type { BotinId } from '../ventas'
import type { CarKind, CarPlan } from '../rules'
import type { Frame, Glow, System, Vec2 } from '../core/types'
import type { Edge } from '../city/city'
import type { Slot } from '../city/slots'

export type Reaction = 'ask' | 'angry' | 'pay' | 'refuse'
export type CarState = 'transito' | 'busca' | 'llega' | 'listo' | 'guiado' | 'estacionado' | 'sale' | 'manejado'
/** 'busca' circles around; 'llega' goes to the spot; 'listo' waits beside the spot ahead; 'guiado' obeys the trapo. */
export interface Car {
  readonly id: number
  plan: CarPlan
  x: number
  z: number
  heading: number
  speed: number
  state: CarState
  slot: Slot | null
}
/** Trapo signals, from -1 to 1. `back` 1 = "dale" (reverse). `turn` 1 = the car's tail goes to the car's right. */
export interface TrapoCommand { back: number; turn: number; /** Curve the driver adds alone, 1/m. */ wobble?: number }
export interface GuideState {
  progress: number
  kerb: number
  rear: number
  front: number
  angle: number
  bumps: number
  bumped: boolean
  blind: boolean
  sliding: boolean
  /** How far the driver is drifting from the ideal line, -1 to 1: the requested correction is the opposite. */
  drift: number
}
export interface DriveInput { throttle: number; steer: number; brake: boolean }
export interface Box { x: number; z: number; heading: number; halfLen: number; halfWidth: number; low?: boolean; loose?: boolean; top?: number }

export interface Traffic extends System {
  readonly roads: Roads
  readonly cars: readonly Car[]
  carAt(slotId: string): Car | null
  /** The car of that slot, already driven to that point. If you left it there, that same one. */
  driven(slotId: string, at: Vec2 & { heading: number }): Car | null
  isFree(slot: Slot): boolean
  /** Parked where traffic drives: its driver must take it away soon. */
  blocks(car: Car): boolean
  boxesNear(x: number, z: number, r: number): Box[]
  setPedestrians(list: readonly Vec2[]): void
  setDemand(x: number, z: number, n: number): void
  keepFree(slots: readonly Slot[]): void
  /** Nobody parks in the `empty` ones. */
  prepare(edge: Edge, cars: readonly { plan: CarPlan; slot: Slot }[], empty?: readonly Slot[]): void
  fill(slots: readonly Slot[]): void
  setRush(k: number): void
  loadLate(names?: readonly LateModel[]): Promise<void>
  /** Draws only these, and no other car. The online game moves them. */
  parade(key: VehicleKey | null, poses: readonly (Vec2 & { heading: number; speed: number })[], f: Frame): void
  /** An event must ask this before it calls a late car: without its model, the car throws. */
  has(what: CarKind | 'grua'): boolean
  spawnSeeker(plan: CarPlan, slot: Slot): Car
  /** A new car, already stopped beside its slot. */
  stage(plan: CarPlan, slot: Slot): Car
  /** Another screen moves this car. */
  pose(car: Car, at: Vec2 & { heading: number; speed: number; steer: number }): void
  /** This screen moves the car from now on, from where it is. */
  resume(car: Car, progress: number, drift: number): void
  steerOf(car: Car): number
  call(car: Car, slot: Slot): void
  startGuide(car: Car): void
  guide(car: Car, cmd: TrapoCommand, dt: number): GuideState
  park(car: Car): void
  react(car: Car, mood: Reaction): void
  loot(car: Car, items: readonly BotinId[]): void
  leave(car: Car): void
  dismiss(car: Car): void
  /** Puts a called car on the lane next to that point, already stopped. With no room it stays where it is. */
  bring(car: Car, to: Vec2): void
  drive(car: Car, input: DriveInput, dt: number): { hit: number }
  headlights(car: Car): void
  honk(car: Car): void
  wash(car: Car): void
  wait(car: Car, over: () => boolean): void
  shape(car: Car): VehicleModel
  skin(car: Car): Piel
  place(car: Car, out: Matrix4): Matrix4
  pane(car: Car): { x: number; y: number; z: number }
  chips(at: Vec2 & { y: number }, out: Vec2): void
  damage(car: Car, what: 'vidrio' | 'gomas' | null, from: Vec2, part?: number): void
  glows(): Glow[]
  hail(kind: 'patrulla' | 'grua' | 'bondi' | 'transa', to: Vec2): Car
}
