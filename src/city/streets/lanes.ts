import type { Block, City, Edge, RoadNode } from '../city'
import { slotsOf } from '../slots'
import { outlineOf } from './outline'
import { isCobble } from './zone'

/** What is needed to know about a segment to paint and furnish it. The `t` values are in meters from node a. */
export interface Lanes {
  /** Where the street stops being an intersection. */
  t0: number
  t1: number
  crossA: boolean
  crossB: boolean
  /** Distances from the axis to each curb: left, right. */
  kerbs: { t: number; left: number; right: number; openL: boolean; openR: boolean }[]
  driveMin: number
  driveMax: number
  lanes: number
  cobble: boolean
  /** Sidewalk on each side (left, right). */
  blocks: [Block | null, Block | null]
}
const STEP = 14
const CORNER_REACH = 42

interface Face { b: Block; right: boolean; t0: number; t1: number }
/** Sidewalks resting on this street, with the piece they cover. */
function facesOf(city: City, e: Edge): Face[] {
  const m = city.pointOn(e, e.length / 2)
  const n = city.nodes[e.a]
  return city.blocksNear(m.x, m.z, e.length / 2 + e.width).flatMap((b) => outlineOf(city, b).sides.filter((s) => s.edge === e).map((s): Face => {
    const from = (b.cx + s.ax - n.x) * e.dx + (b.cz + s.az - n.z) * e.dz
    const to = from + (s.dx * e.dx + s.dz * e.dz) * s.len
    return { b, right: s.dx * e.dx + s.dz * e.dz > 0, t0: Math.min(from, to), t1: Math.max(from, to) }
  }))
}
const faceAt = (faces: Face[], t: number, right: boolean): Block | null => faces.find((f) => f.right === right && t > f.t0 - 1 && t < f.t1 + 1)?.b ?? null

function straight(city: City, e: Edge, n: RoadNode): boolean {
  if (n.edges.length !== 2) return n.edges.length < 2
  const o = city.edges[n.edges[0] === e.id ? n.edges[1] : n.edges[0]]
  return Math.abs(o.dx * e.dx + o.dz * e.dz) > 0.85
}

/** Meters from the node to the last corner of the segment's two blocks. */
function cornerFrom(city: City, e: Edge, n: RoadNode, blocks: readonly (Block | null)[]): number {
  const s = n.id === e.a ? 1 : -1
  let far = 0
  for (const b of blocks) {
    if (!b) continue
    let best = CORNER_REACH
    let t = 0
    for (const q of outlineOf(city, b).sides) {
      if (!q.cornerA) continue
      const [x, z] = [b.cx + q.ax - n.x, b.cz + q.az - n.z]
      const d = Math.hypot(x, z)
      if (d < best) { best = d; t = (x * e.dx + z * e.dz) * s }
    }
    far = Math.max(far, t)
  }
  if (far === 0) for (const id of n.edges) { const o = city.edges[id]; if (id !== e.id && Math.abs(o.dx * e.dx + o.dz * e.dz) < 0.85) far = Math.max(far, o.width / 2) }
  return Math.min(far, e.length * 0.42)
}

const cache = new WeakMap<City, Map<number, Lanes>>()
export function lanesOf(city: City, e: Edge): Lanes {
  if (!cache.has(city)) cache.set(city, new Map())
  const known = cache.get(city)!
  const hit = known.get(e.id)
  if (hit) return hit
  const made = measure(city, e)
  known.set(e.id, made)
  return made
}

function measure(city: City, e: Edge): Lanes {
  const [a, b] = [city.nodes[e.a], city.nodes[e.b]]
  const faces = facesOf(city, e)
  const at = (t: number): [Block | null, Block | null] => [faceAt(faces, t, false), faceAt(faces, t, true)]
  const mid = at(e.length / 2)
  const [crossA, crossB] = [!straight(city, e, a), !straight(city, e, b)]
  const near = (t: number) => at(t).map((x, i) => x ?? mid[i])
  const t0 = crossA ? cornerFrom(city, e, a, near(Math.min(24, e.length / 2))) : 0
  const t1 = e.length - (crossB ? cornerFrom(city, e, b, near(Math.max(e.length - 24, e.length / 2))) : 0)
  const n = Math.max(2, Math.ceil((t1 - t0) / STEP))
  const kerbs = Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n
    const walls = at(Math.min(Math.max(t, t0 + 1.5), t1 - 1.5))
    return { t, left: e.road / 2, right: e.road / 2, openL: !walls[0], openR: !walls[1] }
  })
  for (const side of ['openL', 'openR'] as const) {
    const open = kerbs.filter((k) => k[side]).length > kerbs.length * 0.3
    for (const k of kerbs) k[side] = open
  }
  const parks = slotsOf(city, e)
  const taken = (side: number) => (parks.some((s) => s.side === side) ? 2.35 : 0.3)
  const [driveMin, driveMax] = [-e.road / 2 + taken(-1), e.road / 2 - taken(1)]
  return { t0, t1, crossA, crossB, kerbs, driveMin, driveMax, lanes: Math.max(1, Math.round((driveMax - driveMin) / 3.3)), cobble: isCobble(city, e), blocks: mid }
}

export const nodeCobble = (city: City, n: RoadNode): boolean => n.edges.length > 0 && n.edges.every((id) => isCobble(city, city.edges[id]))
