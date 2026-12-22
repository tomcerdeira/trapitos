import * as THREE from 'three'
import type { City } from '../city/city'
import type { View } from './view'

// A flight is a precomputed curve: first it looks for a clean descent through the street gap, then it flies.

/** Taller than any ordinary building: below this it only flies over the street. */
const ROOFS = 95
const CLEAR = 1.4
const SAMPLES = 360

/** Something that takes the camera for a while and leaves it on a shot. */
export interface Ride { readonly done: boolean; readonly climb: boolean; step(dt: number, out: View): void }

export class Flight implements Ride {
  private points: THREE.Vector3[] = []
  /** Accumulated perceived distance: one meter at 1000 m altitude weighs a thousand times less than at 1 m. */
  private felt: number[] = []
  private t = 0
  private roll = 0

  constructor(private start: View, private end: View, readonly seconds: number, path: THREE.Vector3[], private yawEnd: number, readonly climb = false) {
    this.points = resample(path)
    let sum = 0
    this.felt = this.points.map((p, i) => { if (i) sum += p.distanceTo(this.points[i - 1]) / (Math.max(2, p.y) + 9); return sum })
  }
  get done() { return this.t >= 1 }

  private at(u: number, out: THREE.Vector3) {
    const want = u * this.felt[this.felt.length - 1]
    let [lo, hi] = [0, this.felt.length - 1]
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.felt[m] <= want) lo = m; else hi = m }
    const span = this.felt[hi] - this.felt[lo] || 1
    return out.lerpVectors(this.points[lo], this.points[hi], THREE.MathUtils.clamp((want - this.felt[lo]) / span, 0, 1))
  }

  step(dt: number, out: View) {
    this.t = Math.min(1, this.t + dt / this.seconds)
    const u = this.climb ? easeUp(this.t) : easeDown(this.t)
    this.at(u, out.pos)
    const ahead = this.at(Math.min(1, u + 0.05), new THREE.Vector3())
    // The view starts where it was, follows the street and ends on the player's shot.
    const early = smooth(0, 0.42, u)
    const late = smooth(this.climb ? 0.2 : 0.72, 1, u)
    const from = dirOf(this.start)
    const to = dirOf(this.end)
    const target = this.climb ? out.pos.clone().add(from.clone().lerp(to, early)) : this.end.look
    const mid = target.clone().sub(out.pos).normalize()
    const dir = from.lerp(mid, early).normalize().lerp(to, late).normalize()
    out.look.copy(out.pos).addScaledVector(dir, 12)
    const turn = Math.atan2(ahead.x - out.pos.x, ahead.z - out.pos.z) - this.yawEnd
    const bank = Math.sin(turn) * 0.16 * Math.sin(Math.PI * u)
    this.roll += (bank - this.roll) * (1 - Math.exp(-dt * 4))
    out.roll = this.roll * (1 - late)
    const bump = Math.sin(Math.PI * smooth(0.1, 1, u))
    out.fov = THREE.MathUtils.lerp(this.start.fov, this.end.fov, smooth(0.2, 1, u)) + 15 * bump
  }
}

export const dirOf = (v: View) => v.look.clone().sub(v.pos).normalize()
const smooth = (a: number, b: number, x: number) => { const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return k * k * k * (k * (k * 6 - 15) + 10) }
/** Eager start and a long landing. Near the end smooth rounds to slightly above 1, and a negative raised to 1.12 gives NaN. */
function easeDown(t: number) { return 1 - Math.max(0, 1 - smooth(-0.02, 1, t ** 0.92)) ** 1.12 }
const easeUp = (t: number) => smooth(0, 1, t)

function resample(path: THREE.Vector3[]): THREE.Vector3[] {
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal')
  curve.arcLengthDivisions = 600
  // More samples near the ground, where every meter shows.
  return Array.from({ length: SAMPLES + 1 }, (_, i) => curve.getPointAt(1 - (1 - i / SAMPLES) ** 2.6))
}

export const airAt = (city: City, x: number, z: number) => {
  let d = 40
  for (const b of city.blocksNear(x, z, 40)) if (b.kind !== 1) d = Math.min(d, city.toBlock(b, x, z).dist)
  return d
}

interface Lane { path: THREE.Vector3[]; worst: number; turn: number }

