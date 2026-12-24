import * as THREE from 'three'
import { grip, limb } from './bust'
import { lettering } from './fileteado'
import { KIND, type Look, Soup } from './soup'
import { finish, type VehicleModel, type WheelSpot } from './vehicles'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const at = (x: number, y: number, z: number, rx = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), V(...s))
const METAL: Look = { color: '#b9bcc0', rough: 0.25, metal: 0.9 }
const DARK: Look = { color: '#17181a', rough: 0.7 }
const PAINT: Look = { paint: 1, rough: 0.35, metal: 0.2 }
const tube = (pts: THREE.Vector3[], r: number, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 7)
const ball = (r: number) => new THREE.SphereGeometry(r, 18, 14)

function spokes(tyre: number, count: number, rim: string): Soup {
  const s = new Soup()
  s.add(new THREE.TorusGeometry(1 - tyre, tyre, 9, 40).rotateY(Math.PI / 2), { color: '#111112', rough: 0.9 })
  s.add(new THREE.TorusGeometry(1 - tyre * 2, tyre * 0.42, 6, 40).rotateY(Math.PI / 2), { color: rim, rough: 0.25, metal: 0.85 })
  s.add(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 10).rotateZ(Math.PI / 2), METAL)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const [side, twist] = [i % 2 ? 0.12 : -0.12, i % 4 < 2 ? 0.3 : -0.3]
    limbTo(s, V(side, Math.cos(a + twist) * 0.08, Math.sin(a + twist) * 0.08), V(0, Math.cos(a) * (1 - tyre * 2), Math.sin(a) * (1 - tyre * 2)), 0.012)
  }
  return s
}
const limbTo = (s: Soup, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
  const d = b.clone().sub(a)
  s.add(new THREE.CylinderGeometry(r, r, d.length(), 4), METAL, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)))
}

