import type { Glow } from '../../core/types'
import { hasLights, lightOffset } from '../../cars/lanes'
import { type Rng, seeded } from '../../rules'
import type { Block, City, Edge } from '../city'
import type { FurniturePool, TreePool } from './catalog'
import { TREE_TO_KERB } from './catalog'
import { mixAt } from './details'
import { LAMP_HEAD } from './furniture'
import type { Furniture } from './furniture'
import { lightTint } from './furnitureMaterial'
import { lanesOf } from './lanes'
import { hash } from './noise'
import { type Side, outlineOf } from './outline'
import { type PlazaFrame, fromPlaza, pathDistance, plazaFrame, plazaRound, toPlaza } from './plaza'
import { polesOf } from './poles'
import type { Item } from './pool'
import { type Species, barrioAt, isAvenue, isOldTown, nights, speciesFor } from './zone'

export interface Lamp { x: number; z: number; warm: boolean; radius: number; power: number }
export interface Planting { trees: Item[]; tufts: Item[]; things: Item[]; lamps: Lamp[] }
const WALK_Y = 0.15
const CORNER_CLEAR = 7
const LAMP_STEP = 27
const TREE_STEP = 8.6

export function lampGlow({ x, z, radius, power, warm }: Lamp): Glow {
  const zone = barrioAt(x, z)
  const color = zone ? nights[zone][warm ? 'warm' : 'cool'] : warm ? '#ffab5c' : '#fff1e0'
  return { x, z, radius, color, power }
}

export function edgeOfSide(city: City, b: Block, s: Side): Edge | null {
  const reach = Math.min(s.gap, 60) / 2
  const [x, z] = [b.cx + s.ax + s.dx * s.len * 0.5 + s.nx * reach, b.cz + s.az + s.dz * s.len * 0.5 + s.nz * reach]
  let best: Edge | null = null
  let d = 16
  for (const e of city.edgesNear(x, z, 16)) {
    if (Math.abs(e.dx * s.dx + e.dz * s.dz) < 0.9) continue
    const q = city.onEdge(e, x, z).dist
    if (q < d) { d = q; best = e }
  }
  return best
}

class Planter {
  readonly out: Planting = { trees: [], tufts: [], things: [], lamps: [] }
  constructor(private b: Block, private kinds: FurniturePool['kind'], private forest: TreePool, readonly rng: Rng) {}
  thing(name: Furniture, x: number, z: number, turn: number, y = WALK_Y, size = 1) {
    this.out.things.push({ kind: this.kinds[name], x: this.b.cx + x, y, z: this.b.cz + z, turn, sx: size, sy: size, tint: 0.9 + this.rng() * 0.2 })
  }
  tree(species: Species, park: boolean, x: number, z: number, turn: number, size: number) {
    this.out.trees.push({ kind: this.forest.tree(species, park, this.rng()), x: this.b.cx + x, y: WALK_Y, z: this.b.cz + z, turn, sx: size, sy: size * (0.92 + this.rng() * 0.18), tint: 0.86 + this.rng() * 0.26 })
  }
  tuft(x: number, z: number, size: number) {
    this.out.tufts.push({ kind: this.forest.tuft, x: this.b.cx + x, y: WALK_Y - 0.01, z: this.b.cz + z, turn: this.rng() * 6.28, sx: size, sy: size * (0.7 + this.rng() * 0.6), tint: 0.8 + this.rng() * 0.4 })
  }
  hedge(x: number, z: number, turn: number) {
    this.out.trees.push({ kind: this.forest.hedge, x: this.b.cx + x, y: WALK_Y, z: this.b.cz + z, turn, sx: 1, sy: 0.9 + this.rng() * 0.2, tint: 0.62 + this.rng() * 0.14 })
  }
  lamp(name: 'led' | 'sodio' | 'farola', x: number, z: number, turn: number, size = 1) {
    this.thing(name, x, z, turn, WALK_Y, size)
    const old = name === 'farola'
    const arm = old ? 0 : LAMP_HEAD.z * size
    this.out.lamps.push({ x: this.b.cx + x + Math.sin(turn) * arm, z: this.b.cz + z + Math.cos(turn) * arm, warm: name !== 'led', radius: old ? 11 : 19 * size, power: old ? 0.7 : name === 'led' ? 0.72 : 0.9 })
  }
}

interface SideInfo { edge: Edge | null; avenue: boolean; zone: ReturnType<typeof barrioAt> }
const at = (s: Side, t: number, d: number) => ({ x: s.ax + s.dx * t + s.nx * d, z: s.az + s.dz * t + s.nz * d })

