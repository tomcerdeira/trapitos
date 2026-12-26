import type { Car } from '../cars/types'
import type { FolkClip, TalkClip } from './bake'
import type { Carry } from './streetProps'
import type { Vec2 } from '../core/types'
import type { Block, City } from '../city/city'
import { barrioAt } from '../city/streets/zone'
import { detour } from './detour'
import { cornerOf, corners, crossing } from './nav'
import { Person } from './person'
import type { FanGoal } from './types'
import { type NearBoxes, around, clearLine, pushBoxes, slide } from './solid'
import { SUITED, SUITS, anyone, fanDress, isWoman, outfit, silverHair } from './wardrobe'

export type Shelter = Vec2 & { turn: number }
type Habit = 'pasea' | 'mira' | 'charla'

export class Walker extends Person {
  suit = false
  carry: Carry | null = null
  private daily: FolkClip = 'camina'
  private item: Carry | null = null
  private umbrella = false
  private cover: Shelter | null = null
  private path: Vec2[] = []
  private search = 0
  private greeting = 0
  private known = false
  private recognitionThreshold = 0
  private dodging = 0
  private sidestep = 0
  habit: Habit = 'pasea'
  dog: { x: number; z: number; heading: number; at: number } | null = null
  goal: FanGoal | null = null
  private last = -1
  private block: Block | null = null
  private corner = 0
  private way: 1 | -1 = 1
  private off = 1
  private to: Vec2 = { x: 0, z: 0 }
  private pace = 1.3
  private seed = 0
  private bump = 0

  private rnd = () => { this.seed = (this.seed * 16807 + 11) % 2147483647; return this.seed / 2147483647 }

  dressUp(seed: number, block: Block) {
    this.seed = (seed * 7919 + 101) % 2147483647
    for (let i = 0; i < 3; i++) this.rnd()
    const r = this.rnd
    const zone = barrioAt(block.cx, block.cz)
    this.suit = (zone === 'madero' || zone === 'recoleta' || zone === 'obelisco') && r() < 0.28
    this.model = this.suit ? SUITED[r() < 0.5 ? 0 : 1] : anyone(r)
    this.dress = outfit(this.model, r, zone)
    if (this.suit) this.dress.shirt = this.dress.pants = SUITS[Math.floor(r() * SUITS.length)]
    this.umbrella = r() < 0.68
    const older = silverHair(this.dress)
    const hurried = !older && (this.suit || r() < 0.26)
    this.tall = (older ? 0.87 : 0.91) + r() * 0.18
    this.wide = 0.85 + r() * 0.42
    this.pace = (older ? 0.8 : hurried ? 1.7 : 1.12) + r() * 0.32
    this.recognitionThreshold = r()
    const k = r()
    this.dog = null
    this.habit = 'pasea'
    if (k < 0.12) { this.set('perro'); this.dog = { x: 0, z: 0, heading: 0, at: r() }; this.pace = Math.min(this.pace, 1.25) }
    else if (k < 0.3) { this.set('celularCamina'); this.pace = Math.min(this.pace, 1.15) }
    else if (older) this.set('mayor')
    else if (hurried) this.set('apurado')
    else if (k < 0.47) { this.item = 'bolsa'; this.set('camina') }
    else if (k < 0.53 && !this.suit) { this.item = 'carrito'; this.set('empuja'); this.pace = 1.05 }
    else if (k < 0.7 && !isWoman(this.model)) this.set('canchero')
    else this.set('camina')
    this.daily = this.clip
  }

  dressFan(goal: FanGoal) {
    this.suit = false
    this.goal = goal
    this.dress = fanDress(this.rnd, goal.shirts)
    this.dog = null
    const run = !goal.away && this.rnd() < 0.16
    this.pace = run ? 3.1 : 1.5 + this.rnd() * 0.6
    this.item = !run && this.rnd() < 0.3 ? 'bandera' : null
    this.daily = run ? 'corre' : this.item ? 'carga' : isWoman(this.model) ? 'camina' : 'canchero'
    this.set(this.daily)
  }
  private rank(p: Vec2) { const g = this.goal!; return Math.hypot(p.x - g.x, p.z - g.z) * (g.away ? -1 : 1) }

  leaving(p: Vec2) { return !!this.goal && (this.x - p.x) * Math.sin(this.heading) + (this.z - p.z) * Math.cos(this.heading) > 0 }

