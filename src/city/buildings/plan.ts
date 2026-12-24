import { type Rng, pick, seeded } from '../../rules'
import type { Block } from '../city'
import { type Poly, area, at, inset, inside } from './geom'
import { type Lot, splitBlock } from './lots'
import { partyColor, bricks, roofFor, trimColor, wallColor } from './palette'
import { FACE, FLAG, LAYER, ROOF, SPECS, STYLE, type StyleId } from './styles'
import { type Zone, choose, zoneAt } from './zones'

/** A prism: walls from `base` to `top`, roof at `top` and parapet above. */
export interface Volume {
  poly: Poly
  faces: number[]
  base: number
  top: number
  parapet: number
  shape: 'flat' | 'mansard' | 'gable'
  style: StyleId
  layer: number
  wall: number
  party: number
  trim: number
  roof: number
  roofKind: number
  seed: number
  floors: number
  flags: number
  door: number
  garage: number
  dirt: number
  /** Main front side. */
  main: number
  street: boolean
  /** Baluster parapet instead of a wall. */
  balusters: boolean
}
interface Yard { outline: Poly; angle: number; green: number; corners: Poly[]; rears: { poly: Poly; seed: number }[] }
/** What is visible of a lot from very far away. */
export interface Mass { poly: Poly; row: boolean; base: number; top: number; wall: number; roof: number; roofKind: number; style: StyleId; seed: number }
export interface BlockPlan { id: number; cx: number; cz: number; zone: Zone; volumes: Volume[]; masses: Mass[]; yard: Yard; trees: [number, number, number][] }

export type SourceBlock = Pick<Block, 'id' | 'kind' | 'cx' | 'cz' | 'pts' | 'radius'>
/** Says whether a point (world meters) faces an avenue. */
export type IsAvenue = (x: number, z: number) => boolean

export const heightOf = (style: StyleId, floors: number): number => SPECS[style].ground + SPECS[style].floor * floors
export const baysOf = (style: StyleId, length: number): number => (length < 1.6 ? 0 : Math.max(1, Math.round(length / SPECS[style].bay)))

const LAYERS_FOR: Record<StyleId, number[]> = {
  0: [LAYER.chapa], 1: [LAYER.plaster, LAYER.plaster, LAYER.worn], 2: [LAYER.concrete, LAYER.plaster], 3: [LAYER.plaster, LAYER.plaster, LAYER.panel, LAYER.brick],
  4: [LAYER.plaster, LAYER.plaster, LAYER.brick], 5: [LAYER.plaster], 6: [LAYER.brick], 7: [LAYER.plaster, LAYER.plaster, LAYER.worn, LAYER.brick], 8: [LAYER.plaster, LAYER.brick, LAYER.chapa], 9: [LAYER.plaster, LAYER.brick],
}

function flagsFor(style: StyleId, zone: Zone, floors: number, avenue: boolean, rng: Rng): number {
  const shop = rng() < zone.shops * (avenue ? 1.5 : 1) && style !== STYLE.galpon
  const closed = shop && rng() < 0.3
  const office = style === STYLE.vidrio ? rng() < 0.4 : style === STYLE.racional && floors > 5 && rng() < 0.3
  const balconies = style === STYLE.frances || style === STYLE.balconero || (floors > 0 && rng() < 0.6)
  return (shop ? FLAG.shop : 0) | (closed ? FLAG.closed : 0) | (balconies ? FLAG.balconies : 0) | (office ? FLAG.office : 0)
}

function baseVolume(lot: Lot, style: StyleId, floors: number, zone: Zone, avenue: boolean, rng: Rng): Volume {
  const layer = pick(rng, LAYERS_FOR[style])
  const wall = layer === LAYER.brick ? bricks(rng) : wallColor(style, zone, rng)
  const roof = roofFor(style, zone, floors, rng)
  const main = lot.faces.reduce((best, f, i) => (f === FACE.front && edge(lot.poly, i) > edge(lot.poly, best) ? i : best), lot.faces.indexOf(FACE.front))
  const bays = baysOf(style, edge(lot.poly, main))
  const door = Math.floor(rng() * bays)
  const wantsGarage = (style === STYLE.ph && rng() < 0.55) || style === STYLE.galpon || (style === STYLE.balconero && rng() < 0.5)
  const balusters = (style === STYLE.colonial || style === STYLE.frances) && rng() < 0.42
  return {
    poly: lot.poly, faces: lot.faces, base: 0, top: heightOf(style, floors), balusters, parapet: balusters ? 0.14 : 0.45 + rng() * 0.7, shape: 'flat', style, layer, wall,
    party: partyColor(rng), trim: trimColor(style, wall, rng), roof: roof.color, roofKind: roof.kind, seed: Math.floor(rng() * 255), floors,
    flags: flagsFor(style, zone, floors, avenue, rng), door, garage: wantsGarage && bays > 1 ? (door + 1) % bays : 255,
    dirt: Math.min(255, Math.floor(255 * zone.wear * (0.4 + rng() * 0.9))), main, street: true,
  }
}
export const edge = (p: Poly, i: number): number => {
  const [ax, az, bx, bz] = [...at(p, i), ...at(p, i + 1)]
  return Math.hypot(bx - ax, bz - az)
}

