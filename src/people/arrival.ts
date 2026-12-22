import * as THREE from 'three'
import type { City } from '../city/city'
import type { Vec2 } from '../core/types'
import { type Ride, airAt, dirOf, settle } from './flight'
import { roofAt } from './skyline'
import { angleTo, nearest, solids, topOf } from './solid'
import type { View } from './view'

// Llegada con pasada: baja del cielo, rodea un lugar famoso, entra a la calle por una esquina y termina en el hombro.

export type Via = Vec2 & { y: number }
interface Plan { points: THREE.Vector3[]; cost: number }

const SAMPLES = 420
/** Momentos del vuelo, de 0 a 1, en que empieza y termina la pasada. */
const PASS = [0.3, 0.56]
/** Metros que se recorren al lado del lugar. */
const RUN = 62
/** Pasadas que se prueban por cada entrada a la calle. */
const EACH = 12
/** Alto de un colectivo o un camión. */
const BUS = 3.3
const clamp = THREE.MathUtils.clamp
const ease = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * k * (k * (k * 6 - 15) + 10) }
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export class Arrival implements Ride {
  readonly climb = false
  private points: THREE.Vector3[]
  private felt: number[] = [0]
  private marks: [number, number][]
  private slopes: number[]
  private t = 0
  private roll = 0
  private yaw: number
  private pitch: number

  constructor(private start: View, private end: View, private seconds: number, private yawEnd: number, private via: Via, private aspect: number, path: THREE.Vector3[]) {
    this.points = sample(path, SAMPLES)
    for (let i = 1; i < this.points.length; i++) this.felt.push(this.felt[i - 1] + this.points[i].distanceTo(this.points[i - 1]) / (Math.max(1, this.points[i].y) + 9))
    const near = (p: THREE.Vector3) => this.felt[this.points.reduce((b, q, i) => (q.distanceToSquared(p) < this.points[b].distanceToSquared(p) ? i : b), 0)]
    this.marks = [[0, 0], [PASS[0], near(path[2])], [PASS[1], near(path[4])], [1, this.felt[this.felt.length - 1]]]
    this.slopes = monotone(this.marks)
    const d = dirOf(start)
    this.yaw = Math.atan2(d.x, d.z)
    this.pitch = Math.asin(clamp(d.y, -1, 1))
  }
  get done() { return this.t >= 1 }

  private at(t: number, out: THREE.Vector3) {
    const want = hermite(this.marks, this.slopes, t)
    let [lo, hi] = [0, this.felt.length - 1]
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.felt[m] <= want) lo = m; else hi = m }
    return out.lerpVectors(this.points[lo], this.points[hi], clamp((want - this.felt[lo]) / (this.felt[hi] - this.felt[lo] || 1), 0, 1))
  }

  step(dt: number, out: View) {
    this.t = Math.min(1, this.t + dt / this.seconds)
    const t = this.t
    this.at(t, out.pos)
    this.lift += (this.above(t) - this.lift) * (1 - Math.exp(-dt * 7))
    out.pos.y += this.lift * (1 - ease(0.92, 1, t))
    out.fov = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.start.fov, 50, ease(0, PASS[0], t)), this.end.fov, ease(PASS[1], 1, t)) + 8 * Math.sin(Math.PI * ease(PASS[1], 1, t))
    const [yaw, pitch] = this.gaze(t, out)
    out.look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(12).add(out.pos)
    this.roll += (this.bank(t) - this.roll) * (1 - Math.exp(-dt * 3))
    out.roll = this.roll * (1 - ease(0.8, 1, t))
  }

  /** Primero el lugar, en un tercio del cuadro; después la calle; al final, la toma del jugador. */
  private gaze(t: number, out: View): [number, number] {
    // De lejos y al irse el lugar barre el cuadro demasiado rápido: solo se lo sigue durante la pasada.
    const held = hold(t, PASS[0] - 0.03, PASS[1] - 0.05)
    const spot = this.at(held, v3(0, 0, 0))
    const [dx, dz] = [this.via.x - spot.x, this.via.z - spot.z]
    const dir = this.at(held + 0.02, v3(0, 0, 0)).sub(spot)
    const toward = Math.atan2(dx, dz)
    const third = Math.atan(0.33 * Math.tan((out.fov * Math.PI) / 360) * this.aspect)
    const side = this.side ??= Math.sign(angleTo(toward, Math.atan2(dir.x, dir.z))) || 1
    const seen = [toward + side * third, -Math.atan2(spot.y - 14, Math.hypot(dx, dz)) + 0.06]
    const last = dirOf(this.end)
    const street = [this.yawEnd, THREE.MathUtils.lerp(-Math.atan2(Math.max(0, out.pos.y - 3), 46), Math.asin(last.y), ease(0.78, 1, t))]
    const [a, b] = [ease(0.02, PASS[0] - 0.02, t), ease(PASS[1] - 0.08, 0.9, t)]
    // Los giros se suman: así no pega un latigazo al cambiar de blanco.
    this.first = near(angleTo(this.yaw, seen[0]), this.first)
    const y = this.yaw + this.first * a
    this.turn = near(angleTo(y, street[0]), this.turn)
    return [y + this.turn * b, THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.pitch, seen[1], a), street[1], b)]
  }
  private side: number | null = null
  private first = NaN
  private turn = NaN
  private lift = 0

  /** Metros que hay que subir para no meterse en el auto, camión o colectivo que venga por el camino. */
  private above(t: number): number {
    let up = 0
    for (let k = 0; k < 8; k++) {
      const p = this.at(Math.min(1, t + k * 0.012), v3(0, 0, 0))
      if (p.y > 6) continue
      for (const b of solids.near(p.x, p.z, 3)) {
        if (b.halfLen < 1.4) continue
        const q = nearest(b, p.x, p.z)
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1.6) up = Math.max(up, Math.min(topOf(b), BUS) + 1.1 - p.y)
      }
    }
    return up
  }

  private bank(t: number): number {
    const [a, b, c] = [t - 0.02, t, t + 0.02].map((k) => this.at(clamp(k, 0, 1), v3(0, 0, 0)))
    const bend = angleTo(Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(c.x - b.x, c.z - b.z))
    return clamp(bend * 0.9, -0.14, 0.14)
  }
}

