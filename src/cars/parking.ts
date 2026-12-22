import type { Vec2 } from '../core/types'
import type { Rng } from '../rules'
import { cornersOf, edgeToBox, overlap, wrap } from './obb'
import type { Style } from './personality'
import type { Box, GuideState, TrapoCommand } from './types'

// Estacionar marcha atrás de verdad: modelo de bicicleta sobre una "S" ideal.
// Marco del lugar: u a favor de la marcha, w metros desde el cordón hacia la calzada, phi > 0 = trompa hacia la calzada.

/** Medidas del auto. `axle`: del eje trasero al centro de la caja. */
export interface Dims { len: number; width: number; wheelbase: number; axle: number }
/** Cordón a la derecha del auto = 1, a la izquierda = -1. (x, z) es un punto del cordón. */
export interface KerbFrame { x: number; z: number; heading: number; kerb: 1 | -1 }
interface Pose { u: number; w: number; phi: number }

const STEP = 0.05
const KERB_GOAL = 0.08
const MAX_STEER = Math.tan(0.86)
/** La línea ideal deja volante de sobra para corregir. */
const PLAN_STEER = [Math.tan(0.62), Math.tan(0.74)]
const EASE = 0.7
const FREE = 6
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }

/** Camino ideal muestreado cada STEP metros de marcha atrás, del auto al costado hasta adentro. */
interface Line { poses: Pose[]; curv: number[]; length: number }

function sweep(k: number, theta: number): { du: number; dw: number; phis: number[]; curv: number[] } {
  const [phis, curv]: number[][] = [[], []]
  let [phi, du, dw] = [0, 0, 0]
  const arc = (from: number, to: number) => {
    const sign = Math.sign(to - from)
    const total = Math.abs(to - from)
    const n = Math.ceil((total / k + EASE) / STEP)
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * STEP
      const c = k * smooth(s / EASE) * smooth((n * STEP - s) / EASE)
      phi += sign * c * STEP
      du -= Math.cos(phi) * STEP
      dw -= Math.sin(phi) * STEP
      phis.push(phi)
      curv.push(-sign * c)
    }
  }
  arc(0, theta)
  const top = phi
  arc(top, 0)
  const err = phi
  phis.forEach((_, i) => { phis[i] -= (err * i) / phis.length })
  return { du, dw, phis, curv }
}

/** La "S" que se corre `drop` metros de costado y termina derecha en u = 0. */
function lineFor(k: number, drop: number): Line | null {
  let [lo, hi] = [0.1, 1.25]
  if (-sweep(k, hi).dw < drop) return null
  for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (-sweep(k, m).dw < drop) lo = m; else hi = m }
  const s = sweep(k, hi)
  const poses: Pose[] = [{ u: 0, w: 0, phi: 0 }]
  for (let i = s.phis.length - 1; i >= 0; i--) {
    const p = poses[poses.length - 1]
    poses.push({ u: p.u + Math.cos(s.phis[i]) * STEP, w: p.w + Math.sin(s.phis[i]) * STEP, phi: i ? s.phis[i - 1] : 0 })
  }
  poses.reverse()
  return { poses, curv: [...s.curv, 0], length: (poses.length - 1) * STEP }
}
const shift = (l: Line, u: number, w: number): Line => ({ ...l, poses: l.poses.map((p) => ({ u: p.u + u, w: p.w + w, phi: p.phi })) })

export class Parking {
  private line: Line
  private pose: Pose
  private trip = 0
  private v = 0
  private steer = 0
  private fix = 0
  private t = 0
  private pedal = 0
  private want = 0
  private since = 0
  private bumps = 0
  private rest = 0
  private readonly phase: number
  private readonly flip: number
  private readonly bias: number
  /** Último golpe: contra qué caja y con qué fuerza. */
  hit: { box: Box; force: number } | null = null
  /** Metros que sobran en el peor punto del camino ideal: negativo = no entra. */
  readonly room: number

  constructor(private f: KerbFrame, private d: Dims, private boxes: Box[], private style: Style, rng: Rng) {
    this.phase = rng() * Math.PI * 2
    this.flip = rng() < 0.5 ? -1 : 1
    this.bias = style.bias * (0.85 + rng() * 0.3)
    this.line = this.plan()
    this.room = this.clearance(this.line)
    this.pose = { ...this.line.poses[0] }
  }

