import * as THREE from 'three'
import type { Car } from '../../cars/types'
import type { Vec2 } from '../../core/types'
import type { World } from '../world'

const STAND_OFF = 0.44
export const UP = new THREE.Vector3(0, 1, 0)

export class Lado {
  readonly frame = new THREE.Matrix4()
  constructor(readonly w: World, readonly car: Car, readonly side: 1 | -1) { this.track() }
  track() { this.w.traffic.place(this.car, this.frame) }
  at(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x * this.side, y, z).applyMatrix4(this.frame) }
  way(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x * this.side, y, z).transformDirection(this.frame) }
  outside(z: number): THREE.Vector3 { return this.at(this.half + STAND_OFF, 0, z) }
  get half(): number { return this.w.traffic.shape(this.car).dims.width / 2 }
}

export function sideOf(car: Car, { x, z }: Vec2): 1 | -1 { return (x - car.x) * Math.cos(car.heading) - (z - car.z) * Math.sin(car.heading) < 0 ? -1 : 1 }

export function follow(at: THREE.Vector3 | null, goal: THREE.Vector3, amount: number): THREE.Vector3 { return at ? at.lerp(goal, 1 - Math.exp(-amount)) : goal.clone() }

export function onPlane({ ray }: THREE.Raycaster, normal: THREE.Vector3, point: THREE.Vector3): THREE.Vector3 {
  return ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point), new THREE.Vector3()) ?? point.clone()
}

export function aim(tool: THREE.Object3D, up: THREE.Vector3, out: THREE.Vector3): void {
  const y = up.clone().normalize()
  const x = y.clone().cross(out).normalize()
  tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))
}
