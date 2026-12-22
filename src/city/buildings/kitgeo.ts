import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from '../../rules'
import type { KitType } from './kitplan'

type Geo = THREE.BufferGeometry
/** Pinta una pieza con color de vértice. Valores mayores a 1.5 brillan de noche. */
function paint(g: Geo, color: THREE.ColorRepresentation = '#fff', glow = 1): Geo {
  const c = new THREE.Color(color).multiplyScalar(glow)
  const flat = g.index ? g.toNonIndexed() : g
  const n = flat.attributes.position.count
  flat.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3))
  return flat
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color?: THREE.ColorRepresentation, glow?: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, glow)
const join = (parts: Geo[]): Geo => mergeGeometries(parts.map((p) => { const g = p.index ? p.toNonIndexed() : p; if (!g.attributes.color) paint(g); return g }))!

/** Cuadrilátero a, b, c, d en sentido antihorario. */
function quad(a: number[], b: number[], c: number[], d: number[], color?: THREE.ColorRepresentation): Geo {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2))
  g.computeVertexNormals()
  return paint(g, color)
}
const side = (x: number, y0: number, y1: number): Geo => quad([x, y0, 0], [x, y0, 1], [x, y1, 1], [x, y1, 0])

const card = () => join([quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 1, 1], [-0.5, 1, 1]), side(-0.5, 0, 1), side(0.5, 0, 1)])
const handrail = () => join([quad([-0.5, 0.94, 1], [0.5, 0.94, 1], [0.5, 1, 1], [-0.5, 1, 1]), quad([-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 0.93], [-0.5, 1, 0.93]), side(-0.5, 0.94, 1), side(0.5, 0.94, 1), quad([-0.5, 0.03, 1.01], [0.5, 0.03, 1.01], [0.5, 0.07, 1.01], [-0.5, 0.07, 1.01])])
/** Losa con moldura abajo: solo las caras que se ven. */
const balcony = () => join([
  quad([-0.5, -0.1, 1], [0.5, -0.1, 1], [0.5, 0, 1], [-0.5, 0, 1]), quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0], [-0.5, 0, 0]), quad([0.5, -0.1, 1], [0.5, -0.1, 0], [0.5, 0, 0], [0.5, 0, 1]), quad([-0.5, -0.1, 0], [-0.5, -0.1, 1], [-0.5, 0, 1], [-0.5, 0, 0]),
  quad([-0.48, -0.2, 0.9], [0.48, -0.2, 0.9], [0.5, -0.1, 1], [-0.5, -0.1, 1], '#dcdcdc'), quad([0.48, -0.2, 0.9], [0.48, -0.2, 0], [0.5, -0.1, 0], [0.5, -0.1, 1], '#dcdcdc'), quad([-0.48, -0.2, 0], [-0.48, -0.2, 0.9], [-0.5, -0.1, 1], [-0.5, -0.1, 0], '#dcdcdc'), quad([-0.48, -0.2, 0], [0.48, -0.2, 0], [0.48, -0.2, 0.9], [-0.48, -0.2, 0.9], '#d0d0d0'),
])

function corbel(): Geo {
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.lineTo(0.92, 0); s.lineTo(0.92, -0.1); s.bezierCurveTo(0.7, -0.12, 0.62, -0.16, 0.5, -0.27); s.bezierCurveTo(0.4, -0.38, 0.2, -0.4, 0.14, -0.55); s.lineTo(0, -0.6)
  return join([new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 3 }).rotateY(-Math.PI / 2).translate(0.08, 0, 0)])
}

