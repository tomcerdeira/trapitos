import * as THREE from 'three'
import type { Block, City, Edge } from '../city'
import { hash } from './noise'
import { type Side, outlineOf } from './outline'
import { edgeOfSide } from './placement'
import { type Finish, GLOW, box, finish, join } from './shape'
import { glyph } from './signAtlas'
import { polesOf } from './poles'

const BLUE: Finish = { color: '#0b2f63', rough: 0.35 }
const LINE = 0.17
const BLADE_H = 0.25
const SIZE_MAX = 1.35
const CABLE: Finish = { color: '#0e0f10', rough: 0.8, glow: GLOW.cable }

/** Un renglón de letras centrado en el origen, mirando a +z. */
function lettering(text: string, height: number, width: number, bg: string): { g: THREE.BufferGeometry; w: number } | null {
  const list = [...text].map((c) => glyph(c))
  const total = list.reduce((s, q) => s + q.w, 0) * height
  if (!list.length || !total) return null
  const k = Math.min(1, width / total)
  const [pos, uv, idx]: number[][] = [[], [], []]
  let x = (-total * k) / 2
  list.forEach((q, i) => {
    const w = q.w * height * k
    pos.push(x, -height / 2, 0, x + w, -height / 2, 0, x, height / 2, 0, x + w, height / 2, 0)
    uv.push(q.u0, q.v0, q.u1, q.v0, q.u0, q.v1, q.u1, q.v1)
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3)
    x += w
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
  g.setIndex(idx)
  const out = finish(g, { color: bg, rough: 0.35, glow: GLOW.text })
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return { g: out, w: total * k }
}

/** Chapa azul con el nombre de los dos lados, paralela a su calle. */
function blade(name: string, x: number, y: number, z: number, dx: number, dz: number): THREE.BufferGeometry[] {
  const text = lettering(name.toUpperCase(), LINE, SIZE_MAX, BLUE.color)
  if (!text) return []
  const w = text.w + 0.12
  const turn = Math.atan2(-dz, dx)
  const [cx, cz] = [x + dx * (w / 2 + 0.03), z + dz * (w / 2 + 0.03)]
  const back = text.g.clone()
  const place = (g: THREE.BufferGeometry, spin: number) => g.translate(0, 0, 0.0115).rotateY(turn + spin).translate(cx, y, cz)
  return [box([w, BLADE_H, 0.02], [cx, y, cz], BLUE, [0, turn, 0]), place(text.g, 0), place(back, Math.PI)]
}

export function cornerSigns(city: City, b: Block, nameOf: (e: Edge) => string): THREE.BufferGeometry | null {
  const o = outlineOf(city, b)
  const parts: THREE.BufferGeometry[] = []
  o.sides.forEach((s, i) => {
    const q: Side = o.sides[(i + 1) % o.sides.length]
    if (!s.cornerB || s.len <= 9 || q.len <= 9) return
    const l = Math.hypot(s.nx + q.nx, s.nz + q.nz) || 1
    const w = Math.min(s.walk, q.walk) - 0.55
    const [x, z] = [q.ax + ((s.nx + q.nx) / l) * w, q.az + ((s.nz + q.nz) / l) * w]
    const [e, f] = [edgeOfSide(city, b, s), edgeOfSide(city, b, q)]
    if (e) parts.push(...blade(nameOf(e), x, 2.93, z, -s.dx, -s.dz))
    if (f) parts.push(...blade(nameOf(f), x, 2.64, z, q.dx, q.dz))
  })
  return parts.length ? join(parts) : null
}

type P = readonly [number, number, number]
interface Strand { a: P; b: P; sag: number }
const SPANS = 12
const THICK = 0.011
/** Todos los cables de una cuadra en una sola malla: prismas de tres caras. */
function cables(strands: Strand[]): THREE.BufferGeometry {
  const [pos, normal, idx]: number[][] = [[], [], []]
  for (const { a, b, sag } of strands) {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    const [sx, sz] = [-(b[2] - a[2]) / len, (b[0] - a[0]) / len]
    const base = pos.length / 3
    for (let i = 0; i <= SPANS; i++) {
      const u = i / SPANS
      const y = a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u)
      for (const [side, up] of [[0, 1], [0.87, -0.5], [-0.87, -0.5]]) {
        pos.push(a[0] + (b[0] - a[0]) * u + sx * side * THICK, y + up * THICK, a[2] + (b[2] - a[2]) * u + sz * side * THICK)
        normal.push(sx * side, up, sz * side)
      }
      if (i === SPANS) continue
      for (let k = 0; k < 3; k++) {
        const [p, q] = [base + i * 3 + k, base + i * 3 + ((k + 1) % 3)]
        idx.push(p, q, p + 3, q, q + 3, p + 3)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(idx)
  return finish(g, CABLE)
}

export function edgeCables(city: City, e: Edge): THREE.BufferGeometry | null {
  const poles = polesOf(city, e)
  if (!poles.length) return null
  const strands: Strand[] = []
  const on = (p: { x: number; z: number }, off: number, y: number): P => [p.x - e.dz * off, y, p.z + e.dx * off]
  for (let i = 0; i + 1 < poles.length; i++) for (const [off, y] of [[-0.65, 8.2], [-0.3, 8.2], [0.3, 8.2], [0.65, 8.2], [0.06, 6.9], [0.1, 6.5]]) {
    strands.push({ a: on(poles[i], off, y), b: on(poles[i + 1], off, y), sag: 0.35 + hash(e.id + i * 3 + off) * 0.5 })
  }
  for (const [i, p] of poles.entries()) {
    const across = e.width / 2 - e.shift
    const far = city.pointOn(e, p.t + (hash(e.id + i) - 0.5) * 16, across)
    const near = city.pointOn(e, p.t + 4 * (hash(e.id * 3 + i) - 0.5), -e.width / 2 - e.shift)
    strands.push({ a: [p.x, 7, p.z], b: [far.x, 5.2 + hash(i + e.id) * 1.6, far.z], sag: 0.55 }, { a: [p.x, 6.7, p.z], b: [near.x, 4.6, near.z], sag: 0.12 })
  }
  return cables(strands)
}
