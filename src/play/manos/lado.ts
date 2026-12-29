import * as THREE from 'three'
import type { Car } from '../../cars/types'
import type { World } from '../world'

/** One side of a parked car. `side` is 1 for the left. Points are in the space of the car, with x always toward the player. */
export class Lado {
  readonly frame = new THREE.Matrix4()
  constructor(readonly w: World, readonly car: Car, readonly side: 1 | -1) { this.track() }
  track() { this.w.traffic.place(this.car, this.frame) }
  at(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x * this.side, y, z).applyMatrix4(this.frame) }
  way(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x * this.side, y, z).transformDirection(this.frame) }
  get half(): number { return this.w.traffic.shape(this.car).dims.width / 2 }
}

export function aim(tool: THREE.Object3D, up: THREE.Vector3, out: THREE.Vector3): void {
  const y = up.clone().normalize()
  const x = y.clone().cross(out).normalize()
  tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))
}
