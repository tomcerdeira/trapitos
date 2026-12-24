import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lettering } from './fileteado'
import { limbOf, loft, pillow, V } from './formas'
import { fullFace, type Pose, rider } from './jinete'
import { KIND, type Look, Soup } from './soup'
import { finish, type VehicleModel, type WheelSpot } from './vehicles'

const at = (x: number, y: number, z: number, rx = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), V(...s))
const METAL: Look = { color: '#b9bcc0', rough: 0.25, metal: 0.9 }
const DARK: Look = { color: '#17181a', rough: 0.7 }
const WICKER: Look = { color: '#8a6a42', rough: 0.9 }
const ALLOY: Look = { color: '#8f9296', rough: 0.45, metal: 0.65 }
const PAINT: Look = { paint: 1, rough: 0.35, metal: 0.2 }
const tube = (pts: THREE.Vector3[], r: number, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 5)
const ball = (r: number) => new THREE.SphereGeometry(r, 18, 14)

function spokes(tyre: number, count: number, rim: string, drum = 0.09): Soup {
  const s = new Soup()
  s.add(new THREE.TorusGeometry(1 - tyre, tyre, 7, 30).rotateY(Math.PI / 2), { color: '#111112', rough: 0.9 })
  s.add(new THREE.TorusGeometry(1 - tyre * 2, tyre * 0.42, 4, 30).rotateY(Math.PI / 2), { color: rim, rough: 0.25, metal: 0.85 })
  s.add(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 10).rotateZ(Math.PI / 2), METAL)
  s.add(new THREE.CylinderGeometry(drum, drum * 0.92, 0.26, 14).rotateZ(Math.PI / 2), ALLOY)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const [side, twist] = [i % 2 ? 0.12 : -0.12, i % 4 < 2 ? 0.3 : -0.3]
    limbTo(s, V(side, Math.cos(a + twist) * drum * 0.9, Math.sin(a + twist) * drum * 0.9), V(0, Math.cos(a) * (1 - tyre * 2), Math.sin(a) * (1 - tyre * 2)), 0.012)
  }
  return s
}
const limbTo = (s: Soup, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
  const d = b.clone().sub(a)
  s.add(new THREE.CylinderGeometry(r, r, d.length(), r > 0.012 ? 7 : 4, 1, true), METAL, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)))
}

const pair = (front: number, rear: number, r: number): WheelSpot[] => [{ x: 0, y: r, z: front, r, steer: true }, { x: 0, y: r, z: rear, r, steer: false }]

const ROW = 256
const SHOPS = [
  ['#c92f1f', 'La Milanga', 'llega caliente'], ['#147060', 'Don Pino', 'pizza al molde'],
  ['#d67919', 'El Repulgue', 'empanadas'], ['#384a90', 'La Esquina', 'helado artesanal'],
] as const
const LABEL = [0.002, 0.002, 0.495, 0.246] as const
const PLAIN = [0.502, 0.002, 0.44, 0.246] as const

function weave(g: CanvasRenderingContext2D, color: string) {
  g.fillStyle = color
  g.fillRect(0, 0, 512, ROW)
  g.fillStyle = 'rgba(0,0,0,.07)'
  for (let x = 0; x < 512; x += 8) g.fillRect(x, 0, 2, ROW)
  for (let y = 0; y < ROW; y += 5) g.fillRect(0, y, 512, 1)
  const shade = g.createLinearGradient(0, 0, 0, ROW)
  shade.addColorStop(0, 'rgba(0,0,0,.18)')
  shade.addColorStop(0.12, 'rgba(255,255,255,.05)')
  shade.addColorStop(0.75, 'rgba(0,0,0,.02)')
  shade.addColorStop(1, 'rgba(0,0,0,.34)')
  g.fillStyle = shade
  g.fillRect(0, 0, 512, ROW)
  g.strokeStyle = 'rgba(255,255,255,.4)'
  g.lineWidth = 1.6
  g.setLineDash([9, 6])
  g.strokeRect(22, 11, 468, ROW - 22)
  g.setLineDash([])
}

