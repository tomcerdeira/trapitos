import { type Rng, pick, seeded } from '../../rules'
import { type Poly, area, at, inset, inside } from './geom'
import type { Mesher } from './mesher'
import type { BlockPlan, Volume } from './plan'
import { plain, roofLook } from './shell'
import { FACE, LAYER, ROOF, STYLE } from './styles'

const spot = (poly: Poly, rng: Rng): [number, number] | null => {
  const n = poly.length / 2
  for (let k = 0; k < 6; k++) {
    const [a, b, c] = [at(poly, 0), at(poly, 1 + Math.floor(rng() * (n - 2))), at(poly, 2 + Math.floor(rng() * (n - 2)))]
    let [s, t] = [rng(), rng()]
    if (s + t > 1) { s = 1 - s; t = 1 - t }
    const p: [number, number] = [a[0] + (b[0] - a[0]) * s + (c[0] - a[0]) * t, a[1] + (b[1] - a[1]) * s + (c[1] - a[1]) * t]
    if (inside(poly, p[0], p[1])) return p
  }
  return null
}

/** Elevator penthouse with the water tank on top. */
function liftHouse(m: Mesher, v: Volume, poly: Poly, n: [number, number], rng: Rng) {
  const p = spot(poly, rng)
  if (!p) return
  const [w, d, h] = [3 + rng() * 2, 3.2 + rng() * 1.5, 2.6 + rng()]
  m.set({ ...plain(v, v.party), dirt: 170 })
  m.box(p[0], p[1], n[0], n[1], w, d, v.top, v.top + h)
  m.set(plain(v, 0xa9a398, LAYER.concrete))
  if (rng() < 0.75) m.box(p[0], p[1], n[0], n[1], w * 0.72, d * 0.7, v.top + h + 0.35, v.top + h + 1.9)
}
function tank(m: Mesher, v: Volume, poly: Poly, n: [number, number], rng: Rng) {
  const p = spot(poly, rng)
  if (!p) return
  const lift = 0.8 + rng() * 1.6
  m.set(plain(v, v.party, LAYER.brick))
  m.box(p[0], p[1], n[0], n[1], 1.25, 1.25, v.top, v.top + lift)
  m.set({ ...plain(v, pick(rng, [0x8f9396, 0x3f7298, 0x2c2e30, 0xb8b2a4, 0xa99a86]), LAYER.plaster, FACE.prop), dirt: 90 })
  m.cylinder(p[0], p[1], 0.58 + rng() * 0.15, v.top + lift, v.top + lift + 1.25, 12)
}
function chimneys(m: Mesher, v: Volume, poly: Poly, n: [number, number], rng: Rng) {
  for (let i = 0, k = 1 + Math.floor(rng() * 3); i < k; i++) {
    const p = spot(poly, rng)
    if (!p) continue
    const h = 0.9 + rng() * 1.3
    m.set(plain(v, pick(rng, [v.party, 0x8c5a48, 0x9a968e]), rng() < 0.5 ? LAYER.brick : LAYER.plaster))
    m.box(p[0], p[1], n[0], n[1], 0.42, 0.42, v.top, v.top + h)
    m.set(plain(v, 0x6d6a65))
    m.box(p[0], p[1], n[0], n[1], 0.56, 0.56, v.top + h + 0.12, v.top + h + 0.2)
  }
}
/** Small rooftop room, with its little sheet metal roof. */
function shack(m: Mesher, v: Volume, poly: Poly, n: [number, number], rng: Rng) {
  const p = spot(poly, rng)
  if (!p) return
  const [w, d] = [2.2 + rng() * 1.6, 2.4 + rng() * 2]
  m.set({ ...plain(v, rng() < 0.5 ? v.party : v.wall), dirt: 150 })
  m.box(p[0], p[1], n[0], n[1], w, d, v.top, v.top + 2.4)
  m.set(roofLook(v, ROOF.chapa, pick(rng, [0x9a9d9e, 0x8a5f4c, 0x7d8082])))
  m.box(p[0], p[1], n[0], n[1], w + 0.3, d + 0.3, v.top + 2.4, v.top + 2.5)
}