  place(b: Block, side: number, at: number) {
    this.block = b
    this.way = (this.goal ? this.rank(cornerOf(b, side + 1, 1)) < this.rank(cornerOf(b, side, 1)) : this.rnd() < 0.5) ? 1 : -1
    this.off = Math.min(b.walk - 0.75, 0.7 + this.rnd() * Math.max(0.1, b.walk - 1.5))
    const [p, q] = [cornerOf(b, side, this.off), cornerOf(b, side + 1, this.off)]
    this.x = p.x + (q.x - p.x) * at
    this.z = p.z + (q.z - p.z) * at
    this.corner = this.way > 0 ? side + 1 : side
    this.to = cornerOf(b, this.corner, this.off)
    this.heading = Math.atan2(this.to.x - this.x, this.to.z - this.z)
    this.floor = this.y = 0.15
    if (this.dog) Object.assign(this.dog, { x: this.x + Math.sin(this.heading) * 1.2, z: this.z + Math.cos(this.heading) * 1.2, heading: this.heading })
  }
  stand(p: Vec2, heading: number, habit: Habit, clip: 'celular' | 'escucha' | TalkClip) {
    this.x = p.x
    this.z = p.z
    this.heading = heading
    this.habit = habit
    this.dog = null
    this.item = null
    if (habit === 'mira') {
      const k = this.rnd()
      this.item = k < 0.3 ? 'mate' : k < 0.5 ? 'pucho' : k < 0.75 ? 'camara' : null
    }
    this.daily = this.item === 'camara' ? 'filma' : this.item === 'pucho' ? 'fuma' : this.item ? 'toma' : clip
    this.set(this.daily)
    this.speed = 0
  }

  resume(rain: boolean) {
    if (!rain) { this.cover = null; this.search = 0 }
    const cover = rain && this.umbrella && this.habit === 'pasea' && !this.goal && !this.dog
    this.carry = cover ? 'paraguas' : this.item
    this.set(cover ? 'carga' : this.daily)
  }

  greet(player: Vec2, total: number, dt: number) {
    if (this.habit !== 'pasea' || this.item || this.daily === 'celularCamina') return false
    const dx = player.x - this.x, dz = player.z - this.z
    const distance = Math.hypot(dx, dz)
    if (distance > 6) { this.greeting = 0; return false }
    if (!this.known && total >= 50_000 && this.recognitionThreshold < Math.min(0.9, 0.22 + Math.log10(total / 50_000) * 0.3)
      && dx * Math.sin(this.heading) + dz * Math.cos(this.heading) > 0) {
      this.known = true
      this.greeting = 1.75
    }
    if ((this.greeting -= dt) <= 0) return false
    this.watch(player, 'saludoMano', dt)
    return true
  }

  shelter(city: City, near: NearBoxes, dt: number, shelters: ReadonlySet<Shelter>, others: readonly Walker[]) {
    if (this.umbrella || this.habit !== 'pasea' || this.item === 'carrito') return false
    if (!this.cover && (this.search -= dt) <= 0) {
      this.search = 2 + this.rnd()
      let best = 22
      for (const stop of shelters) {
        const dx = stop.x - this.x, dz = stop.z - this.z
        const d = Math.hypot(dx, dz)
        if (d > best) continue
        if (others.some(w => w.cover === stop) || !clearLine(city, this, stop, 0.3)) continue
        this.cover = stop
        best = d
      }
      if (this.cover) {
        const { x, z, turn } = this.cover
        const target = { x: x + Math.sin(turn) * 0.39, z: z + Math.cos(turn) * 0.39 }
        this.path = detour(city, this, target, 0.33, best + 3, near)
        const end = this.path.at(-1)
        if (!end || Math.hypot(end.x - target.x, end.z - target.z) > 0.45) this.cover = null
      }
    }
    const stop = this.cover
    if (!stop) return false
    const next = this.path[0]
    if (next && Math.hypot(this.x - next.x, this.z - next.z) < 0.25) this.path.shift()
    if (!this.path.length) {
      this.carry = null
      this.speed = 0
      this.turnTo(stop.turn, 5, dt)
      this.set('quieto')
    } else if (!this.approach(city, near, dt, this.path[0].x, this.path[0].z, 3.4)) {
      this.cover = null
      this.search = 4
      return false
    }
    return true
  }

  watch(p: Vec2, clip: FolkClip, dt: number) {
    this.carry = null
    this.speed = 0
    this.turnTo(Math.atan2(p.x - this.x, p.z - this.z), 8, dt)
    this.set(clip)
  }