function reflective(g: CanvasRenderingContext2D) {
  g.fillStyle = '#d9dcd2'
  g.fillRect(0, 192, 512, 26)
  g.strokeStyle = 'rgba(90,95,90,.35)'
  g.lineWidth = 1
  g.beginPath()
  for (let x = -26; x < 540; x += 13) {
    g.moveTo(x, 192)
    g.lineTo(x + 26, 218)
    g.moveTo(x + 26, 192)
    g.lineTo(x, 218)
  }
  g.stroke()
  g.fillStyle = 'rgba(0,0,0,.35)'
  g.fillRect(0, 189, 512, 3)
  g.fillRect(0, 218, 512, 3)
}

function boxArt(): { map: THREE.CanvasTexture; sample: (u: number, v: number) => [number, number, number] } {
  const c = document.createElement('canvas')
  c.width = c.height = ROW * 4
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  for (const [i, [color, name, slogan]] of SHOPS.entries()) {
    g.save()
    g.translate(0, i * ROW)
    weave(g, color)
    reflective(g)
    g.scale(2, 1)
    lettering(g, name, 128, 84, 54, 196, '#ffffff', '#ffe9b0')
    g.fillStyle = '#fff'
    g.font = '700 23px "Archivo Variable", sans-serif'
    g.fillText(slogan, 128, 136)
    g.restore()
    g.save()
    g.beginPath()
    g.rect(512, i * ROW, 460, ROW)
    g.clip()
    g.translate(512, i * ROW)
    weave(g, color)
    reflective(g)
    g.restore()
  }
  const map = new THREE.CanvasTexture(c)
  map.flipY = false
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map, sample: (u, v) => (u > 0.96 ? [1, 1, 1] : v > 0.18 && v < 0.21 ? [0.7, 0.72, 0.65] : [0.58, 0.03, 0.02]) }
}

function band(depth: number, height: number, wide: number, thick: number): THREE.BufferGeometry {
  const ring = (x: number, out: number) => Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + 0.157
    const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.24
    return V(x, soft(Math.sin(a)) * (height / 2 + out), soft(Math.cos(a)) * (depth / 2 + out))
  })
  return loft([ring(-wide / 2, -0.004), ring(-wide / 2, thick), ring(wide / 2, thick), ring(wide / 2, -0.004)].reverse(), false)
}

function deliveryBox(s: Soup) {
  const [y, z] = [1.125, -0.665]
  const crate = new RoundedBoxGeometry(0.46, 0.43, 0.43, 2, 0.035)
  crate.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 1 - a[i] })
  s.add(crate, { rough: 0.72, kind: KIND.sign }, at(0, y, z), LABEL)
  const lid = new RoundedBoxGeometry(0.478, 0.07, 0.448, 2, 0.03)
  lid.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? 0.1 + v * 0.55 : v })
  s.add(lid, { rough: 0.72, kind: KIND.sign }, at(0, 1.348, z), PLAIN)
  s.add(band(0.436, 0.466, 0.012, 0.004).rotateZ(Math.PI / 2).scale(1.066, 1, 1), DARK, at(0, 1.31, z))
  s.add(new RoundedBoxGeometry(0.47, 0.035, 0.44, 1, 0.014), DARK, at(0, 0.915, z))
  for (const x of [-0.196, 0.196]) {
    s.add(band(0.45, 0.496, 0.022, 0.005), DARK, at(x, 1.138, z))
    s.add(new RoundedBoxGeometry(0.034, 0.034, 0.012, 1, 0.005), { color: '#2b2d30', rough: 0.4 }, at(x, 1.24, z - 0.233))
  }
  s.add(tube([V(-0.07, 1.382, z), V(-0.055, 1.408, z), V(0.055, 1.408, z), V(0.07, 1.382, z)], 0.009, 10), DARK)
}

function rack(s: Soup) {
  for (const x of [-1, 1]) {
    s.add(tube([V(x * 0.1, 0.77, -0.42), V(x * 0.14, 0.86, -0.47), V(x * 0.145, 0.885, -0.56), V(x * 0.145, 0.885, -0.8), V(x * 0.1, 0.885, -0.895), V(0, 0.885, -0.9)], 0.0095, 13), DARK)
    limbTo(s, V(x * 0.145, 0.885, -0.72), V(x * 0.1, 0.72, -0.62), 0.008)
  }
  for (const z of [-0.54, -0.63, -0.72, -0.81]) limbTo(s, V(-0.145, 0.885, z), V(0.145, 0.885, z), 0.0075)
}

