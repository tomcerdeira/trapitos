import type { CarPlan } from '../rules'
import type { Glow, System, Vec2 } from '../core/types'
import type { Slot } from '../city/slots'

export type CarState = 'transito' | 'busca' | 'llega' | 'listo' | 'guiado' | 'estacionado' | 'sale' | 'manejado'
/** 'busca' da vueltas; 'llega' va al lugar; 'listo' espera al lado del lugar de adelante; 'guiado' obedece al trapo. */
export interface Car {
  readonly id: number
  readonly plan: CarPlan
  x: number
  z: number
  heading: number
  /** m/s, negativo marcha atrás. */
  speed: number
  state: CarState
  slot: Slot | null
}
/** Señas del trapo, de -1 a 1. `back` 1 = "dale" (marcha atrás). `turn` 1 = la cola del auto va a la derecha del auto. */
export interface TrapoCommand { back: number; turn: number }
export interface GuideState {
  /** 0 al arrancar, 1 cuando está todo adentro del lugar. */
  progress: number
  /** Metros del lado del auto al cordón. */
  kerb: number
  /** Metros libres hasta el auto u obstáculo de atrás y de adelante. */
  rear: number
  front: number
  /** Grados respecto del cordón. */
  angle: number
  bumps: number
  /** true en el cuadro en que tocó algo. */
  bumped: boolean
  /** Cuánto se está yendo el conductor de la línea ideal, -1 a 1: la corrección pedida es la opuesta. */
  drift: number
}
export interface DriveInput { throttle: number; steer: number; brake: boolean }
export interface Box { x: number; z: number; heading: number; halfLen: number; halfWidth: number }

export interface Traffic extends System {
  readonly cars: readonly Car[]
  carAt(slotId: string): Car | null
  isFree(slot: Slot): boolean
  /** Cajas sólidas cercanas, para personas y choques. */
  boxesNear(x: number, z: number, r: number): Box[]
  /** Gente que hay que esquivar en este cuadro. */
  setPedestrians(list: readonly Vec2[]): void
  /** Garantiza `n` autos buscando lugar cerca del punto. */
  setDemand(x: number, z: number, n: number): void
  /** Libera lugares alrededor para que haya juego. */
  keepFree(slots: readonly Slot[]): void
  spawnSeeker(plan: CarPlan, slot: Slot): Car
  /** El auto responde al silbido: va al lugar y queda 'listo'. */
  call(car: Car, slot: Slot): void
  startGuide(car: Car): void
  guide(car: Car, cmd: TrapoCommand, dt: number): GuideState
  /** Lo deja estacionado donde quedó. */
  park(car: Car): void
  /** El dueño vuelve y se va. */
  leave(car: Car): void
  /** Se va sin estacionar. */
  dismiss(car: Car): void
  drive(car: Car, input: DriveInput, dt: number): { hit: number }
  headlights(car: Car): void
  honk(car: Car): void
  /** Lo deja sin una mota de polvo. */
  wash(car: Car): void
  /** Faros y luces de este cuadro para el mapa de luz. */
  glows(): Glow[]
  /** Vehículo especial guionado: patrullero, grúa, bondi. */
  hail(kind: 'patrulla' | 'grua' | 'bondi', to: Vec2): Car
}
