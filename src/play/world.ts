import type * as THREE from 'three'
import type { City, Edge } from '../city/city'
import type { Slot } from '../city/slots'
import type { Car, Traffic } from '../cars/types'
import type { Input } from '../core/inputTypes'
import type { Blip, Hud, HudState } from '../hud/types'
import type { Look } from '../look/types'
import type { CameraRig, Crowd, Player } from '../people/types'
import type { Barrio, Save } from '../rules'
import type { Sound } from '../sound/sound'

/** Todo lo que la partida puede tocar. */
export interface World {
  city: City
  camera: THREE.PerspectiveCamera
  look: Look
  traffic: Traffic
  player: Player
  crowd: Crowd
  rig: CameraRig
  input: Input
  hud: Hud
  sound: Sound
  streetName(e: Edge): string
  /** Vuelve volando a la cuadra. */
  goHome(): void
  /** Ladra el perro de la cuadra. */
  bark(): void
  readonly save: Save
  update(patch: Partial<Save>): void
}

export interface Cuadra { barrio: Barrio; edge: Edge; slots: Slot[]; x: number; z: number }
export interface Parked { car: Car; slot: Slot; paid: number; backIn: number; kerb: number; victim: boolean }

/** Algo que pasa mientras se trabaja: un chorro, la grúa, la yuta, el jefe. */
export interface Trouble {
  update(dt: number, whipped: boolean): void
  readonly over: boolean
  readonly blips: Blip[]
  readonly objective: string | null
  readonly prompts: HudState['prompts']
  close(): void
}

export const near = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z)
