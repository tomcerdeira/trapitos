import { type Rng, pick, seeded } from '../../rules'
import { area, inset, inside } from './geom'
import type { BlockPlan, Volume } from './plan'
import type { Zone } from './zones'
import { type Wall, on, wallsOf } from './shell'
import { FACE, FLAG, HOME, ROOF, SPECS, STYLE, shopTop } from './styles'
import { ARTS } from './murals'
import { balusterPosts, hasGallery, slabs } from './trims'

export const KIT = ['balcony', 'card', 'handrail', 'bars', 'ac', 'awning', 'board', 'blade', 'lamp', 'pots', 'laundry', 'antenna', 'dish', 'decal', 'baluster', 'console', 'meter', 'seat', 'flowers'] as const
export type KitType = (typeof KIT)[number]
/** Row of the railing texture. */
export const RAIL = { iron: 0, bars: 1, glass: 2, wood: 3 } as const
export const SIGNS = 24
export const DECALS = { ads: 6, tags: 8, murals: 2, posters: 8 } as const
const FIRST = { tag: DECALS.ads, mural: DECALS.ads + DECALS.tags, poster: DECALS.ads + DECALS.tags + DECALS.murals, art: DECALS.ads + DECALS.tags + DECALS.murals + DECALS.posters }
/** Per instance: matrix of 16, color of 3 and one index. */
export const STRIDE = 20

class KitList {
  readonly lists = new Map<KitType, number[]>()
  add(type: KitType, w: Wall, u: number, y: number, out: number, s: readonly [number, number, number], color: number, extra = 0) {
    const p = on(w, u, y, out)
    this.put(type, p, [w.tx, w.tz], [w.nx, w.nz], s, color, extra)
  }
  put(type: KitType, p: readonly [number, number, number], t: readonly [number, number], n: readonly [number, number], s: readonly [number, number, number], color: number, extra: number) {
    let l = this.lists.get(type)
    if (!l) this.lists.set(type, (l = []))
    const lin = (k: number) => (((color >> k) & 255) / 255) ** 2.2
    l.push(t[0] * s[0], 0, t[1] * s[0], 0, 0, s[1], 0, 0, n[0] * s[2], 0, n[1] * s[2], 0, p[0], p[1], p[2], 1, lin(16), lin(8), lin(0), extra)
  }
}
/** Lit shop: position in meters from the block center and light tone. */
export type ShopLight = [number, number, number]

const IRON = [0x1b1d20, 0x23282a, 0x2c2a27, 0x1f2b26]
const CLOTH = [0x7d1f1a, 0x27493a, 0xd8cfb8, 0x2c3e5c, 0xb07c2a, 0x9c3b2a, 0x3d6b62, 0xc9b48a]
const floorY = (v: Volume, f: number) => SPECS[v.style].ground + SPECS[v.style].floor * f

function railing(k: KitList, w: Wall, u0: number, u1: number, y: number, out: number, row: number, color: number) {
  const u = (u0 + u1) / 2
  k.add('card', w, u, y, 0, [u1 - u0, 1, out], color, row)
  if (row !== RAIL.wood) k.add('handrail', w, u, y, 0, [u1 - u0, 1, out], row === RAIL.glass ? 0x9ba1a4 : color)
}

/** French balconies: one per bay, or continuous on the first floor. */
function frenchBalconies(k: KitList, v: Volume, w: Wall, rng: Rng, pots: number) {
  const bw = w.len / w.bays
  const mode = v.seed % 4
  const iron = pick(rng, IRON)
  const top = v.style === STYLE.colonial ? 1 : v.floors
  for (let f = 0; f < top; f++) {
    if (mode === 2 && f % 2 && f < v.floors - 1) continue
    const y = floorY(v, f) + 0.02
    if (f === 0 && mode !== 3 && w.len > 5) { k.add('balcony', w, w.len / 2, y, 0, [w.len - 1, 1, 0.95], v.trim); for (let b = 0; b <= w.bays; b++) k.add('console', w, Math.min(w.len - 0.7, Math.max(0.7, b * bw)), y - 0.2, 0, [1, 1, 0.85], v.trim); railing(k, w, 0.5, w.len - 0.5, y, 0.9, RAIL.iron, iron); continue }
    for (let b = 0; b < w.bays; b++) {
      const u = (b + 0.5) * bw
      const width = Math.min(1.85, bw - 0.3)
      k.add('balcony', w, u, y, 0, [width, 1, 0.55], v.trim)
      for (const s of [-1, 1]) k.add('console', w, u + s * (width / 2 - 0.18), y - 0.2, 0, [0.8, 0.8, 0.45], v.trim)
      railing(k, w, u - width / 2 + 0.04, u + width / 2 - 0.04, y, 0.5, RAIL.iron, iron)
      if (rng() < pots * 0.6) k.add('pots', w, u + (rng() - 0.5) * 0.7, y + 0.03, 0.28, [1, 1, 1], 0xffffff, rng())
    }
  }
}

