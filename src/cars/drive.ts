import type { City } from '../city/city'
import type { Auto } from './auto'
import { overlap } from './obb'
import { pushBoxes } from '../people/solid'
import type { Box, DriveInput } from './types'

const TOP = 33
const REVERSE = 7
const STEER = 0.6

export function driveStep(a: Auto, input: DriveInput, dt: number, city: City, things: readonly Box[], near: Auto[], onHit: (o: Auto, force: number) => void): number {
  let hit = 0
  for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 90) {
    const h = Math.min(left, 1 / 90)
    motion(a, input, h)
    hit = Math.max(hit, walls(a, city, things), others(a, near, onHit))
  }
  return hit
}

function motion(a: Auto, input: DriveInput, h: number) {
  const throttle = Math.max(-1, Math.min(1, input.throttle))
  const v = a.speed
  const heavy = a.dims.len > 5 ? 0.75 : 1
  let acc = 0
  if (throttle > 0) acc = v < -0.3 ? 9 : 4.7 * heavy * throttle * Math.max(0, 1 - (Math.max(0, v) / TOP) ** 1.7)
  else if (throttle < 0) acc = v > 0.3 ? 9.5 * throttle : 3.4 * throttle * Math.max(0, 1 + v / REVERSE)
  acc -= v * 0.02 + Math.sign(v) * Math.min(0.5, Math.abs(v) * 4)
  if (input.brake) acc -= Math.sign(v) * Math.min(5.5, Math.abs(v) / h)
  a.speed = Math.max(-REVERSE, v + acc * h)

  const lock = STEER / (1 + Math.abs(a.speed) * 0.075)
  a.steer += (-Math.max(-1, Math.min(1, input.steer)) * lock - a.steer) * Math.min(1, h * 7.5)
  const want = (a.speed * Math.tan(a.steer)) / a.dims.wheelbase
  const limit = (input.brake ? 13 : 9.5) / Math.max(4, Math.abs(a.speed))
  const kick = input.brake ? 1.55 : 1
  a.spinRate += (Math.max(-limit, Math.min(limit, want)) * kick - a.spinRate) * Math.min(1, h * (input.brake ? 4.5 : 9))
  a.heading += a.spinRate * h
  a.slide -= a.speed * a.spinRate * h
  const grip = input.brake ? 2.1 : 8.5
  const kept = a.slide * Math.exp(-grip * h)
  a.speed -= Math.sign(a.speed) * Math.min(Math.abs(a.speed), Math.abs(a.slide - kept) * 0.14)
  a.slide = kept
  const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
  a.x += (fx * a.speed + fz * a.slide) * h
  a.z += (fz * a.speed - fx * a.slide) * h
}

function bounce(a: Auto, nx: number, nz: number, arm: number): number {
  const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
  let [vx, vz] = [fx * a.speed + fz * a.slide, fz * a.speed - fx * a.slide]
  const into = -(vx * nx + vz * nz)
  if (into <= 0) return 0
  if (into > 0.4) a.impact(-nx, -nz, into * 0.18)
  vx += nx * into * 1.35
  vz += nz * into * 1.35
  const rub = 1 - Math.min(0.25, into * 0.02)
  a.speed = (vx * fx + vz * fz) * rub
  a.slide = (vx * fz - vz * fx) * rub
  a.spinRate += (nx * fz - nz * fx) * arm * Math.min(3, into * 0.22)
  a.shove(-into * 0.25 * (nx * fx + nz * fz), into * 0.1)
  return into
}
function walls(a: Auto, city: City, things: readonly Box[]): number {
  let hit = 0
  const r = a.dims.width / 2
  const reach = a.dims.len / 2 - r
  for (const k of [1, 0, -1]) {
    const p = { x: a.x + Math.sin(a.heading) * reach * k, z: a.z + Math.cos(a.heading) * reach * k }
    const [x, z] = [p.x, p.z]
    const post = pushBoxes(p, r, things)
    const push = Math.hypot(p.x - x, p.z - z) || 1
    const wall = post ? { hit: true, nx: (p.x - x) / push, nz: (p.z - z) / push } : city.collide(p, r)
    const bank = city.shore(p, r)
    const c = bank.hit ? bank : wall
    if (!c.hit) continue
    a.x += p.x - x
    a.z += p.z - z
    hit = Math.max(hit, bounce(a, c.nx, c.nz, k))
  }
  return hit
}
function others(a: Auto, near: Auto[], onHit: (o: Auto, force: number) => void): number {
  let hit = 0
  for (const o of near) {
    const c = overlap(a.box(), o.box())
    if (!c) continue
    a.x += c.nx * c.depth
    a.z += c.nz * c.depth
    const ahead = -(c.nx * Math.sin(a.heading) + c.nz * Math.cos(a.heading))
    const force = bounce(a, c.nx, c.nz, ahead)
    if (force > 0.4) onHit(o, force)
    hit = Math.max(hit, force)
  }
  return hit
}
