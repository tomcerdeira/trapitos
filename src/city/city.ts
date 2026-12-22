import type { Vec2 } from '../core/types'
import { insideKerb, narrowest } from './streets/kerb'

// La ciudad real en metros. x = este, z = sur. Sin three.

export type BlockKind = 0 | 1 | 2 // 0 edificada, 1 plaza, 2 predio grande
export interface Block {
  id: number
  kind: BlockKind
  cx: number
  cz: number
  /** Radio que contiene la manzana desde su centro. */
  radius: number
  /** Línea de frente: x, z relativos al centro. El exterior de cada lado i→i+1 es (dz, -dx). */
  pts: Float32Array
  /** Vereda de los lados sin calle. */
  apron: number
  /** Metros de vereda que hay en toda la vuelta: hasta ahí se camina seguro. */
  readonly walk: number
}
export interface RoadNode { id: number; x: number; z: number; edges: number[] }
export interface Edge {
  id: number
  a: number
  b: number
  /** Metros de pared a pared. */
  width: number
  /** Metros de cordón a cordón. */
  road: number
  street: number
  length: number
  /** Dirección unitaria de a hacia b. */
  dx: number
  dz: number
  /** Calle de una mano: se circula de a hacia b. */
  oneWay: boolean
  /** Metros que el eje de la calzada se corre a la derecha de la línea a→b, para quedar entre las dos paredes. */
  shift: number
}

const ORIGIN = [-58.434, -34.615]
const M = 111_320
const KX = Math.cos((34.61 * Math.PI) / 180) * M
export const toMeters = (lon: number, lat: number): Vec2 => ({ x: (lon - ORIGIN[0]) * KX, z: -(lat - ORIGIN[1]) * M })

const CELL = 120
const KERB_REACH = 17
const WALL_REACH = 40
const WALK_LEAST = 1.5
const ROAD_LEAST = 3
const cellKey = (i: number, j: number) => i * 4096 + j + 8_388_608

/** Vereda porteña: angosta en calles, ancha en avenidas. */
export const walkFor = (width: number): number => Math.min(6, Math.max(1.8, width * 0.2))

export class City {
  readonly blocks: Block[] = []
  readonly nodes: RoadNode[] = []
  readonly edges: Edge[] = []
  private blockGrid = new Map<number, number[]>()
  private edgeGrid = new Map<number, number[]>()

  constructor(a: Int16Array) {
    let i = 3
    for (let id = 0; id < a[0]; id++) {
      const n = a[i]
      const pts = Float32Array.from({ length: n * 2 }, (_, k) => a[i + 4 + k] / 10)
      let radius = 0
      for (let k = 0; k < n; k++) radius = Math.max(radius, Math.hypot(pts[k * 2], pts[k * 2 + 1]))
      const city = this
      this.blocks.push({ id, kind: a[i + 1] as BlockKind, cx: a[i + 2], cz: a[i + 3], radius, pts, apron: 3.2, get walk() { return narrowest(city, this) } })
      i += 4 + n * 2
    }
    for (let id = 0; id < a[1]; id++, i += 4) this.nodes.push({ id, x: a[i] + a[i + 1] / 100, z: a[i + 2] + a[i + 3] / 100, edges: [] })
    for (let id = 0; id < a[2]; id++, i += 4) {
      const [p, q] = [this.nodes[a[i]], this.nodes[a[i + 1]]]
      const length = Math.hypot(q.x - p.x, q.z - p.z)
      const width = a[i + 2] / 10
      this.edges.push({ id, a: p.id, b: q.id, width, road: width - walkFor(width) * 2, street: a[i + 3], length, dx: (q.x - p.x) / length, dz: (q.z - p.z) / length, oneWay: width < 24, shift: 0 })
      p.edges.push(id)
      q.edges.push(id)
    }
    for (const b of this.blocks) this.cover(b.cx - b.radius, b.cz - b.radius, b.cx + b.radius, b.cz + b.radius, this.blockGrid, b.id)
    for (const e of this.edges) {
      const [p, q] = [this.nodes[e.a], this.nodes[e.b]]
      this.cover(Math.min(p.x, q.x) - e.width, Math.min(p.z, q.z) - e.width, Math.max(p.x, q.x) + e.width, Math.max(p.z, q.z) + e.width, this.edgeGrid, e.id)
    }
    for (const e of this.edges) this.fit(e)
    for (const b of this.blocks) {
      const widths = this.edgesNear(b.cx, b.cz, b.radius + 12).map((e) => e.width).sort((x, y) => x - y)
      if (widths.length) b.apron = Math.min(4, walkFor(widths[widths.length >> 1]))
    }
  }

