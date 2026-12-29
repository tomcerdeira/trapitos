import * as THREE from 'three'
import type { Car } from '../../cars/types'
import type { Actor } from '../../people/actor'
import type { Npc } from '../../people/types'
import type { World } from '../world'
import type { Cliente } from './elegir'

const EYES = 1.56
const APART = 1.05

export function alConductor(w: World, car: Car): Cliente {
  const { player: { pos }, traffic } = w
  const side = (pos.x - car.x) * Math.cos(car.heading) - (pos.z - car.z) * Math.sin(car.heading) < 0 ? -1 : 1
  const { seat, dims } = traffic.shape(car)
  const [x, y, z] = seat ?? [0, 1.2, 0]
  const at = (dx: number, dy: number, dz: number) => new THREE.Vector3(dx, dy, dz).applyMatrix4(traffic.place(car, new THREE.Matrix4()))
  return {
    view(out) { out.pos.copy(at(side * (dims.width / 2 + 0.5), y + 0.14, z + 0.28)); out.look.copy(at(x, y - 0.03, z)) },
    mouth: () => at(x + 0.1 * side, y - 0.1, z + 0.08),
  }
}

export function alVecino(w: World, npc: Npc): Cliente {
  const from = { x: w.player.pos.x - npc.x, z: w.player.pos.z - npc.z }
  const far = Math.hypot(from.x, from.z) || 1
  const eyes = EYES * (npc as Actor).tall
  const at = (out: number, y: number) => new THREE.Vector3(npc.x + (from.x / far) * out, npc.root.position.y + y, npc.z + (from.z / far) * out)
  return { view(out) { out.pos.copy(at(APART, eyes + 0.05)); out.look.copy(at(0, eyes - 0.04)) }, mouth: () => at(0.12, eyes - 0.05) }
}