/** Mudguard that follows a wheel, from one angle to another. Zero is the top and positive turns to the back. */
function guard(axle: THREE.Vector3, r: number, wide: number, from: number, to: number): THREE.BufferGeometry {
  const rim = [-1, -0.6, 0, 0.6, 1]
  return loft(Array.from({ length: 12 }, (_, k) => {
    const a = from + ((to - from) * k) / 11
    const spot = (x: number, lift: number) => { const far = r + lift - Math.abs(x) ** 3 * 0.035; return V(x * wide, axle.y + Math.cos(a) * far, axle.z - Math.sin(a) * far) }
    return [...rim.map((x) => spot(x, 0.006)), ...rim.map((x) => spot(-x * 0.96, 0))]
  }))
}

function legShield(): THREE.BufferGeometry {
  const rows = [[0.9, 0.09, 0.47], [0.84, 0.13, 0.462], [0.74, 0.175, 0.44], [0.62, 0.195, 0.405], [0.5, 0.185, 0.365], [0.4, 0.15, 0.325], [0.34, 0.11, 0.3]]
  return loft(rows.map(([y, w, z]) => {
    const spot = (k: number, back: number) => { const a = k * 1.3; return V(Math.sin(a) * (w - back), y, z - 0.15 * (1 - Math.cos(a)) - back) }
    const steps = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]
    return [...steps.map((k) => spot(k, 0)), ...steps.map((k) => spot(-k, 0.012))]
  }))
}

function shock(s: Soup, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a)
  const coil = Array.from({ length: 11 }, (_, i) => new THREE.Vector2(i % 2 ? 0.027 : 0.019, 0.05 + (i / 10) * (d.length() - 0.12)))
  const place = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1))
  s.add(new THREE.LatheGeometry(coil, 7), METAL, place)
  limbTo(s, a, b, 0.013)
}

function chassis(s: Soup) {
  const spine = [[0.9, 0.46, 0.05, 0.055], [0.76, 0.35, 0.055, 0.06], [0.62, 0.2, 0.062, 0.065], [0.585, 0.04, 0.07, 0.07], [0.64, -0.12, 0.085, 0.085], [0.7, -0.24, 0.1, 0.1]] as const
  s.add(limbOf(spine.map(([y, z, w, d]) => ({ at: V(0, y, z), w, d })), 10), PAINT)
  const tail = [[0.69, -0.12, 0.085, 0.07], [0.7, -0.24, 0.115, 0.1], [0.715, -0.42, 0.122, 0.095], [0.755, -0.62, 0.105, 0.07], [0.79, -0.8, 0.08, 0.045], [0.805, -0.9, 0.06, 0.03]] as const
  s.add(limbOf(tail.map(([y, z, w, d]) => ({ at: V(0, y, z), w, d })), 12), PAINT)
  s.add(legShield(), PAINT)
  for (const x of [-1, 1]) {
    s.add(new RoundedBoxGeometry(0.008, 0.05, 0.2, 1, 0.003), DARK, at(x * 0.119, 0.715, -0.37, 0.12))
    s.add(new RoundedBoxGeometry(0.01, 0.014, 0.3, 1, 0.004), METAL, at(x * 0.118, 0.77, -0.42, 0.12))
  }
  s.add(pillow(0.25, 0.1, 0.56, [4, 2, 9], 0.042, (p, u) => {
    p.x *= 0.78 + 0.22 * THREE.MathUtils.smoothstep(-u.z, -0.9, 0.2)
    p.y += 0.012 * Math.sin(u.z * 2.6) - 0.012 * u.x ** 2 + 0.02 * Math.max(0, -u.z - 0.4)
  }), { color: '#1b1b1d', rough: 0.62 }, at(0, 0.83, -0.2))
}

