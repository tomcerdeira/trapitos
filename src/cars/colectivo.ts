import * as THREE from 'three'
import { bust } from './bust'
import { drawSign, LINES, liverySheet, SHEET } from './fileteado'
import { type Cell, KIND, type Look, Soup } from './soup'
import { finish, type VehicleModel, type WheelSpot } from './vehicles'

// Colectivo de los setenta, trompa redonda y carrocería de chapa, armado sobre una planta redondeada.
const [L, W, H] = [9.2, 2.42, 2.92]
const [SILL, TOP] = [0.46, 2.36]
const WHEEL = { front: 3.02, rear: -2.1, r: 0.47 }
/** Centro del paño entre ruedas: ahí va el dibujo. */
const ART = -0.05
const GLASS_Y: [number, number] = [1.5, 2.26]
const CHROME: Look = { color: '#dcdfe2', rough: 0.16, metal: 0.95 }
const RUBBER: Look = { color: '#0d0d0e', rough: 0.8 }

/** Planta: s en metros alrededor del coche, desde el fondo derecho hacia la trompa. */
const NOSE = 1.05
const TAIL = 0.6
const FLAT = L - NOSE - TAIL
const FRONT = 3.6
const REAR = 3
const ROUND = FLAT * 2 + FRONT + REAR
function plan(s: number): { x: number; z: number } {
  const p = ((s % ROUND) + ROUND) % ROUND
  const cap = (t: number, depth: number, n: number) => {
    const a = (t - 0.5) * Math.PI
    const c = Math.abs(Math.cos(a)) ** (2 / n), q = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / n)
    return { q: q * (W / 2), d: c * depth }
  }
  if (p < FLAT) return { x: -W / 2, z: -L / 2 + TAIL + p }
  if (p < FLAT + FRONT) { const k = cap((p - FLAT) / FRONT, NOSE, 3.1); return { x: k.q, z: L / 2 - NOSE + k.d } }
  if (p < FLAT * 2 + FRONT) return { x: W / 2, z: L / 2 - NOSE - (p - FLAT - FRONT) }
  const k = cap((p - FLAT * 2 - FRONT) / REAR, TAIL, 3.4)
  return { x: -k.q, z: -L / 2 + TAIL - k.d }
}
/** Punto de la chapa: el techo se mete para adentro y el parabrisas cae para atrás. */
function skin(s: number, y: number, out = 0): THREE.Vector3 {
  const p = plan(s)
  const t = Math.max(0, (y - TOP) / (H - TOP))
  const inset = 0.62 * (1 - Math.sqrt(Math.max(0, 1 - t * t))) + Math.max(0, y - 1.44) * 0.05
  const [kx, kz] = [1 - (inset - out) / (W / 2), 1 - (inset - out) / (L / 2)]
  const nose = THREE.MathUtils.smoothstep(p.z, L / 2 - NOSE, L / 2)
  return new THREE.Vector3(p.x * kx, y, p.z * kz - nose * (Math.max(0, y - 1.42) * 0.24 + Math.max(0, 0.9 - y) * 0.12))
}
const arch = (z: number) => Math.max(SILL, ...[WHEEL.front, WHEEL.rear].map((c) => { const d = Math.abs(z - c); return d < 0.66 ? 0.44 + Math.sqrt(0.66 ** 2 - d * d) * 0.92 : 0 }))

