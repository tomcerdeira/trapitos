import type * as THREE from 'three'
import type { Frame, System, Vec2 } from '../core/types'
import type { Puesta } from '../ropa'
import type { Box, Car } from '../cars/types'
import type { Slot } from '../city/slots'

export type Gesture = 'silbar' | 'dale' | 'adelante' | 'izquierda' | 'derecha' | 'ahi' | 'cobrar' | 'festejo' | 'bronca' | 'latigazo' | 'charla' | 'mate'
export type PlayerMode = 'libre' | 'guiar' | 'quieto' | 'manejar'

export interface Player extends System {
  readonly pos: THREE.Vector3
  heading: number
  readonly speed: number
  mode: PlayerMode
  /** Un gesto. Los de guiar se mantienen mientras se los pide en cada cuadro; el resto corre una vez. */
  gesture(g: Gesture): void
  /** Mira hacia un punto mientras no camina. */
  face(p: Vec2 | null): void
  /** Le pegaron desde `from`: se dobla, retrocede y pierde el control un instante. */
  hurt(from: Vec2): void
  teleport(x: number, z: number, heading: number): void
  /** Trapo y zapatillas de 0 a 4 según las mejoras, y la ropa puesta. */
  setGear(trapo: number, zapatillas: number, puesta?: Puesta): void
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export type NpcRole = 'peaton' | 'chorro' | 'rival' | 'policia' | 'conductor' | 'jefe'
export interface Npc { readonly id: number; role: NpcRole; x: number; z: number; heading: number; readonly root: THREE.Object3D; mood: 'camina' | 'corre' | 'quieto' | 'trabaja' | 'golpe' | 'festeja' | 'habla' }
export interface Crowd extends System {
  /** Peatones que van solos por las veredas alrededor de `focus`. */
  setDensity(n: number): void
  positions(): Vec2[]
  /** Un personaje que controla la partida. */
  spawn(role: NpcRole, x: number, z: number): Npc
  /** Camina o corre esquivando paredes y autos. Devuelve true al llegar. */
  goTo(npc: Npc, to: Vec2, speed: number): boolean
  remove(npc: Npc): void
  setObstacles(near: (x: number, z: number, r: number) => Box[]): void
}

export interface CameraRig {
  update(f: Frame, look: { dx: number; dy: number; zoom: number }): void
  /** Detrás del jugador, con resorte y choque contra paredes. */
  follow(p: Player): void
  /** Encuadre bajo y cinematográfico: se ven el auto, el lugar, el cordón y el jugador. */
  guide(p: Player, car: Car, slot: Slot): void
  drive(car: Car): void
  /** Órbita lenta sobre la ciudad. */
  sky(center: Vec2, altitude: number): void
  /** Vuela desde donde está hasta detrás del jugador, sin corte. Con `via` pasa antes al lado de ese lugar, a `y` metros de altura. Resuelve al llegar. */
  dive(p: Player, seconds: number, via?: Vec2 & { y: number }): Promise<void>
  /** Sube, cruza la ciudad y baja en otro punto. `mid` se llama en lo más alto. */
  travel(p: Player, to: Vec2 & { heading: number }, mid: () => void): Promise<void>
  /** Rumbo de la cámara: el movimiento es relativo a esto. */
  readonly yaw: number
  shake(k: number): void
  /** Golpe con dirección (de quien pega a quien recibe): la cámara cede hacia ese lado y vuelve. `k` de 0 a 1. */
  punch(dir: Vec2, k: number): void
  free(on: boolean): void
}