function modernBalconies(k: KitList, v: Volume, rng: Rng, pots: number) {
  const { rails, solid } = slabs(v)
  const row = v.seed % 3 === 0 ? RAIL.bars : RAIL.glass
  for (const r of rails) railing(k, r.w, r.u0 + 0.05, r.u1 - 0.05, r.y + 0.03, r.out - 0.06, row, pick(rng, IRON))
  for (const r of [...rails, ...solid]) for (let u = r.u0 + 0.7; u < r.u1 - 0.5; u += 2.4) if (rng() < pots) k.add('pots', r.w, u + rng() * 0.8, r.y + 0.03, r.out - 0.35, [1.2, 1.2 + rng() * 0.6, 1.1], 0xffffff, rng())
}

function acUnits(k: KitList, v: Volume, w: Wall, rng: Rng) {
  const odds = v.style === STYLE.racional ? 0.2 : v.style === STYLE.balconero ? 0.08 : v.style === STYLE.frances ? 0.03 : 0.1
  if (v.style === STYLE.vidrio || v.style === STYLE.dock) return
  const bw = w.len / w.bays
  for (let f = 0; f < v.floors; f++) for (let b = 0; b < w.bays; b++) {
    if (floorY(v, f) < v.base || rng() > odds) continue
    k.add('ac', w, (b + (rng() < 0.5 ? 0.18 : 0.82)) * bw, floorY(v, f) + 0.25 + rng() * 0.2, 0, [1, 1, 1], pick(rng, [0xd9d8d2, 0xc9c6bb, 0xe4e3de]))
  }
}

/** Consecutive shopfront sections, without the house door. */
function shopRuns(v: Volume, w: Wall): [number, number][] {
  const out: [number, number][] = []
  const main = w.i === v.main
  for (let b = 0; b < w.bays; b++) {
    if (main && (b === v.door || b === v.garage)) continue
    const last = out[out.length - 1]
    if (last && last[1] === b) last[1] = b + 1
    else out.push([b, b + 1])
  }
  return out
}
function shopFronts(k: KitList, v: Volume, w: Wall, rng: Rng, lights: ShopLight[], awnings: number) {
  const bw = w.len / w.bays
  const g = SPECS[v.style].ground
  const top = shopTop(g)
  for (const [b0, b1] of shopRuns(v, w)) {
    const [u, width] = [((b0 + b1) / 2) * bw, (b1 - b0) * bw]
    const sign = Math.floor(rng() * SIGNS)
    const bh = Math.min(0.72, (width - 0.3) / 5)
    k.add('board', w, u, top + 0.45, 0, [Math.min(width - 0.24, bh * 8), bh, 1], 0xffffff, sign)
    if (rng() < 0.4) k.add('blade', w, b1 * bw - 0.2, g + 0.35, 0, [1, 1, 1], 0xffffff, SIGNS + (sign % 8))
    if (v.flags & FLAG.closed) continue
    if (rng() < awnings) k.add('awning', w, u, top + 0.06, 0, [width - 0.1, 1, 1.05 + rng() * 0.4], pick(rng, CLOTH), rng())
    const p = on(w, u, 0, 1.6)
    lights.push([p[0], p[2], Math.floor(rng() * 4)])
  }
}

function homeFront(k: KitList, v: Volume, w: Wall, rng: Rng) {
  if (v.style === STYLE.galpon || v.style === STYLE.balconero || v.style === STYLE.vidrio || v.style === STYLE.dock) return
  const bw = w.len / w.bays
  const iron = pick(rng, [...IRON, 0xe6e2d6])
  const spec = SPECS[v.style]
  for (let b = 0; b < w.bays; b++) {
    if (w.i === v.main && (b === v.door || b === v.garage)) continue
    const width = Math.min(spec.w, bw - 0.5)
    if (width > 0.6 && v.seed % (v.style === STYLE.chapa ? 2 : 4)) k.add('bars', w, (b + 0.5) * bw, HOME.y, 0, [width + 0.12, HOME.h + 0.06, 1], iron)
  }
}

