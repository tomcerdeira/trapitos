import type { CarPlan } from '../rules'
import type { Glow, System, Vec2 } from '../core/types'
import type { Slot } from '../city/slots'

export type CarState = 'transito' | 'busca' | 'llega' | 'listo' | 'guiado' | 'estacionado' | 'sale' | 'manejado'
/** 'busca' circles around; 'llega' goes to the spot; 'listo' waits beside the spot ahead; 'guiado' obeys the trapo. */
export interface Car {
  readonly id: number
  plan: CarPlan
  x: number
  z: number
  heading: number
  /** m/s, negative is reverse. */
  speed: number
  state: CarState
  slot: Slot | null
}
/** Trapo signals, from -1 to 1. `back` 1 = "dale" (reverse). `turn` 1 = the car's tail goes to the car's right. */
export interface TrapoCommand { back: number; turn: number }
export interface GuideState {
  /** 0 at the start, 1 when fully inside the spot. */
  progress: number
  /** Meters from the side of the car to the curb. */
  kerb: number
  /** Free meters to the car or obstacle behind and ahead. */
  rear: number
  front: number
  /** Degrees relative to the curb. */
  angle: number
  bumps: number
  /** true on the frame in which it touched something. */
  bumped: boolean
  /** How far the driver is drifting from the ideal line, -1 to 1: the requested correction is the opposite. */
  drift: number
}
export interface DriveInput { throttle: number; steer: number; brake: boolean }
export interface Box { x: number; z: number; heading: number; halfLen: number; halfWidth: number }

export interface Traffic extends System {
  readonly cars: readonly Car[]
  carAt(slotId: string): Car | null
  isFree(slot: Slot): boolean
  /** Nearby solid boxes, for people and collisions. */
  boxesNear(x: number, z: number, r: number): Box[]
  /** People to avoid this frame. */
  setPedestrians(list: readonly Vec2[]): void
  /** Guarantees `n` cars looking for a spot near the point. */
  setDemand(x: number, z: number, n: number): void
  /** Frees spots around so there is gameplay. */
  keepFree(slots: readonly Slot[]): void
  /** The opposite: cars show up parked there, only where nobody is looking. */
  fill(slots: readonly Slot[]): void
  /** Multiplies how many cars drive around. 1 is an ordinary day. */
  setRush(k: number): void
  spawnSeeker(plan: CarPlan, slot: Slot): Car
  /** The car answers the whistle: goes to the spot and stays 'listo'. */
  call(car: Car, slot: Slot): void
  startGuide(car: Car): void
  guide(car: Car, cmd: TrapoCommand, dt: number): GuideState
  /** Leaves it parked where it ended up. */
  park(car: Car): void
  /** The owner comes back and leaves. */
  leave(car: Car): void
  /** Leaves without parking. */
  dismiss(car: Car): void
  drive(car: Car, input: DriveInput, dt: number): { hit: number }
  headlights(car: Car): void
  honk(car: Car): void
  /** Leaves it without a speck of dust. */
  wash(car: Car): void
  /** Marks it on the side of `from`; `part` 0 to 1 is how far the scratch goes. null fixes the tires. */
  damage(car: Car, what: 'rayado' | 'vidrio' | 'gomas' | null, from: Vec2, part?: number): void
  /** Headlights and lights of this frame for the light map. */
  glows(): Glow[]
  /** Scripted special vehicle: police car, tow truck, bus. */
  hail(kind: 'patrulla' | 'grua' | 'bondi', to: Vec2): Car
}
