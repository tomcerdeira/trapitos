import type { CarPlan } from '../rules'
import type { Slot } from '../city/slots'
import type { Lane, Track, Turn } from './lanes'
import type { Dims, Parking } from './parking'
import type { Box, Car, CarState } from './types'
import type { VehicleKey } from './vehicles'

export type Hail = 'patrulla' | 'grua' | 'bondi'
let ids = 0
/** Un vehículo del mundo: lo que ve el juego más lo que necesitan la conducción y el dibujo. */
export class Auto implements Car {
  readonly id = ++ids
  x = 0
  z = 0
  heading = 0
  speed = 0
  state: CarState = 'transito'
  slot: Slot | null = null
  hail: Hail | null = null

  // Conducción. `s` son metros del centro del auto sobre el tramo actual.
  s = 0
  lane: Lane | null = null
  /** Curva que está haciendo, la que tiene concedida, la que todavía pisa con la cola y la que quiere. */
  turn: Turn | null = null
  next: Turn | null = null
  clearing: Turn | null = null
  wish: Turn | null = null
  route: Turn[] = []
  /** Maniobra fuera de los carriles. */
  move: Track | null = null
  past: Track[] = []
  /** Punto del carril donde empieza la maniobra de llegada. */
  goal: { lane: Lane; s: number; stop: boolean; go: () => boolean } | null = null
  /** A dónde va el que llamaron; sigue puesto mientras maniobra. */
  dest: { lane: Lane; s: number } | null = null
  arrive: (() => void) | null = null
  parking: Parking | null = null
  stuck = 0
  /** Segundos sin moverse del punto `mark`, y los que le quedan de abrirse paso. */
  still = 0
  mark = { x: 0, z: 0 }
  nudge = 0
  /** Metros que le faltan para correrse y dejar el lugar libre. */
  scoot = 0
  /** Espera el verde, primero en la fila. */
  red = false
  /** Segundos que lleva viniendo desde que lo llamaron. */
  coming = 0
  retry = 0
  /** Lo llamaron y ya va derecho al lugar. */
  rushing = false
  temper = 1
  slide = 0
  spinRate = 0
  backing = 0
  /** Espera hueco en el carril para salir. */
  hold: (() => boolean) | null = null
  held = 0
  /** Salía y se arrepintió: vuelve al cordón y espera otra vez con la condición `again`. */
  regret = false
  /** Sale desde el cordón, no desde el medio del carril. */
  aside = false
  again: (() => boolean) | null = null
  /** El carril al que sale está libre. */
  clear: (() => boolean) | null = null

  // Dibujo
  readonly tint: [number, number, number] = [1, 1, 1]
  y = 0
  pitch = 0
  roll = 0
  private pitchV = 0
  private rollV = 0
  spin = 0
  steer = 0
  dirt = 0.4
  skin = 0
  /** 1 izquierda, -1 derecha, 2 balizas. */
  blinker = 0
  brake = 0
  alarm = 0
  flash = 0
  wasNear = false
  private lastHeading = 0
  private lastSpeed = 0

  private readonly tilt: number

  constructor(readonly plan: CarPlan, readonly key: VehicleKey, readonly dims: Dims) { this.tilt = dims.width < 1 ? 0.45 : 0.12 }

  get moving() { return this.state !== 'estacionado' }
  /** Está fuera de los carriles: el resto lo esquiva como a un obstáculo. */
  get loose() { return this.moving && !this.lane && !this.turn }
  get track(): Track | null { return this.move ?? this.turn ?? this.lane }

  box(pad = 0): Box { return { x: this.x, z: this.z, heading: this.heading, halfLen: this.dims.len / 2 + pad, halfWidth: this.dims.width / 2 + pad } }
  place(x: number, z: number, heading: number) { this.x = x; this.z = z; this.heading = heading; this.lastHeading = heading }

  /** Empujón de la suspensión, en m/s. */
  shove(forward: number, side = 0) { this.pitchV += forward * 0.5; this.rollV += side * 0.5 }

  /** Suspensión, ruedas y luces a partir de lo que hizo el auto en este cuadro. */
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
    this.rollV += ((this.speed * turn * lean - this.roll) * 80 - this.rollV * 8) * h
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
