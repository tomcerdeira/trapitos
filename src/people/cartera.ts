import * as THREE from 'three'
import type { Playing } from './batch'
import { makeRamo } from './props'
import { hair } from './style'

const STRAP: readonly [number, number, number][] = [[-0.1, 0.27, -0.01], [-0.045, 0.17, 0.115], [0.06, 0, 0.135], [0.15, -0.16, 0.1], [0.195, -0.23, 0], [0.14, -0.13, -0.1], [0.03, 0.03, -0.13], [-0.07, 0.19, -0.095]]

function makeCartera(): THREE.Group {
  const g = new THREE.Group()
  const leather = new THREE.MeshStandardMaterial({ color: '#2a1712', roughness: 0.42 })
  const gold = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.25, metalness: 1 })
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(STRAP.map((p) => new THREE.Vector3(...p)), true), 56, 0.0075, 6, true), leather)
  const bag = new THREE.Group()
  const part = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; bag.add(o) }
  part(new THREE.CapsuleGeometry(0.05, 0.13, 6, 16).rotateX(Math.PI / 2).scale(0.72, 1.5, 1), leather)
  part(new THREE.BoxGeometry(0.076, 0.075, 0.2).translate(0, 0.045, 0), leather)
  part(new THREE.TorusGeometry(0.013, 0.0035, 8, 18).rotateY(Math.PI / 2).translate(0.041, 0.012, 0), gold)
  bag.position.set(0.215, -0.3, 0.01)
  bag.rotation.z = 0.12
  g.add(bag)
  return g
}

export class Cartera {
  readonly root = new THREE.Group()
  private bag = makeCartera()
  private ramo = makeRamo()
  private hair = hair()

  constructor() {
    this.root.visible = false
    this.root.add(this.bag, this.ramo, this.hair)
    this.ramo.visible = true
    this.ramo.scale.setScalar(1)
    for (const o of this.root.children) o.matrixAutoUpdate = false
  }
  wear(person: THREE.Matrix4, origin: THREE.Vector3, p: Playing, flowers: boolean): void {
    this.root.visible = true
    this.root.position.copy(origin)
    this.bag.matrix.multiplyMatrices(person, attachment(p, 'chest'))
    this.hair.matrix.multiplyMatrices(person, attachment(p, 'head'))
    this.ramo.visible = flowers && p.mix < 0.5
    if (this.ramo.visible) this.ramo.matrix.multiplyMatrices(person, attachment(p, 'hands'))
  }
}

const a = new THREE.Matrix4()
const b = new THREE.Matrix4()
export function attachment(p: Playing, part: 'head' | 'chest' | 'hands'): THREE.Matrix4 {
  const now = frame(a, p.track[part]!, p.at, p.track.once)
  return p.prev && p.prev[part]?.length ? blend(now, frame(b, p.prev[part], p.prevAt, p.prev.once), p.mix) : now
}
function frame(out: THREE.Matrix4, list: THREE.Matrix4[], at: number, once: boolean) {
  const k = once ? at * (list.length - 1) : (((at % 1) + 1) % 1) * list.length
  const i = Math.floor(k) % list.length
  return blend(out.copy(list[i]), list[(i + 1) % list.length], k - Math.floor(k))
}
function blend(a: THREE.Matrix4, b: THREE.Matrix4, k: number) {
  for (let i = 0; i < 16; i++) a.elements[i] += (b.elements[i] - a.elements[i]) * k
  return a
}
