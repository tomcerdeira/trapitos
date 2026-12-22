import type { Box } from '../../cars/types'
import type { Block, City, Edge } from '../city'
import { SLOT_LEN, slotsOf } from '../slots'
import type { FurniturePool, TreePool } from './catalog'
import { FOOT, boxesOf, reachOf, trunkBox } from './footprint'
import type { Furniture } from './furniture'
import { insideKerb } from './kerb'
import { lanesOf } from './lanes'
import { hash } from './noise'
import type { Lamp, Planting } from './placement'
import type { Item } from './pool'

/** Clear passage between the prop and the front line. */
const LANE = 1.4
const EDGE = 0.06
const PIT_HALF = 0.6

export type FeetOf = (kind: number) => (typeof FOOT)[Furniture]
export function feetOf(pool: FurniturePool): FeetOf {
  const byKind = new Map((Object.keys(FOOT) as Furniture[]).map((n) => [pool.kind[n], FOOT[n]]))
  return (kind) => byKind.get(kind)!
}

const roomy = (city: City, b: Block, list: readonly Box[]) => b.kind === 1 || list.every((q) => { const w = city.toBlock(b, q.x, q.z); return w.dist - reachOf(q, w.nx, w.nz) >= LANE - 0.01 })

/** Moves the thing toward the curb until the passage is clear. Null if it doesn't fit. */
function nudge(city: City, b: Block, it: Item, boxes: (q: Item) => Box[]): Item | null {
  const w = city.toBlock(b, it.x, it.z)
  if (w.dist <= 0) return null
  const list = boxes(it)
  const depth = (q: Box) => (q.x - it.x) * w.nx + (q.z - it.z) * w.nz
  const back = Math.min(...list.map((q) => depth(q) - reachOf(q, w.nx, w.nz)))
  const front = Math.max(...list.map((q) => depth(q) + reachOf(q, w.nx, w.nz)))
  const fits = (move: number) => insideKerb(city, b, it.x + w.nx * (front + move + EDGE), it.z + w.nz * (front + move + EDGE))
  const move = b.kind === 1 ? 0 : Math.max(0, LANE - (w.dist + back))
  const shifted = (k: number): Item | null => { const q = { ...it, x: it.x + w.nx * k, z: it.z + w.nz * k }; return roomy(city, b, boxes(q)) ? q : null }
  if (fits(move)) return shifted(move)
  // Overlaps the curb: moves inward, if passage remains.
  for (let k = 0.1; k < 1.2; k += 0.1) if (fits(-k)) return shifted(-k)
  return null
}

/** Tidies the sidewalk on one side: nothing overlaps the curb and there is always passage along the wall. `bare`: with nothing inside the block. */
export function tidySide(city: City, b: Block, p: Planting, furniture: FurniturePool, forest: TreePool, feet: FeetOf, bare = false): Planting {
  const { cazuela, bicis } = furniture.kind
  const pits = p.things.filter((t) => t.kind === cazuela)
  const kept = p.things.filter((t) => t.kind !== cazuela).map((t) => {
    const along = t.kind === bicis ? nudge(city, b, t, (q) => boxesOf(q, feet(q.kind))) ?? { ...t, turn: t.turn - Math.PI / 2 } : t
    return nudge(city, b, along, (q) => boxesOf(q, feet(q.kind)))
  })
  const things = kept.filter((t) => t !== null)
  const trees: Item[] = []
  for (const t of p.trees) {
    const r = forest.trunk(t.kind)
    if (bare && city.toBlock(b, t.x, t.z).dist < 0) continue
    const q = r ? nudge(city, b, t, (i) => [trunkBox(i, r)]) : t
    if (!q) continue
    trees.push(q)
    const pit = pits.find((k) => k.x === t.x && k.z === t.z)
    if (!pit) continue
    const w = city.toBlock(b, q.x, q.z)
    const size = [1, 0.85, 0.7, 0.55].find((s) => insideKerb(city, b, q.x + w.nx * (PIT_HALF * s + 0.12), q.z + w.nz * (PIT_HALF * s + 0.12)))
    if (size) things.push({ ...pit, x: q.x, z: q.z, sx: size })
  }
  const stands = (l: Lamp) => things.some((t) => Math.hypot(t.x - l.x, t.z - l.z) < 3 && Object.values(lampKinds(furniture)).includes(t.kind))
  return { ...p, things, trees, tufts: p.tufts.filter((u) => trees.some((t) => Math.hypot(t.x - u.x, t.z - u.z) < 0.5) || b.kind === 1), lamps: p.lamps.filter(stands) }
}
const lampKinds = ({ kind }: FurniturePool) => [kind.led, kind.sodio, kind.farola]

const CLEAR = 4
const APART = 8
const HALF = FOOT.contenedor[0].hx
/** Crosswalk and stop line: the dumpster goes after. */
const ZEBRA = 5.2
/** Dumpsters on the roadway: only where the curb is free and more than 4 m from any spot. */
export function plantDumpsters(city: City, e: Edge, furniture: FurniturePool): Item[] {
  const slots = slotsOf(city, e)
  if (!slots.length) return []
  const l = lanesOf(city, e)
  return ([1, -1] as const).flatMap((side) => {
    const busy = slots.filter((s) => s.side === side).map((s) => s.t)
    if (!busy.length) return []
    const [first, last] = [l.t0 + ZEBRA + HALF, l.t1 - ZEBRA - HALF]
    const spots = [first, last, ...busy.slice(1).map((t, i) => (t + busy[i]) / 2)]
    const kerbed = (t: number) => [-HALF, HALF].every((k) => { const q = city.pointOn(e, t + k, side * (e.road / 2 + 0.4)); return city.groundAt(q.x, q.z) > 0 })
    const free = (t: number) => t >= first && t <= last && kerbed(t) && busy.every((q) => Math.abs(q - t) >= SLOT_LEN / 2 + HALF + CLEAR)
    const taken: number[] = []
    for (const [i, t] of spots.entries()) if (free(t) && hash(e.id * 3 + i * 17 + side) < 0.7 && taken.every((q) => Math.abs(q - t) > APART)) taken.push(t)
    return taken.map((t): Item => {
      const q = city.pointOn(e, t, side * (e.road / 2 - 0.85))
      return { kind: furniture.kind.contenedor, x: q.x, y: 0, z: q.z, turn: Math.atan2(-e.dz * side, e.dx * side), sx: 1, sy: 1, tint: 0.85 + hash(e.id + t) * 0.3 }
    })
  })
}
