import type { Block, City } from '../city/city'
import type { Vec2 } from '../core/types'
import { type CarPlan, type Rng } from '../rules'
import type { Auto } from './auto'
import { keyAt, planAt } from './flota'
import type { Movers } from './crowdfill'
import { type Flow, REWIND } from './flow'
import { hasLights, type Lane, lightPhase, type Pt, type Roads, type Turn } from './lanes'
import { overlap } from './obb'

/** Lane point to reach. */
export interface Spot { lane: Lane; s: number }
interface Entry extends Spot { turn: Turn | null; route: Turn[]; path: number; open: boolean; cost: number; clear: Auto[] }

const NEAREST = 28
const FARTHEST = 95
/** Long block and everything in view: no choice but to enter through the corner. */
const LAST_RESORT = 135
const IDEAL = 36
/** Far from the camera, if there is not a single hidden point. */
export const FAINT = 55
const SEEKER_EVERY = 1.2
const crosses = (b: Block, p: Vec2, q: Vec2) => {
  const v = b.pts
  const [dx, dz] = [q.x - p.x, q.z - p.z]
  for (let i = 0, j = v.length / 2 - 1; i < v.length / 2; j = i++) {
    const [ax, az] = [v[j * 2] + b.cx - p.x, v[j * 2 + 1] + b.cz - p.z]
    const [ex, ez] = [v[i * 2] - v[j * 2], v[i * 2 + 1] - v[j * 2 + 1]]
    const den = dx * ez - dz * ex
    if (Math.abs(den) < 1e-6) continue
    const u = (ax * ez - az * ex) / den
    const w = (ax * dz - az * dx) / den
    if (u > 0 && u < 1 && w >= 0 && w <= 1) return true
  }
  return false
}

/** Makes the called car arrive within seconds: if it cannot from where it is, it enters where it cannot be seen. */
export class Caller {
  /** Camera for this frame. */
  eye = { x: 0, y: 0, z: 0 }
  private wait = 0

  constructor(private city: City, private roads: Roads, private flow: Flow, private movers: Movers, private rng: Rng, private seen: (x: number, z: number, r: number) => boolean) {}

  /** Out of frame, very far or behind a building. */
  hidden(p: Pt, len: number, walls?: Block[]): boolean {
    const d = Math.hypot(p.x - this.eye.x, p.z - this.eye.z)
    if (d > 145 || !this.seen(p.x, p.z, len / 2 + 1)) return true
    if (this.eye.y > 9) return false
    const near = walls ?? this.walls()
    const [fx, fz] = [Math.sin(p.heading), Math.cos(p.heading)]
    return [-1, 0, 1].every((k) => { const q = { x: p.x + fx * k * (len / 2 + 0.6), z: p.z + fz * k * (len / 2 + 0.6) }; return near.some((b) => crosses(b, this.eye, q)) })
  }
  private walls() { return this.city.blocksNear(this.eye.x, this.eye.z, 150).filter((b) => b.kind === 0) }

  /** Meters of route remaining; negative if it overshot, infinity if it is not heading there. */
  path(a: Auto, { lane, s }: Spot): number {
    if (a.lane === lane) return s - a.s
    if (a.turn?.to === lane) return a.turn.len - a.s + s
    const turn = a.next ?? a.wish
    return a.lane && turn?.to === lane ? a.lane.len - a.s + turn.len + s : Infinity
  }
  /** Can it get there properly from where it is? */
  ready(a: Auto, to: Spot): boolean {
    const d = this.path(a, to)
    if (this.flow.on(to.lane).some((o) => o !== a && o.speed < 7 && o.s > (a.lane === to.lane ? a.s : 0) && o.s < to.s + 9)) return false
    return d < FARTHEST && (d > (a.speed * a.speed) / 10 + 1 || (d > 4 - REWIND && a.lane === to.lane && !a.next && this.flow.isClear(to.lane, to.s, 6, -d, a)))
  }
  onTrack(a: Auto, to: Spot): boolean {
    const d = this.path(a, to)
    return d < LAST_RESORT + 15 && d > -REWIND && a.stuck < (d > 25 ? 1.5 : Math.abs(d) < 2 ? 6 : 3)
  }