/** Descent to `end`: along the street axis while there are roofs around. */
export function descend(city: City, start: THREE.Vector3, end: View): THREE.Vector3[] {
  const e = city.nearestEdge(end.pos.x, end.pos.z)
  const flat = (k: number) => new THREE.Vector3(end.pos.x, end.pos.y + k, end.pos.z)
  if (!e) return [start, start.clone().lerp(flat(60), 0.6).setY(Math.max(start.y * 0.3, 60)), flat(20), end.pos.clone()]
  const view = dirOf(end)
  const lanes = [1, -1].map((s) => lane(city, start, end, e.dx * s, e.dz * s, city.onEdge(e, end.pos.x, end.pos.z).side * s, view))
  lanes.sort((a, b) => a.worst + a.turn * 2.5 - b.worst - b.turn * 2.5)
  return lanes[0].path
}

/** Comes in from behind the heading (dx, dz), close to the axis, and goes out to the end point in the last meters. */
function lane(city: City, start: THREE.Vector3, end: View, dx: number, dz: number, side: number, view: THREE.Vector3): Lane {
  const axis = { x: end.pos.x + dz * side, z: end.pos.z - dx * side }
  const at = (back: number, y: number) => new THREE.Vector3(axis.x - dx * back, y, axis.z - dz * back)
  // An almost straight stretch over the street: 95 m from roof to ground in about 130 m.
  const street = [at(190, 150), at(135, ROOFS), at(92, 54), at(58, 25), at(33, 10), at(17, 4.4), at(8, end.pos.y + 1)]
  let worst = 0
  for (const p of street) if (p.y < ROOFS + 1) { const lack = settle(city, p); worst = Math.max(worst, lack) }
  const top = street[0]
  const far = Math.hypot(start.x - top.x, start.z - top.z)
  const turn = Math.acos(THREE.MathUtils.clamp(view.x * dx + view.z * dz, -1, 1))
  const lead: THREE.Vector3[] = []
  if (start.y > 260 || far > 300) {
    lead.push(new THREE.Vector3().lerpVectors(start, top, 0.5).setY(THREE.MathUtils.lerp(start.y, top.y, 0.42)))
    lead.push(new THREE.Vector3(top.x - dx * Math.min(260, far * 0.2), THREE.MathUtils.lerp(top.y, start.y, 0.2), top.z - dz * Math.min(260, far * 0.2)))
  }
  const list = [start.clone(), ...lead, ...street.filter((p) => p.y < start.y), end.pos.clone()]
  return { path: list, worst: worst + clash(city, list), turn }
}

/** Shifts the point to the middle of the gap. Returns how much clearance was missing. */
export function settle(city: City, p: THREE.Vector3): number {
  for (let k = 0; k < 6; k++) {
    let [px, pz] = [0, 0]
    for (const b of city.blocksNear(p.x, p.z, 7)) {
      if (b.kind === 1) continue
      const q = city.toBlock(b, p.x, p.z)
      if (q.dist < 5) { px += q.nx * (5 - q.dist) * 0.5; pz += q.nz * (5 - q.dist) * 0.5 }
    }
    if (Math.hypot(px, pz) < 0.05) break
    p.x += px
    p.z += pz
  }
  return Math.max(0, CLEAR - airAt(city, p.x, p.z)) * 4
}

/** Meters of curve that go through the inside of a building. */
function clash(city: City, path: THREE.Vector3[]): number {
  const pts = resample(path)
  let bad = 0
  for (const p of pts) if (p.y < ROOFS && airAt(city, p.x, p.z) < 0.25) bad += 0.5
  return bad
}

/** Climb from where the camera is: first up along the street, then toward the destination. */
export function ascend(city: City, start: View, apex: THREE.Vector3): THREE.Vector3[] {
  const e = city.nearestEdge(start.pos.x, start.pos.z)
  if (!e || start.pos.y > ROOFS) return [start.pos.clone(), start.pos.clone().lerp(apex, 0.5).setY(THREE.MathUtils.lerp(start.pos.y, apex.y, 0.75)), apex.clone()]
  const s = Math.sign((apex.x - start.pos.x) * e.dx + (apex.z - start.pos.z) * e.dz) || 1
  const [dx, dz] = [e.dx * s, e.dz * s]
  const side = city.onEdge(e, start.pos.x, start.pos.z).side * s
  const axis = { x: start.pos.x + dz * side, z: start.pos.z - dx * side }
  const street = [[5, 5], [14, 14], [30, 34], [52, 64], [80, 105]].map(([d, y]) => { const p = new THREE.Vector3(axis.x + dx * d, y, axis.z + dz * d); if (y < ROOFS) settle(city, p); return p })
  const last = street[street.length - 1]
  return [start.pos.clone(), ...street, new THREE.Vector3().lerpVectors(last, apex, 0.5).setY(THREE.MathUtils.lerp(last.y, apex.y, 0.8)), apex.clone()]
}