  approach(city: City, near: NearBoxes, dt: number, x: number, z: number, speed: number) {
    const d = Math.hypot(x - this.x, z - this.z)
    if (d < 0.24) return false
    this.carry = null
    const step = Math.min(speed * dt, d) / d
    const ox = this.x, oz = this.z
    slide(city, this, (x - ox) * step, (z - oz) * step, 0.3, near(ox, oz, 3))
    this.speed = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 0.001)
    this.turnTo(Math.atan2(x - ox, z - oz), 9, dt)
    this.set(this.speed > 2.5 ? 'corre' : 'camina')
    return this.speed > 0.2
  }

  avoidCars(city: City, near: NearBoxes, dt: number, cars: readonly Car[]) {
    if (this.dog || this.habit !== 'pasea') return false
    if (this.dodging <= 0) for (const c of cars) {
      const dx = this.x - c.x, dz = this.z - c.z
      if (Math.abs(dx) > 13 || Math.abs(dz) > 13) continue
      const s = Math.sin(c.heading), co = Math.cos(c.heading)
      const ahead = (dx * s + dz * co) * Math.sign(c.speed) - c.plan.spec.len / 2
      const side = dx * co - dz * s
      if (ahead < -0.3 || ahead > Math.abs(c.speed) * 0.85 + 0.5 || Math.abs(side) > c.plan.spec.width / 2 + 0.38) continue
      this.sidestep = c.heading + (side < 0 ? -1 : 1) * Math.PI / 2
      this.dodging = 0.48
      break
    }
    if (this.dodging <= 0) return false
    this.dodging -= dt
    return this.approach(city, near, dt, this.x + Math.sin(this.sidestep), this.z + Math.cos(this.sidestep), 3.8)
  }

  private next(city: City) {
    const b = this.block!
    if (this.goal) { this.advance(city, b); return }
    const cross = this.rnd() < 0.42 ? crossing(city, this, b, this.off, this.rnd()) : null
    if (cross) {
      this.block = cross.block
      this.corner = cross.corner
      this.way = this.rnd() < 0.5 ? 1 : -1
      this.off = Math.min(this.off, cross.block.walk - 0.7)
      this.to = cornerOf(cross.block, cross.corner, this.off)
      return
    }
    this.corner = (this.corner + this.way + corners(b)) % corners(b)
    this.to = cornerOf(b, this.corner, this.off)
  }

  private advance(city: City, b: Block) {
    const n = corners(b)
    const came = this.last
    this.last = b.id * 64 + this.corner
    const options = [...[1, n - 1].map((d) => ({ block: b, corner: (this.corner + d) % n })), ...[0, 0.99].flatMap((k) => crossing(city, this, b, this.off, k) ?? [])]
      .map((o) => ({ ...o, to: cornerOf(o.block, o.corner, Math.min(this.off, o.block.walk - 0.7)) }))
      .filter((o) => o.block.id * 64 + o.corner !== came)
      .sort((p, q) => this.rank(p.to) - this.rank(q.to))
    const pick = options[0]
    this.block = pick.block
    this.corner = pick.corner
    this.off = Math.min(this.off, pick.block.walk - 0.7)
    this.to = pick.to
  }

  walk(city: City, dt: number, near: NearBoxes, crowd: readonly Vec2[]) {
    if (this.habit !== 'pasea') return
    if (Math.hypot(this.to.x - this.x, this.to.z - this.z) < 0.7) this.next(city)
    let goal = Math.atan2(this.to.x - this.x, this.to.z - this.z)
    const boxes = this.floor < 0.1 ? near(this.x, this.z, 5) : []
    if (boxes.length) goal = around(this.x, this.z, goal, 0.35, 3, boxes)
    const dodge = this.dodge(crowd)
    this.bump += (dodge.slow - this.bump) * (1 - Math.exp(-dt * 6))
    this.turnTo(goal + dodge.turn, 5.5, dt)
    this.speed = this.pace * (this.floor < 0.1 ? 1.25 : 1) * (1 - this.bump * 0.75)
    this.x += Math.sin(this.heading) * this.speed * dt
    this.z += Math.cos(this.heading) * this.speed * dt
    if (boxes.length) pushBoxes(this, 0.3, boxes)
    if (dodge.turn || boxes.length) city.collide(this, 0.3)
    this.pullDog(dt)
  }

  private dodge(crowd: readonly Vec2[]) {
    const [fx, fz] = [Math.sin(this.heading), Math.cos(this.heading)]
    let [turn, slow] = [0, 0]
    for (const q of crowd) {
      const [dx, dz] = [q.x - this.x, q.z - this.z]
      if (q === this || Math.abs(dx) > 2.4 || Math.abs(dz) > 2.4) continue
      const ahead = dx * fx + dz * fz
      const left = dx * fz - dz * fx
      if (ahead < 0.05 || ahead > 2.4 || Math.abs(left) > 0.75) continue
      turn += (left > 0 ? -1 : 1) * 0.55 * (1 - ahead / 2.4)
      if (ahead < 0.8) slow = 1
    }
    return { turn: Math.max(-0.9, Math.min(0.9, turn)), slow }
  }

  private pullDog(dt: number) {
    const d = this.dog
    if (!d) return
    const sway = Math.sin(this.x * 0.7 + this.z * 0.6) * 0.55
    const [gx, gz] = [this.x + Math.sin(this.heading + 0.35 + sway * 0.4) * 1.35, this.z + Math.cos(this.heading + 0.35 + sway * 0.4) * 1.35]
    const k = 1 - Math.exp(-dt * 4)
    const [ox, oz] = [d.x, d.z]
    d.x += (gx - d.x) * k
    d.z += (gz - d.z) * k
    const moved = Math.hypot(d.x - ox, d.z - oz)
    if (moved > 1e-4) { const h = Math.atan2(d.x - ox, d.z - oz); d.heading += Math.atan2(Math.sin(h - d.heading), Math.cos(h - d.heading)) * (1 - Math.exp(-dt * 7)) }
    d.at = (d.at + moved / 0.62) % 1
  }
}
