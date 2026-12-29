import type { Vec2 } from '../core/types'
import { clearLine } from '../people/solid'
import type { City, Edge } from './city'

const AVENUE = 0.8
/** Against the traffic or through a passage: only when there is no other way. */
const WRONG_WAY = 20
const U_TURN = 140
/** No way goes farther than this from where you are. */
const FAR = 2500
const TO = -1
/** How you go: on foot any street is good. `heading` is where the car looks now. */
export interface Going { drive?: boolean; heading?: number }

const GAP = 120
const bridges = new WeakMap<City, Map<number, number[]>>()
/** The street data has gaps: some blocks touch no other street. Two parts that are close, with no wall between them, count as joined. */
export function joined(city: City): Map<number, number[]> {
  const known = bridges.get(city)
  if (known) return known
  const { nodes, edges } = city
  const part = new Int32Array(nodes.length).fill(-1)
  const size: number[] = []
  for (const { id } of nodes) {
    if (part[id] >= 0) continue
    const queue = [id]
    part[id] = size.length
    for (const n of queue) for (const e of nodes[n].edges) for (const o of [edges[e].a, edges[e].b]) if (part[o] < 0) { part[o] = size.length; queue.push(o) }
    size.push(queue.length)
  }
  const cells = new Map<string, number[]>()
  const cell = (v: number) => Math.floor(v / GAP)
  for (const n of nodes) if (n.edges.length) { const k = `${cell(n.x)},${cell(n.z)}`; const list = cells.get(k); if (list) list.push(n.id); else cells.set(k, [n.id]) }
  const main = size.indexOf(Math.max(...size))
  const out = new Map<number, number[]>()
  const link = (a: number, b: number) => out.set(a, [...(out.get(a) ?? []), b])
  for (const n of nodes) {
    if (!n.edges.length || part[n.id] === main) continue
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${cell(n.x) + i},${cell(n.z) + j}`) ?? []) {
      if (part[o] === part[n.id] || (part[o] !== main && o < n.id) || Math.hypot(nodes[o].x - n.x, nodes[o].z - n.z) > GAP || !clearLine(city, n, nodes[o], 0.2)) continue
      link(n.id, o)
      link(o, n.id)
    }
  }
  bridges.set(city, out)
  return out
}

const toll = (e: Edge, dir: 1 | -1, drive?: boolean) => (e.road > 11 ? AVENUE : 1) * (drive && (e.road < 5 || (dir < 0 && e.oneWay)) ? WRONG_WAY : 1)

export function route(city: City, from: Vec2, to: Vec2, { drive, heading }: Going = {}): Vec2[] {
  const [a, b] = [city.nearestEdge(from.x, from.z), city.nearestEdge(to.x, to.z)]
  if (!a || !b) return []
  if (a.id === b.id) return [from, to]
  const gaps = joined(city)
  const cost = new Map<number, number>()
  const back = new Map<number, number>()
  const open = new Set<number>()
  const reachNode = (n: number, c: number, last?: number) => {
    if (c >= (cost.get(n) ?? Infinity)) return
    cost.set(n, c)
    open.add(n)
    if (last !== undefined) back.set(n, last)
  }
  const turns = (dir: 1 | -1) => (heading !== undefined && dir * (a.dx * Math.sin(heading) + a.dz * Math.cos(heading)) < 0 ? U_TURN : 0)
  const start = city.onEdge(a, from.x, from.z).t
  const end = city.onEdge(b, to.x, to.z).t
  reachNode(a.a, start * toll(a, -1, drive) + turns(-1))
  reachNode(a.b, (a.length - start) * toll(a, 1, drive) + turns(1))
  while (open.size) {
    // ponytail: linear scan of the frontier (tens of nodes); a heap if it ever has to cross the whole city
    let at = TO, best = Infinity
    for (const n of open) if (cost.get(n)! < best) { best = cost.get(n)!; at = n }
    if (at === TO) return [from, ...trace(city, back), to]
    open.delete(at)
    if (Math.hypot(city.nodes[at].x - from.x, city.nodes[at].z - from.z) > FAR) continue
    if (at === b.a) reachNode(TO, best + end * toll(b, 1, drive), at)
    if (at === b.b) reachNode(TO, best + (b.length - end) * toll(b, -1, drive), at)
    for (const id of city.nodes[at].edges) {
      const e = city.edges[id]
      const dir = e.a === at ? 1 : -1
      reachNode(dir > 0 ? e.b : e.a, best + e.length * toll(e, dir, drive), at)
    }
    for (const o of gaps.get(at) ?? []) reachNode(o, best + Math.hypot(city.nodes[o].x - city.nodes[at].x, city.nodes[o].z - city.nodes[at].z), at)
  }
  return []
}
function trace(city: City, back: Map<number, number>): Vec2[] {
  const list: Vec2[] = []
  for (let n = back.get(TO); n !== undefined; n = back.get(n)) list.push({ x: city.nodes[n].x, z: city.nodes[n].z })
  return list.reverse()
}
export const pathLength = (p: readonly Vec2[]): number => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0)

export interface Giro { side: 1 | -1 | 0; meters: number; street: Edge | null }

const EVERY = 0.4
const NO_WAY = 5
const SAME = 1
const LOST = 14
const WRONG = 35
const TURN = 0.5

/** The way to a place, kept up to date like a car navigator: who leaves it or turns back gets a new one from there. */
export class Guia {
  private line: Vec2[] = []
  private wait = 0
  private least = Infinity
  /** What is left, from where you are. */
  path: Vec2[] = []

  constructor(private city: City, readonly to: Vec2, private drive = false) {}

  get meters(): number { return pathLength(this.path) }

  update(dt: number, at: Vec2, heading?: number): void {
    const { city } = this
    this.wait -= dt
    const off = this.follow(at)
    const left = this.meters
    this.least = Math.min(this.least, left)
    const street = off > LOST ? city.nearestEdge(at.x, at.z) : null
    const lost = !this.line.length || off > Math.max(LOST, street ? street.width / 2 + 4 : 0) || left > this.least + WRONG
    if (!lost || this.wait > 0) return
    this.line = route(city, { x: at.x, z: at.z }, this.to, { drive: this.drive, heading: this.drive ? heading : undefined })
    this.wait = this.line.length ? EVERY : NO_WAY
    this.least = Infinity
    this.follow(at)
  }

  /** Drops what is behind and tells how far the line is. */
  private follow(at: Vec2): number {
    const { line } = this
    let best = { d: Infinity, i: 0, p: at }
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]]
      const [ux, uz] = [b.x - a.x, b.z - a.z]
      const f = Math.min(1, Math.max(0, ((at.x - a.x) * ux + (at.z - a.z) * uz) / (ux * ux + uz * uz || 1)))
      const p = { x: a.x + ux * f, z: a.z + uz * f }
      const d = Math.hypot(p.x - at.x, p.z - at.z)
      if (d < best.d - 0.01) best = { d, i, p }
    }
    const ahead = line.slice(best.i + 1)
    if (ahead.length > 1 && Math.hypot(ahead[0].x - best.p.x, ahead[0].z - best.p.z) < SAME) ahead.shift()
    this.path = line.length ? [{ x: at.x, z: at.z }, best.p, ...ahead] : []
    return best.d
  }

  /** side 1 is right. Without a turn left, 0 and the meters to the end. */
  get next(): Giro | null {
    const { path, city } = this
    if (path.length < 2) return null
    let meters = Math.hypot(path[1].x - path[0].x, path[1].z - path[0].z)
    for (let i = 2; i + 1 < path.length; i++) {
      const [a, b, c] = [path[i - 1], path[i], path[i + 1]]
      meters += Math.hypot(b.x - a.x, b.z - a.z)
      const [h0, h1] = [Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(c.x - b.x, c.z - b.z)]
      const turn = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))
      if (Math.abs(turn) < TURN || Math.hypot(c.x - b.x, c.z - b.z) < 1) continue
      return { side: turn < 0 ? 1 : -1, meters, street: city.nearestEdge((b.x + c.x) / 2, (b.z + c.z) / 2) }
    }
    return { side: 0, meters: pathLength(path), street: null }
  }
}
