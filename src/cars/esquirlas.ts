import * as THREE from 'three'
import type { Vec2 } from '../core/types'
import { Sprites } from './sprites'

const SHARDS = 170
const SHARD_SECONDS = 26
const BURST = 85
const GRAVITY = 9.8
type At = Vec2 & { y: number }
interface Shard { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; size: number; age: number; floor: number }
interface Mote { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; spark: boolean }

const spread = (k: number) => (Math.random() - 0.5) * 2 * k

/** What flies off a car that gets hurt: glass that stays on the ground, sparks and air. */
export class Esquirlas {
  readonly root = new THREE.Group()
  private glass: THREE.InstancedMesh
  private sparks = new Sprites(90, true)
  private air = new Sprites(90, false)
  private shards: Shard[] = []
  private motes: Mote[] = []
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private s = new THREE.Vector3()

  constructor() {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.35, 0, 0.55, -0.2, 0, -0.1, 0.6, 0], 3))
    g.computeVertexNormals()
    this.glass = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#d4ecee', roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.8, side: THREE.DoubleSide, envMapIntensity: 1.6 }), SHARDS)
    this.glass.frustumCulled = false
    this.glass.visible = false
    this.root.add(this.glass, this.sparks.points, this.air.points)
  }

  /** `out` points away from the car. */
  shatter(at: At, out: Vec2, floor: number) {
    for (let i = 0; i < BURST; i++) {
      const k = Math.random() < 0.72 ? 0.4 + Math.random() * 1.7 : -0.5 - Math.random()
      const [along, up] = [spread(0.42), spread(0.2)]
      this.shards.push({
        p: new THREE.Vector3(at.x - out.z * along, at.y + up, at.z + out.x * along), v: new THREE.Vector3(out.x * k - out.z * spread(1.1), 0.4 + Math.random() * 1.9, out.z * k + out.x * spread(1.1)),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3(spread(14), spread(14), spread(14)), size: 0.012 + Math.random() ** 3 * 0.06, age: 0, floor: floor + 0.008,
      })
    }
    this.shards.splice(0, this.shards.length - SHARDS)
  }
  chips(at: At, out: Vec2, n: number) { for (let i = 0; i < n; i++) this.mote(at, new THREE.Vector3(out.x * Math.random() * 1.6 + spread(0.9), Math.random() * 1.5, out.z * Math.random() * 1.6 + spread(0.9)), 0.16 + Math.random() * 0.3, true) }
  hiss(at: At, out: Vec2) { for (let i = 0; i < 16; i++) this.mote(at, new THREE.Vector3(out.x * (1 + Math.random() * 1.8) + spread(0.3), 0.1 + Math.random() * 0.7, out.z * (1 + Math.random() * 1.8) + spread(0.3)), 0.35 + Math.random() * 0.45, false) }
  private mote(at: At, v: THREE.Vector3, life: number, spark: boolean) { this.motes = [...this.motes.slice(-150), { p: new THREE.Vector3(at.x, at.y, at.z), v, age: 0, life, spark }] }

  update(dt: number) {
    this.shards = this.shards.filter((o) => (o.age += dt) < SHARD_SECONDS)
    for (const [i, o] of this.shards.entries()) {
      if (o.p.y > o.floor || o.v.y > 0) {
        o.v.y -= GRAVITY * dt
        o.p.addScaledVector(o.v, dt)
        o.r.set(o.r.x + o.w.x * dt, o.r.y + o.w.y * dt, o.r.z + o.w.z * dt)
        if (o.p.y <= o.floor) {
          o.p.y = o.floor
          const bounce = o.v.y < -1.2
          o.v.set(o.v.x * 0.4, bounce ? -o.v.y * 0.28 : 0, o.v.z * 0.4)
          if (!bounce) o.r.set(-Math.PI / 2 + spread(0.12), 0, o.r.z)
        }
      }
      this.s.setScalar(o.size * Math.min(1, (SHARD_SECONDS - o.age) / 2))
      this.glass.setMatrixAt(i, this.m.compose(o.p, this.q.setFromEuler(o.r), this.s))
    }
    this.glass.count = this.shards.length
    this.glass.visible = this.shards.length > 0
    if (this.shards.length) this.glass.instanceMatrix.needsUpdate = true
    this.sparks.begin()
    this.air.begin()
    this.motes = this.motes.filter((o) => (o.age += dt) < o.life)
    for (const { p, v, age, life, spark } of this.motes) {
      const k = 1 - age / life
      if (spark) v.y -= GRAVITY * dt
      else v.multiplyScalar(Math.exp(-4 * dt))
      p.addScaledVector(v, dt)
      if (spark) this.sparks.add(p.x, p.y, p.z, 0.05 + 0.03 * k, 2.6 * k, 1.5 * k * k, 0.5 * k ** 3)
      else this.air.add(p.x, p.y, p.z, 0.05 + (1 - k) * 0.26, 0.8, 0.8, 0.78, 0.3 * k)
    }
    this.sparks.end()
    this.air.end()
  }
}
