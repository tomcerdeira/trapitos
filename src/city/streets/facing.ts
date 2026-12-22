import type { Vec2 } from '../../core/types'
import type { Block, City, Edge } from '../city'

/** Tramo recto de vereda. `ax, az` está en la línea interior, paralela al cordón; `walk` es la distancia entre las dos y `least` lo que queda donde la pared más se acerca. */
export interface Run { ax: number; az: number; dx: number; dz: number; walk: number; least: number; from: Vec2; to: Vec2; edge: Edge | null }
interface Wall { a: Vec2; dx: number; dz: number; len: number }
interface Hit { e: Edge; s: number; u0: number; u1: number; w0: number; w1: number }

const PARALLEL = 0.95
/** Más ancho que esto ya no es la vereda de esa calle. */
const WALK_MAX = 15
const WALK_MIN = -1
const SHORT = 6

const on = (w: Wall, u: number): Vec2 => ({ x: w.a.x + w.dx * u, z: w.a.z + w.dz * u })
/** Metros del punto al cordón de la calle, medidos hacia afuera de la manzana. */
const toKerb = (city: City, b: Block, e: Edge, s: number, p: Vec2): number => {
  const n = city.nodes[e.a]
  return ((b.cx + p.x - n.x) * -e.dz + (b.cz + p.z - n.z) * e.dx - e.shift) * s - e.road / 2
}

/** Calles que corren a lo largo de la pared, cada una con el pedazo que le toca. */
function hits(city: City, b: Block, w: Wall, edges: readonly Edge[]): Hit[] {
  const out: Hit[] = []
  for (const e of edges) {
    const c = w.dx * e.dx + w.dz * e.dz
    if (Math.abs(c) < PARALLEL) continue
    const n = city.nodes[e.a]
    const t = (n.x - b.cx - w.a.x) * w.dx + (n.z - b.cz - w.a.z) * w.dz
    const [u0, u1] = [Math.max(0, Math.min(t, t + c * e.length)), Math.min(w.len, Math.max(t, t + c * e.length))]
    if (u1 - u0 < Math.min(SHORT, w.len * 0.5)) continue
    // La manzana queda a la derecha de la calle cuando la pared corre igual que a→b.
    const s = c > 0 ? 1 : -1
    const [w0, w1] = [toKerb(city, b, e, s, on(w, u0)), toKerb(city, b, e, s, on(w, u1))]
    if ((w0 + w1) / 2 <= WALK_MAX && Math.min(w0, w1) >= WALK_MIN) out.push({ e, s, u0, u1, w0, w1 })
  }
  return out.sort((p, q) => p.w0 + p.w1 - q.w0 - q.w1)
}

/** Sin superponerse: gana la calle más cercana, y los huecos cortos los toma la vecina. */
function share(list: Hit[], len: number): Hit[] {
  const out: Hit[] = []
  for (const h of list) {
    let [u0, u1] = [h.u0, h.u1]
    for (const o of out) { if (o.u0 <= u0 && o.u1 > u0) u0 = o.u1; if (o.u1 >= u1 && o.u0 < u1) u1 = o.u0 }
    if (u1 - u0 >= SHORT || (!out.length && u1 > u0)) out.push({ ...h, u0, u1 })
  }
  out.sort((p, q) => p.u0 - q.u0)
  return out.map((h, i) => ({
    ...h,
    u0: i === 0 ? (h.u0 < 30 ? 0 : h.u0) : h.u0 - out[i - 1].u1 < 40 ? (h.u0 + out[i - 1].u1) / 2 : h.u0,
    u1: i === out.length - 1 ? (len - h.u1 < 30 ? len : h.u1) : out[i + 1].u0 - h.u1 < 40 ? (h.u1 + out[i + 1].u0) / 2 : h.u1,
  }))
}

function runsOf(city: City, b: Block, w: Wall, edges: readonly Edge[]): Run[] {
  const plain = (u0: number, u1: number): Run => { const [from, to] = [on(w, u0), on(w, u1)]; return { ax: from.x, az: from.z, dx: w.dx, dz: w.dz, walk: 0, least: 0, from, to, edge: null } }
  const out: Run[] = []
  let u = 0
  for (const h of share(hits(city, b, w, edges), w.len)) {
    if (h.u0 - u > 0.5) out.push(plain(u, h.u0))
    const [from, to] = [on(w, h.u0), on(w, h.u1)]
    const room = [toKerb(city, b, h.e, h.s, from), toKerb(city, b, h.e, h.s, to)]
    out.push({ ax: 0, az: 0, dx: h.e.dx * h.s, dz: h.e.dz * h.s, walk: Math.max(...room), least: Math.min(...room), from, to, edge: h.e })
    u = h.u1
  }
  if (w.len - u > 0.5) out.push(plain(u, w.len))
  return out
}

/** Los tramos seguidos que dan a la misma calle son uno solo: el cordón es una recta. */
function fuse(runs: Run[]): Run[] {
  const same = (p: Run, q: Run) => p.edge !== null && p.edge === q.edge && p.dx * q.dx + p.dz * q.dz > 0
  const out: Run[] = []
  for (const r of runs) {
    const last = out[out.length - 1]
    if (last && same(last, r)) out[out.length - 1] = { ...last, to: r.to, walk: Math.max(last.walk, r.walk), least: Math.min(last.least, r.least) }
    else out.push(r)
  }
  if (out.length > 3 && same(out[out.length - 1], out[0])) { const last = out.pop()!; out[0] = { ...out[0], from: last.from, walk: Math.max(last.walk, out[0].walk), least: Math.min(last.least, out[0].least) } }
  return out
}

/** Recorre la manzana y apoya cada tramo en el cordón de su calle. */
export function facing(city: City, b: Block, ring: readonly Vec2[]): Run[] {
  const edges = city.edgesNear(b.cx, b.cz, b.radius + 30)
  const runs = ring.flatMap((a, i) => {
    const c = ring[(i + 1) % ring.length]
    const len = Math.hypot(c.x - a.x, c.z - a.z) || 1e-3
    return runsOf(city, b, { a, dx: (c.x - a.x) / len, dz: (c.z - a.z) / len, len }, edges)
  })
  return fuse(runs).map((r) => {
    if (!r.edge) return r
    const k = toKerb(city, b, r.edge, r.dx * r.edge.dx + r.dz * r.edge.dz > 0 ? 1 : -1, r.from) - r.walk
    return { ...r, ax: r.from.x + r.dz * k, az: r.from.z - r.dx * k }
  })
}