/** t entre a y b, con los codos redondeados. */
const hold = (t: number, a: number, b: number) => { const soft = (x: number) => 0.02 * Math.log(1 + Math.exp(x / 0.02)); return a + soft(t - a) - soft(t - b) }
/** Mismo giro que antes aunque cruce la media vuelta. */
const near = (turn: number, last: number) => (Number.isNaN(last) ? turn : turn + Math.round((last - turn) / (Math.PI * 2)) * Math.PI * 2)

function sample(path: THREE.Vector3[], n: number): THREE.Vector3[] {
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal')
  curve.arcLengthDivisions = 800
  return Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(1 - (1 - i / n) ** 2.4))
}

/** Pendientes de Fritsch-Carlson: pasa por las marcas sin volver nunca para atrás. */
function monotone(m: [number, number][]): number[] {
  const d = m.slice(1).map((q, i) => (q[1] - m[i][1]) / (q[0] - m[i][0]))
  return m.map((_, i) => (i === 0 || i === m.length - 1 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i] || 1)))
}
function hermite(m: [number, number][], s: number[], t: number): number {
  let i = 0
  while (i < m.length - 2 && t > m[i + 1][0]) i++
  const h = m[i + 1][0] - m[i][0]
  const u = clamp((t - m[i][0]) / h, 0, 1)
  const [u2, u3] = [u * u, u * u * u]
  return m[i][1] * (2 * u3 - 3 * u2 + 1) + s[i] * h * (u3 - 2 * u2 + u) + m[i + 1][1] * (3 * u2 - 2 * u3) + s[i + 1] * h * (u3 - u2)
}