  /** It comes from far away and nobody has seen it yet: better to bring it closer. */
  farAndUnseen(a: Auto, to: Spot): boolean { return this.path(a, to) > 62 && this.hidden(a, a.dims.len) }

  /** Sets it on its way without the change being seen. false: there is no way right now. */
  send(a: Auto, to: Spot, t: number, min = NEAREST, faint = Infinity): boolean {
    const e = this.entry(a.dims.len, to, t, min, LAST_RESORT, IDEAL, a, faint)
    const now = this.path(a, to)
    if (!e || (a.stuck < 3 && now > 0 && now < LAST_RESORT && (a.stuck < 1.5 || e.lane === a.lane) && e.path > now - 8)) return false
    if (this.movers.list.includes(a) && !this.hidden(a, a.dims.len)) this.movers.twin(a)
    this.enter(a, e)
    a.speed = e.path > 95 ? 20 : e.path > 70 ? 15 : e.path < 16 ? 3 : e.turn ? 7.5 : 9
    return true
  }
  /** Last resort: enters a few meters from the spot, where it shows the least. */
  close(a: Auto, to: Spot, t: number) {
    const e = this.entry(a.dims.len, to, t, 6, 32, 24, a) ?? this.entry(a.dims.len, to, t, 6, 32, 24, a, 0)
    if (!e) return
    if (!this.hidden(a, a.dims.len)) this.movers.twin(a)
    this.enter(a, e)
    a.speed = Math.min(9, Math.max(3, e.path / 3))
  }
  private enter(a: Auto, e: Entry) {
    for (const o of e.clear) this.movers.drop(o)
    a.rushing = true
    this.movers.put(a, e.lane, e.s, e.route)
    a.wish = e.turn
    if (e.turn && e.open) { a.next = e.turn; this.flow.claim(a, e.turn) }
  }
  private entry(len: number, to: Spot, t: number, min: number, max: number, ideal: number, self?: Auto, faint = Infinity): Entry | null {
    const walls = this.walls()
    const jam = this.flow.blocked(to.lane) ? 30 : 0
    // Unseen passing cars that are in the way disappear; visible ones have a cost.
    const gone = new Map<Auto, boolean>()
    const drops = (o: Auto) => { if (!gone.has(o)) gone.set(o, (o.state === 'transito' || o.state === 'busca') && !o.hail && this.hidden(o, o.dims.len, walls)); return gone.get(o)! }
    const measure = (e: Entry): Entry | null => {
      const across = e.open || !e.turn ? [] : this.flow.holders(e.turn)
      const near = this.flow.on(e.lane).filter((o) => { if (o === self) return false; const d = o.s - e.s; const r = (len + o.dims.len) / 2; return d > 0 ? e.turn || d < r + 5 : -d < r + 3 + o.speed * 1.3 })
      if (!near.every(drops) || (e.turn && e.lane.len - e.s + this.flow.ahead(e.lane) < len / 2 + 6)) return null
      const open = e.open || (across.length > 0 && across.every(drops))
      const slow = this.flow.on(to.lane).filter((o) => o.s > (e.turn ? 0 : e.s) && o.s < to.s + 9 && o.speed < 7 && o !== self && !near.includes(o))
      const seen = slow.filter((o) => !drops(o)).length
      return { ...e, open, clear: [...near, ...slow.filter(drops), ...(open ? across : [])], cost: e.cost + Math.abs(e.path - ideal) + (open ? 0 : 45) + jam + 30 * seen }
    }
    const start = Math.max(len / 2 + 1, to.s - 12)
    if (faint < Infinity) min = 6
    const brink: Entry[] = faint < Infinity && to.s < 30 ? [{ lane: to.lane, s: start, turn: null, route: [], path: to.s - start, open: true, cost: 60, clear: [] }] : []
    const list = [...brink, ...this.along(to, len, min, max), ...this.around(to, len, t, min, max)].flatMap((e) => measure(e) ?? []).sort((p, q) => p.cost - q.cost)
    const found = list.find((e) => this.hidden(e.lane.at(e.s), len + 2.5, walls) && this.fits(e, len, self))
    if (found) return found
    const far = (e: Entry) => { const p = e.lane.at(e.s); return Math.hypot(p.x - this.eye.x, p.z - this.eye.z) }
    const worth = (e: Entry) => far(e) - 1.5 * Math.max(0, e.path - 95)
    return list.filter((e) => far(e) > faint && this.fits(e, len, self)).sort((p, q) => worth(q) - worth(p))[0] ?? null
  }
  private along({ lane, s }: Spot, len: number, min: number, max: number): Entry[] {
    const out: Entry[] = []
    for (let d = min; d <= max && s - d > len / 2 + 2; d += 4) out.push({ lane, s: s - d, turn: null, route: [], path: d, open: true, cost: 0, clear: [] })
    return out
  }
  /** Around the corner, or two corners if the first block is very short. */
  private around({ lane, s }: Spot, len: number, t: number, min: number, max: number, route: Turn[] = []): Entry[] {
    const node = lane.way.from
    const lit = hasLights(this.city, node)
    return this.roads.entries(lane).flatMap((from) => {
      const turn = this.roads.turn(from, lane)
      const free = this.flow.open(turn, len)
      const green = (k: number) => !lit || [0, k / 8 + 1.5].every((d) => lightPhase(this.city, node, from.way.edge, t + d) === 'verde')
      const out: Entry[] = []
      for (let k = 1.5; k < 60; k += 4) {
        const at = from.len - len / 2 - k
        const path = k + len / 2 + turn.len + s
        if (at < len / 2 + 1 || path > max) break
        if (path >= min) out.push({ lane: from, s: at, turn, route, path, open: free, cost: (green(k) ? 0 : 8) + route.length * 12, clear: [] })
      }
      const deep = from.len + turn.len + s
      return from.len < 30 && !route.length && deep < max ? [...out, ...this.around({ lane: from, s: deep }, len, t, min, max, [turn])] : out
    })
  }
  private fits(e: Entry, len: number, me?: Auto): boolean {
    const self = me && this.hidden(me, len) ? me : undefined
    const p = e.lane.at(e.s)
    const box = { x: p.x, z: p.z, heading: p.heading, halfLen: len / 2 + 1.5, halfWidth: 1.4 }
    return !this.movers.list.some((o) => o !== self && !e.clear.includes(o) && Math.hypot(o.x - p.x, o.z - p.z) < 18 && overlap(box, o.box()))
  }