export function rooftop(m: Mesher, v: Volume) {
  if (v.shape !== 'flat' || v.style === STYLE.muro || area(v.poly) < 45) return
  const room = inset(v.poly, v.faces.map(() => 1.9))
  if (!room) return
  const rng = seeded(v.seed * 131 + Math.floor(Math.abs(v.poly[0]) * 7))
  const [a, b] = [at(v.poly, 0), at(v.poly, 1)]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const n: [number, number] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
  if (v.floors >= 4) liftHouse(m, v, room, n, rng)
  else if (rng() < 0.6) tank(m, v, room, n, rng)
  if (v.floors >= 4 && rng() < 0.5) tank(m, v, room, n, rng)
  if (v.floors < 4 && rng() < 0.45) shack(m, v, room, n, rng)
  if (rng() < 0.8) chimneys(m, v, room, n, rng)
}

const SEG = 9
const RINGS = 5
/** Dented ball: x, y, z of each vertex and its triangles. */
const BALL = Array.from({ length: (SEG + 1) * (RINGS + 1) }, (_, i): [number, number, number] => {
  const [a, b] = [((i % (SEG + 1)) / SEG) * Math.PI * 2, (Math.floor(i / (SEG + 1)) / RINGS) * Math.PI]
  const k = 1 + 0.13 * Math.sin(a * 3 + b * 4) + 0.09 * Math.cos(a * 5 - b * 3)
  return [Math.sin(a) * Math.sin(b) * k, Math.cos(b) * k, Math.cos(a) * Math.sin(b) * k]
})
const BALL_TRIS = Array.from({ length: SEG * RINGS }, (_, i) => { const a = Math.floor(i / SEG) * (SEG + 1) + (i % SEG); const b = a + SEG + 1; return [a, b, b + 1, a, b + 1, a + 1] }).flat()
/** Crowns of the block heart trees: clusters of balls that the shader frays. */
export function crowns(m: Mesher, p: BlockPlan, rich: boolean) {
  const rng = seeded(p.id + 5)
  for (const [x, z, r] of p.trees) {
    const h = r * 1.5 + 1.5
    if (rich) { m.set({ style: 0, layer: LAYER.worn, seed: 3, face: FACE.trim, color: 0x5b4a3a, bays: 0, trim: 0, flags: 0, door: 0, garage: 0, dirt: 120, floors: 0, w: 0, h: 0, ground: 0, floor: 0 }); m.box(x, z, 0, 1, r * 0.12, r * 0.12, 0, h) }
    for (let k = 0, n = rich ? 4 : 1; k < n; k++) {
      const s = rich ? r * (0.55 + rng() * 0.3) : r
      const [ox, oy, oz] = rich ? [(rng() - 0.5) * r * 1.2, (rng() - 0.4) * r * 0.8, (rng() - 0.5) * r * 1.2] : [0, 0, 0]
      m.set({ style: 0, layer: LAYER.grass, seed: Math.floor(rng() * 255), face: FACE.leaf, color: pick(rng, [0x4c6030, 0x5a6d35, 0x425a2e, 0x64713a]), bays: 0, trim: 0, flags: 0, door: 0, garage: 0, dirt: 0, floors: 0, w: 0, h: 0, ground: 0, floor: 0 })
      const first = m.count
      for (const [a, b, c] of BALL) m.vert(x + ox + a * s, h + oy + b * s * 0.85, z + oz + c * s, a, b, c, a * s, c * s + b * s)
      for (let i = 0; i < BALL_TRIS.length; i += 3) m.tri(first + BALL_TRIS[i], first + BALL_TRIS[i + 1], first + BALL_TRIS[i + 2])
    }
  }
}
