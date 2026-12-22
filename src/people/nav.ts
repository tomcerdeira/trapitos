import type { Vec2 } from '../core/types'
import type { Block, City } from '../city/city'
import { Heap } from './detour'
import { clearLine } from './solid'

/** Corner `i` of the block offset `d` meters toward the street. */
export function cornerOf(b: Block, i: number, d: number): Vec2 {
  const n = b.pts.length / 2
  const at = (k: number) => { const j = ((k % n) + n) % n; return [b.pts[j * 2], b.pts[j * 2 + 1]] }
  const [p, q, r] = [at(i - 1), at(i), at(i + 1)]
  const normal = (a: number[], c: number[]) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l] }
  const [u, v] = [normal(p, q), normal(q, r)]
  const k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1])
  return { x: b.cx + q[0] + (u[0] + v[0]) * k, z: b.cz + q[1] + (u[1] + v[1]) * k }
}

export const corners = (b: Block): number => b.pts.length / 2

/** Opposite corner that can be crossed to in a straight line. */
export function crossing(city: City, from: Vec2, own: Block, d: number, pick: number): { block: Block; corner: number; to: Vec2 } | null {
  const options: { block: Block; corner: number; to: Vec2; l: number }[] = []
  for (const b of city.blocksNear(from.x, from.z, 30)) {
    if (b.id === own.id) continue
    let best: { corner: number; to: Vec2; l: number } | null = null
    for (let i = 0; i < corners(b); i++) { const to = cornerOf(b, i, Math.min(d, b.walk * 0.7)); const l = Math.hypot(to.x - from.x, to.z - from.z); if (!best || l < best.l) best = { corner: i, to, l } }
    if (best && best.l > 4 && best.l < 34 && clearLine(city, from, best.to, 0.25)) options.push({ block: b, ...best })
  }
  options.sort((a, b) => a.l - b.l)
  return options[Math.min(options.length - 1, Math.floor(pick * Math.min(2, options.length)))] ?? null
}

const MAX_NODES = 700

const LOCAL = 170
const OFF = 1.1
const MAX_LINES = 160

/** Shortest path turning at block corners. null if there is none or it is too far. */
function byCorners(city: City, from: Vec2, to: Vec2): Vec2[] | null {
  const span = Math.hypot(to.x - from.x, to.z - from.z)
  if (span > LOCAL) return null
  const pts: Vec2[] = [from, to]
  /** Block of each point and its place in the loop. */
  const own: [number, number, number][] = [[-1, 0, 0], [-2, 0, 0]]
  for (const b of city.blocksNear((from.x + to.x) / 2, (from.z + to.z) / 2, span / 2 + 70)) if (b.kind !== 1) for (let i = 0; i < corners(b); i++) { pts.push(cornerOf(b, i, OFF)); own.push([b.id, i, corners(b)]) }
  const l = (a: number, b: number) => Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z)
  // From a corner it continues to the neighbors on the same block, to the ones across, or to the goal.
  const linked = (a: number, b: number) => {
    if (b === 1 || own[a][0] !== own[b][0]) return l(a, b) < (b === 1 || a === 0 ? LOCAL : 60)
    const d = Math.abs(own[a][1] - own[b][1])
    return d === 1 || d === own[a][2] - 1
  }
  const via = new Array<number>(pts.length).fill(-1)
  const done = new Set<number>()
  const heap = new Heap()
  // The line is checked only when taken out: almost none are needed.
  heap.push(0, 0)
  const tries: { to: number; via: number; g: number }[] = [{ to: 0, via: -1, g: 0 }]
  let lines = 0
  for (let t = heap.pop(); t >= 0 && lines < MAX_LINES; t = heap.pop()) {
    const { to: k, via: p, g } = tries[t]
    if (done.has(k) || (p >= 0 && (lines++, !clearLine(city, pts[p], pts[k], 0.42, 1.2)))) continue
    done.add(k)
    via[k] = p
    if (k === 1) { const path: Vec2[] = []; for (let q = 1; q > 0; q = via[q]) path.unshift({ ...pts[q] }); return path }
    for (let q = 1; q < pts.length; q++) if (!done.has(q) && linked(k, q)) { const c = g + l(k, q); tries.push({ to: q, via: k, g: c }); heap.push(tries.length - 1, c + l(q, 1)) }
  }
  return null
}

/** Path via the corners if close, via the street network otherwise. */
export function route(city: City, from: Vec2, to: Vec2): Vec2[] {
  const direct = Math.hypot(to.x - from.x, to.z - from.z) < 160 && clearLine(city, from, to, 0.4)
  if (direct) return [{ ...to }]
  const near = byCorners(city, from, to)
  if (near) return near
  const [a, b] = [city.nearestEdge(from.x, from.z, 200), city.nearestEdge(to.x, to.z, 200)]
  if (!a || !b) return [{ ...to }]
  const cost = new Map<number, number>()
  const back = new Map<number, number>()
  const open: { id: number; f: number }[] = []
  const guess = (id: number) => Math.hypot(city.nodes[id].x - to.x, city.nodes[id].z - to.z)
  const push = (id: number, g: number, via: number) => {
    if (g >= (cost.get(id) ?? Infinity)) return
    cost.set(id, g)
    back.set(id, via)
    open.push({ id, f: g + guess(id) })
  }
  for (const id of [a.a, a.b]) push(id, Math.hypot(city.nodes[id].x - from.x, city.nodes[id].z - from.z), -1)
  let end = -1
  for (let n = 0; n < MAX_NODES && open.length; n++) {
    let k = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[k].f) k = i
    const { id } = open.splice(k, 1)[0]
    if (id === b.a || id === b.b) { end = id; break }
    for (const e of city.nodes[id].edges) { const q = city.edges[e]; push(q.a === id ? q.b : q.a, cost.get(id)! + q.length, id) }
  }
  const path: Vec2[] = [{ ...to }]
  if (end >= 0) path.unshift((() => { const q = city.onEdge(b, to.x, to.z); return city.pointOn(b, q.t) })())
  for (let id = end; id >= 0; id = back.get(id) ?? -1) path.unshift({ x: city.nodes[id].x, z: city.nodes[id].z })
  const q = city.onEdge(a, from.x, from.z)
  path.unshift(city.pointOn(a, q.t))
  return path
}

/** Discards points that can already be skipped in a straight line. Mutates the list. */
export function shortcut(city: City, from: Vec2, path: Vec2[]) {
  for (let i = Math.min(path.length - 1, 4); i > 0; i--) {
    if (Math.hypot(path[i].x - from.x, path[i].z - from.z) < 140 && clearLine(city, from, path[i], 0.45, 2)) { path.splice(0, i); return }
  }
}
