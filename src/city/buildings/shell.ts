import { at, inset, triangulate } from './geom'
import type { Look, Mesher } from './mesher'
import { type BlockPlan, type Volume, baysOf, edge, heightOf } from './plan'
import { FACE, LAYER, ROOF, SPECS, STYLE } from './styles'

type V3 = readonly [number, number, number]
/** Un lado de un volumen, con `u` hacia la derecha de quien lo mira desde afuera. */
export interface Wall { i: number; face: number; len: number; bx: number; bz: number; tx: number; tz: number; nx: number; nz: number; bays: number; miterL: number; miterR: number }
export const on = (w: Wall, u: number, y: number, out = 0): V3 => [w.bx + w.tx * u + w.nx * out, y, w.bz + w.tz * u + w.nz * out]

export function wallsOf(v: Volume): Wall[] {
  const n = v.faces.length
  const dir = (i: number) => { const [ax, az, bx, bz] = [...at(v.poly, i), ...at(v.poly, i + 1)]; const l = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l] }
  /** Inglete con el lado vecino, si también es frente. */
  const miter = (i: number, j: number) => {
    if (v.faces[i] !== FACE.front || v.faces[(j + n) % n] !== FACE.front) return NaN
    const [p, q] = [dir(Math.min(i, j)), dir(Math.max(i, j))]
    return Math.tan(Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]) / 2)
  }
  return v.faces.map((face, i) => {
    const [bx, bz] = at(v.poly, i + 1)
    const [dx, dz] = dir(i)
    const len = edge(v.poly, i)
    return { i, face, len, bx, bz, tx: -dx, tz: -dz, nx: dz, nz: -dx, bays: face === FACE.party ? 0 : baysOf(v.style, len), miterL: miter(i, i + 1), miterR: miter(i, i - 1) }
  })
}

export const lookOf = (v: Volume, face: number, w: number, bays: number): Look => {
  const s = SPECS[v.style]
  return {
    style: v.style, layer: v.layer, seed: v.seed, face, color: v.wall, bays, trim: v.trim, flags: v.flags, door: 255, garage: 255, dirt: v.dirt, floors: v.floors,
    w, h: heightOf(v.style, v.floors), ground: s.ground, floor: s.floor,
  }
}
/** Material liso con el color de las molduras. */
export const plain = (v: Volume, color: number, layer: number = LAYER.plaster, face: number = FACE.trim): Look => ({ ...lookOf(v, face, 0, 0), color, layer, flags: 0 })

function wallLook(v: Volume, w: Wall): Look {
  const l = lookOf(v, w.face, w.len, w.bays)
  if (w.face === FACE.party) return { ...l, color: v.party, layer: v.style === STYLE.chapa ? LAYER.chapa : LAYER.plaster }
  if (w.face === FACE.back) return { ...l, color: v.style === STYLE.vidrio ? v.wall : v.party, layer: v.style === STYLE.vidrio ? v.layer : LAYER.plaster }
  return w.i === v.main && v.base === 0 ? { ...l, door: v.door, garage: v.garage } : l
}

function wallQuad(m: Mesher, w: Wall, y0: number, y1: number) {
  m.quad(on(w, 0, y0), on(w, w.len, y0), on(w, w.len, y1), on(w, 0, y1), [w.nx, 0, w.nz], [0, y0, w.len, y0, w.len, y1, 0, y1])
}

/** Coordenadas de techo: u a lo largo del frente, v hacia el fondo. */
function roofFrame(v: Pick<Volume, 'poly'>) {
  const [ax, az, bx, bz] = [...at(v.poly, 0), ...at(v.poly, 1)]
  const l = Math.hypot(bx - ax, bz - az) || 1
  const [dx, dz] = [(bx - ax) / l, (bz - az) / l]
  let depth = 0
  for (let i = 0; i < v.poly.length; i += 2) depth = Math.max(depth, (v.poly[i] - ax) * -dz + (v.poly[i + 1] - az) * dx)
  return { l, depth, uv: (x: number, z: number): [number, number] => [(x - ax) * dx + (z - az) * dz, (x - ax) * -dz + (z - az) * dx] }
}
export const roofLook = (v: Volume, kind: number = v.roofKind, color: number = v.roof): Look => {
  const f = roofFrame(v)
  return { ...lookOf(v, FACE.roof, f.l, 0), style: kind, color, h: f.depth, flags: 0 }
}

