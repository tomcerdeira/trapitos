import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { BotinId } from '../ventas'

// What comes out of a car, in meters. The hand holds the origin; +z is the front.

type Geo = THREE.BufferGeometry
type Paint = (color: string, roughness?: number, metalness?: number, glow?: string) => THREE.Material
const paint: Paint = (color, roughness = 0.5, metalness = 0, glow) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(glow && { emissive: glow, emissiveIntensity: 0.7 }) })
const steel = () => paint('#c9ced3', 0.24, 1)
const rubber = () => paint('#17181b', 0.75)

const box = (w: number, h: number, d: number, r = 0.004) => new RoundedBoxGeometry(w, h, d, 3, r)
const tube = (pts: readonly (readonly [number, number, number])[], r: number, n = 32) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8)
const lathe = (pts: readonly (readonly [number, number])[], n = 36) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), n)
const rod = (r: number, len: number, n = 20) => new THREE.CylinderGeometry(r, r, len, n)
const plate = (shape: THREE.Shape, depth: number, bevel = 0.004) => new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -depth / 2)

class Piece extends THREE.Group {
  put(geo: Geo, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    o.castShadow = true
    this.add(o)
    return o
  }
}

function estereo(g: Piece) {
  const dark = paint('#1b1d22', 0.42)
  g.put(box(0.18, 0.052, 0.15), steel(), 0, 0.03, -0.075)
  g.put(box(0.19, 0.06, 0.018, 0.006), dark, 0, 0.03, 0.006)
  g.put(box(0.092, 0.024, 0.004, 0.002), paint('#06231f', 0.2, 0, '#2fe0b4'), 0.004, 0.038, 0.016)
  for (const x of [-0.074, 0.074]) g.put(rod(0.015, 0.02).rotateX(Math.PI / 2), steel(), x, 0.032, 0.022)
  for (let i = 0; i < 6; i++) g.put(box(0.012, 0.007, 0.005, 0.002), paint('#e9e6dc', 0.5), -0.036 + i * 0.0155, 0.013, 0.016)
  ;['#d8262c', '#f2c230', '#2a62c9', '#2f9a4a', '#ece9e2'].forEach((c, i) => g.put(tube([[-0.05 + i * 0.024, 0.03, -0.15], [-0.06 + i * 0.03, 0.02, -0.2], [-0.05 + i * 0.02, -0.05 - (i % 3) * 0.02, -0.21], [-0.07 + i * 0.034, -0.12 - (i % 2) * 0.035, -0.18]], 0.003), paint(c, 0.5)))
}
function celu(g: Piece) {
  g.put(box(0.076, 0.158, 0.009, 0.004), paint('#20242e', 0.25, 0.4), 0, 0.07)
  g.put(box(0.069, 0.149, 0.002, 0.001), paint('#0d1a33', 0.12, 0, '#3f7ff0'), 0, 0.07, 0.0048)
  for (let i = 0; i < 12; i++) g.put(box(0.0105, 0.0105, 0.0012, 0.0005), paint(['#f0554a', '#ffc73a', '#46c46b', '#f4f4f4'][(i * 7) % 4], 0.4), -0.0225 + (i % 4) * 0.015, 0.105 - Math.floor(i / 4) * 0.018, 0.0062)
  g.put(box(0.026, 0.03, 0.004, 0.0018), rubber(), 0.018, 0.124, -0.006)
  g.put(tube([[0, -0.008, 0], [0.004, -0.04, 0.012], [-0.03, -0.07, 0.03], [-0.05, -0.03, 0.035], [-0.02, -0.02, 0.02], [0.03, -0.06, 0.01], [0.05, -0.085, 0]], 0.0026, 60), paint('#f4f3ee', 0.5))
  g.put(box(0.011, 0.018, 0.006, 0.002), paint('#f4f3ee', 0.5), 0, -0.014)
}
function campera(g: Piece) {
  const hide = paint('#3a2015', 0.42)
  const half = (s: 1 | -1) => {
    const o = new THREE.Shape()
    o.moveTo(0, -0.03); o.quadraticCurveTo(s * 0.1, -0.02, s * 0.215, -0.085); o.quadraticCurveTo(s * 0.245, -0.12, s * 0.235, -0.2)
    o.quadraticCurveTo(s * 0.205, -0.42, s * 0.225, -0.64); o.lineTo(s * 0.012, -0.655); o.closePath()
    return o
  }
  for (const s of [1, -1] as const) {
    g.put(plate(half(s), 0.075, 0.02), hide)
    g.put(tube([[s * 0.2, -0.1, 0], [s * 0.275, -0.22, 0.012], [s * 0.285, -0.42, 0.03], [s * 0.262, -0.62, 0.045]], 0.052, 20), hide)
    g.put(rod(0.056, 0.05), paint('#22110a', 0.7), s * 0.262, -0.63, 0.045)
    const lapel = new THREE.Shape(); lapel.moveTo(0, 0); lapel.lineTo(s * 0.1, 0.012); lapel.lineTo(s * 0.095, -0.12); lapel.lineTo(s * 0.012, -0.24); lapel.closePath()
    g.put(plate(lapel, 0.008, 0.003), paint('#4a2a1c', 0.38), s * 0.006, -0.03, 0.066)
    g.put(box(0.1, 0.007, 0.005, 0.002), steel(), s * 0.125, -0.42, 0.059).rotation.z = s * 0.5
  }
  g.put(box(0.008, 0.4, 0.006, 0.002), steel(), 0, -0.45, 0.06)
  g.put(tube([[-0.075, -0.05, 0.02], [-0.045, -0.005, -0.035], [0.045, -0.005, -0.035], [0.075, -0.05, 0.02]], 0.019, 20), hide)
}
function termo(g: Piece) {
  g.put(lathe([[0, -0.13], [0.041, -0.13], [0.044, -0.126], [0.044, 0.09], [0.04, 0.108], [0.03, 0.12]]), paint('#1f5a43', 0.36, 0.25))
  g.put(lathe([[0.0445, -0.13], [0.0455, -0.128], [0.0455, -0.105], [0.0445, -0.103]]), steel())
  g.put(lathe([[0.0445, 0.082], [0.0455, 0.084], [0.043, 0.104]]), steel())
  g.put(lathe([[0.031, 0.118], [0.034, 0.122], [0.034, 0.17], [0.03, 0.178], [0, 0.178]]), steel())
  g.put(tube([[0.043, 0.075, 0], [0.078, 0.07, 0], [0.082, 0, 0], [0.076, -0.06, 0], [0.043, -0.066, 0]], 0.0075), rubber())
}
function guitarra(g: Piece) {
  const top = paint('#c98a45', 0.3), side = paint('#5a2c16', 0.35), dark = paint('#24130c', 0.4)
  const body = new THREE.Shape()
  body.moveTo(0, -0.22); body.bezierCurveTo(0.16, -0.2, 0.155, -0.36, 0.115, -0.42); body.bezierCurveTo(0.1, -0.46, 0.2, -0.5, 0.185, -0.6); body.bezierCurveTo(0.17, -0.7, 0.07, -0.71, 0, -0.71)
  body.bezierCurveTo(-0.07, -0.71, -0.17, -0.7, -0.185, -0.6); body.bezierCurveTo(-0.2, -0.5, -0.1, -0.46, -0.115, -0.42); body.bezierCurveTo(-0.155, -0.36, -0.16, -0.2, 0, -0.22)
  g.put(plate(body, 0.082, 0.004), side)
  g.put(plate(body, 0.004, 0.001), top, 0, 0, 0.045).scale.set(0.97, 0.99, 1)
  g.put(new THREE.CircleGeometry(0.043, 32), paint('#120906', 0.9), 0, -0.41, 0.0495)
  g.put(new THREE.TorusGeometry(0.047, 0.004, 6, 40), dark, 0, -0.41, 0.0488)
  g.put(box(0.05, 0.42, 0.022, 0.006), side, 0, -0.04, 0.036)
  g.put(box(0.05, 0.54, 0.007, 0.002), dark, 0, -0.1, 0.05)
  for (let i = 0; i < 12; i++) g.put(box(0.049, 0.0022, 0.002, 0.0008), steel(), 0, 0.15 - i * 0.036 + i * i * 0.0008, 0.0545)
  g.put(box(0.072, 0.15, 0.016, 0.006), dark, 0, 0.235, 0.032).rotation.x = -0.16
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) g.put(rod(0.006, 0.026, 10).rotateZ(Math.PI / 2), steel(), s * 0.046, 0.19 + i * 0.042, 0.03)
  g.put(box(0.13, 0.02, 0.012, 0.004), dark, 0, -0.585, 0.054)
  for (let i = 0; i < 6; i++) g.put(rod(0.0009, 0.76, 5), steel(), -0.02 + i * 0.008, -0.205, 0.0585)
}
function herramientas(g: Piece) {
  const red = paint('#c22a20', 0.32, 0.2)
  g.put(box(0.4, 0.13, 0.19, 0.008), red, 0, -0.165)
  g.put(box(0.41, 0.052, 0.2, 0.012), red, 0, -0.082)
  g.put(box(0.412, 0.005, 0.202, 0.002), rubber(), 0, -0.109)
  g.put(tube([[-0.09, -0.055, 0], [-0.085, -0.012, 0], [0, 0, 0], [0.085, -0.012, 0], [0.09, -0.055, 0]], 0.009), rubber())
  for (const x of [-0.12, 0.12]) { g.put(box(0.035, 0.05, 0.01, 0.003), steel(), x, -0.108, 0.1); g.put(rod(0.004, 0.03, 8).rotateZ(Math.PI / 2), steel(), x, -0.128, 0.106) }
  g.put(box(0.13, 0.04, 0.003, 0.001), paint('#f1ddab', 0.6), 0, -0.175, 0.096)
  g.put(rod(0.008, 0.2, 10), steel(), -0.155, -0.03, -0.05).rotation.z = 0.35
  g.put(new THREE.TorusGeometry(0.018, 0.007, 8, 16, 4.6), steel(), -0.192, 0.07, -0.05).rotation.z = -0.4
}
/** Truncated icosahedron: each corner of the icosahedron is a black pentagon, and seams join them. */
function pelota(g: Piece) {
  const R = 0.11
  const at = new THREE.IcosahedronGeometry(1, 0).attributes.position
  const all = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i))
  const centers = all.filter((v, i) => all.findIndex((o) => o.distanceTo(v) < 0.01) === i)
  const corner = (c: THREE.Vector3, n: THREE.Vector3) => c.clone().lerp(n, 1 / 3).normalize()
  const [black, seam, points] = [paint('#141416', 0.4), paint('#9a9890', 0.7), [] as THREE.Vector3[]]
  const ball = new THREE.Group()
  g.put(new THREE.SphereGeometry(R, 40, 28), paint('#efeee8', 0.36))
  for (const c of centers) for (const n of centers.filter((o) => o !== c && o.dot(c) > 0.4)) {
    const next = centers.find((o) => o.dot(c) > 0.4 && o.dot(n) > 0.4 && o !== c && o !== n && c.clone().cross(n).dot(o) > 0)!
    const [p, q] = [corner(c, n), corner(c, next)]
    const spot = (i: number, j: number) => c.clone().multiplyScalar(1 - i / 4).addScaledVector(p, (i - j) / 4).addScaledVector(q, j / 4).setLength(R * 1.004)
    for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) { points.push(spot(i, j), spot(i + 1, j), spot(i + 1, j + 1)); if (j < i) points.push(spot(i, j), spot(i + 1, j + 1), spot(i, j + 1)) }
    if (centers.indexOf(c) < centers.indexOf(n)) { const line = [0, 0.5, 1].map((k) => p.clone().lerp(corner(n, c), k).setLength(R).toArray()); ball.add(new THREE.Mesh(tube(line, 0.0011, 6), seam)) }
  }
  const caps = new THREE.BufferGeometry().setFromPoints(points)
  caps.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap((p) => p.clone().normalize().toArray()), 3))
  ball.add(new THREE.Mesh(caps, black))
  g.add(ball)
  g.children.forEach((o) => o.position.set(0, 0.1, 0.02))
  ball.rotation.set(0.5, 0.35, 0)
}
function matafuego(g: Piece) {
  const red = paint('#cf1f1a', 0.26, 0.15)
  g.put(lathe([[0, -0.36], [0.048, -0.36], [0.055, -0.352], [0.055, -0.13], [0.046, -0.098], [0.022, -0.08], [0.02, -0.06]]), red)
  g.put(rod(0.0555, 0.085, 36), paint('#f1ecdc', 0.5), 0, -0.235)
  g.put(box(0.05, 0.05, 0.004, 0.001), paint('#e0b21c', 0.5), 0, -0.235, 0.055)
  g.put(rod(0.017, 0.035), steel(), 0, -0.05)
  g.put(box(0.024, 0.014, 0.13, 0.004), rubber(), 0, -0.024, 0.028)
  g.put(box(0.022, 0.008, 0.14, 0.003), red, 0, 0.001, 0.034).rotation.x = -0.12
  g.put(box(0.018, 0.034, 0.02, 0.003), steel(), 0, -0.008, -0.028)
  g.put(rod(0.014, 0.01).rotateZ(Math.PI / 2), paint('#f4f2ea', 0.3), 0.02, -0.048)
  g.put(tube([[0, -0.045, -0.015], [0.03, -0.05, -0.05], [0.068, -0.12, -0.035], [0.066, -0.23, 0]], 0.0085), rubber())
  g.put(new THREE.CylinderGeometry(0.009, 0.017, 0.075, 16), rubber(), 0.066, -0.265)
}
function empanada(g: Piece) {
  const dough = paint('#d99a48', 0.55), crust = paint('#b8702a', 0.6)
  const half = new THREE.Shape(); half.absarc(0, 0, 0.072, 0, Math.PI); half.closePath()
  g.put(plate(half, 0.006, 0.004), dough, 0, 0.005)
  const belly = g.put(new THREE.SphereGeometry(0.062, 30, 20, 0, Math.PI * 2, 0, Math.PI / 2), dough, 0, 0.004)
  belly.scale.set(1, 0.98, 0.5)
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; const o = g.put(new THREE.SphereGeometry(0.0115, 12, 9), crust, Math.cos(a) * 0.072, 0.006 + Math.sin(a) * 0.072); o.scale.set(1.25, 0.72, 0.9); o.rotation.z = a + 0.6 }
  for (const [x, y] of [[-0.022, 0.036], [0.016, 0.044], [0.03, 0.02]]) g.put(new THREE.SphereGeometry(0.007, 10, 8), paint('#8a4a1a', 0.7), x, y, 0.024 - Math.abs(x) * 0.2).scale.z = 0.35
  g.put(box(0.17, 0.003, 0.1, 0.001), paint('#f3efe2', 0.85), 0, -0.003).rotation.y = 0.2
}

const MAKE: Record<BotinId, (g: Piece) => void> = { estereo, celu, campera, termo, guitarra, herramientas, pelota, matafuego, empanada }
export function makeBotin(id: BotinId): THREE.Group {
  const g = new Piece()
  MAKE[id](g)
  return g
}