function decals(k: KitList, v: Volume, w: Wall, rng: Rng) {
  if (w.face === FACE.party && v.top - v.base > 10 && w.len > 9 && rng() < 0.2) {
    const h = Math.min(9, v.top - 5)
    k.add('decal', w, w.len * (0.35 + rng() * 0.3), v.top - h * 0.55, 0.03, [Math.min(w.len - 1, h * 0.8), h, 1], 0xffffff, Math.floor(rng() * DECALS.ads))
    return
  }
  if (w.face !== FACE.front || v.base > 0) return
  if (v.style === STYLE.muro || v.style === STYLE.galpon) return paintedWall(k, v, w, rng)
  const bw = w.len / Math.max(1, w.bays)
  const pier = v.flags & FLAG.shop ? 0.5 : bw - Math.min(SPECS[v.style].w, bw - 0.5)
  if (pier < 0.6 || v.style === STYLE.vidrio) return
  for (let b = 1; b < w.bays; b++) {
    if (rng() > 0.12 + (v.dirt / 255) * 0.5) continue
    const poster = rng() < 0.6
    const h = poster ? Math.min(1.25, pier + 0.1) : 0.6 + rng() * 0.3
    k.add('decal', w, b * bw, poster ? 1.55 : 0.95 + rng() * 0.6, 0.02, [poster ? h : Math.min(h * 2, pier + 0.5), h, 1], 0xffffff, poster ? FIRST.poster + Math.floor(rng() * DECALS.posters) : FIRST.tag + Math.floor(rng() * DECALS.tags))
  }
}
/** Blank wall: murals, posters and tags leaving no more than about four meters empty. */
function paintedWall(k: KitList, v: Volume, w: Wall, rng: Rng) {
  const bw = w.bays > 0 ? w.len / w.bays : 0
  const tall = Math.min(3, v.top - 0.35)
  const skip = (u: number) => w.i === v.main && v.style === STYLE.galpon && [v.door, v.garage].some((b) => b < 255 && Math.abs((b + 0.5) * bw - u) < bw * 0.5 + 1)
  for (let u = 2; u < w.len - 1.6; u += 3.6 + rng() * 0.8) {
    if (skip(u)) continue
    const r = rng()
    if (r < 0.5) k.add('decal', w, u, 0.2 + tall / 2, 0.02, [tall, tall, 1], 0xffffff, FIRST.art + Math.floor(rng() * ARTS))
    else if (r < 0.62) k.add('decal', w, u, 0.3 + tall * 0.4, 0.02, [3.4, tall * 0.8, 1], 0xffffff, FIRST.mural + Math.floor(rng() * DECALS.murals))
    else if (r < 0.82) for (const s of [-0.7, 0.7]) k.add('decal', w, u + s, 1.5, 0.02, [1.35, 1.35, 1], 0xffffff, FIRST.poster + Math.floor(rng() * DECALS.posters))
    else k.add('decal', w, u, 1.2 + rng() * 0.3, 0.02, [2.8, 1.3, 1], 0xffffff, FIRST.tag + Math.floor(rng() * DECALS.tags))
  }
}
/** What piles up next to the door: meters, intercom, pots and the odd chair on the sidewalk. */
function doorstep(k: KitList, v: Volume, w: Wall, rng: Rng, life: Zone['life']) {
  if (v.style === STYLE.vidrio || v.style === STYLE.galpon || w.i !== v.main) return
  const bw = w.len / w.bays
  const door = (v.door + 0.5) * bw
  const free = (u: number) => u > 0.4 && u < w.len - 0.4
  const s = rng() < 0.5 ? 1 : -1
  if (free(door + s * 1.02)) k.add('meter', w, door + s * 1.02, 0.45, 0, [1, 1, 1], pick(rng, [0x8f9694, 0xb9b4a6, 0x6f7a78, 0xa7a094]))
  if (rng() < 0.3 + life.pots && free(door - s * 0.95)) k.add('pots', w, door - s * 0.95, 0.15, 0.28, [1.5, 1.5 + rng() * 0.8, 1.5], 0xffffff, rng())
  if (rng() < life.seats) { const u = door - s * (1.9 + rng()); if (free(u)) k.add('seat', w, u, 0.15, 0.5, [s, 1, 1], pick(rng, SEATS)) }
}
const SEATS = [0x2f6fa5, 0xb8392c, 0xd9a02e, 0x2f8a5c, 0x8a5a36]
/** Planters with flowers under the windows. */
function windowBoxes(k: KitList, v: Volume, w: Wall, rng: Rng, boxes: number) {
  if (v.style > STYLE.racional && v.style !== STYLE.ph) return
  const [bw, spec] = [w.len / w.bays, SPECS[v.style]]
  const width = Math.min(spec.w, bw - 0.5)
  const upper = !(v.flags & FLAG.balconies) && !hasGallery(v)
  for (let f = -1; f < (upper ? v.floors : 0); f++) for (let b = 0; b < w.bays; b++) {
    if (f < 0 && (v.flags & FLAG.shop || (w.i === v.main && (b === v.door || b === v.garage)))) continue
    if (rng() < boxes) k.add('flowers', w, (b + 0.5) * bw, f < 0 ? HOME.y - 0.2 : floorY(v, f) + spec.sill - 0.18, 0.02, [width, 1, 1], 0xffffff)
  }
}

