import type { Rng } from '../../rules'
import { FACE } from './styles'
import { type Poly, at, area, rayTo } from './geom'

/** Terreno: polígono en metros desde el centro de la manzana y qué es cada lado (frente, medianera, contrafrente). */
export interface Lot { poly: Poly; faces: number[]; width: number; depth: number; corner: boolean; side: number; /** Fondo libre detrás de lo construido. */ rear: Poly | null }

interface Side { ax: number; az: number; dx: number; dz: number; len: number; c0: number; c1: number; t0: number; t1: number }

const SHORT = 11
const OCHAVA = 3.2
const { front, party, back } = FACE

/** Saca puntos casi alineados: el muro no se corre más de 30 cm. */
function simplify(pts: ArrayLike<number>): Poly {
  let p: Poly = Array.from(pts)
  for (let changed = true; changed && p.length > 6; ) {
    changed = false
    for (let i = 0; i < p.length / 2 && p.length > 6; i++) {
      const [ax, az, bx, bz, cx, cz] = [...at(p, i - 1), ...at(p, i), ...at(p, i + 1)]
      const l = Math.hypot(cx - ax, cz - az) || 1
      const off = Math.abs((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / l
      if (off > 0.3 && Math.hypot(bx - ax, bz - az) > 0.8) continue
      p = p.filter((_, k) => k >> 1 !== i)
      changed = true
    }
  }
  return p
}

const whole = (poly: Poly): Lot => {
  const a = Math.sqrt(area(poly))
  return { poly, faces: Array(poly.length / 2).fill(front), width: a, depth: a, corner: true, side: 0, rear: null }
}

function makeSides(p: Poly): Side[] {
  return Array.from({ length: p.length / 2 }, (_, i) => {
    const [ax, az, bx, bz] = [...at(p, i), ...at(p, i + 1)]
    const len = Math.hypot(bx - ax, bz - az)
    return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, c0: 0, c1: 0, t0: 9, t1: 9 }
  })
}

/** Lote de esquina con ochava, o con los lados cortos que ya trae la manzana. */
function cornerLot(p: Poly, a: Side, b: Side, run: number[], c: number, index: number): Lot | null {
  const cross = a.dx * b.dz - a.dz * b.dx
  const s = ((b.ax - a.ax) * b.dz - (b.az - a.az) * b.dx) / cross
  const q = [a.ax + a.dx * s, a.az + a.dz * s]
  const p0 = [a.ax + a.dx * (a.len - c), a.az + a.dz * (a.len - c)]
  const p1 = [b.ax + b.dx * c, b.az + b.dz * c]
  const tip = run.length
    ? [...run, run[run.length - 1] + 1].flatMap((i) => at(p, i))
    : [q[0] - a.dx * OCHAVA, q[1] - a.dz * OCHAVA, q[0] + b.dx * OCHAVA, q[1] + b.dz * OCHAVA]
  const poly = [...p0, ...tip, ...p1, p0[0] + p1[0] - q[0], p0[1] + p1[1] - q[1]]
  if (area(poly) < 30) return null
  const n = poly.length / 2
  return { poly, faces: Array.from({ length: n }, (_, i) => (i < n - 2 ? front : party)), width: c, depth: c, corner: true, side: index, rear: null }
}

function joinCorners(p: Poly, sides: Side[], rng: Rng, wide: number): Lot[] {
  const out: Lot[] = []
  const long = sides.map((_, i) => i).filter((i) => sides[i].len >= SHORT)
  long.forEach((i, k) => {
    const j = long[(k + 1) % long.length]
    const run: number[] = []
    for (let r = (i + 1) % sides.length; r !== j; r = (r + 1) % sides.length) run.push(r)
    const [a, b] = [sides[i], sides[j]]
    const turn = Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)
    const runLen = run.reduce((s, r) => s + sides[r].len, 0)
    if (turn > 0.25) a.t1 = b.t0 = Math.tan((Math.PI - turn) / 2)
    const c = Math.min((9 + rng() * 6) * wide, a.len * 0.42, b.len * 0.42)
    const lot = i !== j && turn > 0.6 && turn < 2.6 && runLen < 22 && c > OCHAVA + 1.5 ? cornerLot(p, a, b, run, c, i) : null
    if (lot) { a.c1 = b.c0 = c; out.push(lot) } else for (const r of run) out.push(...rowLots(p, sides[r], r, rng, 1))
  })
  return out
}

function rowLots(p: Poly, s: Side, index: number, rng: Rng, wide: number): Lot[] {
  const out: Lot[] = []
  const end = s.len - s.c1
  let t = s.c0
  const [ix, iz] = [-s.dz, s.dx]
  const limit = (d: number) => {
    const [x, z] = [s.ax + s.dx * d, s.az + s.dz * d]
    const corner = Math.min(d * s.t0 + (s.c0 ? 0 : 0.5), (s.len - d) * s.t1 + (s.c1 ? 0 : 0.5))
    return Math.min(corner, rayTo(p, x, z, ix, iz) * 0.47)
  }
  while (end - t > 1.5) {
    const r = rng()
    let w = (r < 0.55 ? 8.66 : r < 0.8 ? 7 + rng() * 3 : 10.5 + rng() * 4) * wide
    if (end - t - w < 6) w = end - t > 15 ? (end - t) / 2 : end - t
    const free = Math.max(3, Math.min(limit(t + 0.2), limit(t + w - 0.2), limit(t + w / 2)))
    const d = free < 26 ? Math.min(free, 14 + rng() * 14) : Math.min(free, 17 + rng() * 24)
    const [ax, az, bx, bz] = [s.ax + s.dx * t, s.az + s.dz * t, s.ax + s.dx * (t + w), s.az + s.dz * (t + w)]
    const quad = (d0: number, d1: number): Poly => [ax + ix * d0, az + iz * d0, bx + ix * d0, bz + iz * d0, bx + ix * d1, bz + iz * d1, ax + ix * d1, az + iz * d1]
    out.push({ poly: quad(0, d), faces: [front, party, back, party], width: w, depth: d, corner: false, side: index, rear: free - d > 2 ? quad(d, free) : null })
    t += w
  }
  return out
}

/** Divide una manzana en lotes con ochavas y pulmón. `wide` agranda los lotes donde hay torres. */
export function splitBlock(pts: ArrayLike<number>, rng: Rng, wide: number): { outline: Poly; lots: Lot[] } {
  const outline = simplify(pts)
  const sides = makeSides(outline)
  if (area(outline) < 420 || sides.filter((s) => s.len >= SHORT).length < 2) return { outline, lots: [whole(outline)] }
  const lots = joinCorners(outline, sides, rng, wide)
  sides.forEach((s, i) => { if (s.len >= SHORT) lots.push(...rowLots(outline, s, i, rng, wide)) })
  return { outline, lots }
}