function plantSide(p: Planter, city: City, b: Block, s: Side, info: SideInfo) {
  const turn = Math.atan2(s.nx, s.nz)
  const kerb = (t: number, back: number) => at(s, t, s.walk - back)
  const { rng } = p
  const from = s.cornerA ? CORNER_CLEAR : 1
  const to = s.len - (s.cornerB ? CORNER_CLEAR : 1)
  if (s.gap < 7.5 || s.walk < 1.4 || to - from < 6) return
  const old = isOldTown(info.zone)
  const taken: { t: number; r: number }[] = []
  const free = (t: number, r: number) => t > from && t < to && taken.every((q) => Math.abs(q.t - t) > q.r + r)
  const put = (name: Furniture, t: number, r: number, back: number, spin = 0) => {
    if (!free(t, r)) return false
    const q = kerb(t, back)
    p.thing(name, q.x, q.z, turn + spin)
    taken.push({ t, r })
    return true
  }
  for (const q of info.edge ? polesOf(city, info.edge) : []) {
    const [x, z] = [q.x - b.cx - s.ax, q.z - b.cz - s.az]
    if (Math.abs(x * s.nx + z * s.nz - s.walk) < 1.2) taken.push({ t: x * s.dx + z * s.dz, r: 0.8 })
  }
  const street = info.edge?.street ?? b.id
  const lampKind = old && !info.avenue ? 'farola' : hash(street + 3) < 0.45 ? 'sodio' : 'led'
  const step = lampKind === 'farola' ? 17 : LAMP_STEP
  for (let t = from + 4 + (b.id % 2) * step * 0.4; t < to; t += step) {
    if (!free(t, 0.9)) continue
    const q = kerb(t, 0.42)
    p.lamp(lampKind, q.x, q.z, turn, info.avenue && lampKind !== 'farola' ? 1.18 : 1)
    taken.push({ t, r: 1.2 })
  }
  if (info.avenue && s.walk > 2.6) {
    if (rng() < 0.55) put('refugio', from + 6 + rng() * 8, 3, 1.05)
    if (rng() < 0.6) put('kiosco', to - 3 - rng() * 14, 1.9, 1.05)
  } else if (rng() < 0.3) put('parada', from + 1.2, 0.8, 0.45)
  if (rng() < 0.3) put('buzon', to - 1, 0.6, 0.55)
  if (rng() < 0.45) put('caja', from + (to - from) * rng(), 0.9, 0.55)
  if (rng() < 0.6) put('tacho', from + 0.6, 0.5, 0.75)
  if (rng() < 0.35) put('bicis', from + (to - from) * rng(), 1.5, 0.75, info.avenue ? 0 : Math.PI / 2)
  for (let t = from + 1.5 + rng() * 2; t < to; t += TREE_STEP * (0.88 + rng() * 0.3)) {
    if (rng() < 0.14 || !free(t, 1.1)) continue
    const q = kerb(t, TREE_TO_KERB)
    p.tree(speciesFor(info.zone, info.avenue, street, rng()), false, q.x, q.z, turn, (info.avenue ? 0.92 : 0.74) + rng() * 0.22)
    p.thing('cazuela', q.x, q.z, turn)
    if (rng() < 0.6) p.tuft(q.x, q.z, 0.4)
    taken.push({ t, r: 1.1 })
  }
  if (rng() < 0.5) put('tacho', from + (to - from) * rng(), 0.5, 0.75)
  const { fill, street: built, park } = mixAt(info.zone)
  const kinds = b.kind === 1 ? park : built
  for (let t = from + 1.5; t < to; t += 2.2) if (rng() < fill) put(kinds[Math.floor(rng() * kinds.length)], t, 1.15, 0.7)
}

function plantCorner(p: Planter, s: Side, q: Side, here: SideInfo) {
  const diag = { x: s.nx + q.nx, z: s.nz + q.nz }
  const l = Math.hypot(diag.x, diag.z) || 1
  const w = Math.min(s.walk, q.walk)
  p.thing('chapa', q.ax + (diag.x / l) * (w - 0.55), q.az + (diag.z / l) * (w - 0.55), 0)
  const old = isOldTown(here.zone)
  if (old || w > 3.1) for (const k of [-0.5, 0.5]) {
    const a = Math.atan2(diag.z, diag.x) + k
    p.thing('bolardo', q.ax + Math.cos(a) * (w - 0.28), q.az + Math.sin(a) * (w - 0.28), 0)
  }
}