  private toLocal(p: Vec2) {
    const [fx, fz] = [Math.sin(this.f.heading), Math.cos(this.f.heading)]
    const [dx, dz] = [p.x - this.f.x, p.z - this.f.z]
    return { u: dx * fx + dz * fz, w: (dx * fz - dz * fx) * this.f.kerb }
  }
  /** Caja del auto en el mundo con el eje trasero en `p`. */
  private boxAt(p: Pose): Box {
    const { x, z, heading, kerb } = this.f
    const [fx, fz] = [Math.sin(heading), Math.cos(heading)]
    const [u, w] = [p.u + Math.cos(p.phi) * this.d.axle, p.w + Math.sin(p.phi) * this.d.axle]
    return { x: x + fx * u + fz * w * kerb, z: z + fz * u - fx * w * kerb, heading: wrap(heading + p.phi * kerb), halfLen: this.d.len / 2, halfWidth: this.d.width / 2 }
  }

  /** Vecinos: fin del de atrás, principio del de adelante y cuánto sobresale. */
  private gap() {
    let [rear, front, out] = [-Infinity, Infinity, 2]
    for (const b of this.boxes) {
      const c = cornersOf(b).map((p) => this.toLocal(p))
      if (Math.min(...c.map((p) => p.w)) > 1.8) continue
      const mid = this.toLocal(b).u
      if (mid < 0) rear = Math.max(rear, ...c.map((p) => p.u))
      else { front = Math.min(front, ...c.map((p) => p.u)); if (mid < 11) out = Math.max(out, ...c.map((p) => p.w)) }
    }
    return { rear, front, out }
  }

  private plan(): Line {
    const { len, width, wheelbase, axle } = this.d
    const { rear, front, out } = this.gap()
    const half = len / 2
    const centre = Number.isFinite(rear) && Number.isFinite(front) && front - rear < 11 ? (rear + front) / 2 : clamp(0, rear + half + 0.7, Math.max(rear + half + 0.7, front - half - 0.7))
    const w = width / 2 + KERB_GOAL
    const drop = out + 0.72 + width / 2 - w
    let best: { line: Line; cost: number } | null = null
    for (const k of [...Array.from({ length: 9 }, (_, i) => (PLAN_STEER[0] / wheelbase) * 0.9 ** i), PLAN_STEER[1] / wheelbase]) {
      const shape = lineFor(k, drop)
      if (!shape) continue
      for (let back = 0; back < 1.3 && centre - back - half > rear + 0.3; back += 0.2) {
        const line = shift(shape, centre - back - axle, w)
        const cost = Math.max(0, 0.34 - this.clearance(line)) * 60 + back * 1.6 + line.length * 0.25
        if (!best || cost < best.cost) best = { line, cost }
        if (cost < line.length * 0.25 + 0.01) return line
      }
    }
    return best?.line ?? shift(lineFor(0.09, drop)!, centre - axle, w)
  }
  private clearance(line: Line) {
    let d = Infinity
    for (let i = 0; i < line.poses.length; i += 5) {
      const car = this.boxAt(line.poses[i])
      for (const b of this.boxes) {
        const o = overlap(car, b)
        if (o) return -o.depth
        d = Math.min(d, this.toBox(car, b))
      }
    }
    return d
  }
  private toBox(car: Box, b: Box) {
    const c = cornersOf(car)
    return Math.min(edgeToBox(c[0], c[1], b), edgeToBox(c[2], c[3], b))
  }

  /** Dónde espera el auto antes de entrar. */
  start(): Box { return this.boxAt(this.line.poses[0]) }
  box(): Box { return this.boxAt(this.pose) }
  get speed() { return this.v }
  /** Ángulo de las ruedas de adelante, positivo a la izquierda. */
  get wheel() { return Math.atan(this.steer * this.d.wheelbase) * this.f.kerb }

  private at(trip: number) {
    const { poses, curv, length } = this.line
    const s = clamp(trip, 0, length) / STEP
    const i = Math.min(poses.length - 2, Math.floor(s))
    const [a, b, k] = [poses[i], poses[i + 1], s - i]
    const over = trip < 0 ? -trip : Math.min(0, length - trip)
    return { u: a.u + (b.u - a.u) * k + over, w: a.w + (b.w - a.w) * k, phi: a.phi + (b.phi - a.phi) * k, curv: trip < 0 || trip > length ? 0 : curv[i] }
  }
  private sway(trip: number) {
    const x = clamp(trip / this.line.length, 0, 1)
    const wave = Math.sin(x * this.style.waves * Math.PI * 2 + this.phase) * this.flip * Math.sin(Math.PI * Math.min(1, x * 1.3)) ** 2
    return this.bias * smooth((x - 0.08) / 0.62) + this.style.sway * wave
  }
  /** Metros que el conductor se aparta de la línea ideal, positivo hacia la calzada. */
  private get stray() { return this.sway(this.trip) + this.fix }