  /** Metros libres del eje a la pared más cercana de cada lado: izquierda, derecha. */
  private walls(e: Edge): [number, number] {
    const p = this.nodes[e.a]
    const [mx, mz] = [p.x + (e.dx * e.length) / 2, p.z + (e.dz * e.length) / 2]
    const from = Math.min(15, e.length * 0.3)
    const out: [number, number] = [WALL_REACH, WALL_REACH]
    for (const id of this.gather(mx, mz, e.length / 2, this.blockGrid)) {
      const b = this.blocks[id]
      if (Math.hypot(b.cx - mx, b.cz - mz) > b.radius + e.length / 2 + WALL_REACH) continue
      const n = b.pts.length / 2
      const local = (i: number) => { const [x, z] = [b.cx + b.pts[i * 2] - p.x, b.cz + b.pts[i * 2 + 1] - p.z]; return { t: x * e.dx + z * e.dz, side: -x * e.dz + z * e.dx } }
      let q = local(n - 1)
      for (let i = 0; i < n; i++) {
        const r = local(i)
        const [lo, hi] = [Math.max(from, Math.min(q.t, r.t)), Math.min(e.length - from, Math.max(q.t, r.t))]
        if (hi > lo) for (const t of [lo, hi]) {
          const side = q.side + ((r.side - q.side) * (t - q.t)) / (r.t - q.t)
          const k = side > 0 ? 1 : 0
          out[k] = Math.min(out[k], Math.abs(side))
        }
        q = r
      }
    }
    return out
  }
  /** La calzada tiene que entrar entre las paredes con vereda de los dos lados: primero se corre, y si no alcanza se angosta. */
  private fit(e: Edge) {
    const [left, right] = this.walls(e)
    const need = e.road / 2 + WALK_LEAST
    if (Math.min(left, right) >= need) return
    e.shift = left < right ? Math.min(need - left, (right - left) / 2) : -Math.min(need - right, (left - right) / 2)
    e.road = Math.max(ROAD_LEAST, Math.min(e.road, 2 * (Math.min(left + e.shift, right - e.shift) - WALK_LEAST)))
  }

  private cover(x0: number, z0: number, x1: number, z1: number, grid: Map<number, number[]>, id: number) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = cellKey(i, j)
      const l = grid.get(k)
      if (l) l.push(id)
      else grid.set(k, [id])
    }
  }
  private gather(x: number, z: number, r: number, grid: Map<number, number[]>) {
    const ids = new Set<number>()
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const id of grid.get(cellKey(i, j)) ?? []) ids.add(id)
    return ids
  }

  /** Manzanas que tocan el círculo, de la más cercana a la más lejana. */
  blocksNear(x: number, z: number, r: number): Block[] {
    const d = (b: Block) => Math.hypot(b.cx - x, b.cz - z) - b.radius
    return [...this.gather(x, z, r, this.blockGrid)].map((id) => this.blocks[id]).filter((b) => d(b) < r).sort((p, q) => d(p) - d(q))
  }
  edgesNear(x: number, z: number, r: number): Edge[] {
    return [...this.gather(x, z, r, this.edgeGrid)].map((id) => this.edges[id]).filter((e) => this.onEdge(e, x, z).dist < r)
  }
  /** Proyección sobre el eje: `t` en metros desde a, `side` positivo a la derecha de a→b. */
  onEdge(e: Edge, x: number, z: number): { t: number; side: number; dist: number } {
    const p = this.nodes[e.a]
    const [px, pz] = [x - p.x + e.dz * e.shift, z - p.z - e.dx * e.shift]
    const t = Math.min(e.length, Math.max(0, px * e.dx + pz * e.dz))
    const [ox, oz] = [px - e.dx * t, pz - e.dz * t]
    return { t, side: -ox * e.dz + oz * e.dx, dist: Math.hypot(ox, oz) }
  }
  /** Punto a `t` metros de a y `side` metros a la derecha del sentido a→b. */
  pointOn(e: Edge, t: number, side = 0): Vec2 {
    const p = this.nodes[e.a]
    const off = side + e.shift
    return { x: p.x + e.dx * t - e.dz * off, z: p.z + e.dz * t + e.dx * off }
  }
  nearestEdge(x: number, z: number, r = 120): Edge | null {
    let best: Edge | null = null
    let d = r
    for (const e of this.edgesNear(x, z, r)) { const q = this.onEdge(e, x, z).dist; if (q < d) { d = q; best = e } }
    return best
  }
  /** Distancia con signo a la línea de frente (negativa adentro) y normal hacia afuera del lado más cercano. */
  toBlock(b: Block, x: number, z: number): { dist: number; nx: number; nz: number } {
    const [px, pz] = [x - b.cx, z - b.cz]
    const p = b.pts
    const n = p.length / 2
    let [best, nx, nz, inside] = [Infinity, 0, 1, false]
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, az, bx, bz] = [p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1]]
      const [ex, ez] = [bx - ax, bz - az]
      const u = Math.min(1, Math.max(0, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)))
      const [dx, dz] = [px - ax - ex * u, pz - az - ez * u]
      const d = Math.hypot(dx, dz)
      if (d < best) { best = d; const l = d || 1; nx = dx / l; nz = dz / l; if (d < 1e-4) { const m = Math.hypot(ex, ez) || 1; nx = ez / m; nz = -ex / m } }
      if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside
    }
    return inside ? { dist: -best, nx: -nx, nz: -nz } : { dist: best, nx, nz }
  }
  /** Saca un círculo de adentro de los edificios. Muta y devuelve `p`; `hit` dice si tocó pared. */
  collide(p: Vec2, r: number): { hit: boolean; nx: number; nz: number } {
    let res = { hit: false, nx: 0, nz: 0 }
    for (const b of this.blocksNear(p.x, p.z, r + 1)) {
      if (b.kind === 1) continue
      const q = this.toBlock(b, p.x, p.z)
      if (q.dist >= r) continue
      p.x += q.nx * (r - q.dist)
      p.z += q.nz * (r - q.dist)
      res = { hit: true, nx: q.nx, nz: q.nz }
    }
    return res
  }
  /** Altura del piso: calzada 0, vereda y plaza 0.15. */
  groundAt(x: number, z: number): number {
    for (const b of this.blocksNear(x, z, KERB_REACH)) if (insideKerb(this, b, x, z)) return 0.15
    return 0
  }
}

export async function loadCity(base = import.meta.env.BASE_URL): Promise<City> {
  const r = await fetch(`${base}a/city.bin`)
  if (!r.ok) throw new Error(`No se pudo bajar la ciudad (${r.status})`)
  return new City(new Int16Array(await r.arrayBuffer()))
}