function roofStuff(k: KitList, v: Volume, rng: Rng) {
  if (v.shape !== 'flat' || v.style === STYLE.muro || area(v.poly) < 40) return
  const room = inset(v.poly, v.faces.map(() => 1.4))
  if (!room) return
  const w = wallsOf(v)[v.main]
  const spots = Array.from({ length: 7 }, () => [rng() * w.len, -1.5 - rng() * 9]).map(([u, o]) => [u, o, ...on(w, u, 0, o)]).filter((p) => inside(room, p[2], p[4]))
  const next = () => spots.pop()
  if (v.floors < 8) for (let i = 0; i < 2; i++) { const p = rng() < 0.55 ? next() : null; if (p) k.add('antenna', w, p[0], v.top, p[1], [1, 0.8 + rng() * 0.6, 1], 0x8d9092, rng()) }
  if (rng() < 0.4) { const p = next(); if (p) k.add('dish', w, p[0], v.top + v.parapet * 0.6, p[1], [1, 1, 1], 0xd6d6d2) }
  if (v.floors < 6 && v.style !== STYLE.frances && v.roofKind !== ROOF.chapa && rng() < 0.45) { const p = next(); if (p) k.add('laundry', w, p[0], v.top, p[1], [1, 1, 1], pick(rng, [0xe8e4da, 0x7d9ab5, 0xc97b6b, 0xd9c27a]), rng()) }
}

export function planKit(p: BlockPlan): { kit: KitList; lights: ShopLight[] } {
  const k = new KitList()
  const lights: ShopLight[] = []
  const { life } = p.zone
  for (const v of p.volumes) {
    const rng = seeded(v.seed * 517 + Math.floor(Math.abs(v.poly[0] * 13 + v.poly[1] * 7)))
    for (const w of wallsOf(v)) {
      decals(k, v, w, rng)
      if (w.face !== FACE.front || w.bays < 1 || w.len < 2) continue
      if (v.style === STYLE.frances || (v.style === STYLE.colonial && v.floors > 0)) if (v.flags & FLAG.balconies) frenchBalconies(k, v, w, rng, life.pots)
      acUnits(k, v, w, rng)
      if (v.balusters) for (const [a, b] of pairs(balusterPosts(w))) k.add('baluster', w, (a + b) / 2, v.top + 0.1, -0.1, [b - a - 0.3, 1, 1], v.trim)
      if (v.base > 0) continue
      doorstep(k, v, w, rng, life)
      windowBoxes(k, v, w, rng, life.boxes)
      if (v.flags & FLAG.shop) shopFronts(k, v, w, rng, lights, life.awnings)
      else homeFront(k, v, w, rng)
      if (hasGallery(v) && w.i === v.main && w.len > 4) for (let f = 0; f < v.floors; f++) railing(k, w, 0.2, w.len - 0.2, floorY(v, f), 0.98, RAIL.wood, v.trim)
      if (hasGallery(v) && w.i === v.main && w.len > 5) for (let f = 0; f < v.floors; f++) if (rng() < 0.6) k.add('laundry', w, w.len * (0.3 + rng() * 0.4), floorY(v, f) + 0.75, 0.84, [0.55, 0.85, 1], 0xffffff, rng())
      if (w.i === v.main && rng() < 0.4 && v.style !== STYLE.vidrio) k.add('lamp', w, (v.door + 0.5) * (w.len / w.bays) + 1, 2.75, 0, [1, 1, 1], 0xffffff)
    }
    modernBalconies(k, v, rng, life.pots)
    roofStuff(k, v, rng)
  }
  return { kit: k, lights }
}
const pairs = (l: number[]): [number, number][] => l.slice(1).map((b, i) => [l[i], b])
