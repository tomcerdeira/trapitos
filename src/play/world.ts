import type * as THREE from 'three'
import type { City, Edge } from '../city/city'
import type { Slot } from '../city/slots'
import type { Box, Car, Traffic } from '../cars/types'
import type { Vec2 } from '../core/types'
import type { Input } from '../core/inputTypes'
import type { Blip, Hud, HudState } from '../hud/types'
import type { Lugar } from '../imperio'
import type { Look } from '../look/types'
import type { Stadium } from '../futbol/stadium'
import type { CameraRig, Crowd, Player } from '../people/types'
import type { Arresto, Salida } from '../carcel/carcel'
import type { Puesto } from '../puesto/puesto'
import type { Barrio, Save } from '../rules'
import type { Sound } from '../sound/sound'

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
  readonly kiosks: ReadonlySet<Vec2>
  streetName(e: Edge): string
  makeRoom(stage: Box | null): void
  goHome(): void
  readonly flying: boolean
  peek(): void
  openKiosk(): void
  slow(k: number, seconds: number): void
  chairAt(): { x: number; z: number; heading: number; y: number } | null
  fightFor(l: Lugar, defending: boolean): void
  bark(): void
  readonly puesto: Puesto
  jail(a: Arresto): Promise<Salida>
  readonly save: Save
  update(patch: Partial<Save>): void
}

export interface Cuadra { barrio: Barrio; edge: Edge; slots: Slot[]; x: number; z: number }
export type Dano = 'rayado' | 'vidrio' | 'gomas'
export interface Parked { car: Car; slot: Slot; paid: number; backIn: number; kerb: number; victim: boolean; dano?: Dano }

export interface Trouble {
  update(dt: number, whipped: boolean): void
  readonly over: boolean
  readonly blips: Blip[]
  readonly objective: string | null
  readonly prompts: HudState['prompts']
  close(): void
}

export const near = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z)
