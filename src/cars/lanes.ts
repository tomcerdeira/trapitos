import type { City, Edge } from '../city/city'
import type { Vec2 } from '../core/types'
import { wrap } from './obb'

// Carriles y curvas sobre la red de calles. Sin three.

export interface Pt { x: number; z: number; heading: number }
/** Tramo que se recorre: recta de carril, curva de esquina o maniobra. */
export interface Track { len: number; at(s: number): Pt }
/** Un sentido de una calle. */
export interface Way {
  id: number
  edge: Edge
  /** 1 = de a hacia b. */
  dir: 1 | -1
  from: number
  to: number
  heading: number
  /** Metros desde los nodos hasta la línea de detención. */
  cutIn: number
  cutOut: number
  /** Metros a la derecha del eje, del carril derecho al izquierdo. */
  lanes: number[]
  laneWidth: number
  vmax: number
}
export interface Lane extends Track { way: Way; index: number }
export interface Turn extends Track { key: string; node: number; from: Lane; to: Lane; pts: Pt[]; vmax: number; angle: number }

const PARK = 2.35
export const AVENUE = 24
const lerpAngle = (a: number, b: number, k: number) => a + wrap(b - a) * k

export function polyline(pts: Pt[]): Track & { pts: Pt[] } {
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
  return {
    pts, len: acc[acc.length - 1],
    at(s) {
      let i = 1
      while (i < acc.length - 1 && acc[i] < s) i++
      const [a, b] = [pts[i - 1], pts[i]]
      const k = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1)
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: lerpAngle(a.heading, b.heading, k) }
    },
  }
}
export function straight(p: Pt, len: number): Track {
  const [fx, fz] = [Math.sin(p.heading), Math.cos(p.heading)]
  return { len, at: (s) => ({ x: p.x + fx * s, z: p.z + fz * s, heading: p.heading }) }
}
/** Curva suave entre dos posiciones con rumbo. `pull` alarga las manijas. */
export function bend(a: Pt, b: Pt, pull = 0.42, n = 14): Track & { pts: Pt[] } {
  const h = Math.hypot(b.x - a.x, b.z - a.z) * pull
  const [p1, p2] = [{ x: a.x + Math.sin(a.heading) * h, z: a.z + Math.cos(a.heading) * h }, { x: b.x - Math.sin(b.heading) * h, z: b.z - Math.cos(b.heading) * h }]
  const pts: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const [t, u] = [i / n, 1 - i / n]
    const f = (k: 'x' | 'z') => u ** 3 * a[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * b[k]
    const d = (k: 'x' | 'z') => u * u * (p1[k] - a[k]) + 2 * u * t * (p2[k] - p1[k]) + t * t * (b[k] - p2[k])
    pts.push({ x: f('x'), z: f('z'), heading: Math.atan2(d('x'), d('z')) })
  }
  return polyline(pts)
}

export type Light = 'verde' | 'amarillo' | 'rojo'
/** Segundos: verde, amarillo y todo en rojo. Los semáforos dibujados usan los mismos. */
export const [GREEN, YELLOW, CLEAR] = [16, 3, 2]
export const HALF = GREEN + YELLOW + CLEAR
const lit = new WeakMap<City, Map<number, boolean>>()

/** Hay semáforo donde una avenida cruza otra calle. */
export function hasLights(city: City, node: number): boolean {
  if (!lit.has(city)) lit.set(city, new Map())
  const known = lit.get(city)!
  if (!known.has(node)) {
    const es = city.nodes[node].edges.map((id) => city.edges[id])
    const wide = es.find((e) => e.width >= AVENUE)
    known.set(node, es.length > 2 && !!wide && es.some((e) => Math.abs(e.dx * wide.dx + e.dz * wide.dz) < 0.75))
  }
  return known.get(node)!
}
/** Color del semáforo para quien llega al nodo por esa calle. `t` = Frame.t. */
export function lightPhase(city: City, node: number, edge: Edge, t: number): Light {
  const c = (((t + lightOffset(city, node, edge)) % (HALF * 2)) + HALF * 2) % (HALF * 2)
  return c < GREEN ? 'verde' : c < GREEN + YELLOW ? 'amarillo' : 'rojo'
}
/** Segundos que va adelantado el ciclo de ese semáforo. */
export function lightOffset(city: City, node: number, edge: Edge): number {
  const es = city.nodes[node].edges.map((id) => city.edges[id])
  const main = es.reduce((a, b) => (b.width > a.width ? b : a))
  const second = Math.abs(edge.dx * main.dx + edge.dz * main.dz) < 0.75
  return (node % 5) * 3 + (second ? HALF : 0)
}