function cap(m: Mesher, poly: number[], y: number, uv: (x: number, z: number) => [number, number]) {
  const first = m.count
  for (let i = 0; i < poly.length; i += 2) { const [a, b] = uv(poly[i], poly[i + 1]); m.vert(poly[i], y, poly[i + 1], 0, 1, 0, a, b) }
  for (const t of reversed(triangulate(poly))) m.tri(first + t[0], first + t[1], first + t[2])
}
const reversed = (t: number[]) => Array.from({ length: t.length / 3 }, (_, i) => [t[i * 3], t[i * 3 + 2], t[i * 3 + 1]])

const RIDGE = 0.24
/** Techo a dos aguas sobre un cuadrilátero. Las tejas caen a la calle; la chapa, a los costados. */
function gable(m: Mesher, v: Volume) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => at(v.poly, i))
  const mid = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const street = v.roofKind === ROOF.teja
  const [p, q, r, s] = street ? [a, b, c, d] : [b, c, d, a]
  const [m1, m2] = [mid(q, r), mid(s, p)]
  const run = Math.hypot(r[0] - q[0], r[1] - q[1]) / 2
  const y1 = v.top + run * RIDGE * (street ? 1.5 : 1)
  m.set(roofLook(v))
  const slope = (e0: number[], e1: number[], r1: number[], r0: number[]) => {
    const l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1
    const [nx, nz] = [(e1[1] - e0[1]) / l, -(e1[0] - e0[0]) / l]
    const k = Math.hypot(run, y1 - v.top)
    const over = 0.28
    const lip = (e: number[]): V3 => [e[0] + nx * over, v.top - (over * (y1 - v.top)) / run, e[1] + nz * over]
    const n: V3 = [(nx * (y1 - v.top)) / k, run / k, (nz * (y1 - v.top)) / k]
    m.quad(lip(e1), lip(e0), [r0[0], y1, r0[1]], [r1[0], y1, r1[1]], n, [l, 0, 0, 0, 0, k, l, k])
  }
  slope(p, q, m1, m2)
  slope(r, s, m2, m1)
  const face = street ? FACE.party : FACE.trim
  m.set({ ...plain(v, street ? v.party : v.wall, street ? LAYER.plaster : v.layer, face), dirt: v.dirt })
  const end = (e0: number[], e1: number[], top: number[]) => {
    const l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1
    const [nx, nz] = [(e1[1] - e0[1]) / l, -(e1[0] - e0[0]) / l]
    const i = m.vert(e1[0], v.top, e1[1], nx, 0, nz, 0, v.top)
    m.vert(e0[0], v.top, e0[1], nx, 0, nz, l, v.top)
    m.vert(top[0], y1, top[1], nx, 0, nz, l / 2, y1)
    m.tri(i, i + 1, i + 2)
  }
  end(q, r, m1)
  end(s, p, m2)
}

export const MANSARD = 2.7
/** Mansarda de pizarra: faldón inclinado y techo plano arriba. */
function mansard(m: Mesher, v: Volume) {
  const top = inset(v.poly, v.faces.map((f) => (f === FACE.party ? 0.02 : 1.05)))
  if (!top) return
  const y1 = v.top + MANSARD
  wallsOf(v).forEach((w, i) => {
    const [r, l] = [at(top, i), at(top, i + 1)]
    const party = w.face === FACE.party
    m.set(party ? { ...lookOf(v, FACE.party, w.len, 0), color: v.party, layer: LAYER.plaster } : roofLook(v))
    const n: V3 = party ? [w.nx, 0, w.nz] : [w.nx * 0.93, 0.36, w.nz * 0.93]
    m.quad(on(w, 0, v.top), on(w, w.len, v.top), [r[0], y1, r[1]], [l[0], y1, l[1]], n, party ? [0, v.top, w.len, v.top, w.len, y1, 0, y1] : [0, 0, w.len, 0, w.len, 2.9, 0, 2.9])
  })
  m.set(roofLook(v, ROOF.membrana, 0x9a9c9c))
  cap(m, top, y1, roofFrame(v).uv)
}

