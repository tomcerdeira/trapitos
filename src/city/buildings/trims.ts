import { pick, seeded } from '../../rules'
import { FACE, FLAG, LAYER, ROOF, SPECS, STYLE } from './styles'
import type { Mesher } from './mesher'
import { type Volume, heightOf } from './plan'
import { MANSARD, type Wall, lookOf, on, plain, roofLook, wallsOf } from './shell'

/** Moldura corrida: perfil de escalones [vuelo, alto] con ingletes en las esquinas. */
function ledge(m: Mesher, w: Wall, y: number, steps: readonly (readonly [number, number])[]) {
  const pts: [number, number][] = [[0, y]]
  let v = y
  for (const [out, h] of steps) { pts.push([out, v], [out, v + h]); v += h }
  pts.push([0, v])
  const u0 = (o: number) => (Number.isNaN(w.miterL) ? 0 : -o * w.miterL)
  const u1 = (o: number) => w.len + (Number.isNaN(w.miterR) ? 0 : o * w.miterR)
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[o0, y0], [o1, y1]] = [pts[i], pts[i + 1]]
    const l = Math.hypot(o1 - o0, y1 - y0)
    if (l < 1e-4) continue
    const [out, up] = [(y1 - y0) / l, -(o1 - o0) / l]
    m.quad(on(w, u0(o0), y0, o0), on(w, u1(o0), y0, o0), on(w, u1(o1), y1, o1), on(w, u0(o1), y1, o1), [w.nx * out, up, w.nz * out], [0, y0, w.len, y0, w.len, y1 + Math.abs(o1 - o0), 0, y1 + Math.abs(o1 - o0)])
  }
  for (const right of [false, true]) if (Number.isNaN(right ? w.miterR : w.miterL)) endCaps(m, w, y, steps, right)
}
function endCaps(m: Mesher, w: Wall, y: number, steps: readonly (readonly [number, number])[], right: boolean) {
  let v = y
  const u = right ? w.len : 0
  const s = right ? 1 : -1
  for (const [out, h] of steps) {
    const [near, far] = right ? [out, 0] : [0, out]
    m.quad(on(w, u, v, near), on(w, u, v, far), on(w, u, v + h, far), on(w, u, v + h, near), [w.tx * s, 0, w.tz * s], [0, v, out, v, out, v + h, 0, v + h])
    v += h
  }
}

/** Caja pegada al muro, sin cara trasera. */
export function block(m: Mesher, w: Wall, u0: number, u1: number, y0: number, y1: number, out: number, from = 0) {
  const [tx, tz, nx, nz] = [w.tx, w.tz, w.nx, w.nz]
  m.quad(on(w, u0, y0, out), on(w, u1, y0, out), on(w, u1, y1, out), on(w, u0, y1, out), [nx, 0, nz], [u0, y0, u1, y0, u1, y1, u0, y1])
  m.quad(on(w, u1, y0, out), on(w, u1, y0, from), on(w, u1, y1, from), on(w, u1, y1, out), [tx, 0, tz], [0, y0, out, y0, out, y1, 0, y1])
  m.quad(on(w, u0, y0, from), on(w, u0, y0, out), on(w, u0, y1, out), on(w, u0, y1, from), [-tx, 0, -tz], [0, y0, out, y0, out, y1, 0, y1])
  m.quad(on(w, u0, y1, out), on(w, u1, y1, out), on(w, u1, y1, from), on(w, u0, y1, from), [0, 1, 0], [u0, 0, u1, 0, u1, out, u0, out])
  m.quad(on(w, u0, y0, from), on(w, u1, y0, from), on(w, u1, y0, out), on(w, u0, y0, out), [0, -1, 0], [u0, 0, u1, 0, u1, out, u0, out])
}

const TOP: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0.08, 0.14], [0.22, 0.1], [0.34, 0.12], [0.5, 0.12], [0.56, 0.06]],
  2: [[0.1, 0.2], [0.24, 0.12], [0.46, 0.14], [0.64, 0.16], [0.7, 0.07]],
  6: [[0.12, 0.16], [0.24, 0.12], [0.32, 0.12]],
  7: [[0.1, 0.1], [0.17, 0.1]],
}
const BELT = [[0.1, 0.1], [0.2, 0.12], [0.26, 0.06]] as const