/** Busca una pasada y una entrada a la calle que no toquen techos y que giren poco. null si no hay. */
export function arrive(city: City, start: View, end: View, yawEnd: number, via: Via): THREE.Vector3[] | null {
  const e = city.nearestEdge(end.pos.x, end.pos.z)
  if (!e) return null
  const q = city.onEdge(e, end.pos.x, end.pos.z)
  const first = dirOf(start)
  const yawStart = Math.atan2(first.x, first.z)
  const plans: Plan[] = []
  // `more`: entrar una o dos esquinas antes, para cuando al lado hay torres.
  for (const s of [1, -1]) for (const bend of [0, 0.7, -0.7, 1.35, -1.35]) for (const more of [0, 50, 100, 150, 200]) {
    const street = lane(city, end, e.dx * s, e.dz * s, q.side * s, (s > 0 ? q.t : e.length - q.t) + more, bend, via.y)
    if (more && airAt(city, street[2].x, street[2].z) < 3) continue
    const same: Plan[] = []
    for (const far of [62, 85, 112]) for (let k = 0; k < 20; k++) for (const spin of [1, -1]) same.push(pass(start.pos, street, yawStart, yawEnd, via, far, (k * Math.PI) / 10, spin, more / 200))
    plans.push(...same.sort((a, b) => a.cost - b.cost).slice(0, EACH))
  }
  plans.sort((a, b) => a.cost - b.cost)
  const open = new Set(city.blocksNear(via.x, via.z, 5).filter((b) => city.toBlock(b, via.x, via.z).dist < 5).map((b) => b.id))
  let [best, least] = [plans[0].points, Infinity]
  for (const p of plans) {
    const hit = clash(city, p.points, open, least)
    if (hit < least) { least = hit; best = p.points }
    if (!hit) break
  }
  return best
}

/** De los techos a la esquina, y de ahí bajito por el eje hasta el jugador: por debajo de las copas. */
function lane(city: City, end: View, dx: number, dz: number, side: number, back: number, bend: number, roof: number): THREE.Vector3[] {
  const axis = { x: end.pos.x + dz * side, z: end.pos.z - dx * side }
  const at = (d: number, y: number) => v3(axis.x - dx * d, y, axis.z - dz * d)
  const low = [at(8, end.pos.y + 0.9)]
  for (let d = 24; d < back - 14; d += 22) low.unshift(at(d, 3.6 + Math.max(0, d - 60) * 0.01))
  for (const p of low) settle(city, p)
  const corner = at(back, 11)
  const [ux, uz] = [dx * Math.cos(bend) - dz * Math.sin(bend), dz * Math.cos(bend) + dx * Math.sin(bend)]
  const rise = [[20, 24], [48, Math.min(44, roof)]].map(([d, y]) => v3(corner.x - ux * d, y, corner.z - uz * d))
  return [...rise.reverse(), corner, ...low, end.pos.clone()]
}

function pass(start: THREE.Vector3, street: THREE.Vector3[], yawStart: number, yawEnd: number, via: Via, far: number, a: number, spin: number, cost: number): Plan {
  const half = RUN / 2 / far
  const on = (k: number, y: number) => v3(via.x + Math.sin(a + k * spin) * far, y, via.z + Math.cos(a + k * spin) * far)
  const [p, m, q] = [on(-half, via.y + 5), on(0, via.y), on(half, via.y - 1)]
  const lead = v3(THREE.MathUtils.lerp(start.x, p.x, 0.62), THREE.MathUtils.lerp(start.y, p.y, 0.55), THREE.MathUtils.lerp(start.z, p.z, 0.62))
  const points = [start.clone(), lead, p, m, q, ...street]
  cost += q.distanceTo(street[0]) / 90 + Math.max(0, 30 - q.distanceTo(street[0])) / 12
  for (let i = 1; i < 8 && i < points.length - 1; i++) {
    const [u, w] = [points[i].clone().sub(points[i - 1]).setY(0), points[i + 1].clone().sub(points[i]).setY(0)]
    cost += Math.max(0, u.angleTo(w) - 0.25) * 1.3
  }
  cost += Math.abs(angleTo(Math.atan2(via.x - q.x, via.z - q.z), yawEnd)) * 1.5
  // La primera mirada, desde el cielo, también tiene que girar poco.
  cost += Math.abs(angleTo(yawStart, Math.atan2(via.x - p.x, via.z - p.z))) * 0.9
  return { points, cost }
}

/** Puntos de la curva demasiado cerca de un techo o de una pared. */
function clash(city: City, path: THREE.Vector3[], open: ReadonlySet<number>, most: number): number {
  let bad = 0
  for (const p of sample(path, 170)) {
    if (bad >= most) break
    if (p.y > 130) continue
    if (p.y < 14 ? airAt(city, p.x, p.z) < 1.3 : roofAt(city, p.x, p.z, 5, open) + 4 > p.y) bad++
  }
  return bad
}
