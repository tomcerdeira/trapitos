import * as THREE from 'three'
import { Sprites } from '../cars/sprites'
import type { Vec2 } from '../core/types'
import type { Playing } from './batch'
import { type Capsule, Cloth } from './cloth'
import type { Person } from './person'

const PUFFS = 22
const PUFF_SECONDS = 0.55
const FLASH_SECONDS = 0.13
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number }

export class Pelea {
  readonly root = new THREE.Group()
  private cloth = new Cloth()
  private dust = new Sprites(PUFFS * 2, false)
  private puffs: Puff[] = []
  private light = new Sprites(40, true)
  private flash: { x: number; y: number; z: number; age: number } | null = null
  private held: Person | null = null
  private hand = new THREE.Vector3()
  private down = new THREE.Vector3()
  private at = new THREE.Vector3()
  private person = new THREE.Matrix4()
  private body: Capsule[] = [{ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.17 }]

  constructor() { this.root.add(this.cloth.group, this.dust.points, this.light.points); this.cloth.group.visible = false }

  update(dt: number, t: number, p: Person | null, level: number, wind: THREE.Vector2) {
    this.cloth.group.visible = !!p
    if (p !== this.held) { this.cloth.reset(); if (p) this.cloth.setLevel(level) }
    this.held = p
    if (p) this.swing(dt, t, p, wind)
    this.blow(dt)
  }

  private swing(dt: number, t: number, p: Person, wind: THREE.Vector2) {
    p.matrix(this.at.set(0, 0, 0), this.person)
    const { playing } = p
    const now = this.grip(playing.track, playing.at)
    const before = playing.prev && this.grip(playing.prev, playing.prevAt)
    if (before) { now.at.lerp(before.at, playing.mix); now.down.lerp(before.down, playing.mix).normalize() }
    this.hand.copy(now.at).applyMatrix4(this.person)
    this.down.copy(now.down).transformDirection(this.person)
    this.body[0].a.set(p.x, p.y + 0.8, p.z)
    this.body[0].b.set(p.x, p.y + 1.45, p.z)
    const whip = p.clip === 'trapazo' ? THREE.MathUtils.smoothstep(playing.at, 0.3, 0.42) * (1 - THREE.MathUtils.smoothstep(playing.at, 0.68, 0.9)) : 0
    this.cloth.update(dt, t, this.hand, this.down, whip, this.body, p.y, wind)
    this.cloth.draw(this.at.set(p.x, p.y, p.z), whip)
  }
  private grip({ hands, frames, once }: Playing['track'], at: number) {
    const k = at * (once ? frames - 1 : frames)
    const [a, b] = [hands[Math.floor(k) % frames], hands[once ? Math.min(frames - 1, Math.floor(k) + 1) : (Math.floor(k) + 1) % frames]]
    const u = k - Math.floor(k)
    const [from, to] = [new THREE.Vector3().setFromMatrixPosition(a), new THREE.Vector3().setFromMatrixPosition(b)]
    return { at: from.lerp(to, u), down: new THREE.Vector3().setFromMatrixColumn(a, 0) }
  }

  burst(at: Vec2 & { y: number }, dir: Vec2) {
    this.flash = { ...at, age: 0 }
    for (let i = 0; i < PUFFS; i++) {
      const [a, v] = [Math.random() * Math.PI * 2, 0.3 + Math.random() * 2]
      this.puffs.push({ x: at.x, y: at.y + Math.random() * 0.4 - 0.1, z: at.z, vx: Math.cos(a) * v + dir.x * 3.4, vy: Math.random() * 1.3, vz: Math.sin(a) * v + dir.z * 3.4, age: 0 })
    }
    this.puffs.splice(0, this.puffs.length - PUFFS * 2)
  }
  private blow(dt: number) {
    this.dust.begin()
    this.puffs = this.puffs.filter((p) => (p.age += dt) < PUFF_SECONDS)
    for (const p of this.puffs) {
      const k = p.age / PUFF_SECONDS
      const slow = Math.exp(-3 * p.age)
      p.x += p.vx * slow * dt; p.y += p.vy * slow * dt; p.z += p.vz * slow * dt
      this.dust.add(p.x, p.y, p.z, 0.05 + 0.3 * k, 0.8, 0.74, 0.62, 0.34 * (1 - k) ** 1.5)
    }
    this.dust.end()
    this.light.begin()
    const f = this.flash
    if (f && (f.age += dt) < FLASH_SECONDS) {
      const k = 1 - f.age / FLASH_SECONDS
      this.light.add(f.x, f.y, f.z, 0.7, 1.3 * k, 1.1 * k, 0.75 * k)
      for (let i = 0; i < 24; i++) { const [a, r] = [(i % 8) * 0.785 + 0.3, (0.12 + (1 - k) * 0.42) * (1 + (i >> 3) * 0.28)]; this.light.add(f.x + Math.cos(a) * r * 0.7, f.y + Math.sin(a) * r, f.z + Math.cos(a + 1.2) * r * 0.7, 0.09, 1.4 * k, 1.2 * k, 0.8 * k) }
    }
    this.light.end()
  }
}