function engine(s: Soup) {
  s.add(pillow(0.19, 0.2, 0.32, [3, 3, 4], 0.06), ALLOY, at(0, 0.4, -0.04, 0.08))
  for (const x of [-1, 1]) {
    s.add(new THREE.CylinderGeometry(0.082, 0.09, 0.03, 16).rotateZ(-x * Math.PI / 2), METAL, at(x * 0.105, 0.405, -0.09))
    s.add(new THREE.CylinderGeometry(0.056, 0.062, 0.026, 10).rotateZ(-x * Math.PI / 2), ALLOY, at(x * 0.102, 0.4, 0.05))
    s.add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 8).rotateZ(-x * Math.PI / 2), DARK, at(x * 0.122, 0.405, -0.09))
  }
  for (let i = 0; i < 6; i++) s.add(new THREE.BoxGeometry(0.15, 0.13, 0.008), ALLOY, at(0, 0.42 + i * 0.003, 0.125 + i * 0.019, -0.15))
  s.add(new THREE.BoxGeometry(0.1, 0.09, 0.12), DARK, at(0, 0.425, 0.17, -0.15))
  s.add(pillow(0.13, 0.12, 0.07, [2, 2, 2], 0.025), ALLOY, at(0, 0.44, 0.255, -0.15))
  s.add(tube([V(-0.03, 0.39, 0.25), V(-0.075, 0.29, 0.2), V(-0.12, 0.265, 0.02), V(-0.15, 0.29, -0.2), V(-0.165, 0.325, -0.36)], 0.017, 11), METAL)
  s.add(limbOf([[-0.32, 0.02], [-0.36, 0.04], [-0.42, 0.046], [-0.76, 0.05], [-0.8, 0.04], [-0.805, 0.018]].map(([z, w]) => ({ at: V(-0.168, 0.325 - (z + 0.36) * 0.12, z), w, d: w })), 11), METAL)
  s.add(new RoundedBoxGeometry(0.012, 0.055, 0.24, 1, 0.005), DARK, at(-0.218, 0.352, -0.57, 0.12))
  s.add(pillow(0.032, 0.085, 0.46, [1, 2, 5], 0.016), DARK, at(0.098, 0.35, -0.42, 0.09))
}

function running(s: Soup, front: THREE.Vector3, rear: THREE.Vector3) {
  for (const x of [-1, 1]) {
    limbTo(s, V(x * 0.075, 0.9, 0.49), front.clone().setX(x * 0.075), 0.017)
    s.add(limbOf([[0.86, 0.5], [0.72, 0.539], [0.56, 0.584]].map(([y, z]) => ({ at: V(x * 0.075, y, z), w: 0.026, d: 0.028 })), 8), PAINT)
    limbTo(s, V(x * 0.075, 0.42, -0.2), rear.clone().setX(x * 0.075), 0.018)
    shock(s, V(x * 0.108, 0.3, -0.61), V(x * 0.108, 0.72, -0.53))
    s.add(new THREE.CylinderGeometry(0.017, 0.017, 0.11, 10).rotateZ(Math.PI / 2), DARK, at(x * 0.185, 0.302, 0.02))
    s.add(new RoundedBoxGeometry(0.022, 0.03, 0.05, 1, 0.006), METAL, at(x * 0.075, rear.y, rear.z))
  }
  limbTo(s, V(-0.15, 0.302, 0.02), V(0.15, 0.302, 0.02), 0.01)
  s.add(guard(front, 0.305, 0.062, -0.85, 1.25), PAINT)
  s.add(guard(rear, 0.312, 0.07, -0.5, 1.28), DARK)
  s.add(tube([V(0.08, 0.31, -0.1), V(0.13, 0.27, -0.2), V(0.15, 0.24, -0.34)], 0.009, 6), DARK)
}