export class Roads {
  private ways = new Map<number, Way>()
  private dead: Uint8Array
  private laneCache = new Map<number, Lane[]>()
  private exitCache = new Map<Way, Way[]>()
  private turnCache = new Map<string, Turn>()
  private clashCache = new Map<string, boolean>()

  constructor(readonly city: City) { this.dead = this.prune() }

  /** Sentidos que no llevan a ningún lado: nadie entra ahí. */
  private prune(): Uint8Array {
    const { edges, nodes } = this.city
    const dead = new Uint8Array(edges.length * 2)
    for (const e of edges) if (e.oneWay || e.road < 5) dead[e.id * 2 + 1] = 1
    for (const e of edges) if (e.road < 5 || e.length < 22) dead[e.id * 2] = dead[e.id * 2 + 1] = 1
    const exits = (id: number) => {
      const e = edges[id >> 1]
      return nodes[id & 1 ? e.a : e.b].edges.filter((o) => o !== e.id).map((o) => o * 2 + (edges[o].a === (id & 1 ? e.a : e.b) ? 0 : 1))
    }
    for (let again = true; again;) {
      again = false
      for (let id = 0; id < dead.length; id++) if (!dead[id] && exits(id).every((o) => dead[o])) { dead[id] = 1; again = true }
    }
    return dead
  }
  /** Se puede andar aunque después no haya por dónde seguir. */
  legal(e: Edge, dir: 1 | -1): boolean { return e.road >= 5 && e.length >= 22 && !(dir < 0 && e.oneWay) }
  alive(e: Edge, dir: 1 | -1): boolean { return !this.dead[e.id * 2 + (dir > 0 ? 0 : 1)] }

  private cut(e: Edge, node: number): number {
    let d = 1.5
    for (const id of this.city.nodes[node].edges) {
      if (id === e.id) continue
      const o = this.city.edges[id]
      const sin = Math.abs(e.dx * o.dz - e.dz * o.dx)
      if (sin > 0.35) d = Math.max(d, o.width / 2 / sin + 0.8)
    }
    return Math.min(d, e.length * 0.36)
  }
  way(e: Edge, dir: 1 | -1): Way {
    const id = e.id * 2 + (dir > 0 ? 0 : 1)
    const known = this.ways.get(id)
    if (known) return known
    const right = e.road / 2 - (e.road >= 6.5 ? PARK : 0.4)
    const left = e.oneWay ? -(e.road / 2 - (e.road >= 8.4 ? PARK : 0.4)) : 0.25
    const n = Math.max(1, Math.min(4, Math.floor((right - left) / 2.75)))
    const laneWidth = Math.min(3.4, (right - left) / n)
    const [from, to] = dir > 0 ? [e.a, e.b] : [e.b, e.a]
    const w: Way = {
      id, edge: e, dir, from, to, heading: Math.atan2(e.dx * dir, e.dz * dir), cutIn: this.cut(e, from), cutOut: this.cut(e, to),
      lanes: Array.from({ length: n }, (_, i) => right - laneWidth * (i + 0.5)), laneWidth, vmax: e.width >= AVENUE ? 12.5 : 9,
    }
    this.ways.set(id, w)
    return w
  }
  lane(w: Way, index: number): Lane {
    if (!this.laneCache.has(w.id)) this.laneCache.set(w.id, w.lanes.map((_, i) => {
      const { edge: e, dir } = w
      const s0 = dir > 0 ? w.cutIn : e.length - w.cutIn
      const p = this.city.pointOn(e, s0, w.lanes[i] * dir)
      const line = straight({ ...p, heading: w.heading }, Math.max(1, e.length - w.cutIn - w.cutOut))
      return { ...line, way: w, index: i }
    }))
    const l = this.laneCache.get(w.id)!
    return l[Math.min(index, l.length - 1)]
  }
  /** Metros sobre el carril para un punto de la calle. */
  along(w: Way, p: Vec2): number {
    const t = this.city.onEdge(w.edge, p.x, p.z).t
    return (w.dir > 0 ? t : w.edge.length - t) - w.cutIn
  }
  exits(w: Way): Way[] {
    const known = this.exitCache.get(w)
    if (known) return known
    const all = this.city.nodes[w.to].edges.filter((id) => id !== w.edge.id).flatMap((id) => {
      const e = this.city.edges[id]
      const dir = e.a === w.to ? 1 : -1
      return this.legal(e, dir) ? [this.way(e, dir)] : []
    })
    const good = all.filter((o) => this.alive(o.edge, o.dir))
    const out = good.length ? good : all
    this.exitCache.set(w, out)
    return out
  }
  /** Negativo: dobla a la izquierda. */
  static angle(a: Way, b: Way): number { return -wrap(b.heading - a.heading) }

