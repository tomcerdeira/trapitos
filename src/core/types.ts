import type * as THREE from 'three'

export type Quality = 'alta' | 'media' | 'baja' | 'minima'

export interface Frame {
  dt: number
  t: number
  camera: THREE.PerspectiveCamera
  focus: THREE.Vector3
  altitude: number
  quality: Quality
}

export interface System {
  /** Added to the scene only once. */
  readonly root: THREE.Object3D
  update(f: Frame): void
}

export interface Glow { x: number; z: number; radius: number; color: THREE.ColorRepresentation; power: number }

export interface Vec2 { x: number; z: number }
