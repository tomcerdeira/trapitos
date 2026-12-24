import type * as THREE from 'three'
import type { City, Edge } from '../city/city'
import type { Slot } from '../city/slots'
import type { Car, Traffic } from '../cars/types'
import type { Input } from '../core/inputTypes'
import type { Blip, Hud, HudState } from '../hud/types'
import type { Look } from '../look/types'
import type { Stadium } from '../futbol/stadium'
import type { CameraRig, Crowd, Player } from '../people/types'
import type { Barrio, Save } from '../rules'
import type { Sound } from '../sound/sound'

/** Everything the game session can touch. */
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
  stadium: Stadium
  streetName(e: Edge): string
  /** Flies back to the block. */
  goHome(): void
  peek(): void
  /** The whole world runs at `k` for those real seconds. */
  slow(k: number, seconds: number): void
  /** The block's dog barks. */
  bark(): void
  readonly save: Save
  update(patch: Partial<Save>): void
}

export interface Cuadra { barrio: Barrio; edge: Edge; slots: Slot[]; x: number; z: number }
export type Dano = 'rayado' | 'vidrio' | 'gomas'
export interface Parked { car: Car; slot: Slot; paid: number; backIn: number; kerb: number; victim: boolean; dano?: Dano }

/** Something that happens while working: a thief, the tow truck, the yuta, the boss. */
export interface Trouble {
  update(dt: number, whipped: boolean): void
  readonly over: boolean
  readonly blips: Blip[]
  readonly objective: string | null
  readonly prompts: HudState['prompts']
  close(): void
}

export const near = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z)
