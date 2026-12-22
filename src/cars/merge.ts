import type { Vec2 } from '../core/types'
import type { Auto } from './auto'
import type { Flow } from './flow'
import { bend, type Lane, type Pt, Roads, straight, type Track } from './lanes'
import { overlap, wrap } from './obb'
import type { Box } from './types'

/** The lane passing closest to a point, along the heading if possible. */
export function nearestLane(roads: Roads, p: Vec2, heading?: number): { lane: Lane; s: number } | null {
  let best: { lane: Lane; s: number; d: number } | null = null
  for (const e of roads.city.edgesNear(p.x, p.z, 45)) for (const dir of [1, -1] as const) {
    if (!roads.legal(e, dir)) continue
    const w = roads.way(e, dir)
    for (let i = 0; i < w.lanes.length; i++) {
      const lane = roads.lane(w, i)
      const s = Math.min(lane.len - 1, Math.max(1, roads.along(w, p)))
      const q = lane.at(s)
      const d = Math.hypot(q.x - p.x, q.z - p.z) + (heading === undefined ? 0 : Math.abs(wrap(w.heading - heading)) * 5)
      if (!best || d < best.d) best = { lane, s, d }
    }
  }
  return best
}

const behindOf = (p: Pt, len: number): Track => straight({ x: p.x - Math.sin(p.heading) * len, z: p.z - Math.cos(p.heading) * len, heading: p.heading }, len)

/** Puts the car in a free maneuver that starts where it is stopped. */
export function startMove(a: Auto, move: Track, done: () => void) {
  a.lane = a.turn = a.next = a.clearing = a.wish = null
  a.past = [behindOf(a, 12)]
  a.s = 0
  a.move = move
  a.arrive = done
}

/** Maneuver collisions against the fixed boxes: 0 = passes clean. */
function scrapes(a: Auto, from: Pt, move: Track, boxes: Box[]): number {
  const { axle, wheelbase, len, width } = a.dims
  const past = behindOf(from, 12)
  const at = (s: number) => (s < 0 ? past.at(12 + s) : move.at(s))
  let n = 0
  for (let s = 0.4; s < move.len; s += 0.45) {
    const [f, r] = [at(s + wheelbase - axle), at(s - axle)]
    const heading = Math.atan2(f.x - r.x, f.z - r.z)
    const car: Box = { x: r.x + Math.sin(heading) * axle, z: r.z + Math.cos(heading) * axle, heading, halfLen: len / 2 + 0.05, halfWidth: width / 2 + 0.05 }
    for (const b of boxes) { const o = overlap(car, b); if (o) n += o.depth }
  }
  return n
}

/** Parked almost at the corner there is no room to merge: goes straight out to the next block. */
function around(roads: Roads, lane: Lane, s: number): Lane {
  if (s < lane.len - 1) return lane
  const next = roads.options(lane).sort((p, q) => Math.abs(Roads.angle(lane.way, p.way)) - Math.abs(Roads.angle(lane.way, q.way)))[0]
  return next && next.len > 12 ? next : lane
}

/** Leaves the curb, or wherever it ended up, and merges into the lane. */
export function rejoin(a: Auto, roads: Roads, flow: Flow, boxes: Box[], done: () => void): boolean {
  const near = nearestLane(roads, a, a.heading)
  if (!near) return false
  const lane = around(roads, near.lane, roads.along(near.lane.way, a) + a.dims.len)
  const corner = lane !== near.lane
  let best: { cost: number; back: number; s: number; move: Track } | null = null
  for (const back of [0, 0.4, 0.8, 1.3, 2]) {
    const from: Pt = { x: a.x - Math.sin(a.heading) * back, z: a.z - Math.cos(a.heading) * back, heading: a.heading }
    if (back && boxes.some((b) => overlap({ ...a.box(0.05), x: from.x, z: from.z }, b))) break
    for (const reach of [7.5, 9, 11, 13.5, 17]) {
      const s = corner ? 1 + reach / 3 : roads.along(lane.way, from) + reach + a.dims.len - 4.4
      if (s > lane.len - 0.5 && reach > 7.5) break
      const move = bend(from, lane.at(Math.min(s, lane.len)), 0.46, 22)
      const cost = scrapes(a, from, move, boxes) * 30 + back * 2.5 + reach * 0.3
      if (!best || cost < best.cost) best = { cost, back, s: Math.min(s, lane.len), move }
    }
  }
  if (!best) return false
  const { move, s, back } = best
  startMove(a, move, () => { a.move = a.next = null; a.past = [move, ...a.past].slice(0, 3); a.lane = lane; a.s = s; done() })
  const right = corner || roads.city.onEdge(lane.way.edge, a.x, a.z).side * lane.way.dir > lane.way.lanes[lane.index]
  a.blinker = right ? 1 : -1
  a.backing = back
  const begin = roads.along(lane.way, a)
  a.regret = false
  a.clear = corner ? () => (a.held > 9 || !flow.expecting(a, near.lane)) && flow.idle(lane.way.from) && flow.isClear(lane, s, 6, 8, a) : () => (a.held > 9 || !flow.expecting(a, lane)) && flow.isClear(lane, (begin + s) / 2, (s - begin) / 2 + (a.held > 4 ? 1.5 : 5), (s - begin) / 2 + 2, a)
  const { way, index } = near.lane
  a.aside = Math.abs(roads.city.onEdge(way.edge, a.x, a.z).side * way.dir - way.lanes[index]) > 1.4
  a.held = 0
  if (!a.aside && !corner) { a.hold = a.again = a.clear = null; return true }
  // The one exiting through the corner reserves it, like one that turns.
  const go = () => { if (corner) a.next = roads.turn(near.lane, lane); return true }
  if (!a.aside) { a.again = a.clear = null; a.hold = () => (flow.idle(lane.way.from) || a.held > 3) && go(); return true }
  a.hold = a.again = () => (a.held > 1.4 || flow.wanted(a)) && !flow.guidedNear(a) && a.clear!() && go()
  return true
}
