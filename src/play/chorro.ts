import * as THREE from 'three'
import type { Vec2 } from '../core/types'

const LINKS = 34
const DROPS = 10
const G = 9.8
const FROM = { ahead: 0.21, up: 0.85 }
const PUDDLE = 0.62
const UP = new THREE.Vector3(0, 1, 0)

/** The stream, its splash and the puddle it leaves. */
export class Chorro {
  readonly root = new THREE.Group()
  private wet = new THREE.MeshStandardMaterial({ color: '#f2cf3a', emissive: '#8a6a08', emissiveIntensity: 0.5, roughness: 0.08, transparent: true, opacity: 0.82 })
  private links = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), this.wet, LINKS)
  private drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), this.wet, DROPS)
  private puddle: THREE.Mesh
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private t = 0

  constructor(private at: THREE.Vector3, private heading: number, private wall: number, private ground: (x: number, z: number) => number) {
    const shape = new THREE.Shape(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const r = 1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r * 0.72) }))
    this.puddle = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6b5a22', roughness: 0.04, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))
    this.puddle.scale.setScalar(0.001)
    this.puddle.receiveShadow = true
    const foot = this.point(this.wall)
    this.puddle.position.set(foot.x, ground(foot.x, foot.z) + 0.03, foot.z)
    this.puddle.rotation.y = heading
    this.links.frustumCulled = this.drops.frustumCulled = false
    this.links.visible = this.drops.visible = false
    this.root.add(this.links, this.drops, this.puddle)
  }
  private point(ahead: number): Vec2 { return { x: this.at.x + Math.sin(this.heading) * ahead, z: this.at.z + Math.cos(this.heading) * ahead } }

  /** `force` 0 to 1: with little left it falls short. `done` 0 to 1 grows the puddle. */
  update(dt: number, force: number, done: number): void {
    this.t += dt
    this.links.visible = this.drops.visible = force > 0
    const size = Math.sqrt(done) * PUDDLE
    this.puddle.scale.set(Math.max(0.001, size), 1, Math.max(0.001, size))
    if (!force) return
    const speed = 0.7 + 1.1 * force
    const floor = this.ground(this.at.x, this.at.z) - this.at.y
    const end = Math.min((this.wall - FROM.ahead) / speed, Math.sqrt((2 * (FROM.up - floor)) / G))
    const path = (t: number) => {
      const p = this.point(FROM.ahead + speed * t)
      const sway = Math.sin(this.t * 7 - t * 16) * 0.05 * t
      return new THREE.Vector3(p.x + Math.cos(this.heading) * sway, this.at.y + FROM.up + 0.5 * t - (G * t * t) / 2, p.z - Math.sin(this.heading) * sway)
    }
    for (let i = 0; i < LINKS; i++) {
      const [a, b] = [path((i / LINKS) * end), path(((i + 1) / LINKS) * end)]
      const r = 0.011 * (0.75 + 0.45 * Math.sin(this.t * 34 - i * 1.3)) * (0.6 + 0.4 * force)
      const len = a.distanceTo(b)
      this.q.setFromUnitVectors(UP, b.clone().sub(a).normalize())
      this.links.setMatrixAt(i, this.m.compose(a.add(b).multiplyScalar(0.5), this.q, new THREE.Vector3(r, len * 1.1, r)))
    }
    const hit = path(end)
    for (let i = 0; i < DROPS; i++) {
      const k = (this.t * 3.4 + i * 0.37) % 1
      const a = i * 2.4
      const s = 0.009 * (1 - k)
      this.drops.setMatrixAt(i, this.m.compose(new THREE.Vector3(hit.x + Math.cos(a) * k * 0.13 - Math.sin(this.heading) * k * 0.07, Math.max(this.at.y + floor + 0.01, hit.y + k * 0.14 - k * k * 0.42), hit.z + Math.sin(a) * k * 0.13 - Math.cos(this.heading) * k * 0.07), this.q.identity(), new THREE.Vector3(s, s, s)))
    }
    this.links.instanceMatrix.needsUpdate = this.drops.instanceMatrix.needsUpdate = true
  }

  /** Free of the player: the puddle stays until this is called. */
  dispose(): void {
    this.root.removeFromParent()
    for (const o of [this.links, this.drops, this.puddle]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
  }
}