const LIP = 0.16
/** Paredes y techo. Con `rich`, el pretil tiene espesor y la azotea queda hundida. */
export function shell(m: Mesher, v: Volume, rich: boolean) {
  const walls = wallsOf(v)
  const y1 = v.top + v.parapet
  for (const w of walls) {
    if (w.len < 0.05) continue
    m.set(wallLook(v, w))
    wallQuad(m, w, v.base, y1)
  }
  if (v.shape === 'gable') return gable(m, v)
  if (v.shape === 'mansard') return mansard(m, v)
  const inner = rich && v.parapet > 0 ? inset(v.poly, v.faces.map(() => LIP)) : null
  m.set(roofLook(v))
  cap(m, inner ?? v.poly, inner ? v.top : y1, roofFrame(v).uv)
  if (!inner) return
  walls.forEach((w, i) => {
    if (w.len < 0.05) return
    const [r, l] = [at(inner, i), at(inner, i + 1)]
    m.set({ ...plain(v, w.face === FACE.front ? v.trim : v.party), dirt: 200 })
    m.quad([r[0], v.top, r[1]], [l[0], v.top, l[1]], [l[0], y1, l[1]], [r[0], y1, r[1]], [-w.nx, 0, -w.nz], [0, 0, w.len, 0, w.len, v.parapet, 0, v.parapet])
    m.quad(on(w, 0, y1), on(w, w.len, y1), [r[0], y1, r[1]], [l[0], y1, l[1]], [0, 1, 0], [0, 0, w.len, 0, w.len, LIP, 0, LIP])
  })
}

const YARD_Y = 0.13
/** Piso del pulmón. Con `rich`, cada fondo tiene su patio y sus medianeras bajas. */
export function yard(m: Mesher, p: BlockPlan, rich: boolean) {
  const { outline, angle, green, corners, rears } = p.yard
  const base: Look = { style: 0, layer: LAYER.concrete, seed: p.id % 251, face: FACE.yard, color: 0x8d877c, bays: 0, trim: 0, flags: 0, door: 255, garage: 255, dirt: Math.min(255, green * 150), floors: 0, w: 0, h: 0, ground: 0, floor: 0 }
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  m.set(base)
  cap(m, outline, YARD_Y, (x, z) => [x * c + z * s, z * c - x * s])
  m.set({ ...base, face: FACE.walk, layer: LAYER.tiles, color: 0x9a958b })
  for (const q of corners) cap(m, q, 0.15, (x, z) => [x * c + z * s, z * c - x * s])
  if (rich) for (const r of rears) fondo(m, r.poly, { ...base, seed: r.seed })
}
function fondo(m: Mesher, poly: number[], base: Look) {
  const f = roofFrame({ poly })
  m.set({ ...base, w: f.l, h: f.depth })
  cap(m, poly, YARD_Y + 0.03, f.uv)
  m.set({ ...base, face: FACE.trim, layer: LAYER.plaster, color: 0xa39a8b, dirt: 220 })
  const top = 2 + (base.seed % 5) * 0.12
  for (const i of [1, 2, 3]) {
    const [ax, az, bx, bz] = [...at(poly, i), ...at(poly, i + 1)]
    const l = Math.hypot(bx - ax, bz - az)
    const [nx, nz] = [(bz - az) / l, -(bx - ax) / l]
    for (const s of [1, -1]) {
      const [px, pz, qx, qz] = s > 0 ? [bx, bz, ax, az] : [ax, az, bx, bz]
      m.quad([px, 0, pz], [qx, 0, qz], [qx, top, qz], [px, top, pz], [nx * s, 0, nz * s], [0, 0, l, 0, l, top, 0, top])
    }
  }
}
