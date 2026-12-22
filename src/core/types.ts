import type * as THREE from 'three'

export type Quality = 'alta' | 'media' | 'baja' | 'minima'

/** Lo que recibe cada sistema en cada cuadro. */
export interface Frame {
  dt: number
  /** Segundos desde el arranque. */
  t: number
  camera: THREE.PerspectiveCamera
  /** Punto de interés en metros de mundo: el jugador, o el suelo bajo la cámara en vuelo. */
  focus: THREE.Vector3
  /** Altura de la cámara sobre el suelo. */
  altitude: number
  quality: Quality
}

export interface System {
  /** Se agrega a la escena una sola vez. */
  readonly root: THREE.Object3D
  update(f: Frame): void
}

/** Luz artificial para el mapa de luz: no crea luces de three. */
export interface Glow { x: number; z: number; radius: number; color: THREE.ColorRepresentation; power: number }

export interface Vec2 { x: number; z: number }
