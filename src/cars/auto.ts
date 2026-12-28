import type { BotinId } from '../ventas'
import type { CarPlan } from '../rules'
import type { Slot } from '../city/slots'
import type { Lane, Track, Turn } from './lanes'
import type { Dims, Parking } from './parking'
import type { Box, Car, CarState, Reaction } from './types'
import type { VehicleKey } from './vehicles'

// Side glass bounds in model space: rear post, hinge, beltline, roof.
export const openings: Partial<Record<VehicleKey, [number, number, number, number]>> = {
  fiat147: [-0.3, 0.6, 0.89, 1.26], p405: [-0.28, 0.74, 0.9, 1.34], taxi: [-0.28, 0.74, 0.9, 1.34],
  sedan: [-0.24, 0.67, 0.9, 1.29], hatch: [-0.35, 0.62, 0.9, 1.28], coupe: [-0.59, 0.46, 0.83, 1.29],
  minivan: [0.12, 1.02, 1.1, 1.64], offroad: [-0.43, 0.53, 1.29, 1.71], pickup: [0.1, 0.97, 1.13, 1.63],
  sport: [-0.54, 0.47, 0.72, 0.91], truck: [1.33, 2.44, 1.34, 1.9], limo: [1.54, 2.49, 0.89, 1.33],
}

const FLAT = 0.065
export type Hail = 'patrulla' | 'grua' | 'bondi' | 'transa'
let ids = 0
export class Auto implements Car {
  readonly id = ++ids
  x = 0
  z = 0
  heading = 0
  speed = 0
  state: CarState = 'transito'
  slot: Slot | null = null
  hail: Hail | null = null

  s = 0
  lane: Lane | null = null
  turn: Turn | null = null
  next: Turn | null = null
  clearing: Turn | null = null
  wish: Turn | null = null
  route: Turn[] = []
  move: Track | null = null
  past: Track[] = []
  goal: { lane: Lane; s: number; stop: boolean; go: () => boolean } | null = null
  dest: { lane: Lane; s: number } | null = null
  arrive: (() => void) | null = null
  parking: Parking | null = null
  stuck = 0
  still = 0
  mark = { x: 0, z: 0 }
  nudge = 0
  scoot = 0
  red = false
  coming = 0
  retry = 0
  rushing = false
  temper = 1
  slide = 0
  spinRate = 0
  backing = 0
  hold: (() => boolean) | null = null
  held = 0
  /** Standing where traffic drives, and not on its way to a spot. */
  blocks = false
  /** Seconds it blocks the road. */
  blocking = 0
  regret = false
  aside = false
  again: (() => boolean) | null = null
  clear: (() => boolean) | null = null

  readonly tint: [number, number, number] = [1, 1, 1]
  y = 0
  /** Tires: 0 full, 1 flat. */
  flat = 0
  pitch = 0
  roll = 0
  private pitchV = 0
  private rollV = 0
  spin = 0
  steer = 0
  /** See `dirtAt`. Negative: worn but washed. */
  dirt = 0.4
  scratch = 0
  /** Hits on the window: 1 and 2 crack it, 3 takes it out. */
  cracks = 0
  side: 1 | -1 = 1
  skin = 0
  reaction: Reaction | null = null
  reactedAt = 0
  door = 0
  windowDown = 0
  dent = 0
  dentX = 0
  dentZ = 0
  loot: readonly BotinId[] = []
  /** 1 left, -1 right, 2 hazards. */
  blinker = 0
  brake = 0
  alarm = 0
  flash = 0
  wasNear = false
  private lastHeading = 0
  private lastSpeed = 0

  private readonly tilt: number

  constructor(public plan: CarPlan, readonly key: VehicleKey, readonly dims: Dims) { this.tilt = dims.width < 1 ? 0.45 : 0.12 }

  get exitZ() { return (openings[this.key]?.[0] ?? -0.3) + 0.24 }
  get paneZ() {
    const door = openings[this.key]
    return door ? (door[0] + door[1]) / 2 : 0.2
  }

  impact(dx: number, dz: number, strength: number) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading)
    const x = dx * c - dz * s, z = dx * s + dz * c
    const scale = Math.max(Math.abs(x) / this.dims.width, Math.abs(z) / this.dims.len) || 1
    this.dentX = x * 0.46 / scale
    this.dentZ = z * 0.47 / scale
    this.dent = Math.min(1, this.dent + strength)
  }

  get hazards() { return this.blinker > 1 || this.state === 'guiado' || !!this.reaction }
  get sinking() { return Math.abs(this.y + FLAT * this.flat) > 1e-3 }
  get moving() { return this.state !== 'estacionado' }
  get loose() { return this.moving && !this.lane && !this.turn }
  get track(): Track | null { return this.move ?? this.turn ?? this.lane }

  box(pad = 0): Box { return { x: this.x, z: this.z, heading: this.heading, halfLen: this.dims.len / 2 + pad, halfWidth: this.dims.width / 2 + pad } }
  place(x: number, z: number, heading: number) { this.x = x; this.z = z; this.heading = heading; this.lastHeading = heading }

  shove(forward: number, side = 0) { this.pitchV += forward * 0.5; this.rollV += side * 0.5 }

  settle(dt: number) {
    if (dt <= 0) return
    const a = Math.max(-9, Math.min(9, (this.speed - this.lastSpeed) / dt))
    const turn = Math.atan2(Math.sin(this.heading - this.lastHeading), Math.cos(this.heading - this.lastHeading)) / dt
    this.lastSpeed = this.speed
    this.lastHeading = this.heading
    const soft = this.dims.len > 5 ? 0.7 : 1
    const h = Math.min(dt, 0.033)
    this.pitchV += ((-a * 0.0055 * soft - this.pitch) * 90 - this.pitchV * 9) * h
    const lean = this.dims.width < 1 ? -0.075 : 0.0075 * soft
    this.y += (-FLAT * this.flat - this.y) * Math.min(1, dt * 3.5)
    const sag = -this.side * 0.05 * this.flat * (1.25 - this.flat)
    this.rollV += ((this.speed * turn * lean + sag - this.roll) * 80 - this.rollV * 8) * h
    this.pitch = Math.max(-0.09, Math.min(0.09, this.pitch + this.pitchV * h))
    this.roll = Math.max(-this.tilt, Math.min(this.tilt, this.roll + this.rollV * h))
    this.spin = (this.spin + (this.speed * dt) / 0.31) % (Math.PI * 2)
    if (!this.parking && this.state !== 'manejado' && Math.abs(this.speed) > 0.3) {
      const want = Math.atan((turn / this.speed) * this.dims.wheelbase)
      this.steer += (Math.max(-0.65, Math.min(0.65, want)) - this.steer) * Math.min(1, dt * 9)
    }
    const slowing = a < -0.8 || (Math.abs(this.speed) < 0.05 && this.moving)
    this.brake += ((slowing ? 1 : 0) - this.brake) * Math.min(1, dt * 14)
    this.alarm = Math.max(0, this.alarm - dt)
    this.flash = Math.max(0, this.flash - dt)
  }
}
