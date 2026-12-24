import * as THREE from 'three'
import type { Vec2 } from '../core/types'
import type { City } from '../city/city'
import { type FolkClip, NOVIA_CLIPS } from './bake'
import { detour } from './detour'
import { route, shortcut } from './nav'
import { Person } from './person'
import { type NearBoxes, clearLine, slide } from './solid'
import type { Npc, NpcRole } from './types'
import { casting } from './wardrobe'

const STILL: Record<Npc['mood'], FolkClip> = { camina: 'quieto', corre: 'quieto', quieto: 'quieto', trabaja: 'trabaja', golpe: 'golpe', festeja: 'festeja', habla: 'habla', guardia: 'guardia', trapazo: 'trapazo', cae: 'cae', dobla: 'dobla', ...NOVIA_CLIPS }
const BUSY: readonly Npc['mood'][] = ['golpe', 'trapazo', 'cae', 'dobla']
export const RADIUS = 0.32
const ARRIVED = 0.6
/** Meters it looks around to dodge, a bit more each time. */
const REACH = [9, 17, 30]
let ids = 1

/** The run's character. The run sends position, heading and mood; how it looks is resolved here. */
export class Actor extends Person implements Npc {
  readonly id = ids++
  readonly root = new THREE.Group()
  private _mood: Npc['mood'] = 'quieto'
  private path: Vec2[] = []
  private goal: Vec2 | null = null
  private think = 0
  private steps: Vec2[] = []
  private look = 0
  private roam = 0
  private last: Vec2
  private stuck = 0

  constructor(public role: NpcRole, x: number, z: number) {
    super()
    const c = casting(role, Math.random)
    this.model = c.model
    this.dress = c.dress
    this.tall = c.tall
    this.wide = c.wide
    this.x = x
    this.z = z
    this.last = { x, z }
    this.set('quieto')
  }
  get mood() { return this._mood }
  set mood(m: Npc['mood']) {
    if (BUSY.includes(m)) this.replay()
    this._mood = m
  }

  goTo(city: City, to: Vec2, speed: number, dt: number, near: NearBoxes): boolean {
    const left = Math.hypot(to.x - this.x, to.z - this.z)
    if (left < ARRIVED) { this.settle(); return true }
    this.plan(city, to, dt)
    if (this.steps.length > 1 && Math.hypot(this.steps[0].x - this.x, this.steps[0].z - this.z) < 0.3) this.steps.shift()
    const aim = this.path[0] ?? to
    if (this.path.length > 1 && Math.hypot(aim.x - this.x, aim.z - this.z) < 0.9) this.path.shift()
    if ((this.look -= dt) <= 0) this.around(city, near)
    const step = this.steps[0] ?? this.path[0] ?? to
    const heading = Math.atan2(step.x - this.x, step.z - this.z)
    this.turnTo(heading, 12, dt)
    // Moves toward where it faces: turns like a person, not like a game piece.
    const v = Math.min(speed, Math.max(0.8, left * 3)) * Math.max(0.12, Math.cos(heading - this.heading)) ** 1.5
    const [ox, oz] = [this.x, this.z]
    slide(city, this, Math.sin(this.heading) * v * dt, Math.cos(this.heading) * v * dt, RADIUS, near(this.x, this.z, 3))
    return this.stalled(Math.hypot(this.x - ox, this.z - oz) < v * dt * 0.3, left, dt)
  }
  private settle() { this.goal = null; this.path = []; this.steps = []; this.stuck = 0; this.roam = 0 }

  /** Stuck: searches again, farther each time. If the goal is blocked, ending up beside it is enough. */
  private stalled(slow: boolean, left: number, dt: number): boolean {
    this.stuck = slow ? this.stuck + dt : Math.max(0, this.stuck - dt * 2)
    this.roam = Math.max(0, this.roam - dt)
    if (this.stuck < 0.35) return false
    this.stuck = 0
    this.look = 0
    if (left < 1.4 && this.roam > 0) { this.settle(); return true }
    this.roam = 4
    this.goal = null
    return false
  }

  private plan(city: City, to: Vec2, dt: number) {
    this.think -= dt
    const last = this.path[this.path.length - 2] ?? this
    const moved = this.goal ? Math.hypot(this.goal.x - to.x, this.goal.z - to.z) : Infinity
    if (!this.path.length || moved > 2.5 && (moved > 30 || !clearLine(city, last, to, 0.42))) { this.path = route(city, this, to); this.look = 0 }
    if (moved > 2.5) this.goal = { ...to }
    this.path[this.path.length - 1] = { ...to }
    if (this.think <= 0) { shortcut(city, this, this.path); this.think = 0.35 }
  }

  /** The next few meters, dodging whatever is there. If there is no way out nearby, looks farther and keeps what it found. */
  private around(city: City, near: NearBoxes) {
    for (let k = this.roam > 0 ? 1 : 0; k < REACH.length; k++) {
      const to = this.carrot(REACH[k] - 1)
      this.steps = detour(city, this, to, RADIUS + 0.06, REACH[k], near)
      const end = this.steps[this.steps.length - 1]
      this.look = k ? 1.2 * k : 0.4
      if (end && Math.hypot(end.x - to.x, end.z - to.z) < 0.7) return
    }
  }
  /** Point of the path at `d` meters at most. */
  private carrot(d: number): Vec2 {
    let here: Vec2 = this
    for (const p of this.path) {
      const l = Math.hypot(p.x - here.x, p.z - here.z)
      if (l > d) return { x: here.x + ((p.x - here.x) * d) / l, z: here.z + ((p.z - here.z) * d) / l }
      d -= l
      here = p
    }
    return { x: here.x, z: here.z }
  }

  tick(dt: number) {
    const [dx, dz] = [this.x - this.last.x, this.z - this.last.z]
    const d = Math.hypot(dx, dz)
    this.last = { x: this.x, z: this.z }
    const v = d > 3 ? 0 : d / Math.max(dt, 1e-3)
    this.speed += (v - this.speed) * (1 - Math.exp(-dt * 12))
    const going = this.speed > 0.35 && !BUSY.includes(this._mood)
    this.set(going ? (this.speed > 2.7 ? 'corre' : 'camina') : STILL[this._mood])
    this.root.position.set(this.x, this.y, this.z)
    this.root.rotation.y = this.heading
  }
}