  /** Salidas permitidas desde un carril: el derecho dobla a la derecha, el izquierdo a la izquierda. */
  options(l: Lane, ways = this.exits(l.way)): Lane[] {
    const last = l.way.lanes.length - 1
    const all = ways.map((w) => ({ w, a: Roads.angle(l.way, w) }))
    const ok = all.filter(({ a }) => (a > 0.6 ? l.index === 0 : a < -0.6 ? l.index === last : true) && Math.abs(a) < 2.5)
    return (ok.length ? ok : all).map(({ w, a }) => this.lane(w, a > 0.6 ? 0 : a < -0.6 ? w.lanes.length - 1 : Math.min(l.index, w.lanes.length - 1)))
  }
  /** Carriles desde los que se puede entrar a este. */
  entries(to: Lane): Lane[] {
    const all = this.city.nodes[to.way.from].edges.flatMap((id) => {
      const e = this.city.edges[id]
      const dir = e.b === to.way.from ? 1 : -1
      if (e === to.way.edge || !this.legal(e, dir)) return []
      const w = this.way(e, dir)
      return w.lanes.map((_, i) => this.lane(w, i)).filter((l) => l.len > 8 && Math.abs(Roads.angle(w, to.way)) < 2.5)
    })
    const good = all.filter((l) => this.options(l).includes(to))
    return good.length ? good : all
  }
  turn(from: Lane, to: Lane): Turn {
    const key = `${from.way.id}:${from.index}>${to.way.id}:${to.index}`
    const known = this.turnCache.get(key)
    if (known) return known
    const [a, b] = [from.at(from.len), to.at(0)]
    const angle = Math.abs(wrap(b.heading - a.heading))
    const t = bend(a, b, 0.36 + angle * 0.03)
    const turn: Turn = { ...t, key, node: from.way.to, from, to, angle, vmax: angle > 0.45 ? Math.max(3.4, Math.min(6.5, t.len * 0.42)) : 11 }
    this.turnCache.set(key, turn)
    return turn
  }
  /** ¿Dos curvas de la misma esquina se cruzan? */
  clash(a: Turn, b: Turn): boolean {
    if (a.from === b.from) return false
    const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`
    const known = this.clashCache.get(key)
    if (known !== undefined) return known
    const fine = (t: Turn) => Array.from({ length: Math.ceil(t.len) + 1 }, (_, i) => t.at(Math.min(i, t.len)))
    const pb = fine(b)
    const hit = fine(a).some((p) => pb.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.5))
    this.clashCache.set(key, hit)
    return hit
  }
}