function mouldings(m: Mesher, v: Volume, w: Wall) {
  const ground = SPECS[v.style].ground
  const y1 = v.top + v.parapet
  m.set(plain(v, v.trim))
  if (TOP[v.style] && v.floors + 1 > 0) ledge(m, w, v.top - 0.35, TOP[v.style])
  if ((v.style === STYLE.colonial || v.style === STYLE.frances) && v.floors > 0 && v.base < ground) ledge(m, w, ground - 0.28, BELT)
  if (v.style === STYLE.frances) for (let f = 2; f <= v.floors; f += f === 2 && v.floors > 4 ? v.floors - 3 : 2) ledge(m, w, heightOf(v.style, f - 1) - 0.12, [[0.09, 0.1], [0.15, 0.08]])
  if (v.style === STYLE.racional && v.base === 0 && v.floors > 0) ledge(m, w, ground - 0.12, [[0.32, 0.16]])
  if (v.balusters) {
    ledge(m, w, v.top + 0.72, [[0.05, 0.13]])
    m.quad(on(w, w.len, v.top + 0.72, -0.2), on(w, 0, v.top + 0.72, -0.2), on(w, 0, v.top + 0.85, -0.2), on(w, w.len, v.top + 0.85, -0.2), [-w.nx, 0, -w.nz], [0, 0, w.len, 0, w.len, 0.13, 0, 0.13])
    m.quad(on(w, 0, v.top + 0.85), on(w, w.len, v.top + 0.85), on(w, w.len, v.top + 0.85, -0.2), on(w, 0, v.top + 0.85, -0.2), [0, 1, 0], [0, 0, w.len, 0, w.len, 0.2, 0, 0.2])
    for (const u of balusterPosts(w)) block(m, w, u - 0.16, u + 0.16, v.top, v.top + 0.98, 0.06, -0.26)
  }
  if (v.parapet > 0.3 && v.shape === 'flat') ledge(m, w, y1 - 0.02, [[0.06, 0.09]])
}

export const balusterPosts = (w: Wall): number[] => { const n = Math.max(1, Math.round(w.len / 2.9)); return Array.from({ length: n + 1 }, (_, i) => 0.17 + ((w.len - 0.34) * i) / n) }

/** Pilastras entre vanos y almohadillado de planta baja. */
function pilasters(m: Mesher, v: Volume, w: Wall) {
  const classic = v.style === STYLE.frances || (v.style === STYLE.colonial && v.seed % 5 < 3) || v.style === STYLE.dock
  if (!classic || w.len < 5 || w.bays < 2) return
  const ground = SPECS[v.style].ground
  const bw = w.len / w.bays
  const pw = Math.min(0.42, bw * 0.18)
  const every = v.seed % 2 && w.bays % 2 === 0 && w.bays > 3 ? 2 : 1
  m.set({ ...plain(v, v.style === STYLE.dock ? v.wall : v.trim, v.style === STYLE.dock ? LAYER.brick : v.layer), dirt: v.dirt })
  const from = v.style === STYLE.dock || v.floors === 0 ? 0 : ground
  for (let b = 0; b <= w.bays; b += every) {
    const u = Math.min(w.len - pw / 2 - 0.02, Math.max(pw / 2 + 0.02, b * bw))
    block(m, w, u - pw / 2, u + pw / 2, from, v.top - 0.35, 0.12)
    if (from > 0) for (const [y, h, o] of [[from, 0.3, 0.17], [v.top - 0.75, 0.4, 0.2]]) block(m, w, u - pw / 2 - 0.05, u + pw / 2 + 0.05, y, y + h, o)
  }
}

