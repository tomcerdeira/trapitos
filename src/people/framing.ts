import * as THREE from 'three'
import type { Box, Car } from '../cars/types'
import type { City } from '../city/city'
import type { Slot } from '../city/slots'
import type { Vec2 } from '../core/types'
import { insideBuilding, overlaps, solids, toBox } from './solid'
import type { Player } from './types'
import { type View, freeArm, sees } from './view'

interface Lens { back: number; out: number; y: number }
const LENSES: Lens[] = [
  { back: 9.6, out: 2.3, y: 2.1 }, { back: 9.6, out: 3, y: 1.9 }, { back: 10.6, out: 2.5, y: 2.3 }, { back: 8.8, out: 2.7, y: 2.1 },
  { back: 9.4, out: 3.7, y: 1.9 }, { back: 11, out: 3.3, y: 2.4 }, { back: 8.8, out: 4.3, y: 2.2 },
]
const POSTS = [-2.4, -1.8, -3, -1.1, -3.7, 0]
const KERB = 1.25
const CAR_L = 2.2

interface Pick { lens: Lens; post: Vec2 }

export class Framing {
  private pick: Pick | null = null
  private near = 0
  private rise = 0

  constructor(private city: City) {}
  reset() { this.pick = null; this.near = 0; this.rise = 0 }
  get post(): Vec2 | null { return this.pick?.post ?? null }

  view(p: Player, car: Car, slot: Slot, aspect: number, dt: number, orbit: { yaw: number; pitch: number }, out: View) {
    this.pick ??= this.choose(car, slot, aspect)
    const { lens, post } = this.pick
    const at = this.frame(slot)
    this.near = Math.max(this.near, 1 - Math.min(1, Math.hypot(car.x - slot.x, car.z - slot.z) / 6))
    at(-lens.back + this.near * 1.5, lens.out, lens.y - this.near * 0.15, out.pos)
    this.dodge(out.pos, car, dt)
    this.aim(this.subjects(p, post, car, slot), aspect, orbit, out)
  }

