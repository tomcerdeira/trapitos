import type { City } from '../city/city'
import { type CarPlan, planCar, type Rng } from '../rules'
import type { Quality, Vec2 } from '../core/types'
import { Auto } from './auto'
import { type Catalog, tintFor } from './catalog'
import { dirtAt, keyAt, planAt } from './flota'
import type { Flow } from './flow'
import { type Lane, Roads, type Turn } from './lanes'
import type { VehicleKey } from './vehicles'

const COUNT: Record<Quality, number> = { alta: 26, media: 18, baja: 11, minima: 9 }
const NEAR = 55
const FAR = 150
const GONE = 205
const PLANS: [VehicleKey, number][] = [['colectivo', 0.1], ['moto', 0.13], ['bici', 0.05]]

export type Seen = (x: number, z: number, r: number) => boolean

/** Keeps the street alive around the focus: spawns and despawns cars where unseen. */
export class Movers {
  readonly list: Auto[] = []
  changed = true
  rush = 1
  private wait = 0

  constructor(private city: City, private roads: Roads, private catalog: Catalog, private flow: Flow, private rng: Rng) {}

  make(plan: CarPlan, key: VehicleKey, at: Vec2): Auto {
    const a = new Auto(plan, key, this.catalog.get(key)!.dims)
    a.tint.splice(0, 3, ...tintFor(key, plan.color))
    a.temper = 0.86 + this.rng() * 0.28
    a.dirt = dirtAt(this.rng, at)
    a.skin = Math.floor(this.rng() * 4)
    if (key === 'bici') a.temper = 0.55
    return a
  }
  add(a: Auto) { this.list.push(a); this.changed = true }
  drop(a: Auto) { const i = this.list.indexOf(a); if (i >= 0) this.list.splice(i, 1); this.changed = true }

  /** Places it on a lane already moving. */
  put(a: Auto, lane: Lane, s: number, route: Turn[] = []) {
    a.move = a.turn = a.next = a.clearing = a.wish = a.arrive = a.hold = null
    a.past = []
    a.lane = lane
    a.s = Math.max(1, Math.min(lane.len - 1, s))
    a.route = route
    a.backing = 0
    a.slide = 0
    this.flow.pose(a)
    a.place(a.x, a.z, a.heading)
    a.speed = lane.way.vmax * 0.5
  }

  private random(at: Vec2): Auto {
    let r = this.rng()
    for (const [key, k] of PLANS) { if (r < k) return this.make(planCar(this.rng, 0, 'sedan'), key, at); r -= k }
    const plan = planAt(this.rng, at, 3)
    return this.make(plan, keyAt(plan, this.rng, at), at)
  }

  stream(focus: Vec2, quality: Quality, seen: Seen, fresh: boolean, dt: number) {
    for (const a of [...this.list]) {
      const d = Math.hypot(a.x - focus.x, a.z - focus.z)
      const first = !!a.lane && !a.red && !this.flow.on(a.lane).some((o) => o.s > a.s)
      const lost = a.stuck > (first || a.turn ? 7 : 30) && d > 12 && !seen(a.x, a.z, a.dims.len / 2 + 1)
      if ((a.state === 'transito' || a.state === 'busca') && (d > GONE || lost || (a.lane && !this.roads.exits(a.lane.way).length && a.state === 'transito' && !seen(a.x, a.z, a.dims.len)))) this.drop(a)
      else if (a.state === 'busca' && d > FAR) a.state = 'transito'
    }
    this.wait -= dt
    const want = Math.round(COUNT[quality] * this.rush)
    for (let n = fresh ? want * 3 : this.wait <= 0 ? 1 : 0; n > 0 && this.list.length < want; n--) {
      this.wait = 0.12
      this.spawn(focus, seen, fresh)
    }
  }
  private spawn(focus: Vec2, seen: Seen, fresh: boolean) {
    const a = this.rng() * Math.PI * 2
    const d = fresh ? 12 + this.rng() * (FAR - 12) : NEAR + this.rng() * (FAR - NEAR)
    const p = { x: focus.x + Math.sin(a) * d, z: focus.z + Math.cos(a) * d }
    const edges = this.city.edgesNear(p.x, p.z, 30)
    if (!edges.length) return
    const e = edges[Math.floor(this.rng() * edges.length)]
    const dirs = ([1, -1] as const).filter((k) => this.roads.alive(e, k))
    if (!dirs.length) return
    if (this.flow.crowded(e.id, 3)) return
    const w = this.roads.way(e, dirs[Math.floor(this.rng() * dirs.length)])
    const auto = this.random(p)
    const i = auto.key === 'bici' || auto.key === 'colectivo' ? 0 : Math.floor(this.rng() * w.lanes.length)
    if (auto.key === 'colectivo' && w.laneWidth < 2.8) return
    const lane = this.roads.lane(w, i)
    if (lane.len < 14) return
    const s = 5 + this.rng() * (lane.len - 12)
    const q = lane.at(s)
    if (!this.spot(lane, s) || (!fresh && Math.hypot(q.x - focus.x, q.z - focus.z) < 160 && seen(q.x, q.z, 5))) return
    this.put(auto, lane, s)
    this.add(auto)
  }
  /** Does a car fit here without running over anyone? */
  spot(lane: Lane, s: number): boolean {
    const q = lane.at(s)
    return this.list.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > (o.dims.len > 6 ? 13 : 10))
  }

  /** Ordinary car: may look for a spot. */
  ordinary(a: Auto): boolean { return !['colectivo', 'moto', 'bici'].includes(a.key) && a.dims.len < 5.8 }

  /** Leaves an identical one on the street that drives on: the original will enter from elsewhere. */
  twin(a: Auto) {
    const b = new Auto(a.plan, a.key, a.dims)
    b.tint.splice(0, 3, ...a.tint)
    b.place(a.x, a.z, a.heading)
    const { speed, s, lane, turn, next, clearing, wish, past, temper, dirt, skin, spin, steer, pitch, roll, stuck, wasNear } = a
    Object.assign(b, { speed, s, lane, turn, next, clearing, wish, past, temper, dirt, skin, spin, steer, pitch, roll, stuck, wasNear })
    this.add(b)
    return b
  }
}