interface Pane { s0: number; s1: number; y0: number; y1: number; r: number }
const sideAt = (z: number, left: boolean) => (left ? FLAT + FRONT + (L / 2 - NOSE - z) : z + L / 2 - TAIL)
function panes(): Pane[] {
  const out: Pane[] = []
  for (const left of [true, false]) for (let i = 0; i < 7; i++) {
    const z = 3.32 - i * 1.045
    if (!left && (i === 1 || i === 6)) continue
    const [a, b] = [sideAt(z, left), sideAt(z - 0.93, left)]
    out.push({ s0: Math.min(a, b), s1: Math.max(a, b), y0: GLASS_Y[0], y1: GLASS_Y[1], r: 0.12 })
  }
  const nose = FLAT + FRONT / 2
  out.push({ s0: nose - 1.32, s1: nose - 0.035, y0: 1.46, y1: 2.3, r: 0.14 }, { s0: nose + 0.035, s1: nose + 1.32, y0: 1.46, y1: 2.3, r: 0.14 })
  const back = FLAT * 2 + FRONT + REAR / 2
  out.push({ s0: back - 0.95, s1: back - 0.05, y0: 1.55, y1: 2.2, r: 0.14 }, { s0: back + 0.05, s1: back + 0.95, y0: 1.55, y1: 2.2, r: 0.14 })
  for (const z of [2.275, -2.95]) { const a = sideAt(z, false); out.push({ s0: a - 0.86, s1: a - 0.05, y0: 0.62, y1: 2.24, r: 0.08 }) }
  return out
}

/** Coordenada en la lámina: costados por z, trompa y cola por x. */
function sheetUv(s: number, p: THREE.Vector3): [number, number] {
  const nose = s > FLAT + 0.35 && s < FLAT + FRONT - 0.35
  const back = s > FLAT * 2 + FRONT + 0.3 && s < ROUND - 0.3
  const v = 1 - Math.min(back ? 2.6 : 2.985, Math.max(0.01, p.y)) / 3
  const px = nose ? SHEET.side + SHEET.front / 2 - (p.x / (W + 0.04)) * SHEET.front * -1 : back ? SHEET.side + SHEET.front + SHEET.rear / 2 - (p.x / (W + 0.04)) * SHEET.rear : SHEET.side / 2 + (p.x < 0 ? 1 : -1) * (p.z - ART) * 137
  return [px / SHEET.w, (v * (SHEET.row - 2) + 1) / (SHEET.row * 4)]
}
function mesh(tris: { s: number; y: number }[], out: number, uv: boolean): THREE.BufferGeometry {
  const [pos, map]: number[][] = [[], []]
  for (let i = 0; i < tris.length; i += 3) {
    const pts = [tris[i], tris[i + 1], tris[i + 2]]
    const mid = (pts[0].s + pts[1].s + pts[2].s) / 3
    for (const t of pts) {
      const p = skin(t.s, t.y, out)
      pos.push(p.x, p.y, p.z)
      map.push(...(uv ? sheetUv(mid, p) : [0, 0]))
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(map, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(tris.flatMap((t) => normal(t.s, t.y)), 3))
  return g
}
function normal(s: number, y: number): number[] {
  const e = 0.02
  const a = skin(s + e, y).sub(skin(s - e, y))
  const b = y > H - 0.03 ? new THREE.Vector3(0, 0, 1).cross(a).multiplyScalar(0) : skin(s, Math.min(H - 0.001, y + e)).sub(skin(s, y - e))
  const n = a.cross(b).normalize()
  return n.lengthSq() < 0.5 ? [0, 1, 0] : [n.x, n.y, n.z]
}

const spread = (list: number[], step: number) => list.sort((a, b) => a - b).flatMap((v, i) => {
  if (i === list.length - 1) return [v]
  const n = Math.max(1, Math.round((list[i + 1] - v) / step))
  return Array.from({ length: n }, (_, k) => v + ((list[i + 1] - v) * k) / n)
}).filter((v, i, l) => !i || v - l[i - 1] > 1e-4)

function shell(holes: Pane[]): THREE.BufferGeometry {
  const cols = spread([0, FLAT, FLAT + FRONT, FLAT * 2 + FRONT, ROUND, ...holes.flatMap((h) => [h.s0, h.s1])], 0.16)
  const rows = spread([0, 0.5, 1.15, ...new Set(holes.flatMap((h) => [h.y0, h.y1])), TOP, 2.6, 2.75, 2.85, H - 0.02, H], 0.3)
  const yAt = (s: number, y: number) => { const low = arch(plan(s).z); return y < 1.15 ? low + (y / 1.15) * (1.15 - low) : y }
  const tris: { s: number; y: number }[] = []
  for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < rows.length - 1; j++) {
    const [s0, s1, y0, y1] = [cols[i], cols[i + 1], rows[j], rows[j + 1]]
    const [cs, cy] = [(s0 + s1) / 2, (y0 + y1) / 2]
    if (holes.some((h) => cs > h.s0 && cs < h.s1 && cy > h.y0 && cy < h.y1)) continue
    const q = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([s, y]) => ({ s, y: yAt(s, y) }))
    tris.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
  for (const h of holes) for (const [cs, cy, ds, dy] of [[h.s0, h.y0, 1, 1], [h.s1, h.y0, -1, 1], [h.s1, h.y1, -1, -1], [h.s0, h.y1, 1, -1]]) for (let k = 0; k < 5; k++) {
    const at = (a: number) => ({ s: cs + ds * h.r * (1 - Math.cos(a)), y: cy + dy * h.r * (1 - Math.sin(a)) })
    tris.push({ s: cs, y: cy }, at((k / 5) * (Math.PI / 2)), at(((k + 1) / 5) * (Math.PI / 2)))
  }
  return mesh(tris, 0, true)
}
const outline = (h: Pane, out: number): THREE.Vector3[] => {
  const pts: THREE.Vector3[] = []
  const corner = (s: number, y: number, a0: number) => { for (let k = 0; k <= 4; k++) { const a = a0 + (k / 4) * (Math.PI / 2); pts.push(skin(s + Math.cos(a) * h.r, y + Math.sin(a) * h.r, out)) } }
  const line = (s0: number, s1: number, y: number) => { for (let k = 1; k < 4; k++) pts.push(skin(s0 + ((s1 - s0) * k) / 4, y, out)) }
  corner(h.s1 - h.r, h.y1 - h.r, 0)
  line(h.s1 - h.r, h.s0 + h.r, h.y1)
  corner(h.s0 + h.r, h.y1 - h.r, Math.PI / 2)
  corner(h.s0 + h.r, h.y0 + h.r, Math.PI)
  line(h.s0 + h.r, h.s1 - h.r, h.y0)
  corner(h.s1 - h.r, h.y0 + h.r, Math.PI * 1.5)
  return pts
}
const tube = (pts: THREE.Vector3[], r: number, closed = false, sides = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), pts.length + 4, r, sides, closed)
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const ring = (y: number, r: number, look: Look, out: number, s0 = 0, s1 = ROUND) => {
  const n = Math.ceil((s1 - s0) / 0.2)
  return [tube(Array.from({ length: n + 1 }, (_, i) => skin(s0 + ((s1 - s0) * i) / n, y, out)), r, false, 6), look] as const
}