interface Pose { hip: THREE.Vector3; neck: THREE.Vector3; hand: THREE.Vector3; feet: [THREE.Vector3, THREE.Vector3]; shirt: string; trousers: string }
function rider(s: Soup, p: Pose, helmet: boolean) {
  const d = p.neck.clone().sub(p.hip)
  const tilt = Math.atan2(d.z, d.y)
  const mid = p.hip.clone().lerp(p.neck, 0.5)
  s.add(new THREE.CapsuleGeometry(0.135, d.length() * 0.62, 5, 14), { color: p.shirt, rough: 0.8 }, at(mid.x, mid.y, mid.z, tilt, [1.22, 1, 0.84]))
  const trim = { color: helmet ? '#ffe5a5' : '#274668', rough: 0.65 }
  const shoulders = p.hip.clone().lerp(p.neck, 0.83)
  s.add(new THREE.SphereGeometry(1, 12, 7), { color: p.shirt }, at(0, shoulders.y, shoulders.z, tilt, [0.214, 0.106, 0.118]))
  s.add(new THREE.CylinderGeometry(0.082, 0.098, 0.058, 12), trim, at(0, p.neck.y, p.neck.z, tilt))
  s.add(new THREE.BoxGeometry(0.014, d.length() * 0.7, 0.009), trim, at(0, mid.y - Math.sin(tilt) * 0.114, mid.z + Math.cos(tilt) * 0.114, tilt))
  s.add(new THREE.SphereGeometry(0.16, 12, 8), { color: p.trousers, rough: 0.85 }, at(p.hip.x, p.hip.y, p.hip.z, 0, [1.08, 0.75, 1]))
  for (const [i, x] of ([-1, 1] as const).entries()) {
    const shoulder = V(x * 0.178, shoulders.y, shoulders.z)
    const hand = V(x * p.hand.x, p.hand.y, p.hand.z)
    const elbow = shoulder.clone().lerp(hand, 0.5).add(V(x * 0.07, -0.09, -0.05))
    limb(s, shoulder, elbow, 0.052, p.shirt)
    limb(s, elbow, hand, 0.04, helmet ? p.shirt : '#b57f5c')
    const cuff = shoulder.clone().lerp(elbow, 0.73)
    limb(s, cuff, cuff.clone().lerp(elbow, 0.24), 0.055, trim.color)
    grip(s, hand, helmet ? '#202533' : '#b57f5c', true)
    const foot = p.feet[i]
    const hip = V(x * 0.1, p.hip.y - 0.02, p.hip.z + 0.03)
    const knee = kneeOf(hip, foot)
    limb(s, hip, knee, 0.078, p.trousers)
    limb(s, knee, foot, 0.054, p.trousers)
    s.add(new THREE.SphereGeometry(1, 10, 6), helmet ? DARK : trim, at(foot.x, foot.y, foot.z + 0.04, 0.1, [0.056, 0.055, 0.126]))
    s.add(new THREE.SphereGeometry(1, 10, 4), { color: '#e4e2dc' }, at(foot.x, foot.y - 0.042, foot.z + 0.04, 0, [0.057, 0.014, 0.125]))
  }
  head(s, V(0, p.neck.y + 0.16, p.neck.z + 0.05), helmet)
}
function kneeOf(hip: THREE.Vector3, foot: THREE.Vector3): THREE.Vector3 {
  const d = foot.clone().sub(hip)
  const bend = Math.sqrt(Math.max(0.01, 0.43 ** 2 - (d.length() / 2) ** 2))
  const out = V(0, -d.z, d.y).normalize().multiplyScalar(-bend)
  if (out.z < 0) out.negate()
  return hip.clone().lerp(foot, 0.5).add(out).add(V(Math.sign(foot.x) * 0.05, 0, 0))
}
function head(s: Soup, c: THREE.Vector3, helmet: boolean) {
  s.add(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8), { color: '#b57f5c', rough: 0.6 }, at(c.x, c.y - 0.12, c.z - 0.03))
  if (helmet) {
    s.add(ball(0.142), { ...PAINT, rough: 0.2 }, at(c.x, c.y + 0.02, c.z - 0.01, 0, [0.95, 1.03, 1.08]))
    s.add(new THREE.SphereGeometry(0.146, 18, 8, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.34, Math.PI * 0.25), { color: '#0b0d10', rough: 0.05, metal: 0.4 }, at(c.x, c.y + 0.02, c.z - 0.002, 0, [0.98, 1.03, 1.1]))
    for (const i of [-1, 0, 1]) {
      s.add(new THREE.SphereGeometry(0.147, 7, 2, 4.39, 0.65, 1.2 + 0.105 * i, 0.107), { color: i ? '#61afe4' : '#faf4e7' }, at(c.x, c.y + 0.02, c.z - 0.01, 0, [0.95, 1.03, 1.08]))
    }
    const stripe = { color: '#fff4da', rough: 0.3 }
    s.add(new THREE.SphereGeometry(0.144, 18, 3, 0, Math.PI * 2, Math.PI * 0.62, 0.09), stripe, at(c.x, c.y + 0.02, c.z - 0.01, 0, [0.95, 1.03, 1.08]))
    s.add(new THREE.SphereGeometry(0.147, 14, 2, 0.58, 1.96, 1.13, 0.06), { color: '#6993b1', metal: 0.6 }, at(c.x, c.y + 0.02, c.z - 0.002, 0, [0.98, 1.03, 1.1]))
    for (const x of [-1, 1]) {
      s.add(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 10).rotateZ(Math.PI / 2), DARK, at(x * 0.132, c.y + 0.034, c.z + 0.018))
      s.add(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8).rotateZ(Math.PI / 2), METAL, at(x * 0.132, c.y + 0.034, c.z + 0.018))
    }
    s.add(new THREE.BoxGeometry(0.068, 0.02, 0.022), DARK, at(0, c.y - 0.062, c.z + 0.113, 0.5))
    return
  }
  s.add(new THREE.SphereGeometry(0.1, 12, 9), { color: '#b57f5c', rough: 0.6 }, at(c.x, c.y, c.z, 0, [0.88, 1.15, 1]))
  s.add(new THREE.BoxGeometry(0.031, 0.006, 0.006), DARK, at(0, c.y + 0.02, c.z + 0.094))
  s.add(ball(0.104), { color: '#2a1a12', rough: 0.9 }, at(c.x, c.y + 0.012, c.z - 0.022, 0, [0.9, 1.05, 0.95]))
  s.add(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI, Math.PI * 0.6, Math.PI * 0.34), { color: '#2a1a12', rough: 0.95 }, at(c.x, c.y - 0.004, c.z + 0.005, 0, [0.9, 1.17, 1.05]))
  s.add(ball(0.017), { color: '#b57f5c', rough: 0.6 }, at(c.x, c.y - 0.012, c.z + 0.104, 0, [0.9, 1.5, 1]))
  for (const x of [-0.036, 0.036]) s.add(new THREE.SphereGeometry(0.031, 10, 6), { color: '#08090a', rough: 0.05 }, at(c.x + x, c.y + 0.018, c.z + 0.083, 0, [1, 0.78, 0.5]))
  s.add(new THREE.SphereGeometry(0.112, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), { color: '#1f3b63', rough: 0.85 }, at(c.x, c.y + 0.035, c.z - 0.005, 0, [0.95, 0.95, 1.05]))
  s.add(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), { color: '#1f3b63', rough: 0.85 }, at(c.x, c.y + 0.045, c.z + 0.08, 0.15, [0.95, 1, 1.1]))
}
const pair = (front: number, rear: number, r: number): WheelSpot[] => [{ x: 0, y: r, z: front, r, steer: true }, { x: 0, y: r, z: rear, r, steer: false }]

