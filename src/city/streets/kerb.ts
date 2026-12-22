import type { Vec2 } from '../../core/types'
import type { Block, City } from '../city'
import { type Outline, type Side, outlineOf } from './outline'

const RAMP_AT = 2.1
const RAMP_HALF = 0.75
const TAPER = 3

/** Sidewalk column: point on the front line, direction toward the street and width. */
export interface Column { x: number; z: number; nx: number; nz: number; walk: number; s: number; low: number }

/** Cuts along the side: ramp near each corner. */
function cuts(s: Side): { s: number; low: number }[] {
  const out = [{ s: 0, low: 0 }]
  const ramp = (at: number) => {
    out.push({ s: at - RAMP_HALF - 0.5, low: 0 }, { s: at - RAMP_HALF, low: 1 }, { s: at + RAMP_HALF, low: 1 }, { s: at + RAMP_HALF + 0.5, low: 0 })
  }
  const room = s.len > 14 && s.walk > 1.5
  if (room && s.cornerA) ramp(RAMP_AT)
  else if (!s.cornerA && s.len > TAPER * 3) out.push({ s: TAPER, low: 0 })
  if (room && s.cornerB) ramp(s.len - RAMP_AT)
  else if (!s.cornerB && s.len > TAPER * 3) out.push({ s: s.len - TAPER, low: 0 })
  out.push({ s: s.len, low: 0 })
  return out
}

function sideColumns(s: Side, prev: Side, next: Side): Column[] {
  const col = (at: number, low: number): Column => ({ x: s.ax + s.dx * at, z: s.az + s.dz * at, nx: s.nx, nz: s.nz, walk: s.walk, s: at, low })
  const out = cuts(s).map((c) => col(c.s, c.low))
  // Both sides compute the same joint column: so there is no step where the width changes.
  const miter = (p: Side, q: Side, at: number): Column => {
    const k = Math.max(0.5, 1 + p.nx * q.nx + p.nz * q.nz)
    return { x: (p.ax + p.dx * p.len + q.ax) / 2, z: (p.az + p.dz * p.len + q.az) / 2, nx: (p.nx + q.nx) / k, nz: (p.nz + q.nz) / k, walk: (p.walk + q.walk) / 2, s: at, low: 0 }
  }
  if (!s.cornerA) out[0] = miter(prev, s, 0)
  if (!s.cornerB) out[out.length - 1] = miter(s, next, s.len)
  else out.push(...arc(s, next))
  return out
}

/** Rounded corner: rotates the direction around the vertex. */
function arc(s: Side, q: Side): Column[] {
  const a0 = Math.atan2(s.nz, s.nx)
  let da = Math.atan2(q.nz, q.nx) - a0
  if (da > Math.PI) da -= Math.PI * 2
  if (da < -Math.PI) da += Math.PI * 2
  const n = Math.max(2, Math.ceil(Math.abs(da) / 0.2))
  return Array.from({ length: n }, (_, i) => {
    const u = (i + 1) / n
    return { x: q.ax, z: q.az, nx: Math.cos(a0 + da * u), nz: Math.sin(a0 + da * u), walk: s.walk + (q.walk - s.walk) * u, s: s.len + s.walk * Math.abs(da) * u, low: 0 }
  })
}

export const columnsOf = (o: Outline, i: number): Column[] => {
  const n = o.sides.length
  return sideColumns(o.sides[i], o.sides[(i + n - 1) % n], o.sides[(i + 1) % n])
}

const cache = new WeakMap<Block, Vec2[]>()
/** Curb line, relative to the block center. */
function kerbLine(city: City, b: Block): Vec2[] {
  const known = cache.get(b)
  if (known) return known
  const o = outlineOf(city, b)
  const line = o.sides.flatMap((_, i) => columnsOf(o, i).map((c) => ({ x: c.x + c.nx * c.walk, z: c.z + c.nz * c.walk })))
  cache.set(b, line)
  return line
}
export function insideKerb(city: City, b: Block, x: number, z: number): boolean {
  const line = kerbLine(city, b)
  const [px, pz] = [x - b.cx, z - b.cz]
  let inside = false
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [p, q] = [line[i], line[j]]
    if (p.z > pz !== q.z > pz && px < ((q.x - p.x) * (pz - p.z)) / (q.z - p.z) + p.x) inside = !inside
  }
  return inside
}

/** Less than this is not enough to walk: it does not narrow the rest of the block. */
const PASSABLE = 1.45
const POCKET = 8
const narrow = new WeakMap<Block, number>()
export function narrowest(city: City, b: Block): number {
  const known = narrow.get(b)
  if (known) return known
  const walk = Math.max(PASSABLE, Math.min(b.apron, ...outlineOf(city, b).sides.filter((s) => s.len > POCKET).map((s) => s.least)))
  narrow.set(b, walk)
  return walk
}
