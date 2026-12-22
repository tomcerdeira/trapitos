import type { Vec2 } from '../core/types'
import type { Box } from '../cars/types'
import type { City } from '../city/city'

export type NearBoxes = (x: number, z: number, r: number) => Box[]
/** Solid cars. Shared by the player, the people and the camera. */
export const solids: { near: NearBoxes } = { near: () => [] }

/** Place on the sidewalk where the player stands while guiding. The framing picks it, the player walks to it. */
export const duty: { post: Vec2 | null } = { post: null }
/** Posts and trunks: they get in the way of walking, not of the camera. */
export const thin = (b: Box) => b.halfLen < 0.5 && b.halfWidth < 0.5
/** Kiosks, trees and buses block from top to bottom; a car, up to its roof. */
export const topOf = (b: Box) => (b.halfLen < 1.4 || b.halfWidth > 1.15 ? 4 : 1.55)

/** Point in car coordinates: u sideways, v lengthwise. */
export function toBox(b: Box, x: number, z: number) {
  const [s, c] = [Math.sin(b.heading), Math.cos(b.heading)]
  const [dx, dz] = [x - b.x, z - b.z]
  return { u: dx * c - dz * s, v: dx * s + dz * c, s, c }
}

/** The point on the box closest to (x, z). */
export function nearest(b: Box, x: number, z: number): Vec2 {
  const q = toBox(b, x, z)
  const [u, v] = [Math.min(b.halfWidth, Math.max(-b.halfWidth, q.u)), Math.min(b.halfLen, Math.max(-b.halfLen, q.v))]
  return { x: b.x + u * q.c + v * q.s, z: b.z - u * q.s + v * q.c }
}
export const overlaps = (b: Box, x: number, z: number, r: number) => { const q = toBox(b, x, z); return Math.abs(q.u) < b.halfWidth + r && Math.abs(q.v) < b.halfLen + r }

/** Pushes a circle out of cars. Mutates `p`. */
export function pushBoxes(p: Vec2, r: number, boxes: readonly Box[]): boolean {
  let hit = false
  for (const b of boxes) {
    const q = toBox(b, p.x, p.z)
    const [cu, cv] = [Math.min(b.halfWidth, Math.max(-b.halfWidth, q.u)), Math.min(b.halfLen, Math.max(-b.halfLen, q.v))]
    let [du, dv] = [q.u - cu, q.v - cv]
    const d = Math.hypot(du, dv)
    if (d >= r) continue
    hit = true
    if (d > 1e-5) { du *= (r - d) / d; dv *= (r - d) / d }
    else if (b.halfWidth - Math.abs(q.u) < b.halfLen - Math.abs(q.v)) { du = Math.sign(q.u || 1) * (b.halfWidth + r) - q.u; dv = 0 }
    else { dv = Math.sign(q.v || 1) * (b.halfLen + r) - q.v; du = 0 }
    p.x += du * q.c + dv * q.s
    p.z += -du * q.s + dv * q.c
  }
  return hit
}

export function insideBuilding(city: City, x: number, z: number, margin = 0): boolean {
  return city.blocksNear(x, z, margin + 1).some((b) => b.kind !== 1 && city.toBlock(b, x, z).dist < margin - 1e-3)
}

/** The nearest free spot to `p`: appearing inside a car or a kiosk is not allowed. */
export function clearSpot(city: City, p: Vec2, r: number): Vec2 {
  const boxes = solids.near(p.x, p.z, 9)
  const floor = city.groundAt(p.x, p.z)
  let spare: Vec2 | null = null
  for (let ring = 0; ring <= 6; ring += 0.4) for (let i = 0; i < (ring ? 16 : 1); i++) {
    const q = { x: p.x + Math.sin((i * Math.PI) / 8) * ring, z: p.z + Math.cos((i * Math.PI) / 8) * ring }
    if (insideBuilding(city, q.x, q.z, r) || boxes.some((b) => overlaps(b, q.x, q.z, r))) continue
    if (Math.abs(city.groundAt(q.x, q.z) - floor) < 0.05) return q
    spare ??= q
  }
  return spare ?? p
}

/** Moves a circle without passing through walls or cars. Never ends up inside: if there is no way out, it does not move. */
export function slide(city: City, p: Vec2, dx: number, dz: number, r: number, boxes: readonly Box[]): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.6)))
  let hit = false
  for (let i = 0; i < steps; i++) {
    const [ox, oz] = [p.x, p.z]
    p.x += dx / steps
    p.z += dz / steps
    for (let k = 0; k < 3; k++) {
      const a = pushBoxes(p, r, boxes)
      const b = city.collide(p, r).hit
      if (!a && !b) break
      hit = true
    }
    if (insideBuilding(city, p.x, p.z, r * 0.8) && !insideBuilding(city, ox, oz, r * 0.8)) { p.x = ox; p.z = oz; return true }
  }
  return hit
}

/** true if the segment does not touch buildings. `margin` meters of clearance. */
export function clearLine(city: City, a: Vec2, b: Vec2, margin: number, step = 1.5): boolean {
  const l = Math.hypot(b.x - a.x, b.z - a.z)
  const n = Math.ceil(l / step)
  const blocks = city.blocksNear((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2 + margin + 1).filter((q) => q.kind !== 1)
  for (let i = 0; i <= n; i++) {
    const [x, z] = [a.x + ((b.x - a.x) * i) / (n || 1), a.z + ((b.z - a.z) * i) / (n || 1)]
    for (const q of blocks) if (Math.hypot(q.cx - x, q.cz - z) < q.radius + margin && city.toBlock(q, x, z).dist < margin) return false
  }
  return true
}

/** Heading that goes around the nearest car blocking the way. Returns the corrected heading. */
export function around(x: number, z: number, heading: number, r: number, reach: number, boxes: readonly Box[]): number {
  const [fx, fz] = [Math.sin(heading), Math.cos(heading)]
  let best = reach
  let out = heading
  for (const b of boxes) {
    for (let d = 0.3; d < best; d += 0.4) {
      const q = toBox(b, x + fx * d, z + fz * d)
      if (Math.abs(q.u) > b.halfWidth + r || Math.abs(q.v) > b.halfLen + r) continue
      best = d
      out = roundCorner(b, x, z, heading, r)
      break
    }
  }
  return out
}
/** The car corner that deviates the least. */
function roundCorner(b: Box, x: number, z: number, heading: number, r: number): number {
  const [s, c] = [Math.sin(b.heading), Math.cos(b.heading)]
  const here = toBox(b, x, z)
  const [w, l] = [b.halfWidth + r + 0.12, b.halfLen + r + 0.12]
  let [score, out] = [Infinity, heading]
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const [u, v] = [su * w, sv * l]
    if (Math.hypot(u - here.u, v - here.v) < 0.25) continue
    const crosses = Math.abs((u + here.u) / 2) < b.halfWidth && Math.abs((v + here.v) / 2) < b.halfLen
    if (crosses) continue
    const h = Math.atan2(b.x + u * c + v * s - x, b.z - u * s + v * c - z)
    const turn = Math.abs(Math.atan2(Math.sin(h - heading), Math.cos(h - heading)))
    if (turn < score) { score = turn; out = h }
  }
  return out
}

export const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from))