function boxArt(): { map: THREE.CanvasTexture; sample: (u: number, v: number) => [number, number, number] } {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 1024
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 512, 1024)
  const shops = [
    ['#d5311f', 'La Milanga', 'llega caliente'], ['#147060', 'Don Pino', 'pizza al molde'],
    ['#d67919', 'El Repulgue', 'empanadas'], ['#384a90', 'La Esquina', 'helado artesanal'],
  ]
  for (const [i, [color, name, slogan]] of shops.entries()) {
    g.save()
    g.translate(0, i * 256)
    g.fillStyle = color
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = '#f4efe2'
    g.fillRect(0, 176, 256, 16)
    lettering(g, name, 128, 92, 66, 226, '#ffffff', '#ffe9b0')
    g.fillStyle = '#fff'
    g.font = '700 26px "Archivo Variable", sans-serif'
    g.fillText(slogan, 128, 146)
    g.restore()
  }
  const map = new THREE.CanvasTexture(c)
  map.flipY = false
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { map, sample: (u) => (u < 0.5 ? [0.65, 0.05, 0.03] : [1, 1, 1]) }
}

export function buildMoto(): VehicleModel {
  const s = new Soup()
  const r = 0.29
  s.add(tube([V(0, 0.92, 0.5), V(0, 0.62, 0.36), V(0, 0.44, 0.12), V(0, 0.42, -0.2)], 0.035), PAINT)
  s.add(tube([V(0, 0.5, -0.05), V(0, 0.68, -0.35), V(0, 0.76, -0.85)], 0.035), DARK)
  s.add(new THREE.CapsuleGeometry(0.1, 0.42, 5, 14).rotateX(Math.PI / 2), PAINT, at(0, 0.7, -0.42, -0.08, [1.15, 0.95, 1]))
  s.add(new THREE.CapsuleGeometry(0.11, 0.5, 5, 14).rotateX(Math.PI / 2), { color: '#141416', rough: 0.55 }, at(0, 0.82, -0.36, 0.02, [1.15, 0.5, 1]))
  s.add(new THREE.BoxGeometry(0.24, 0.24, 0.3), { color: '#85888c', rough: 0.45, metal: 0.6 }, at(0, 0.4, 0.02)).add(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14).rotateX(1.35), { color: '#9da0a4', rough: 0.4, metal: 0.7 }, at(0, 0.42, 0.24))
  for (const x of [-1, 1]) {
    s.add(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI).scale(0.14, 1, 0.55), PAINT, at(x * 0.17, 0.66, 0.36, 0.2))
    limbTo(s, V(x * 0.075, 0.86, 0.52), V(x * 0.075, r, 0.66), 0.02)
    limbTo(s, V(x * 0.09, 0.45, -0.25), V(x * 0.09, r, -0.62), 0.02)
    limbTo(s, V(x * 0.11, 0.68, -0.55), V(x * 0.11, r + 0.03, -0.6), 0.024)
    s.add(tube([V(x * 0.03, 0.98, 0.47), V(x * 0.2, 1.03, 0.45), V(x * 0.34, 1.0, 0.36)], 0.014), DARK)
    s.add(tube([V(x * 0.2, 1.03, 0.45), V(x * 0.27, 1.17, 0.45)], 0.007, 4), DARK).add(ball(0.05), { color: '#cfe0ea', rough: 0.03, metal: 1 }, at(x * 0.27, 1.2, 0.45, 0, [1.2, 0.8, 0.25]))
    s.add(ball(0.03), { color: '#e07a10', rough: 0.15, kind: KIND.turn }, at(x * 0.13, 0.9, 0.56)).add(ball(0.028), { color: '#e07a10', rough: 0.15, kind: KIND.turn }, at(x * 0.12, 0.72, -0.92))
  }
  s.add(ball(0.1), { color: '#f2f4f2', rough: 0.06, kind: KIND.head }, at(0, 0.95, 0.56, 0, [1, 0.95, 0.5])).add(ball(0.13), PAINT, at(0, 0.95, 0.5, 0, [1, 1, 0.7]))
  s.add(new THREE.BoxGeometry(0.13, 0.055, 0.04), { color: '#a30f0c', rough: 0.15, kind: KIND.tail }, at(0, 0.79, -0.92))
  s.add(tube([V(-0.1, 0.34, 0.2), V(-0.14, 0.24, 0), V(-0.16, 0.3, -0.35)], 0.022), METAL).add(new THREE.CapsuleGeometry(0.045, 0.36, 4, 12).rotateX(Math.PI / 2 - 0.12), METAL, at(-0.17, 0.33, -0.55))
  for (const [z, y] of [[0.66, r], [-0.62, r]]) s.add(new THREE.TorusGeometry(r + 0.045, 0.045, 5, 12, Math.PI * 0.62).rotateY(-Math.PI / 2).scale(1, 1, 1), z > 0 ? PAINT : DARK, at(0, y, z, -0.95))
  const label = boxArt()
  const crate = new THREE.BoxGeometry(0.46, 0.44, 0.44)
  crate.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 1 - a[i] })
  s.add(crate, { rough: 0.5, kind: KIND.sign }, at(0, 1.16, -0.586, 0.21), [0.002, 0.002, 0.495, 0.246]).add(new THREE.BoxGeometry(0.49, 0.05, 0.47), DARK, at(0, 1.375, -0.54, 0.21)).add(new THREE.BoxGeometry(0.4, 0.05, 0.4), METAL, at(0, 0.89, -0.76))
  for (const side of [-1, 1]) {
    const strap = [V(side * 0.16, 1.35, -0.32), V(side * 0.123, 1.425, -0.15), V(side * 0.121, 1.34, -0.034), V(side * 0.115, 1.13, -0.13), V(side * 0.18, 1.045, -0.33)]
    s.add(tube(strap, 0.019, 9), DARK)
    s.add(new THREE.BoxGeometry(0.024, 0.42, 0.449), DARK, at(side * 0.194, 1.16, -0.586, 0.21))
    s.add(new THREE.BoxGeometry(0.029, 0.059, 0.452), { color: '#dde0c6' }, at(side * 0.194, 1.072, -0.605, 0.21))
  }
  limbTo(s, V(0, 0.97, 0.48), V(0, 1.082, 0.414), 0.014)
  s.add(new THREE.BoxGeometry(0.081, 0.151, 0.018), DARK, at(0, 1.086, 0.41, 0.64))
  s.add(new THREE.BoxGeometry(0.07, 0.133, 0.003), { color: '#95d8fc', kind: KIND.sign }, at(0, 1.093, 0.401, 0.64))
  s.add(new THREE.BoxGeometry(0.01, 0.095, 0.005), { color: '#2157c9' }, at(0.009, 1.096, 0.399, 0.64))
  rider(s, { hip: V(0, 0.95, -0.28), neck: V(0, 1.42, -0.12), hand: V(0.296, 1.01, 0.389), feet: [V(-0.17, 0.36, 0.02), V(0.17, 0.36, 0.02)], shirt: '#c8321f', trousers: '#222a38' }, true)
  return finish('moto', { body: s, glass: new Soup(), atlas: null, map: label.map, sample: label.sample, height: 1.75, len: 1.95, width: 0.72, wheels: pair(0.66, -0.62, r), wheel: { soup: spokes(0.13, 24, '#c7cacd'), r: 1 }, livery: '', tint: '#000', alpha: 1, seat: null, farCell: 0.09 })
}

