import * as THREE from 'three'
import type { Vec2 } from '../core/types'
import { barrioAt } from '../city/streets/zone'
import type { City } from '../city/city'
import { detour } from './detour'
import { route, shortcut } from './nav'
import type { TalkClip } from './bake'
import type { FolkName } from './clips'
import { Person } from './person'
import { type NearBoxes, clearLine, slide } from './solid'
import type { Dog, Npc, NpcRole } from './types'
import { type Look, casting } from './wardrobe'

const TALK: Partial<Record<NpcRole, TalkClip>> = { policia: 'firme', mio: 'explica', chorro: 'duda', jefe: 'discute', traidor: 'discute' }
export const CHAT: readonly TalkClip[] = ['habla', 'explica', 'discute', 'explica', 'habla']
const HITS: readonly Npc['mood'][] = ['golpe', 'trapazo', 'cae', 'dobla']
const BUSY: readonly Npc['mood'][] = [...HITS, 'cubre', 'apreton', 'chocaCinco', 'tango', 'correa', 'bandeja']
export const RADIUS = 0.32
const ARRIVED = 0.6
const REACH = [9, 17, 30]
let ids = 1

export class Actor extends Person implements Npc {
  readonly id = ids++
  readonly root = new THREE.Group()
  talk?: TalkClip
  dogs?: readonly Dog[]
  checked = false
  cast: FolkName
  private _mood: Npc['mood'] = 'quieto'
  private path: Vec2[] = []
  private goal: Vec2 | null = null
  private think = 0
  private steps: Vec2[] = []
  private look = 0
  private roam = 0
  private last: Vec2
  private stuck = 0

  constructor(public role: NpcRole, x: number, z: number, look?: Look) {
    super()
    const c = casting(role, Math.random, barrioAt(x, z), look)
    this.model = this.cast = c.model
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
    if (HITS.includes(m)) this.replay()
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
    const v = Math.min(speed, Math.max(0.8, left * 3)) * Math.max(0.12, Math.cos(heading - this.heading)) ** 1.5
    const [ox, oz] = [this.x, this.z]
    slide(city, this, Math.sin(this.heading) * v * dt, Math.cos(this.heading) * v * dt, RADIUS, near(this.x, this.z, 3))
    return this.stalled(Math.hypot(this.x - ox, this.z - oz) < v * dt * 0.3, left, dt)
  }
  private settle() { this.goal = null; this.path = []; this.steps = []; this.stuck = 0; this.roam = 0 }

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

  private around(city: City, near: NearBoxes) {
    for (let k = this.roam > 0 ? 1 : 0; k < REACH.length; k++) {
      const to = this.carrot(REACH[k] - 1)
      this.steps = detour(city, this, to, RADIUS + 0.06, REACH[k], near)
      const end = this.steps[this.steps.length - 1]
      this.look = k ? 1.2 * k : 0.4
      if (end && Math.hypot(end.x - to.x, end.z - to.z) < 0.7) return
    }
  }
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

  private talking(): TalkClip {
    if (this.role === 'peaton' && this.root.children.length) return 'habla'
    return this.talk ?? TALK[this.role] ?? CHAT[this.id % CHAT.length]
  }

  tick(dt: number) {
    const [dx, dz] = [this.x - this.last.x, this.z - this.last.z]
    const d = Math.hypot(dx, dz)
    this.last = { x: this.x, z: this.z }
    const v = d > 3 ? 0 : d / Math.max(dt, 1e-3)
    this.speed += (v - this.speed) * (1 - Math.exp(-dt * 12))
    const going = this.speed > 0.35 && !BUSY.includes(this._mood)
    const taunt = this.role === 'rival' && (this.mood === 'festeja' || this.mood === 'habla')
    const still = this.mood === 'camina' || this.mood === 'corre' ? 'quieto' : this.mood === 'habla' ? this.talking() : this.mood
    this.set(going ? this.dogs ? 'perro' : (this.speed > 2.7 ? 'corre' : 'camina') : taunt ? 'burla' : still)
    this.root.position.set(this.x, this.y, this.z)
    this.root.rotation.y = this.heading
  }
}
