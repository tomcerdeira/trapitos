import type { Vec2 } from '../core/types'
import type { Box } from './types'

// Oriented boxes on the ground. heading like rotation.y: forward = (sin h, cos h).

export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))

export function cornersOf(b: Box): Vec2[] {
  const [fx, fz] = [Math.sin(b.heading), Math.cos(b.heading)]
  const at = (l: number, s: number): Vec2 => ({ x: b.x + fx * l - fz * s, z: b.z + fz * l + fx * s })
  return [at(b.halfLen, b.halfWidth), at(b.halfLen, -b.halfWidth), at(-b.halfLen, -b.halfWidth), at(-b.halfLen, b.halfWidth)]
}

/** Vector that pushes `a` out of `b` by the shortest way, or null if they do not touch. */
export function overlap(a: Box, b: Box): { nx: number; nz: number; depth: number } | null {
  const [dx, dz] = [a.x - b.x, a.z - b.z]
  const reach = a.halfLen + a.halfWidth + b.halfLen + b.halfWidth
  if (dx * dx + dz * dz > reach * reach) return null
  const [ax, az, bx, bz] = [Math.sin(a.heading), Math.cos(a.heading), Math.sin(b.heading), Math.cos(b.heading)]
  let best = { nx: 0, nz: 0, depth: Infinity }
  for (const [x, z] of [[ax, az], [-az, ax], [bx, bz], [-bz, bx]]) {
    const ra = a.halfLen * Math.abs(ax * x + az * z) + a.halfWidth * Math.abs(-az * x + ax * z)
    const rb = b.halfLen * Math.abs(bx * x + bz * z) + b.halfWidth * Math.abs(-bz * x + bx * z)
    const d = dx * x + dz * z
    const depth = ra + rb - Math.abs(d)
    if (depth <= 0) return null
    if (depth < best.depth) best = { nx: d < 0 ? -x : x, nz: d < 0 ? -z : z, depth }
  }
  return best
}

const pointSegment = (p: Vec2, a: Vec2, b: Vec2) => {
  const [ex, ez] = [b.x - a.x, b.z - a.z]
  const u = Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez)))
  return Math.hypot(p.x - a.x - ex * u, p.z - a.z - ez * u)
}

/** Distance between bumper a→b and a box that does not touch it. */
export function edgeToBox(a: Vec2, b: Vec2, box: Box): number {
  const c = cornersOf(box)
  let d = Infinity
  for (let i = 0; i < 4; i++) {
    const [p, q] = [c[i], c[(i + 1) % 4]]
    d = Math.min(d, pointSegment(p, a, b), pointSegment(a, p, q), pointSegment(b, p, q))
  }
  return d
}

/** Is the point within `r` of the box? */
export function nearBox(b: Box, x: number, z: number, r: number): boolean {
  const [dx, dz, fx, fz] = [x - b.x, z - b.z, Math.sin(b.heading), Math.cos(b.heading)]
  return Math.abs(dx * fx + dz * fz) < b.halfLen + r && Math.abs(-dx * fz + dz * fx) < b.halfWidth + r
}