  price(p: Player, car: Car, aspect: number, orbit: { yaw: number; pitch: number }, out: View) {
    const face = p.pos.clone()
    face.y += 1.53
    const side = (face.x - car.x) * Math.cos(car.heading) - (face.z - car.z) * Math.sin(car.heading) > 0 ? 1 : -1
    const window = new THREE.Vector3(car.x + 0.8 * side * Math.cos(car.heading), 1.22, car.z - 0.8 * side * Math.sin(car.heading))
    const toward = window.clone().sub(face).setY(0)
    const gap = toward.length()
    const angle = THREE.MathUtils.clamp(aspect, 0.65, 1.35) + orbit.yaw * 0.35
    const spread = (gap * Math.sin(angle) + 0.72) / aspect
    const reach = Math.max(2.4, spread * (aspect < 0.8 ? 0.95 : 1.35) + gap * Math.cos(angle) * 0.5)
    out.look.lerpVectors(face, window, 0.5)
    out.look.y -= 0.23
    let best = -1
    for (const turn of [side, -side]) {
      const eye = toward.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn * angle).setLength(reach).add(out.look)
      eye.y = face.y + 0.32 + orbit.pitch
      const room = freeArm(this.city, face, eye)
      const clear = sees(this.city, face, eye, () => false, 0.18)
      const score = room + (clear ? reach : 0)
      if (score > best) {
        best = score
        out.pos.copy(eye).sub(face).setLength(Math.max(1.6, room)).add(face)
      }
      if (clear && room >= reach) break
    }
    out.fov = aspect < 0.8 ? 60 : 43
  }

  private frame(slot: Slot) {
    const e = this.city.edges[slot.edge]
    const c = this.city.pointOn(e, slot.t, 0)
    const l = Math.hypot(c.x - slot.x, c.z - slot.z) || 1
    const [ox, oz] = [(c.x - slot.x) / l, (c.z - slot.z) / l]
    const [fx, fz] = [Math.sin(slot.heading), Math.cos(slot.heading)]
    return (along: number, side: number, y: number, v = new THREE.Vector3()) => v.set(slot.x + fx * along + ox * side, y, slot.z + fz * along + oz * side)
  }

  private dodge(pos: THREE.Vector3, car: Car, dt: number) {
    const hit = solids.near(pos.x, pos.z, 4).some((b) => !isCar(b, car) && overlaps(b, pos.x, pos.z, 1.1))
    this.rise += ((hit ? 0.9 : 0) - this.rise) * (1 - Math.exp(-dt * 3))
    pos.y += this.rise
  }

  subjects(p: Player, post: Vec2, car: Car, slot: Slot): THREE.Vector3[] {
    const at = this.frame(slot)
    const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)]
    const near = Math.hypot(p.pos.x - post.x, p.pos.z - post.z) < 3 ? p.pos : post
    const out = [at(-slot.len / 2, -KERB, 0), at(slot.len / 2, -KERB, 0), at(-slot.len / 2, 0.9, 0), new THREE.Vector3(near.x, 0.1, near.z), new THREE.Vector3(near.x, 2.05, near.z)]
    for (const w of [-0.9, 0.9]) for (const l of [-CAR_L, CAR_L]) for (const y of [0.1, 1.5]) out.push(new THREE.Vector3(car.x + w * c + l * s, y, car.z - w * s + l * c))
    return out
  }

  private aim(points: THREE.Vector3[], aspect: number, orbit: { yaw: number; pitch: number }, out: View) {
    let [y0, y1, p0, p1] = [Infinity, -Infinity, Infinity, -Infinity]
    const base = Math.atan2(points[1].x - out.pos.x, points[1].z - out.pos.z)
    for (const q of points) {
      const [dx, dy, dz] = [q.x - out.pos.x, q.y - out.pos.y, q.z - out.pos.z]
      const a = Math.atan2(dx, dz) - base
      const yaw = Math.atan2(Math.sin(a), Math.cos(a))
      const pitch = Math.atan2(dy, Math.hypot(dx, dz))
      ;[y0, y1, p0, p1] = [Math.min(y0, yaw), Math.max(y1, yaw), Math.min(p0, pitch), Math.max(p1, pitch)]
    }
    const yaw = base + (y0 + y1) / 2 + orbit.yaw * 0.5
    const pitch = (p0 + p1) / 2 + (aspect < 0.8 ? -0.02 : 0.03) - orbit.pitch * 0.4
    out.look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(10).add(out.pos)
    const wide = Math.tan((y1 - y0) / 2) / aspect
    const tall = Math.tan((p1 - p0) / 2 + 0.03)
    out.fov = THREE.MathUtils.clamp((Math.atan(Math.max(wide, tall) * 1.2) * 360) / Math.PI, aspect < 0.8 ? 58 : 40, aspect < 0.8 ? 82 : 58)
    out.roll = 0
  }

  private choose(car: Car, slot: Slot, aspect: number): Pick {
    const at = this.frame(slot)
    const far = aspect < 0.8 ? 1.5 : 0
    const lenses = LENSES.map((l) => ({ ...l, back: l.back + far, y: l.y + far * 0.35 }))
    const posts = this.posts(at)
    const own = (b: Box) => isCar(b, car)
    const scenery = [at(0, 0, 0.3), at(CAR_L, -KERB, 0.15), new THREE.Vector3(car.x, 0.9, car.z), new THREE.Vector3(car.x, 1.4, car.z)]
    const size = solids.near(car.x, car.z, 2).find(own)
    const parked: Box = { x: slot.x, z: slot.z, heading: slot.heading, halfLen: size?.halfLen ?? CAR_L, halfWidth: size?.halfWidth ?? 0.9 }
    let best: Pick = { lens: lenses[0], post: posts[0].at }
    let least = Infinity
    lenses.forEach((lens, i) => {
      const eye = at(-lens.back, lens.out, lens.y)
      let cost = i * 0.25 + (this.taken(eye) ? 30 : 0)
      for (const q of scenery) if (!sees(this.city, eye, q, own, 0.1)) cost += 3
      for (const post of posts) {
        const body = [0.5, 1.2, 1.75].filter((y) => !sees(this.city, eye, new THREE.Vector3(post.at.x, y, post.at.z), own, 0.25, [parked])).length
        const total = cost + post.cost + body * 2.5
        if (total < least) { least = total; best = { lens, post: post.at } }
      }
    })
    return best
  }

  private posts(at: ReturnType<Framing['frame']>) {
    const list = POSTS.flatMap((along, i) => [0.75, 1.15].map((deep, k) => ({ at: at(along, -KERB - deep, 0), cost: i * 0.5 + k * 0.4 })))
    const free = list.filter((q) => this.city.groundAt(q.at.x, q.at.z) > 0.1 && !insideBuilding(this.city, q.at.x, q.at.z, 0.4) && !solids.near(q.at.x, q.at.z, 3).some((b) => overlaps(b, q.at.x, q.at.z, 0.45)))
    return free.length ? free : list
  }

  private taken(v: THREE.Vector3) { return insideBuilding(this.city, v.x, v.z, 0.6) || solids.near(v.x, v.z, 4).some((b) => overlaps(b, v.x, v.z, 0.45)) }
}

const isCar = (b: Box, car: Car) => { const q = toBox(b, car.x, car.z); return Math.hypot(q.u, q.v) < 0.8 }