  step(cmd: TrapoCommand, dt: number): GuideState {
    let bumped = false
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) bumped = this.advance(cmd, Math.min(left, 1 / 120)) || bumped
    return this.state(bumped)
  }

  private advance(cmd: TrapoCommand, h: number): boolean {
    this.t += h
    this.pedals(cmd, h)
    const scale = Math.min(1, Math.abs(this.v) / 0.6)
    const max = 0.95
    const total = this.stray
    this.fix += clamp(-cmd.turn * this.f.kerb * 0.52 * scale * h, -max - total, max - total)
    this.wheelTo(h)
    const k = this.steer
    this.pose.phi += this.v * k * h
    this.pose.u += this.v * Math.cos(this.pose.phi) * h
    this.pose.w += this.v * Math.sin(this.pose.phi) * h
    this.trip -= this.v * h * Math.cos(this.pose.phi - this.at(this.trip).phi)
    this.rest = Math.max(0, this.rest - h)
    return this.touch()
  }
  /** Soltar o pisar llega con la demora de una persona; frenar es más rápido que arrancar. */
  private pedals(cmd: TrapoCommand, h: number) {
    const back = Math.abs(cmd.back) < 0.12 ? 0 : clamp(cmd.back, -1, 1)
    if (Math.sign(back) !== Math.sign(this.want)) { this.want = back; this.since = 0 } else this.want = back
    this.since += h
    if (this.since > this.style.delay) this.pedal = this.want
    const { nerves, speed } = this.style
    const nervous = 1 + nerves * (0.3 * Math.sin(this.t * 5.3 + this.phase) + 0.28 * Math.sin(this.t * 11.7 + this.phase * 2))
    const target = -this.pedal * speed * nervous * (this.pedal < 0 ? 0.85 : 1)
    const rate = this.pedal === 0 ? 4.2 : 1.9
    this.v += clamp(target - this.v, -rate * h, rate * h)
  }
  private wheelTo(h: number) {
    const goal = this.at(this.trip)
    const e = (this.pose.w - goal.w) * Math.cos(goal.phi) + (this.pose.u - goal.u) * -Math.sin(goal.phi) - this.stray
    const trend = (this.sway(this.trip + 0.1) - this.sway(this.trip - 0.1)) / 0.2
    const psi = this.pose.phi - goal.phi + trend
    const gain = 1 + this.style.over
    const wish = goal.curv + gain * (this.v > 0.01 ? -0.8 * e - 1.7 * psi : 1.7 * psi - 0.8 * e)
    const lim = MAX_STEER / this.d.wheelbase
    this.steer += (clamp(wish, -lim, lim) - this.steer) * Math.min(1, h / this.style.lag)
  }

  private touch(): boolean {
    let bumped = false
    const car = this.box()
    for (const b of this.boxes) {
      const o = overlap(car, b)
      if (!o) continue
      const l = { u: o.nx * Math.sin(this.f.heading) + o.nz * Math.cos(this.f.heading), w: (o.nx * Math.cos(this.f.heading) - o.nz * Math.sin(this.f.heading)) * this.f.kerb }
      this.pose.u += l.u * (o.depth + 0.015)
      this.pose.w += l.w * (o.depth + 0.015)
      bumped = this.bump(b) || bumped
    }
    const low = Math.min(...cornersOf(this.box()).map((c) => this.toLocal(c).w))
    if (low < 0) {
      this.pose.w -= low
      this.pose.phi *= 0.94
      this.fix = Math.max(this.fix, -this.sway(this.trip) + 0.02 - KERB_GOAL)
      if (low < -0.004 && this.pose.phi > 0.12) bumped = this.bump(null) || bumped
    }
    return bumped
  }
  private bump(box: Box | null): boolean {
    const force = Math.abs(this.v)
    this.v *= -0.45
    if (this.rest > 0) return false
    this.rest = 0.7
    this.bumps++
    if (box) this.hit = { box, force }
    return true
  }

  private state(bumped: boolean): GuideState {
    const car = this.box()
    const c = cornersOf(car)
    let [rear, front] = [FREE, FREE]
    for (const b of this.boxes) {
      if (this.toLocal(b).u < 0) rear = Math.min(rear, edgeToBox(c[2], c[3], b))
      else front = Math.min(front, edgeToBox(c[0], c[1], b))
    }
    const local = c.map((p) => this.toLocal(p))
    const kerb = Math.max(0, Math.min(...local.map((p) => p.w)))
    const inside = Math.abs(this.pose.phi) < 0.14 && kerb < 1 && Math.max(...local.map((p) => p.u)) < this.gap().front
    return {
      progress: inside && this.trip > this.line.length * 0.9 ? 1 : clamp(this.trip / this.line.length, 0, 0.99),
      kerb, rear, front, bumps: this.bumps, bumped,
      angle: (Math.abs(this.pose.phi) * 180) / Math.PI,
      drift: clamp((-this.stray * this.f.kerb) / 0.5, -1, 1),
    }
  }
}