function trims(b: Soup, holes: Pane[]) {
  for (const h of holes) b.add(tube(outline(h, 0.004), h.y0 < 1 ? 0.016 : 0.02, true), h.s0 > FLAT && h.s1 < FLAT + FRONT ? RUBBER : CHROME)
  for (const [y, r] of [[1.455, 0.014], [2.45, 0.013]]) b.add(...ring(y, r, CHROME, 0.006))
  b.add(...ring(0.5, 0.075, CHROME, 0.1, FLAT + 0.15, FLAT + FRONT - 0.15)).add(...ring(0.62, 0.028, CHROME, 0.12, FLAT + 0.5, FLAT + FRONT - 0.5))
  b.add(...ring(0.52, 0.07, CHROME, 0.07, FLAT * 2 + FRONT + 0.1, ROUND - 0.1))
  for (const x of [-1, 1]) for (const z of [WHEEL.front, WHEEL.rear]) {
    const pts = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return new THREE.Vector3(x * (W / 2 + 0.012), 0.44 + Math.sin(a) * 0.61, z + Math.cos(a) * 0.66) })
    b.add(tube(pts, 0.024, false, 6), CHROME).add(new THREE.CircleGeometry(0.66, 18, 0, Math.PI).rotateY(Math.PI / 2), RUBBER, at(x * 0.76, 0.44, z)).add(new THREE.CylinderGeometry(0.64, 0.64, 0.42, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), RUBBER, at(x * (W / 2 - 0.23), 0.44, z, 0, 0, 0))
  }
  b.add(box(W * 0.8, 0.22, L * 0.86), RUBBER, at(0, 0.52, -0.2))
}
/** Trompa: parrilla cromada con estrella, faros redondos, viseras y espejos. */
function nose(b: Soup) {
  const z = L / 2
  b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32).scale(1, 1, 0.5).rotateX(Math.PI / 2), { color: '#0b0b0c', rough: 0.6 }, at(0, 0.88, z - 0.005))
  for (let i = 0; i < 7; i++) { const y = 0.72 + i * 0.053; const w = 0.8 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.88) / 0.23) ** 2)); b.add(new THREE.CapsuleGeometry(0.012, w, 3, 6).rotateZ(Math.PI / 2), CHROME, at(0, y, z + 0.02)) }
  b.add(new THREE.TorusGeometry(0.42, 0.024, 8, 36).scale(1, 0.52, 1), CHROME, at(0, 0.88, z + 0.012))
  b.add(new THREE.TorusGeometry(0.085, 0.01, 6, 24), CHROME, at(0, 0.88, z + 0.045))
  for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(0.016, 0.085, 4).translate(0, 0.042, 0), CHROME, at(0, 0.88, z + 0.045, 0, 0, (i / 3) * Math.PI * 2))
  for (const x of [-0.78, 0.78]) {
    const zz = z - 0.1
    b.add(new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateX(Math.PI / 2), { color: '#f2f4f2', rough: 0.08, kind: KIND.head }, at(x, 0.86, zz + 0.05))
    b.add(new THREE.TorusGeometry(0.14, 0.026, 8, 26), CHROME, at(x, 0.86, zz + 0.05))
    b.add(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 22).rotateX(Math.PI / 2), { color: '#e9e4d6', rough: 0.3 }, at(x, 0.86, zz - 0.03))
    b.add(new THREE.SphereGeometry(0.05, 12, 8), { color: '#e07a10', rough: 0.15, kind: KIND.turn }, at(x * 1.19, 1.08, zz - 0.1))
    b.add(new THREE.SphereGeometry(0.035, 10, 6), { color: '#ff9a20', rough: 0.2, kind: KIND.sign }, at(x * 0.95, 2.62, z - 0.42))
    const arm = [new THREE.Vector3(x * 1.42, 2.1, z - 0.62), new THREE.Vector3(x * 1.78, 2.12, z - 0.3), new THREE.Vector3(x * 1.78, 1.96, z - 0.27)]
    b.add(tube(arm, 0.012), CHROME).add(new THREE.CapsuleGeometry(0.09, 0.17, 4, 12).scale(1, 1, 0.3), { color: '#1a1b1d', rough: 0.4 }, at(x * 1.78, 1.86, z - 0.27)).add(new THREE.CapsuleGeometry(0.078, 0.16, 4, 12).scale(1, 1, 0.1), { color: '#cfe0ea', rough: 0.03, metal: 1 }, at(x * 1.78, 1.86, z - 0.295))
    b.add(tube([skin(FLAT + FRONT / 2 + Math.sign(x) * 0.65, 1.47, 0.03), skin(FLAT + FRONT / 2 + Math.sign(x) * 0.35, 1.95, 0.03)], 0.008), RUBBER)
  }
}
function stern(b: Soup) {
  const z = -L / 2
  for (const x of [-0.86, 0.86]) {
    const spots = [[0.92, KIND.tail, '#a30f0c'], [0.8, KIND.turn, '#e07a10'], [0.69, KIND.reverse, '#e8e8e4']] as const
    for (const [y, kind, color] of spots) b.add(new THREE.SphereGeometry(0.062, 16, 8).scale(1, 1, 0.45), { color, rough: 0.15, kind }, at(x, y, z + 0.055)).add(new THREE.TorusGeometry(0.064, 0.01, 6, 20), CHROME, at(x, y, z + 0.05))
  }
  for (const x of [0.32, 0.62]) b.add(tube([new THREE.Vector3(x, 1.5, z - 0.06), new THREE.Vector3(x, 2.4, z - 0.02), new THREE.Vector3(x, 2.85, z + 0.42)], 0.013), CHROME)
  for (let i = 0; i < 4; i++) b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 6).rotateZ(Math.PI / 2), CHROME, at(0.47, 1.6 + i * 0.25, z - 0.045))
  b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10).rotateX(Math.PI / 2), { color: '#5b5046', rough: 0.6, metal: 0.6 }, at(0.72, 0.36, z + 0.1))
}
function cabin(b: Soup) {
  const vinyl: Look = { color: '#7a1f1a', rough: 0.42, kind: KIND.cabin }
  const wall: Look = { color: '#b9b7a4', rough: 0.7, kind: KIND.cabin }
  b.add(box(W - 0.2, 0.05, L - 1.1), { color: '#3a3833', rough: 0.85, kind: KIND.cabin }, at(0, 0.7, -0.15))
  b.add(box(W - 0.5, 0.03, L - 1.8), { ...wall, color: '#e9e4d0' }, at(0, 2.52, -0.2))
  for (const x of [-0.45, 0.45]) b.add(box(0.12, 0.03, L - 2.6), { color: '#fff8e0', kind: KIND.sign }, at(x, 2.5, -0.3))
  // La pared interior deja libres las puertas y los pasarruedas.
  for (const [x, z0, z1] of [[1, -4.05, 3.65], [-1, 2.32, 3.65], [-1, -2.88, 1.36]]) b.add(box(0.03, 0.36, z1 - z0), wall, at(x * (W / 2 - 0.05), 1.29, (z0 + z1) / 2))
  for (const x of [-1, 1]) b.add(new THREE.CylinderGeometry(0.014, 0.014, L - 2.6, 6).rotateX(Math.PI / 2), CHROME, at(x * 0.42, 2.26, -0.3))
  for (const z of [1.8, -3.4]) for (const [x, y] of [[-1.02, 0.36], [-0.8, 0.54]]) b.add(box(0.3, 0.05, 0.84), RUBBER, at(x, y, z))
  const shirts = ['#28425f', '#8a6b43', '#a03f4a', '#50694a', '#c9c2b2']
  for (let i = 0; i < 7; i++) for (const x of [-0.8, 0.8]) {
    const z = 2.1 - i * 0.86
    if (x < 0 && (i === 0 || i === 6)) continue
    b.add(new THREE.CapsuleGeometry(0.06, 0.62, 2, 7).rotateZ(Math.PI / 2).scale(1, 0.9, 2.6), vinyl, at(x, 1.1, z)).add(new THREE.CapsuleGeometry(0.06, 0.62, 2, 7).rotateZ(Math.PI / 2).scale(1, 4.4, 0.9), vinyl, at(x, 1.42, z - 0.24, -0.1))
    b.add(new THREE.TorusGeometry(0.33, 0.014, 4, 10, Math.PI), CHROME, at(x, 1.62, z - 0.27))
    if ((i * 5 + (x > 0 ? 2 : 0)) % 7 < 4) b.append(bust(shirts[(i + (x > 0 ? 2 : 0)) % 5], i, KIND.cabin).move((a, c, d) => [a + x + 0.12, c + 1.86, d + z - 0.02]))
  }
  b.add(new THREE.TorusGeometry(0.24, 0.018, 8, 26).rotateX(-1.0), RUBBER, at(0.62, 1.5, 3.62)).add(box(0.62, 0.35, 0.8), { color: '#1c1c1e', rough: 0.5 }, at(0, 0.98, 3.7))
}
function wheel(): Soup {
  const s = new Soup()
  const tyre = [[0.55, -0.12], [0.94, -0.13], [1, -0.08], [1, 0.08], [0.94, 0.13], [0.55, 0.12]].map(([x, y]) => new THREE.Vector2(x, y * 2))
  s.add(new THREE.LatheGeometry(tyre, 26).rotateZ(-Math.PI / 2), { color: '#101011', rough: 0.9 })
  const rim = [[0.02, 0.2], [0.16, 0.2], [0.2, 0.1], [0.4, 0.02], [0.52, 0.2], [0.58, 0.25]].map(([x, y]) => new THREE.Vector2(x, y))
  s.add(new THREE.LatheGeometry(rim, 24).rotateZ(-Math.PI / 2), { color: '#d8d2c4', rough: 0.35, metal: 0.3 })
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.add(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 6).rotateZ(Math.PI / 2), CHROME, at(0.17, Math.cos(a) * 0.27, Math.sin(a) * 0.27)) }
  return s
}

