import type * as THREE from 'three'

export type Quality = 'alta' | 'media' | 'baja' | 'minima'

/** What each system receives every frame. */
export interface Frame {
  dt: number
  /** Seconds since startup. */
  t: number
  camera: THREE.PerspectiveCamera
  /** Point of interest in world meters: the player, or the ground under the camera in flight. */
  focus: THREE.Vector3
  /** Camera height above the ground. */
  altitude: number
  quality: Quality
}

export interface System {
  /** Added to the scene only once. */
  readonly root: THREE.Object3D
  update(f: Frame): void
}

/** Artificial light for the light map: creates no three lights. */
export interface Glow { x: number; z: number; radius: number; color: THREE.ColorRepresentation; power: number }

export interface Vec2 { x: number; z: number }