function windowBars(): Geo {
  const n = 9
  const parts = Array.from({ length: n + 1 }, (_, i) => box(0.016, 1, 0.016, -0.5 + i / n, 0.5, 0.1))
  for (const y of [0.015, 0.2, 0.5, 0.8, 0.985]) parts.push(box(1.02, 0.018, 0.02, 0, y, 0.1))
  for (const x of [-0.5, 0.5]) for (const y of [0.015, 0.985]) parts.push(box(0.02, 0.018, 0.1, x, y, 0.05))
  for (const x of [-0.25, 0.25]) parts.push(paint(new THREE.TorusGeometry(0.09, 0.008, 4, 14).scale(1, 0.62, 1).translate(x, 0.65, 0.1)))
  return join(parts)
}
function acUnit(): Geo {
  return join([
    box(0.82, 0.56, 0.3, 0, 0.28, 0.2), paint(new THREE.CircleGeometry(0.22, 12).translate(-0.12, 0.28, 0.352), '#2a2c2e'), paint(new THREE.RingGeometry(0.1, 0.12, 8).translate(-0.12, 0.28, 0.356), '#8c8c88'),
    box(0.44, 0.012, 0.012, -0.12, 0.28, 0.358, '#77797a'), box(0.012, 0.44, 0.012, -0.12, 0.28, 0.358, '#77797a'), box(0.05, 0.04, 0.42, -0.3, -0.02, 0.21, '#4c4e50'), box(0.05, 0.04, 0.42, 0.3, -0.02, 0.21, '#4c4e50'), box(0.03, 0.9, 0.03, 0.45, 0.5, 0.03, '#b9b7b0'),
  ])
}
function awning(): Geo {
  const n = 14
  const parts: Geo[] = []
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [-0.5 + i / n, -0.5 + (i + 1) / n]
    const c = i % 2 ? '#ffffff' : '#b9b9b9'
    parts.push(quad([x0, -0.42, 1], [x1, -0.42, 1], [x1, 0, 0], [x0, 0, 0], c), quad([x0, -0.6, 1], [x1, -0.6, 1], [x1, -0.42, 1], [x0, -0.42, 1], c), quad([x0, -0.6, 1], [(x0 + x1) / 2, -0.66, 1], [(x0 + x1) / 2, -0.66, 1], [x1, -0.6, 1], c))
  }
  for (const x of [-0.5, 0.5]) parts.push(quad([x, -0.42, 0.98], [x, -0.42, 0.98], [x, 0, 0], [x, -0.42, 0], '#a8a8a8'))
  return join(parts)
}
function lantern(): Geo {
  const iron = '#17191b'
  return join([
    box(0.05, 0.3, 0.03, 0, 0.1, 0.015, iron), box(0.025, 0.025, 0.42, 0, 0.2, 0.21, iron), box(0.02, 0.1, 0.02, 0, 0.15, 0.4, iron),
    paint(new THREE.CylinderGeometry(0.1, 0.065, 0.24, 6).translate(0, -0.03, 0.4), '#ffd9a0', 4), paint(new THREE.ConeGeometry(0.14, 0.11, 6).translate(0, 0.145, 0.4), iron), paint(new THREE.CylinderGeometry(0.07, 0.03, 0.05, 6).translate(0, -0.17, 0.4), iron),
  ])
}
function planter(): Geo {
  const rng = seeded(9)
  const parts = [paint(new THREE.CylinderGeometry(0.17, 0.12, 0.26, 8).translate(0, 0.13, 0), '#9b5a3c')]
  for (let i = 0; i < 26; i++) {
    const [a, l, up] = [rng() * 6.283, 0.2 + rng() * 0.34, 0.15 + rng() * 0.55]
    const [x, z] = [Math.sin(a), Math.cos(a)]
    const w = 0.06
    const green = ['#4c6b2c', '#5f7d36', '#3d5a2a', '#76903f'][i % 4]
    parts.push(quad([x * 0.05, 0.25, z * 0.05], [x * l * 0.6 - z * w, 0.25 + up * 0.7, z * l * 0.6 + x * w], [x * l, 0.25 + up, z * l], [x * l * 0.6 + z * w, 0.25 + up * 0.7, z * l * 0.6 - x * w], green))
  }
  return join(parts)
}
function clothesline(): Geo {
  const rng = seeded(12)
  const parts = [box(0.04, 1.9, 0.04, -1.9, 0.95, 0, '#6d6f70'), box(0.04, 1.9, 0.04, 1.9, 0.95, 0, '#6d6f70'), box(3.8, 0.012, 0.012, 0, 1.82, 0, '#d8d8d4')]
  let x = -1.7
  for (let i = 0; i < 7; i++) {
    const [w, h] = [0.3 + rng() * 0.35, 0.45 + rng() * 0.65]
    const sway = (rng() - 0.5) * 0.2
    parts.push(quad([x + 0.02, 1.8 - h, sway], [x + w, 1.8 - h, sway * 0.6], [x + w, 1.82, 0], [x, 1.82, 0], ['#ffffff', '#9fb8d4', '#e6b9a8', '#f4e6b4', '#b8cbb0', '#d9d4cc', '#6f86a8'][i]))
    x += w + 0.06
  }
  return join(parts)
}
function yagi(): Geo {
  const parts = [box(0.035, 3.2, 0.035, 0, 1.6, 0), box(0.02, 0.02, 1.3, 0, 3.05, 0.3)]
  for (let i = 0; i < 7; i++) parts.push(box(0.75 - i * 0.07, 0.014, 0.014, 0, 3.06, -0.3 + i * 0.19))
  return join(parts)
}
const satellite = () => join([box(0.04, 0.7, 0.04, 0, 0.35, 0, '#8c8c88'), paint(new THREE.SphereGeometry(0.75, 14, 4, 0, Math.PI * 2, 0, 0.5).scale(1, 0.7, 1).translate(0, -0.55, 0).rotateX(-0.9).rotateY(0.5).translate(0, 0.8, 0)), box(0.02, 0.02, 0.45, 0.12, 0.85, 0.25, '#777')])
/** Balaustres de un tramo de unos 2,6 m. */
function balusters(): Geo {
  const n = 9
  const profile = [[0.075, 0], [0.075, 0.07], [0.035, 0.11], [0.072, 0.27], [0.03, 0.45], [0.05, 0.54], [0.07, 0.62]].map(([r, y]) => new THREE.Vector2(r, y))
  return join(Array.from({ length: n }, (_, i) => new THREE.LatheGeometry(profile, 7).scale(1 / 2.6, 1, 1).translate(-0.5 + (i + 0.5) / n, 0, 0)))
}
/** Gabinete de gas, tablero de luz y portero eléctrico. */
const meters = () => join([
  box(0.46, 0.6, 0.07, 0, 0.3, 0.035), box(0.38, 0.52, 0.012, 0, 0.3, 0.076, '#d2d2d2'), ...[0.12, 0.17, 0.22].map((y) => box(0.26, 0.018, 0.012, 0, y, 0.086, '#3a3d3e')), box(0.03, 0.05, 0.02, 0.15, 0.32, 0.086, '#3a3d3e'),
  box(0.3, 0.4, 0.06, 0.06, 0.92, 0.03, '#c9c6bb'), box(0.22, 0.14, 0.01, 0.06, 0.98, 0.064, '#33404a'), box(0.03, 1.9, 0.03, -0.17, 1.6, 0.02, '#77797a'),
  box(0.13, 0.24, 0.03, 0.02, 1.32, 0.015, '#a88a4a'), ...[0, 1, 2].map((i) => box(0.022, 0.022, 0.012, 0.045, 1.26 + i * 0.05, 0.035, '#2a2c2e')), box(0.05, 0.05, 0.01, -0.01, 1.4, 0.032, '#2a2c2e'),
])
/** Silla de madera y cajón con un mate. */
const seat = () => join([
  box(0.42, 0.035, 0.4, 0, 0.44, 0), ...[-0.18, 0.18].flatMap((x) => [box(0.035, 0.44, 0.035, x, 0.22, 0.17), box(0.035, 0.92, 0.035, x, 0.46, -0.18)]), ...[0.6, 0.72, 0.85].map((y) => box(0.36, 0.06, 0.02, 0, y, -0.18)),
  box(0.44, 0.03, 0.34, 0.62, 0.36, 0, '#9a7a4e'), ...[0.06, 0.16, 0.26].flatMap((y) => [box(0.44, 0.07, 0.015, 0.62, y, 0.165, '#a98656'), box(0.015, 0.07, 0.34, 0.845, y, 0, '#8d6c44'), box(0.015, 0.07, 0.34, 0.395, y, 0, '#8d6c44')]),
  paint(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 8).translate(0.56, 0.42, 0.03), '#6b3f22'), paint(new THREE.CylinderGeometry(0.05, 0.05, 0.27, 8).translate(0.72, 0.51, -0.03), '#2c6a8f'),
])
/** Cantero angosto con geranios. El ancho lo da la ventana. */
function flowerBox(): Geo {
  const rng = seeded(33)
  const parts = [box(1, 0.17, 0.19, 0, 0.085, 0.1, '#a5603c')]
  const tone = ['#3f6a2c', '#55803a', '#2f5626', '#d8355e', '#f0a62e', '#e8512f', '#f5ecd8']
  for (let i = 0; i < 84; i++) {
    const [x, y, z, s] = [(rng() - 0.5) * 0.95, 0.17 + rng() * 0.2, 0.03 + rng() * 0.2, 0.018 + rng() * 0.022]
    const [dx, dy] = [s * 0.75, s * 1.1]
    const t = tone[i % 2 ? Math.floor(rng() * 3) : 3 + Math.floor(rng() * 4)]
    parts.push(quad([x - dx, y, z + 0.03], [x, y - dy, z + 0.05], [x + dx, y, z + 0.03], [x, y + dy, z - 0.02], t))
  }
  return join(parts)
}
const board = () => join([new THREE.BoxGeometry(1, 1, 0.13).translate(0, 0, 0.065)])
const blade = () => join([new THREE.BoxGeometry(0.75, 1.5, 0.13).rotateY(Math.PI / 2).translate(0, 0.75, 0.6)])
const sheet = () => join([new THREE.PlaneGeometry(1, 1)])

export const SHAPES: Record<KitType, () => Geo> = {
  balcony, card, handrail, bars: windowBars, ac: acUnit, awning, board, blade, lamp: lantern, pots: planter, laundry: clothesline, antenna: yagi, dish: satellite, decal: sheet, baluster: balusters, console: corbel, meter: meters, seat, flowers: flowerBox,
}