const TILE = 72
interface Tile { b: Block; i: number; j: number }
export function parkTiles(city: City, b: Block, x: number, z: number, r: number): Tile[] {
  const f = plazaFrame(b, outlineOf(city, b))
  const c = toPlaza(f, x - b.cx, z - b.cz)
  const out: Tile[] = []
  const range = (at: number, h: number) => [Math.max(0, Math.floor((at - r + h) / TILE)), Math.min(Math.ceil((h * 2) / TILE) - 1, Math.floor((at + r + h) / TILE))]
  const [[i0, i1], [j0, j1]] = [range(c.x, f.hx), range(c.z, f.hz)]
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push({ b, i, j })
  return out
}

export function plantTile(city: City, { b, i, j }: Tile, furniture: FurniturePool, forest: TreePool, tufts: boolean): Planting {
  const p = new Planter(b, furniture.kind, forest, seeded(b.id * 6151 + i * 997 + j * 13 + (tufts ? 5 : 0)))
  const f = plazaFrame(b, outlineOf(city, b))
  const { rng } = p
  const zone = barrioAt(b.cx, b.cz)
  const grid = tufts ? 1.7 : f.strip ? 7.5 : f.hx * f.hz > 15000 ? 13 : 9
  const inside = (x: number, z: number, m: number) => city.toBlock(b, b.cx + x, b.cz + z).dist < -m
  const [u0, v0] = [i * TILE - f.hx, j * TILE - f.hz]
  const [u1, v1] = [Math.min(u0 + TILE, f.hx), Math.min(v0 + TILE, f.hz)]
  for (let u = u0 + grid / 2; u < u1; u += grid) for (let v = v0 + grid / 2; v < v1; v += grid) {
    const [pu, pv] = [u + (rng() - 0.5) * grid * 0.75, v + (rng() - 0.5) * grid * 0.75]
    const d = pathDistance(f, pu, pv)
    const q = fromPlaza(f, pu, pv)
    if (!inside(q.x, q.z, tufts ? 1.1 : 1.3)) continue
    if (tufts) { if (d > 1.15 && rng() < 0.85) p.tuft(q.x, q.z, 0.8 + rng() * 0.45); continue }
    if (d > 1.5 && rng() < 0.62) p.tree(speciesFor(zone, true, Math.floor(rng() * 90), rng()), true, q.x, q.z, rng() * 6.28, 0.85 + rng() * 0.45)
    if (d > -0.9 && d < 3.4 && rng() < 0.4) benchBy(p, f, pu, pv, inside)
  }
  if (!tufts && u0 <= 0 && u1 > 0 && v0 <= 0 && v1 > 0) plantRound(p, f)
  return p.out
}
function plantRound(p: Planter, f: PlazaFrame) {
  const r = plazaRound(f)
  if (!r) return
  const c = fromPlaza(f, 0, 0)
  if (r > 8) p.thing('fuente', c.x, c.z, Math.atan2(f.ax.x, f.ax.z), WALK_Y, Math.min(1, r / 12))
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2
    const q = fromPlaza(f, Math.cos(a) * (r - 0.4), Math.sin(a) * (r - 0.4))
    if (i % 2) p.lamp('farola', q.x, q.z, 0)
    else p.thing('banco', q.x, q.z, Math.atan2(c.x - q.x, c.z - q.z))
  }
}
function benchBy(p: Planter, f: PlazaFrame, u: number, v: number, inside: (x: number, z: number, m: number) => boolean) {
  const e = 0.5
  const d = pathDistance(f, u, v)
  const g = { u: (pathDistance(f, u + e, v) - d) / e, v: (pathDistance(f, u, v + e) - d) / e }
  const l = Math.hypot(g.u, g.v)
  if (l < 0.3 || l > 1.6) return
  const [nu, nv] = [g.u / l, g.v / l]
  const [bu, bv] = [u + nu * (0.55 - d), v + nv * (0.55 - d)]
  if (Math.abs(pathDistance(f, bu, bv) - 0.55) > 0.35) return
  const q = fromPlaza(f, bu, bv)
  const face = fromPlaza(f, bu - nu, bv - nv)
  if (!inside(q.x, q.z, 1)) return
  p.thing('banco', q.x, q.z, Math.atan2(face.x - q.x, face.z - q.z))
  const m = fromPlaza(f, bu - nv * 1.9, bv + nu * 1.9)
  if (p.rng() < 0.6 && inside(m.x, m.z, 1)) p.lamp('farola', m.x, m.z, 0)
}

