import type { Vec2 } from '../../core/types'
import type { Block, City, Edge } from '../city'
import { type Run, facing } from './facing'

/** Lado de vereda en coordenadas de la manzana. (ax, az) está en la línea interior, paralela al cordón; el exterior es (nx, nz). */
export interface Side {
  ax: number; az: number
  dx: number; dz: number
  nx: number; nz: number
  len: number
  walk: number
  /** Vereda donde la pared más se acerca al cordón. */
  least: number
  /** Metros libres hasta la manzana de enfrente (pared a pared). */
  gap: number
  /** Calle que marca este cordón. */
  edge: Edge | null
  /** Esquina de verdad al empezar y al terminar. */
  cornerA: boolean
  cornerB: boolean
}
export interface Outline { sides: Side[]; ring: Vec2[] }

const EPS = 0.9
const CORNER = Math.cos((32 * Math.PI) / 180)

function simplify(p: Vec2[], eps: number): Vec2[] {
  if (p.length < 3) return p
  const [a, b] = [p[0], p[p.length - 1]]
  const L = Math.hypot(b.x - a.x, b.z - a.z)
  let [m, k] = [0, 0]
  for (let i = 1; i < p.length - 1; i++) {
    const d = L < 0.5 ? Math.hypot(p[i].x - a.x, p[i].z - a.z) : Math.abs((b.x - a.x) * (a.z - p[i].z) - (a.x - p[i].x) * (b.z - a.z)) / L
    if (d > m) [m, k] = [d, i]
  }
  return m > eps ? [...simplify(p.slice(0, k + 1), eps).slice(0, -1), ...simplify(p.slice(k), eps)] : [a, b]
}

function ringOf(b: Block): Vec2[] {
  const p = Array.from({ length: b.pts.length / 2 }, (_, i) => ({ x: b.pts[i * 2], z: b.pts[i * 2 + 1] }))
  if (p.length <= 4) return p
  const half = Math.floor(p.length / 2)
  const s = [...simplify(p.slice(0, half + 1), EPS).slice(0, -1), ...simplify([...p.slice(half), p[0]], EPS).slice(0, -1)]
  return s.length >= 3 ? s : p
}

/** Distancia desde el medio del lado hasta la primera manzana de enfrente. */
function gapAhead(near: Block[], b: Block, x: number, z: number, nx: number, nz: number): number {
  let best = 60
  for (const o of near) {
    if (o === b || Math.hypot(o.cx - x, o.cz - z) > best + o.radius) continue
    const p = o.pts
    for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) {
      const [ax, az] = [p[j * 2] + o.cx - x, p[j * 2 + 1] + o.cz - z]
      const [ex, ez] = [p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1]]
      const den = nx * ez - nz * ex
      if (Math.abs(den) < 1e-6) continue
      const r = (ax * ez - az * ex) / den
      const q = (ax * nz - az * nx) / den
      if (r > 0.05 && r < best && q >= 0 && q <= 1) best = r
    }
  }
  return best
}

/** La vereda de enfrente también ocupa: en un pasaje se reparte lo que hay. */
const walkIn = (walk: number, gap: number) => (gap >= walk * 2 + 3 ? walk : Math.max(0.35, Math.min(walk, (gap - 3) / 2, gap / 2)))

/** Donde se cruzan las líneas interiores de dos tramos seguidos; si casi se continúan, cada uno termina en la suya. */
function joint(p: Run, q: Run): [Vec2, Vec2] {
  const v = p.to
  const foot = (r: Run): Vec2 => { const t = (v.x - r.ax) * r.dx + (v.z - r.az) * r.dz; return { x: r.ax + r.dx * t, z: r.az + r.dz * t } }
  const cross = p.dx * q.dz - p.dz * q.dx
  if (Math.abs(cross) > 0.5) {
    const t = ((q.ax - p.ax) * q.dz - (q.az - p.az) * q.dx) / cross
    const x = { x: p.ax + p.dx * t, z: p.az + p.dz * t }
    if (Math.hypot(x.x - v.x, x.z - v.z) < 12) return [x, x]
  }
  return [foot(p), foot(q)]
}

const cache = new WeakMap<Block, Outline>()
export function outlineOf(city: City, b: Block): Outline {
  const known = cache.get(b)
  if (known) return known
  const runs = facing(city, b, ringOf(b))
  const n = runs.length
  const near = city.blocksNear(b.cx, b.cz, b.radius + 12)
  const joints = runs.map((r, i) => joint(r, runs[(i + 1) % n]))
  const sides = runs.map((r, i): Side => {
    const [a, c] = [joints[(i + n - 1) % n][1], joints[i][0]]
    const len = Math.max(0.01, (c.x - a.x) * r.dx + (c.z - a.z) * r.dz)
    const probe = (u: number) => gapAhead(near, b, b.cx + a.x + r.dx * len * u, b.cz + a.z + r.dz * len * u, r.dz, -r.dx)
    const gap = Math.min(probe(0.2), probe(0.5), probe(0.8))
    const walk = r.edge ? r.walk : walkIn(b.apron, gap)
    return { ax: a.x, az: a.z, dx: r.dx, dz: r.dz, nx: r.dz, nz: -r.dx, len, walk, least: r.edge ? r.least : walk, gap, edge: r.edge, cornerA: false, cornerB: false }
  })
  sides.forEach((s, i) => {
    const q = sides[(i + 1) % n]
    const sharp = s.dx * q.dx + s.dz * q.dz < CORNER && s.dx * q.dz - s.dz * q.dx > 0
    s.cornerB = sharp
    q.cornerA = sharp
  })
  const out = { sides, ring: sides.map((s) => ({ x: s.ax, z: s.az })) }
  cache.set(b, out)
  return out
}

/** Dirección del lado más largo: ordena baldosas y senderos. */
export function mainAxis(o: Outline): Vec2 {
  const s = o.sides.reduce((a, b) => (b.len > a.len ? b : a))
  return { x: s.dx, z: s.dz }
}