export function buildColectivo(): VehicleModel {
  const sheet = liverySheet()
  const g = sheet.getContext('2d', { willReadFrequently: true })!
  // El cartel ocupa el rincón del techo en la zona de la cola, que nunca se ve de cerca.
  const [sx, sw, sh] = [SHEET.side + SHEET.front + 4, SHEET.rear - 8, 46]
  LINES.forEach((l, i) => drawSign(g, l, sx, i * SHEET.row + 2, sw, sh))
  const pixels = g.getImageData(0, 0, sheet.width, sheet.height)
  const holes = panes()
  const [body, glass] = [new Soup(), new Soup()]
  body.add(shell(holes), { paint: 1, rough: 0.36, metal: 0.05 }, undefined, [0, 0, 1, 1])
  trims(body, holes)
  nose(body)
  stern(body)
  cabin(body)
  const cell: Cell = [sx / SHEET.w, 2 / (SHEET.row * 4), sw / SHEET.w, sh / (SHEET.row * 4)]
  const board = new THREE.PlaneGeometry(1.24, 0.24)
  board.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 1 - a[i] })
  body.add(board, { rough: 0.3, kind: KIND.sign }, at(0, 2.5, L / 2 - 0.36, -0.1), cell).add(box(1.32, 0.31, 0.2), CHROME, at(0, 2.5, L / 2 - 0.475, -0.1))
  for (const h of holes) {
    const n = Math.max(2, Math.round((h.s1 - h.s0) / 0.2))
    const tris = Array.from({ length: n }, (_, i) => { const [a, b] = [h.s0 + ((h.s1 - h.s0) * i) / n, h.s0 + ((h.s1 - h.s0) * (i + 1)) / n]; return [{ s: a, y: h.y0 }, { s: b, y: h.y0 }, { s: b, y: h.y1 }, { s: a, y: h.y0 }, { s: b, y: h.y1 }, { s: a, y: h.y1 }] }).flat()
    glass.add(mesh(tris, -0.012, false))
  }
  const map = new THREE.CanvasTexture(sheet)
  map.flipY = false
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const spots: WheelSpot[] = [true, false].flatMap((steer) => [1.02, -1.02].map((x) => ({ x, y: WHEEL.r, z: steer ? WHEEL.front : WHEEL.rear, r: WHEEL.r, steer })))
  const sample = (u: number, v: number): [number, number, number] => {
    const i = (Math.min(sheet.height - 1, Math.floor(v * sheet.height)) * sheet.width + Math.min(sheet.width - 1, Math.floor(u * sheet.width))) * 4
    return [0, 1, 2].map((k) => (pixels.data[i + k] / 255) ** 2.2) as [number, number, number]
  }
  return finish('colectivo', { body, glass, atlas: null, map, sample, height: H, len: L, width: W, wheels: spots, wheel: { soup: wheel(), r: 1 }, livery: 'dibujo', tint: '#101a1c', alpha: 0.3, seat: [0.62, 1.95, 3.1], farCell: 0.2 })
}