export function sidesNear(city: City, b: Block, x: number, z: number, r: number): number[] {
  const { sides } = outlineOf(city, b)
  return sides.map((_, i) => i).filter((i) => {
    const s = sides[i]
    const [px, pz] = [x - b.cx - s.ax, z - b.cz - s.az]
    const t = Math.min(s.len, Math.max(0, px * s.dx + pz * s.dz))
    return Math.hypot(px - s.dx * t, pz - s.dz * t) < r
  })
}
const infoOf = (city: City, b: Block, s: Side): SideInfo => {
  const edge = s.len > 12 ? edgeOfSide(city, b, s) : null
  return { edge, avenue: edge ? isAvenue(edge) : s.gap > 24, zone: barrioAt(b.cx + s.ax, b.cz + s.az) }
}
function plantHedge(p: Planter, city: City, b: Block, s: Side) {
  const f = plazaFrame(b, outlineOf(city, b))
  if (f.strip || Math.max(f.hx, f.hz) > 110) return
  for (let t = 2.5; t < s.len - 2; t += 1.9) {
    const q = at(s, t, -0.7)
    const c = toPlaza(f, q.x, q.z)
    if (pathDistance(f, c.x, c.z) > 1.7) p.hedge(q.x, q.z, Math.atan2(s.nx, s.nz))
  }
}
const HOME_KIOSKS = [
  { x: 6402, z: 2717.9, wide: 1 }, { x: 5589, z: 498.1, wide: 0.75 }, { x: 2142.8, z: -4968.1, wide: 1 }, { x: 3557, z: -3660.8, wide: 1 }, { x: 6407.3, z: -742.8, wide: 0.65 },
] as const
function plantHomeKiosk(p: Planter, b: Block, s: Side, { kiosco }: FurniturePool['kind']) {
  for (const { x, z, wide } of HOME_KIOSKS) {
    const [px, pz] = [x - b.cx - s.ax, z - b.cz - s.az]
    const [along, away] = [px * s.dx + pz * s.dz, px * s.nx + pz * s.nz]
    if (along > 0 && along < s.len && away > 0 && away < s.walk) p.out.things.push({ kind: kiosco, x, y: WALK_Y, z, turn: Math.atan2(s.nx, s.nz), sx: wide, sy: 1, tint: 1 })
  }
}

/** Two blocks can share a border with no street between them: nothing grows there. */
export function touches(city: City, b: Block, s: Side): boolean {
  const m = at(s, s.len / 2, 1)
  const [x, z] = [b.cx + m.x, b.cz + m.z]
  return city.blocksNear(x, z, 5).some((o) => o !== b && city.toBlock(o, x, z).dist < 0)
}
export function plantBlockSide(city: City, b: Block, i: number, furniture: FurniturePool, forest: TreePool): Planting {
  const p = new Planter(b, furniture.kind, forest, seeded(b.id * 6151 + i * 53 + 29))
  const { sides } = outlineOf(city, b)
  const [s, q] = [sides[i], sides[(i + 1) % sides.length]]
  if (touches(city, b, s)) return p.out
  const info = infoOf(city, b, s)
  plantSide(p, city, b, s, info)
  plantHomeKiosk(p, b, s, furniture.kind)
  if (b.kind === 1) plantHedge(p, city, b, s)
  if (s.cornerB && s.len > 9 && q.len > 9) plantCorner(p, s, q, info)
  return p.out
}

const LIGHT_BACK = 5.1
function lightsOf(city: City, e: Edge, { kind }: FurniturePool): Item[] {
  if (e.road < 5) return []
  const l = lanesOf(city, e)
  const ends = [{ node: e.b, dir: 1, t: Math.max(l.t1 - LIGHT_BACK, e.length / 2) }, ...(e.oneWay ? [] : [{ node: e.a, dir: -1, t: Math.min(l.t0 + LIGHT_BACK, e.length / 2) }])]
  return ends.filter(({ node }) => hasLights(city, node)).flatMap(({ node, dir, t }): Item[] => {
    const back = [0.45, 0.8, 1.2, 1.8].find((d) => { const q = city.pointOn(e, t, dir * (e.road / 2 + d)); return city.groundAt(q.x, q.z) > 0 })
    if (!back) return []
    const q = city.pointOn(e, t, dir * (e.road / 2 + back))
    return [{ kind: e.road < 7 ? kind.semaforoB : kind.semaforoA, x: q.x, y: WALK_Y, z: q.z, turn: Math.atan2(e.dz * dir, -e.dx * dir), sx: 1, sy: 1, tint: lightTint(lightOffset(city, node, e)) }]
  })
}
export function plantPoles(city: City, e: Edge, furniture: FurniturePool): Item[] {
  return [...lightsOf(city, e, furniture), ...polesOf(city, e).map((q): Item => ({ kind: furniture.kind.poste, x: q.x, y: WALK_Y, z: q.z, turn: Math.atan2(e.dx, e.dz), sx: 1, sy: 1, tint: 0.85 + hash(q.t) * 0.3 }))]
}
