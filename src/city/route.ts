import type { Vec2 } from '../core/types'
import type { City, Edge } from './city'

/** Route along streets between two points (bounded Dijkstra, avenues preferred). Empty if none. */
export function route(city: City, from: Vec2, to: Vec2, reach = 3000): Vec2[] {
  const [a, b] = [city.nearestEdge(from.x, from.z), city.nearestEdge(to.x, to.z)]
  if (!a || !b) return []
  if (a.id === b.id) return [from, to]
  const cost = new Map<number, number>()
  const back = new Map<number, number>()
  const open = new Set<number>()
  const t = city.onEdge(a, from.x, from.z).t
  for (const [n, d] of [[a.a, t], [a.b, a.length - t]] as const) { cost.set(n, d); open.add(n) }
  while (open.size) {
    // ponytail: barrido lineal de la frontera (decenas de nodos); un heap si algún día cruza toda la ciudad
    let at = -1, best = Infinity
    for (const n of open) if (cost.get(n)! < best) { best = cost.get(n)!; at = n }
    if (at === b.a || at === b.b) return [from, ...trace(city, back, at), to]
    if (best > reach) return []
    open.delete(at)
    for (const id of city.nodes[at].edges) {
      const e: Edge = city.edges[id]
      const next = e.a === at ? e.b : e.a
      const c = best + e.length * (e.road > 11 ? 0.8 : 1)
      if (c >= (cost.get(next) ?? Infinity)) continue
      cost.set(next, c)
      back.set(next, at)
      open.add(next)
    }
  }
  return []
}
function trace(city: City, back: Map<number, number>, end: number): Vec2[] {
  const list: Vec2[] = []
  for (let n: number | undefined = end; n !== undefined; n = back.get(n)) list.push({ x: city.nodes[n].x, z: city.nodes[n].z })
  return list.reverse()
}
export const pathLength = (p: readonly Vec2[]): number => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0)