function cockpit(s: Soup) {
  s.add(pillow(0.25, 0.21, 0.19, [5, 4, 4], 0.085, (p, u) => { p.z -= 0.03 * Math.abs(u.x) ** 2 }), PAINT, at(0, 0.965, 0.475))
  s.add(new THREE.SphereGeometry(0.084, 18, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.95, 0.42), { color: '#f2f4f2', rough: 0.06, kind: KIND.head }, at(0, 0.955, 0.558))
  s.add(new THREE.TorusGeometry(0.086, 0.008, 4, 22).scale(1, 0.95, 1), METAL, at(0, 0.955, 0.558))
  s.add(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 12), DARK, at(0, 1.07, 0.445, -0.5))
  s.add(new THREE.CylinderGeometry(0.043, 0.043, 0.003, 12), { color: '#dfe4e2', rough: 0.2 }, at(0, 1.084, 0.437, -0.5))
  for (const x of [-1, 1]) {
    s.add(tube([V(x * 0.03, 1.0, 0.45), V(x * 0.13, 1.03, 0.465), V(x * 0.21, 1.03, 0.445), V(x * 0.355, 1.0, 0.345)], 0.011, 9), METAL)
    s.add(tube([V(x * 0.245, 1.0265, 0.425), V(x * 0.3, 1.0137, 0.386), V(x * 0.362, 0.998, 0.34)], 0.0165, 2), DARK)
    s.add(tube([V(x * 0.2, 1.02, 0.47), V(x * 0.26, 1.012, 0.455), V(x * 0.345, 0.992, 0.395)], 0.005, 4), METAL)
    s.add(tube([V(x * 0.2, 1.03, 0.45), V(x * 0.235, 1.1, 0.46), V(x * 0.27, 1.17, 0.452)], 0.006, 3), DARK)
    s.add(pillow(0.115, 0.075, 0.03, [4, 2, 1], 0.03), DARK, at(x * 0.285, 1.2, 0.452))
    s.add(pillow(0.1, 0.06, 0.006, [4, 2, 1], 0.024), { color: '#cfe0ea', rough: 0.03, metal: 1 }, at(x * 0.285, 1.2, 0.436))
    for (const [px, y, z, r] of [[0.155, 0.93, 0.5, 0.027], [0.12, 0.745, -0.86, 0.025]]) {
      limbTo(s, V(x * (px - 0.07), y, z - 0.01), V(x * px, y, z - 0.01), 0.007)
      s.add(new THREE.SphereGeometry(r, 9, 6), { color: '#e07a10', rough: 0.15, kind: KIND.turn }, at(x * px, y, z))
    }
  }
  s.add(tube([V(0.16, 1.02, 0.47), V(0.1, 1.08, 0.54), V(0.02, 1.0, 0.56), V(0, 0.86, 0.52)], 0.004, 10), DARK)
  limbTo(s, V(0, 1.02, 0.45), V(0, 1.105, 0.395), 0.008)
  s.add(new RoundedBoxGeometry(0.081, 0.151, 0.014, 1, 0.006), DARK, at(0, 1.145, 0.38, 0.64))
  s.add(new THREE.BoxGeometry(0.07, 0.133, 0.003), { color: '#95d8fc', kind: KIND.sign }, at(0, 1.15, 0.3735, 0.64))
  s.add(new THREE.BoxGeometry(0.01, 0.095, 0.004), { color: '#2157c9' }, at(0.009, 1.151, 0.3715, 0.64))
}

const COURIER: Pose = { hip: V(0, 0.95, -0.28), neck: V(0, 1.42, -0.12), hand: V(0.296, 1.01, 0.389), feet: [V(-0.17, 0.36, 0.02), V(0.17, 0.36, 0.02)], shirt: '#c8321f', trousers: '#222a38' }
const CYCLIST: Pose = { hip: V(0, 1.0, -0.2), neck: V(0, 1.47, 0), hand: V(0.24, 1.008, 0.279), feet: [V(-0.12, 0.17, 0), V(0.12, 0.49, -0.1)], shirt: '#8d8f92', trousers: '#39465a' }
export const HELMET = V(0, 1.602, -0.082)
export const CRANK = V(0, 0.29, -0.05)
export const PEDAL = { x: 0.125, arm: 0.165 }

/** Cheap rider for the time before the crowd model arrives. */
export function standIn(key: 'moto' | 'bici'): THREE.BufferGeometry {
  const s = new Soup()
  rider(s, key === 'moto' ? COURIER : CYCLIST, key === 'moto')
  const g = s.build()
  return g.setAttribute('color', g.attributes.aCol)
}

/** Chainring, arms and pedals around the axle, left arm up. */
function crankset(): Soup {
  const s = new Soup()
  s.add(new THREE.TorusGeometry(0.095, 0.008, 5, 24).rotateY(Math.PI / 2), METAL, at(-0.05, 0, 0))
  for (const a of [0, 1, 2, 3, 4]) limbTo(s, V(-0.05, 0, 0), V(-0.05, Math.cos(a * 1.257) * 0.09, Math.sin(a * 1.257) * 0.09), 0.006)
  s.add(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 10).rotateZ(Math.PI / 2), METAL)
  for (const x of [-1, 1]) {
    s.add(tube([V(x * 0.062, 0, 0), V(x * 0.072, x * PEDAL.arm, 0)], 0.009, 1), METAL)
    s.add(new RoundedBoxGeometry(0.09, 0.034, 0.05, 1, 0.01), DARK, at(x * PEDAL.x, x * PEDAL.arm, 0))
  }
  return s
}
export function crankGeometry(): THREE.BufferGeometry {
  const g = crankset().build()
  return g.setAttribute('color', g.attributes.aCol)
}