export function buildBici(): VehicleModel {
  const s = new Soup()
  const r = 0.34
  const [crank, saddle, front, rear, neck] = [V(0, 0.29, -0.05), V(0, 0.9, -0.2), V(0, r, 0.55), V(0, r, -0.5), V(0, 0.84, 0.36)]
  for (const [a, b, w] of [[crank, saddle, 0.017], [crank, neck, 0.02], [V(0, 0.8, -0.17), neck, 0.017]] as const) s.add(tube([a, b], w, 1), PAINT)
  for (const x of [-0.045, 0.045]) for (const [a, b] of [[crank, rear], [V(0, 0.78, -0.17), rear], [neck, front]]) s.add(tube([a.clone().setX(x * 0.4), b.clone().setX(x)], 0.01, 1), PAINT)
  s.add(tube([neck, V(0, 0.99, 0.33)], 0.014, 1), METAL).add(tube([V(-0.27, 1.0, 0.24), V(-0.18, 1.02, 0.35), V(0, 1.0, 0.35), V(0.18, 1.02, 0.35), V(0.27, 1.0, 0.24)], 0.013), DARK)
  s.add(new THREE.CapsuleGeometry(0.06, 0.16, 4, 10).rotateX(Math.PI / 2), DARK, at(0, 0.93, -0.22, 0, [1.2, 0.5, 1]))
  s.add(new THREE.TorusGeometry(0.095, 0.008, 5, 24).rotateY(Math.PI / 2), METAL, at(-0.05, 0.29, -0.05))
  for (const [x, y, z] of [[-0.1, 0.13, 0], [0.1, 0.45, -0.1]]) s.add(tube([V(x * 0.6, 0.29, -0.05), V(x * 0.7, y, z)], 0.009, 1), METAL).add(new THREE.BoxGeometry(0.09, 0.02, 0.07), DARK, at(x * 1.15, y, z))
  s.add(ball(0.035), { color: '#f2f4f2', rough: 0.1, kind: KIND.head }, at(0, 0.94, 0.42)).add(ball(0.028), { color: '#a30f0c', rough: 0.15, kind: KIND.tail }, at(0, 0.76, -0.24))
  s.add(tube([V(-0.17, 0.95, 0.47), V(0, 0.95, 0.62), V(0.17, 0.95, 0.47)], 0.008), METAL).add(new THREE.CylinderGeometry(0.17, 0.12, 0.2, 16, 1, true), { color: '#8a6a42', rough: 0.9 }, at(0, 0.85, 0.52))
  rider(s, { hip: V(0, 1.0, -0.2), neck: V(0, 1.47, 0), hand: V(0.24, 1.008, 0.279), feet: [V(-0.12, 0.17, 0), V(0.12, 0.49, -0.1)], shirt: '#e2dccb', trousers: '#39465a' }, false)
  return finish('bici', { body: s, glass: new Soup(), atlas: null, map: null, sample: () => [1, 1, 1], height: 1.75, len: 1.75, width: 0.56, wheels: pair(0.55, -0.5, r), wheel: { soup: spokes(0.055, 28, '#d5d8db'), r: 1 }, livery: '', tint: '#000', alpha: 1, seat: null, farCell: 0.08 })
}