/** Balcones de losa. Devuelve los tramos con baranda liviana para el kit. */
interface Rail { w: Wall; u0: number; u1: number; y: number; out: number }
export function slabs(v: Volume): { rails: Rail[]; solid: Rail[] } {
  const res = { rails: [] as Rail[], solid: [] as Rail[] }
  const wants = v.style === STYLE.balconero || (v.style === STYLE.racional && v.seed % 5 < 2)
  if (!wants || !(v.flags & FLAG.balconies)) return res
  const rng = seeded(v.seed * 77 + 5)
  const deep = 1 + rng() * 0.5
  const mode = Math.floor(rng() * 3)
  const list = rng() < 0.5 ? res.solid : res.rails
  for (const w of wallsOf(v)) {
    if (w.face !== FACE.front || w.len < 4.2) continue
    const bw = w.len / w.bays
    const first = v.base > 0 ? Math.round((v.base - SPECS[v.style].ground) / SPECS[v.style].floor) : 0
    for (let f = first; f < v.floors; f++) {
      const y = SPECS[v.style].ground + SPECS[v.style].floor * f
      const spans = mode === 0 || w.bays < 3 ? [[0.35, w.len - 0.35]] : mode === 1 ? [[0.35, bw * Math.floor(w.bays / 2) - 0.2], [bw * Math.ceil(w.bays / 2) + 0.2, w.len - 0.35]] : Array.from({ length: Math.ceil(w.bays / 2) }, (_, i) => [bw * ((i * 2 + (f % 2)) % w.bays) + 0.15, bw * (((i * 2 + (f % 2)) % w.bays) + 1) - 0.15])
      for (const [u0, u1] of spans) if (u1 - u0 > 1) list.push({ w, u0, u1, y, out: deep })
    }
  }
  return res
}
function balconies(m: Mesher, v: Volume) {
  const { rails, solid } = slabs(v)
  m.set({ ...plain(v, v.seed % 3 ? v.wall : v.trim), dirt: Math.min(255, v.dirt + 40) })
  for (const s of rails) block(m, s.w, s.u0, s.u1, s.y - 0.14, s.y + 0.03, s.out)
  for (const s of solid) parapetBalcony(m, s)
}
function parapetBalcony(m: Mesher, { w, u0, u1, y, out }: Rail) {
  const [top, t] = [y + 0.98, 0.1]
  const n = [w.nx, 0, w.nz] as const
  m.quad(on(w, u0, y - 0.14, out), on(w, u1, y - 0.14, out), on(w, u1, top, out), on(w, u0, top, out), n, [u0, y, u1, y, u1, y + 1.1, u0, y + 1.1])
  m.quad(on(w, u1, y - 0.14, out), on(w, u1, y - 0.14), on(w, u1, top), on(w, u1, top, out), [w.tx, 0, w.tz], [0, y, out, y, out, y + 1.1, 0, y + 1.1])
  m.quad(on(w, u0, y - 0.14), on(w, u0, y - 0.14, out), on(w, u0, top, out), on(w, u0, top), [-w.tx, 0, -w.tz], [0, y, out, y, out, y + 1.1, 0, y + 1.1])
  m.quad(on(w, u0, y - 0.14), on(w, u1, y - 0.14), on(w, u1, y - 0.14, out), on(w, u0, y - 0.14, out), [0, -1, 0], [u0, 0, u1, 0, u1, out, u0, out])
  m.quad(on(w, u0, y + 0.02, out), on(w, u1, y + 0.02, out), on(w, u1, y + 0.02), on(w, u0, y + 0.02), [0, 1, 0], [u0, 0, u1, 0, u1, out, u0, out])
  m.quad(on(w, u1, y, out - t), on(w, u0, y, out - t), on(w, u0, top, out - t), on(w, u1, top, out - t), [-w.nx, 0, -w.nz], [u0, y, u1, y, u1, y + 1, u0, y + 1])
  m.quad(on(w, u0, top, out), on(w, u1, top, out), on(w, u1, top, out - t), on(w, u0, top, out - t), [0, 1, 0], [u0, 0, u1, 0, u1, t, u0, t])
}