  /** Keeps `n` cars with the blinker on, slow, heading to the free spots on the block. */
  demand(n: number, spots: Spot[], t: number, dt: number) {
    this.wait -= dt
    const last = (a: Auto) => Math.max(-Infinity, ...spots.map((p) => { const d = this.path(a, p); return Number.isFinite(d) ? d : -Infinity }))
    let have = 0
    for (const a of this.movers.list) if (a.state === 'busca') { if (last(a) < 5 || have >= n) a.state = 'transito'; else have++ }
    if (have >= n) return
    if (this.flow.crowded(spots[0]?.lane.way.edge.id ?? -1, 4)) return
    const next = this.movers.list.find((a) => a.state === 'transito' && a.lane && !a.hail && this.movers.ordinary(a) && last(a) > 18)
    if (next) { next.state = 'busca'; return }
    if (this.wait > 0 || !spots.length || this.flow.blocked(spots[0].lane)) return
    this.wait = SEEKER_EVERY
    const goal = spots[Math.floor(this.rng() * spots.length)]
    const at = goal.lane.at(goal.s)
    const plan: CarPlan = planAt(this.rng, at, 2)
    const a = this.movers.make(plan, keyAt(plan, this.rng, at), at)
    const e = this.movers.ordinary(a) && this.entry(a.dims.len, goal, t, 20, 120, 45)
    if (!e) return
    a.state = 'busca'
    this.enter(a, e)
    a.speed = 4.5
    this.movers.add(a)
  }
}
