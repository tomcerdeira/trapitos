import type * as THREE from 'three'
import type { Frame, System, Vec2 } from '../core/types'
import type { Persona } from '../persona'
import type { Puesta } from '../ropa'
import type { Mano } from './mano'
import type { VentaId } from '../ventas'
import type { Box, Car } from '../cars/types'
import type { Baked, NoviaClip, SocialClip, TalkClip } from './bake'
import type { Dye } from './batch'
import type { Seat } from './camera'
import type { FolkName } from './clips'
import type { Look } from './wardrobe'
import type { Slot } from '../city/slots'

export type Gesture = 'silbar' | 'dale' | 'adelante' | 'izquierda' | 'derecha' | 'ahi' | 'cobrar' | 'festejo' | 'bronca' | 'latigazo' | 'charla' | 'mate'
  | 'reves' | 'giro' | 'manotea' | 'botin' | 'agacha' | 'tumba' | 'mear' | 'sacude' | 'aprieta' | 'perdon' | 'inocente' | 'hombros' | 'paga' | 'regala' | 'abrazo' | 'saludoMano' | 'chocaCinco' | 'entregarCelu' | 'selfieTrapo' | 'selfiePulgar' | 'selfieDedos'
  | 'selfieBeso' | 'selfieFuerza' | 'selfieSaludo' | 'recibir' | 'contar' | 'racha' | 'baile' | 'nervios'
  | 'manosArriba' | 'esposado' | 'cartel'
  | 'vender' | 'celular' | 'estira' | 'sudor' | 'rasca' | 'acomoda' | 'mira' | 'apoya' | 'truco' | 'sentado'
  | 'vamos' | 'revoleo' | 'hinchada' | 'rodillas' | 'cabeza' | 'rendido' | 'calienta' | 'bandera' | 'arranca' | 'ataja' | 'lanza' | 'pique' | 'aterriza'
export type PlayerMode = 'libre' | 'guiar' | 'quieto' | 'manejar'

export interface Player extends System {
  setPeople(people: () => readonly Vec2[]): void
  readonly pos: THREE.Vector3
  heading: number
  readonly speed: number
  readonly stride: number
  readonly sitting: boolean
  tired: boolean
  boost: number
  traction: number
  /** The right hand holds a pole, and the small rag goes away. */
  carrying: boolean
  home: Vec2 | null
  readonly currentGesture: Gesture | null
  mode: PlayerMode
  gesture(g: Gesture): void
  hold(id: VentaId): void
  arm(): Mano
  face(p: Vec2 | null): void
  headAt(out: THREE.Vector3): void
  handAt(out: THREE.Vector3): void
  hurt(from: Vec2, down?: boolean): void
  /** With `isSeen` the camera goes up with the jump and nothing on the ground stops the player. */
  launch(high: number, seconds: number, isSeen?: boolean): void
  /** How high the camera has to follow a jump. */
  readonly air: number
  seat(at: Vec2 & { y: number; heading: number } | null): void
  stand(at: Vec2 | null, face?: Vec2, speed?: number): void
  guard(on: boolean): void
  lunge(at: Vec2): void
  teleport(x: number, z: number, heading: number): void
  setGear(trapo: number, zapatillas: number, puesta?: Puesta, slowly?: boolean): Promise<void>
  /** In the basic clothes plus `puesta`. `setGear` does not work after it. */
  wear(look: Persona, puesta?: Puesta): Promise<void>
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export type NpcRole = 'peaton' | 'chorro' | 'rival' | 'policia' | 'conductor' | 'jefe' | 'novia' | 'mio' | 'traidor'
export interface Dog extends Vec2 { heading: number; at: number }
export interface Npc { readonly id: number; role: NpcRole; x: number; z: number; heading: number; readonly root: THREE.Object3D; talk?: TalkClip; dogs?: readonly Dog[]; mood: 'camina' | 'corre' | 'quieto' | 'trabaja' | 'golpe' | 'festeja' | 'habla' | 'guardia' | 'cubre' | 'trapazo' | 'cae' | 'dobla' | 'filma' | 'aplaude' | 'toma' | NoviaClip | SocialClip }
export type FanGoal = Vec2 & { away: boolean; shirts: readonly (readonly [Dye, number])[] }
export type PhotoPartner = 'novia' | 'perro' | 'ayudante'
export type GuestPose = Vec2 & { heading: number; side: number }
export interface Crowd extends System {
  guestPose: GuestPose | null
  street(cars: readonly Car[], foe: Vec2 | null, selfie: boolean, rain: boolean, partner?: PhotoPartner | null, total?: number): void
  applaud(at: Vec2): void
  setDensity(n: number): void
  positions(): Vec2[]
  setFans(goal: FanGoal | null): void
  scene: Vec2 | null
  landing: Vec2 | null
  baked(name: FolkName): Baked | null
  mate(at: Vec2): Npc | null
  spawn(role: NpcRole, x: number, z: number, look?: Look): Npc
  goTo(npc: Npc, to: Vec2, speed: number): boolean
  push(npc: Npc, dx: number, dz: number): void
  burst(at: Vec2 & { y: number }, dir: Vec2): void
  remove(npc: Npc): void
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export interface Stage { yaw: number; pitch: number; zoom: number; low?: number; at?: Vec2 }
export interface CameraRig {
  conquer(): void
  negotiate(): void
  payment(): void
  readonly guestPose: GuestPose | null
  partner: PhotoPartner | null
  readonly focus: number | null
  update(f: Frame, look: { dx: number; dy: number; zoom: number }): void
  follow(p: Player): void
  guide(p: Player, car: Car, slot: Slot): void
  drive(car: Car): void
  sky(center: Vec2, altitude: number): void
  dive(p: Player, seconds: number, via?: Vec2 & { y: number }): Promise<void>
  hurry(): void
  readonly still: boolean
  readonly high: boolean
  travel(p: Player, to: Vec2 & { heading: number }, mid: () => void): Promise<void>
  watch(seat: Seat): Promise<void>
  /** The scene places the camera itself, with straight cuts unless `glide`, until the next `follow`. */
  film(shot: Seat['view'], glide?: boolean): void
  readonly filming: boolean
  leave(p: Player): Promise<void>
  readonly yaw: number
  foe: Vec2 | null
  /** How much farther than usual the camera goes. 1 is the usual distance. */
  wide: number
  stage: Stage | null
  selfie(p: Player): () => void
  shake(k: number): void
  punch(dir: Vec2, k: number): void
  free(on: boolean): void
}