export function buildMoto(): VehicleModel {
  const s = new Soup()
  const r = 0.29
  chassis(s)
  engine(s)
  running(s, V(0, r, 0.66), V(0, r, -0.62))
  cockpit(s)
  s.add(new RoundedBoxGeometry(0.13, 0.055, 0.04, 1, 0.012), { color: '#a30f0c', rough: 0.15, kind: KIND.tail }, at(0, 0.8, -0.92))
  const label = boxArt()
  rack(s)
  deliveryBox(s)
  fullFace(s, HELMET)
  return finish('moto', { body: s, glass: new Soup(), atlas: null, map: label.map, sample: label.sample, height: 1.75, len: 1.95, width: 0.72, wheels: pair(0.66, -0.62, r), wheel: { soup: spokes(0.13, 24, '#c7cacd', 0.27), r: 1 }, livery: '', tint: '#000', alpha: 1, seat: null, farCell: 0.11, shell: (all) => rider(all, COURIER, true) })
}

export function buildBici(): VehicleModel {
  const s = new Soup()
  const r = 0.34
  const [crank, saddle, front, rear, neck] = [CRANK, V(0, 0.9, -0.2), V(0, r, 0.55), V(0, r, -0.5), V(0, 0.84, 0.36)]
  for (const [a, b, w] of [[crank, saddle, 0.017], [crank, neck, 0.02], [V(0, 0.8, -0.17), neck, 0.017]] as const) s.add(tube([a, b], w, 1), PAINT)
  for (const x of [-0.045, 0.045]) for (const [a, b] of [[crank, rear], [V(0, 0.78, -0.17), rear], [neck, front]]) s.add(tube([a.clone().setX(x * 0.4), b.clone().setX(x)], 0.01, 1), PAINT)
  s.add(tube([neck, V(0, 0.99, 0.33)], 0.014, 1), METAL).add(tube([V(-0.27, 1.0, 0.24), V(-0.18, 1.02, 0.35), V(0, 1.0, 0.35), V(0.18, 1.02, 0.35), V(0.27, 1.0, 0.24)], 0.013), DARK)
  s.add(new THREE.CapsuleGeometry(0.06, 0.16, 4, 10).rotateX(Math.PI / 2), DARK, at(0, 0.93, -0.22, 0, [1.2, 0.5, 1]))
  s.add(ball(0.035), { color: '#f2f4f2', rough: 0.1, kind: KIND.head }, at(0, 0.685, 0.455)).add(ball(0.028), { color: '#a30f0c', rough: 0.15, kind: KIND.tail }, at(0, 0.76, -0.24))
  limbTo(s, V(0, 0.685, 0.38), V(0, 0.685, 0.45), 0.008)
  s.add(new THREE.CylinderGeometry(0.17, 0.12, 0.2, 18, 1, true), WICKER, at(0, 0.85, 0.52)).add(new THREE.CylinderGeometry(0.115, 0.165, 0.196, 18, 1, true).scale(-1, -1, 1), WICKER, at(0, 0.85, 0.52)).add(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 18), WICKER, at(0, 0.75, 0.52))
  for (const [y, size] of [[0.95, 0.172], [0.9, 0.158], [0.85, 0.146], [0.8, 0.133], [0.755, 0.122]]) s.add(new THREE.TorusGeometry(size, 0.007, 4, 18).rotateX(Math.PI / 2), { color: y > 0.94 ? '#6d5030' : '#a4824f', rough: 0.9 }, at(0, y, 0.52))
  const model = (shell?: (all: Soup) => void) => finish('bici', { body: s, glass: new Soup(), atlas: null, map: null, sample: () => [1, 1, 1], height: 1.75, len: 1.75, width: 0.56, wheels: pair(0.55, -0.5, r), wheel: { soup: spokes(0.055, 28, '#d5d8db'), r: 1 }, livery: '', tint: '#000', alpha: 1, seat: null, farCell: 0.08, shell })
  return { ...model(), far: model((all) => { all.append(crankset().move((x, y, z) => [x, y + CRANK.y, z + CRANK.z])); rider(all, CYCLIST, false) }).far }
}