/** Casa chorizo: body at the front and narrow strip to the back, with a side patio. */
function withPatio(v: Volume, rng: Rng): Volume[] {
  const [a, b, c, d] = [at(v.poly, 0), at(v.poly, 1), at(v.poly, 2), at(v.poly, 3)]
  const mix = (p: number[], q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const cut = (6 + rng() * 3) / Math.max(1, Math.hypot(d[0] - a[0], d[1] - a[1]))
  if (cut > 0.7) return [v]
  const [bc, ad] = [mix(b, c, cut), mix(a, d, cut)]
  const left = rng() < 0.5
  const half = 0.5 + rng() * 0.12
  const wing = left ? [...ad, ...mix(ad, bc, half), ...mix(d, c, half), ...d] : [...mix(bc, ad, half), ...bc, ...c, ...mix(c, d, half)]
  const low = Math.max(0, v.floors - (rng() < 0.4 ? 1 : 0))
  const roof = roofFor(v.style, BACK_ZONE, low, rng)
  return [
    { ...v, poly: [...a, ...b, ...bc, ...ad] },
    { ...v, poly: wing, faces: left ? [FACE.party, FACE.back, FACE.back, FACE.party] : [FACE.party, FACE.party, FACE.back, FACE.back], top: heightOf(v.style, low) - 0.5, floors: low, wall: v.party, layer: LAYER.plaster, parapet: 0.3, balusters: false, seed: (v.seed + 31) % 255, flags: 0, street: false, roof: roof.color, roofKind: roof.kind },
  ]
}
const BACK_ZONE = { green: 0.6 } as Zone

/** Freestanding tower on a podium. */
function tower(v: Volume, lot: Lot, rng: Rng): Volume[] {
  const by = lot.faces.map((f) => (f === FACE.front ? 2.5 + rng() * 2 : f === FACE.party ? 2.2 + rng() * 1.8 : 3))
  const body = inset(v.poly, by)
  if (!body || area(body) < 130) return [v]
  const podium = rng() < 0.5 ? 0 : 1
  return [
    { ...v, top: heightOf(v.style, podium), floors: podium, parapet: 1.1, balusters: false, roofKind: ROOF.cemento, roof: 0xa8a299 },
    { ...v, poly: body, faces: lot.faces.map(() => FACE.front), base: heightOf(v.style, podium), parapet: 1.2, balusters: false, door: 255, garage: 255 },
  ]
}

/** Top floors set back from the front, as the planning code requires. */
function setback(v: Volume, rng: Rng): Volume[] {
  const upper = inset(v.poly, v.faces.map((f) => (f === FACE.front ? 2.6 : f === FACE.back ? 1.5 : 0.01)))
  if (!upper || area(upper) < 50) return [v]
  const cut = v.floors - 1 - Math.floor(rng() * 2)
  const top = heightOf(v.style, cut)
  return [{ ...v, floors: cut, top, parapet: 1 }, { ...v, poly: upper, base: top, faces: v.faces.map((f) => (f === FACE.front ? FACE.back : f)), door: 255, garage: 255, flags: 0 }]
}

function volumesOf(lot: Lot, zone: Zone, avenue: boolean, rng: Rng): Volume[] {
  const { style, floors } = choose(zone, rng, avenue || (lot.corner && rng() < 0.4))
  const small = lot.width < 6.5 || lot.depth < 7
  const v = baseVolume(lot, style, small ? Math.min(floors, 4) : floors, zone, avenue, rng)
  const quad = !lot.corner && lot.poly.length === 8
  if (style === STYLE.frances && v.floors > 2 && rng() < 0.6) return [{ ...v, shape: 'mansard', parapet: 0, balusters: false, roofKind: ROOF.pizarra, roof: pick(rng, [0x565d64, 0x4a5056, 0x6b7175]) }]
  if (quad && (style === STYLE.galpon || (style === STYLE.chapa && rng() < 0.5) || v.roofKind === ROOF.teja)) return [{ ...v, shape: 'gable', parapet: 0, balusters: false }]
  if (v.floors >= 9 && zone.wide >= 1.5 && lot.width > 13) return tower(v, lot, rng)
  if (v.floors >= 6 && style === STYLE.racional && rng() < 0.6) return setback(v, rng)
  if (quad && v.floors <= 2 && lot.depth > 13 && style !== STYLE.frances) return withPatio(v, rng)
  return [v]
}

const lotFront = (lot: Lot): [number, number] => {
  const [a, b] = [at(lot.poly, 0), at(lot.poly, 1)]
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
}

/** Heading of the longest side: orients patios and sheds. */
function mainAngle(p: Poly): number {
  let [best, ang] = [0, 0]
  for (let i = 0; i < p.length / 2; i++) {
    const [ax, az, bx, bz] = [...at(p, i), ...at(p, i + 1)]
    const l = Math.hypot(bx - ax, bz - az)
    if (l > best) { best = l; ang = Math.atan2(bz - az, bx - ax) }
  }
  return ang
}

/** Corners that the chamfer leaves as sidewalk. */
function cutCorners(outline: Poly, lots: Lot[]): Poly[] {
  return lots.filter((l) => l.corner && l.poly.length === 10 && l.faces[2] === FACE.front).flatMap((l) => {
    const [a, b] = [at(l.poly, 1), at(l.poly, 2)]
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const tip = Array.from({ length: outline.length / 2 }, (_, i) => at(outline, i)).find((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 6)
    return tip ? [[...a, ...tip, ...b]] : []
  })
}

/** Large plot: perimeter wall, sheds and grove. */
function planEstate(b: SourceBlock, zone: Zone, rng: Rng): BlockPlan {
  const outline = Array.from(b.pts)
  const angle = mainAngle(outline)
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const volumes: Volume[] = []
  const trees: [number, number, number][] = []
  const step = Math.max(34, b.radius / 7)
  for (let i = -b.radius; i < b.radius; i += step) for (let j = -b.radius; j < b.radius; j += step * 0.8) {
    const [w, d] = [step * (0.45 + rng() * 0.35), step * (0.3 + rng() * 0.25)]
    const local = (u: number, v: number) => [(i + u) * cos - (j + v) * sin, (i + u) * sin + (j + v) * cos]
    const quad = [...local(0, 0), ...local(w, 0), ...local(w, d), ...local(0, d)]
    const free = [0, 1, 2, 3].every((k) => inside(outline, quad[k * 2] * 1.04, quad[k * 2 + 1] * 1.04))
    if (free && rng() < 0.42) {
      const lot: Lot = { poly: quad, faces: Array(4).fill(FACE.front), width: w, depth: d, corner: false, side: 0, rear: null }
      volumes.push({ ...baseVolume(lot, STYLE.galpon, rng() < 0.3 ? 1 : 0, zone, false, rng), shape: 'gable', parapet: 0, balusters: false })
    } else for (let k = 0; k < 3; k++) {
      const p = local(rng() * step, rng() * step * 0.8)
      if (inside(outline, p[0] * 1.03, p[1] * 1.03)) trees.push([p[0], p[1], 3 + rng() * 3.5])
    }
  }
  const masses = volumes.flatMap((v) => massesOf({ corner: true, poly: v.poly } as Lot, [v]))
  return { id: b.id, cx: b.cx, cz: b.cz, zone, volumes: [...perimeterWall(outline, zone, rng), ...volumes], masses, yard: { outline, angle, green: 1.6, corners: [], rears: [] }, trees }
}
function perimeterWall(outline: Poly, zone: Zone, rng: Rng): Volume[] {
  return Array.from({ length: outline.length / 2 }, (_, i) => i).filter((i) => edge(outline, i) > 1).map((i) => {
    const [ax, az, bx, bz] = [...at(outline, i), ...at(outline, i + 1)]
    const l = edge(outline, i)
    const [nx, nz] = [(-(bz - az) / l) * 0.3, ((bx - ax) / l) * 0.3]
    const lot: Lot = { poly: [ax, az, bx, bz, bx + nx, bz + nz, ax + nx, az + nz], faces: [FACE.front, FACE.party, FACE.back, FACE.party], width: l, depth: 0.3, corner: false, side: i, rear: null }
    return { ...baseVolume(lot, STYLE.muro, 0, zone, false, rng), top: 2.7, parapet: 0, flags: 0, garage: 255, roof: 0x8a857d, roofKind: ROOF.cemento }
  })
}

function massesOf(lot: Lot, volumes: Volume[]): Mass[] {
  const mass = (v: Volume, poly: Poly): Mass => ({ poly, row: !lot.corner && v.base === 0, base: v.base, top: v.top + (v.shape === 'mansard' ? 2.7 : v.parapet), wall: v.wall, roof: v.roof, roofKind: v.roofKind, style: v.style, seed: v.seed })
  return volumes.filter((v) => v.street || v.base > 0).map((v) => mass(v, v.base > 0 ? v.poly : lot.poly))
}

/** What every backyard piles up: sheds, back rooms and trees, from the rear wall to the house. Own dice, so the houses do not change. */
function backyards(id: number, rears: Yard['rears'], zone: Zone): { volumes: Volume[]; trees: [number, number, number][] } {
  const rng = seeded(id * 7919 + 13)
  const volumes: Volume[] = []
  const trees: [number, number, number][] = []
  for (const { poly } of rears) {
    const [wide, deep] = [edge(poly, 0), edge(poly, 1)]
    const spot = (u: number, v: number): [number, number] => [0, 1].map((k) => (poly[k] * (1 - u) + poly[2 + k] * u) * (1 - v / deep) + (poly[6 + k] * (1 - u) + poly[4 + k] * u) * (v / deep)) as [number, number]
    for (let v = deep; v > 3.6 && wide > 4; ) {
      const d = Math.min(v - 0.6, 3 + rng() * (deep > 22 ? 7 : 3.4))
      if (rng() < 0.7) {
        const w = rng() < 0.4 ? 1 : 0.45 + rng() * 0.35
        const u = rng() < 0.5 ? 0 : 1 - w
        const quad = [...spot(u, v - d), ...spot(u + w, v - d), ...spot(u + w, v), ...spot(u, v)]
        const lot: Lot = { poly: quad, faces: Array(4).fill(FACE.back), width: w * wide, depth: d, corner: false, side: 0, rear: null }
        const style = rng() < 0.35 ? STYLE.galpon : STYLE.ph
        volumes.push({ ...baseVolume({ ...lot, faces: [FACE.front, FACE.back, FACE.back, FACE.back] }, style, 0, zone, false, rng), faces: lot.faces, top: (rng() < 0.2 ? 5 : 2.5) + rng() * 0.6, floors: 0, flags: 0, garage: 255, door: 255, parapet: 0.12, balusters: false, street: false, shape: style === STYLE.galpon ? 'gable' : 'flat' })
        if (w < 0.7 && rng() < 0.3 + zone.green * 0.4) trees.push([...spot(u ? 0.2 : 0.8, v - d / 2), 1.2 + rng() * 1.1])
      } else if (rng() < 0.35 + zone.green * 0.6) trees.push([...spot(0.3 + rng() * 0.4, v - d / 2), Math.min(wide / 2.6, 1.7 + rng() * 1.8)])
      v -= d + 1.4 + rng() * 4
    }
  }
  return { volumes, trees }
}

/** Everything built on a block, always the same for the same id. `full` adds the backyards, which from very far are painted. */
export function planBlock(b: SourceBlock, avenue: IsAvenue, full = true): BlockPlan {
  const rng = seeded(b.id * 9973 + 71)
  const zone = zoneAt(b.cx, b.cz, rng)
  if (b.kind === 2) return planEstate(b, zone, rng)
  const { outline, lots } = splitBlock(b.pts, rng, zone.wide)
  const built = lots.map((lot) => {
    const [x, z] = lotFront(lot)
    return volumesOf(lot, zone, avenue(b.cx + x, b.cz + z), rng)
  })
  const volumes = built.flat()
  const masses = lots.flatMap((lot, i) => massesOf(lot, built[i]))
  const rears = lots.flatMap((l) => (l.rear ? [{ poly: l.rear, seed: Math.floor(rng() * 255) }] : []))
  const trees = rears.flatMap(({ poly }): [number, number, number][] => {
    const room = Math.min(edge(poly, 0), edge(poly, 1)) / 2
    if (rng() > zone.green * 0.75 || room < 2) return []
    return [[(poly[0] + poly[4]) / 2, (poly[1] + poly[5]) / 2, Math.min(room, 1.8 + rng() * 2.4)]]
  })
  const extra = full ? backyards(b.id, rears, zone) : { volumes: [], trees: [] }
  return { id: b.id, cx: b.cx, cz: b.cz, zone, volumes: [...volumes, ...extra.volumes], masses, yard: { outline, angle: mainAngle(outline), green: zone.green, corners: cutCorners(outline, lots), rears }, trees: [...trees, ...extra.trees] }
}