function dormers(m: Mesher, v: Volume, w: Wall) {
  const bw = w.len / w.bays
  if (w.len < 4) return
  for (let b = 0; b < w.bays; b++) {
    const u = (b + 0.5) * bw
    const [y0, y1, z] = [v.top + 0.25, v.top + MANSARD - 0.35, -0.12]
    m.set({ ...lookOf(v, FACE.front, 1.5, 1), ground: 0, floor: y1 - y0, h: 99, floors: 1, flags: 0, color: v.trim, style: STYLE.ph, layer: LAYER.plaster })
    m.quad(on(w, u - 0.75, y0, z), on(w, u + 0.75, y0, z), on(w, u + 0.75, y1, z), on(w, u - 0.75, y1, z), [w.nx, 0, w.nz], [0, -0.35, 1.5, -0.35, 1.5, y1 - y0 - 0.35, 0, y1 - y0 - 0.35])
    m.set(plain(v, v.trim))
    for (const s of [-1, 1]) {
      const [near, far] = s > 0 ? [z, z - 1.1] : [z - 1.1, z]
      m.quad(on(w, u + 0.75 * s, y0, near), on(w, u + 0.75 * s, y0, far), on(w, u + 0.75 * s, y1, far), on(w, u + 0.75 * s, y1, near), [w.tx * s, 0, w.tz * s], [0, y0, 1.1, y0, 1.1, y1, 0, y1])
    }
    m.set({ ...plain(v, v.roof), dirt: 60 })
    block(m, w, u - 0.92, u + 0.92, y1, y1 + 0.16, z + 0.2, z - 1.3)
  }
}

/** Galería de madera del conventillo: piso, pies derechos y alero de chapa. */
function gallery(m: Mesher, v: Volume, w: Wall): void {
  const spec = SPECS[v.style]
  const rng = seeded(v.seed + 900)
  const wood = pick(rng, [0x6b4a30, 0x7a5a3c, v.trim])
  const [u0, u1, out] = [0.15, w.len - 0.15, 1.05]
  for (let f = 0; f < v.floors; f++) {
    const y = spec.ground + spec.floor * f
    m.set(plain(v, wood))
    block(m, w, u0, u1, y - 0.16, y, out)
    const n = Math.max(2, Math.round((u1 - u0) / 2.2))
    for (let i = 0; i <= n; i++) { const u = u0 + 0.06 + ((u1 - u0 - 0.12) * i) / n; block(m, w, u - 0.05, u + 0.05, y, y + spec.floor - 0.3, out - 0.02, out - 0.12) }
  }
  const y = v.top - 0.3
  m.set({ ...roofLook(v, ROOF.chapa), w: w.len })
  const n: [number, number, number] = [w.nx * 0.3, 0.95, w.nz * 0.3]
  m.quad(on(w, u0 - 0.1, y, out + 0.25), on(w, u1 + 0.1, y, out + 0.25), on(w, u1 + 0.1, y + 0.4, 0), on(w, u0 - 0.1, y + 0.4, 0), n, [0, 0, w.len, 0, w.len, 1.3, 0, 1.3])
  m.quad(on(w, u1 + 0.1, y - 0.02, out + 0.25), on(w, u0 - 0.1, y - 0.02, out + 0.25), on(w, u0 - 0.1, y + 0.38, 0), on(w, u1 + 0.1, y + 0.38, 0), [-n[0], -0.95, -n[2]], [0, 0, w.len, 0, w.len, 1.3, 0, 1.3])
}
export const hasGallery = (v: Volume): boolean => v.style === STYLE.chapa && v.floors > 0 && v.seed % 10 < 6 && v.street

/** Todo lo que sobresale de los frentes. */
export function trims(m: Mesher, v: Volume) {
  if (v.style === STYLE.muro) return
  const gal = hasGallery(v)
  for (const w of wallsOf(v)) {
    if (w.face !== FACE.front || w.len < 1.2) continue
    mouldings(m, v, w)
    pilasters(m, v, w)
    if (v.shape === 'mansard') dormers(m, v, w)
    if (gal && w.i === v.main && w.len > 4) gallery(m, v, w)
  }
  balconies(m, v)
}
