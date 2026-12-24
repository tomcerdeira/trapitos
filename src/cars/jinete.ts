import * as THREE from 'three'
import { grip } from './bust'
import { type Hoop, limbOf, loft, pillow, V } from './formas'
import type { Look, Soup } from './soup'

const at = (x: number, y: number, z: number, rx = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), V(...s))
const SKIN: Look = { color: '#b57f5c', rough: 0.6 }
const BLACK: Look = { color: '#17181a', rough: 0.7 }
const HAIR: Look = { color: '#2a1a12', rough: 0.95 }
const NAVY: Look = { color: '#1f3b63', rough: 0.85 }
const THIGH = 0.43

export interface Pose { hip: THREE.Vector3; neck: THREE.Vector3; hand: THREE.Vector3; feet: [THREE.Vector3, THREE.Vector3]; shirt: string; trousers: string }
type Size = readonly [t: number, w: number, d: number]
type Fold = (angle: number, t: number) => number
interface Sleeve { path: (t: number) => THREE.Vector3; sizes: readonly Size[]; fold: Fold; sides: number }

const bump = (t: number, center: number, width: number) => Math.exp(-(((t - center) / width) ** 2))

function sized(sizes: readonly Size[], t: number): [number, number] {
  const i = Math.max(1, sizes.findIndex((s) => s[0] >= t))
  const [a, b] = [sizes[i - 1], sizes[i]]
  const k = THREE.MathUtils.smoothstep(t, a[0], b[0])
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

function sleeve({ path, sizes, fold, sides }: Sleeve, from: number, to: number, steps: number, puff = 0): THREE.BufferGeometry {
  const hoops = Array.from({ length: steps + 1 }, (_, k): Hoop => {
    const t = from + ((to - from) * k) / steps
    const [w, d] = sized(sizes, t)
    return { at: path(t), w: w + puff, d: d + puff }
  })
  return limbOf(hoops, sides, V(1, 0, 0), (a, k) => fold(a, from + (to - from) * k))
}

/** Path from `a` (0) to `c` (2) with a soft bend at `b` (1). */
function jointed(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): (t: number) => THREE.Vector3 {
  const [enter, leave] = [a.clone().lerp(b, 0.75), b.clone().lerp(c, 0.25)]
  const tip = b.clone().multiplyScalar(1.35).addScaledVector(enter.clone().add(leave), -0.175)
  const curve = new THREE.QuadraticBezierCurve3(enter, tip, leave)
  return (t) => (t < 0.75 ? a.clone().lerp(b, t) : t > 1.25 ? b.clone().lerp(c, t - 1) : curve.getPoint((t - 0.75) * 2))
}

function kneeOf(hip: THREE.Vector3, foot: THREE.Vector3): THREE.Vector3 {
  const d = foot.clone().sub(hip)
  const bend = Math.sqrt(Math.max(0.01, THIGH ** 2 - (d.length() / 2) ** 2))
  const out = V(0, -d.z, d.y).normalize().multiplyScalar(-bend)
  if (out.z < 0) out.negate()
  return hip.clone().lerp(foot, 0.5).add(out).add(V(Math.sign(foot.x) * 0.05, 0, 0))
}

function torso(p: Pose): Sleeve {
  const d = p.neck.clone().sub(p.hip)
  const base = p.hip.clone().addScaledVector(d, -0.12)
  const back = V(0, d.z, -d.y).normalize()
  return {
    path: (t) => base.clone().lerp(p.neck, t).addScaledVector(back, Math.sin(t * Math.PI) * 0.032),
    sizes: [[0, 0.15, 0.115], [0.08, 0.174, 0.146], [0.16, 0.166, 0.128], [0.34, 0.153, 0.112], [0.62, 0.184, 0.127], [0.8, 0.186, 0.112], [0.92, 0.125, 0.088], [1, 0.068, 0.066]],
    fold: (a, t) => 0.045 * Math.sin(t * 30 + 1.8 * Math.sin(a * 2)) * bump(t, 0.26, 0.15) + 0.03 * Math.sin(a * 4 + t * 14) * bump(t, 0.5, 0.25),
    sides: 18,
  }
}

function jacket(s: Soup, p: Pose, cloth: Look, trim: Look, bright: boolean) {
  const shape = torso(p)
  s.add(sleeve(shape, 0, 1, 18), cloth)
  s.add(sleeve(shape, 0, 0.065, 1, 0.007), trim)
  if (bright) s.add(sleeve(shape, 0.53, 0.585, 1, 0.004), trim)
  const front = Array.from({ length: 8 }, (_, i) => {
    const t = 0.06 + i * 0.125
    return shape.path(t).add(V(0, -Math.sin(lean(p)), Math.cos(lean(p))).multiplyScalar(sized(shape.sizes, t)[1] * (1 + shape.fold(-Math.PI / 2, t)) + 0.001))
  })
  s.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(front), 9, 0.0045, 3), { color: '#8d9094', rough: 0.35, metal: 0.6 })
  s.add(limbOf([0, 0.02, 0.045, 0.05].map((y, k) => ({ at: p.neck.clone().add(V(0, y - 0.012, y * 0.3)), w: [0.074, 0.07, 0.068, 0.058][k], d: [0.074, 0.069, 0.067, 0.057][k] })), 12), trim)
}
const lean = (p: Pose) => Math.atan2(p.neck.z - p.hip.z, p.neck.y - p.hip.y)

function arm(s: Soup, p: Pose, x: number, cloth: Look, trim: Look, helmet: boolean) {
  const shoulder = p.hip.clone().lerp(p.neck, 0.8).setX(x * 0.118)
  const hand = V(x * p.hand.x, p.hand.y, p.hand.z)
  const wrist = hand.clone().add(V(x * 0.004, 0.012, -0.05))
  const elbow = shoulder.clone().lerp(hand, 0.5).add(V(x * 0.085, -0.09, -0.05))
  const shape: Sleeve = {
    path: jointed(shoulder, elbow, wrist),
    sizes: [[0, 0.03, 0.035], [0.1, 0.057, 0.066], [0.24, 0.07, 0.074], [0.4, 0.066, 0.066], [0.7, 0.056, 0.058], [1, 0.055, 0.057], [1.35, 0.052, 0.052], [1.85, 0.04, 0.04], [2, 0.041, 0.041]],
    fold: (a, t) => 0.075 * Math.sin(t * 20 + Math.sin(a) * 1.6) * (bump(t, 1, 0.24) + 0.7 * bump(t, 1.85, 0.16) + 0.4 * bump(t, 0.3, 0.2)),
    sides: 9,
  }
  if (helmet) {
    s.add(sleeve(shape, 0, 2, 17), cloth).add(sleeve(shape, 0.56, 0.68, 1, 0.004), trim)
    s.add(sleeve(shape, 1.8, 2, 1, 0.006), { color: '#202533', rough: 0.75 })
  } else {
    const bare: Sleeve = { ...shape, sizes: [[0, 0.04, 0.04], [0.8, 0.04, 0.04], [1, 0.038, 0.04], [1.3, 0.039, 0.039], [2, 0.026, 0.028]], fold: () => 0 }
    s.add(sleeve(shape, 0, 0.82, 8), cloth).add(sleeve(shape, 0.76, 0.82, 1, 0.003), trim).add(sleeve(bare, 0.7, 2, 8), SKIN)
  }
  grip(s, hand, helmet ? '#202533' : '#b57f5c', true)
}

function leg(s: Soup, p: Pose, x: number, foot: THREE.Vector3, cloth: Look, helmet: boolean) {
  const ankle = foot.clone().add(V(0, 0.05, -0.045))
  const hip = V(x * 0.082, p.hip.y - 0.015, p.hip.z + 0.02)
  const path = jointed(hip, kneeOf(hip, ankle), ankle)
  const calf = (a: number, t: number) => (Math.sin(a) < 0 ? -Math.sin(a) * 0.24 * bump(t, 1.36, 0.2) : 0)
  const wrinkle = (a: number, t: number) => 0.065 * Math.sin(t * 24 + Math.sin(a) * 1.5) * (bump(t, 1.02, 0.14) * (1 - Math.sin(a) * 0.7) + bump(t, 1.9, 0.12)) + 0.02 * Math.sin(a * 3 + t * 8) * bump(t, 0.4, 0.3)
  const shape: Sleeve = { path, sizes: [[0, 0.088, 0.086], [0.35, 0.086, 0.086], [0.8, 0.066, 0.07], [1, 0.063, 0.068], [1.3, 0.056, 0.058], [1.75, 0.043, 0.046], [2, 0.05, 0.056]], fold: (a, t) => calf(a, t) + wrinkle(a, t), sides: 10 }
  s.add(sleeve(shape, 0, 2, 19), cloth)
  sneaker(s, foot, x, helmet)
}

function sneaker(s: Soup, foot: THREE.Vector3, x: number, dark: boolean) {
  const turn = at(foot.x, foot.y, foot.z + 0.035).multiply(new THREE.Matrix4().makeRotationY(x * 0.12))
  const upper = pillow(0.088, 0.1, 0.27, [3, 3, 7], 0.038, (p, u) => {
    const toe = THREE.MathUtils.smoothstep(u.z, -0.25, 0.85)
    if (p.y > -0.02) p.y -= (p.y + 0.02) * toe * 0.62
    p.x *= 1 - 0.2 * bump(u.z, -0.15, 0.4) - 0.12 * toe * Math.max(0, u.y)
    p.x += x * 0.008 * toe
  })
  const sole = pillow(0.096, 0.026, 0.282, [3, 1, 7], 0.012, (p, u) => {
    p.x *= 1 - 0.16 * bump(u.z, -0.15, 0.4) - 0.3 * Math.max(0, Math.abs(u.z) - 0.75) * 4 * 0.5
    p.y += 0.012 * Math.max(0, u.z - 0.5)
  })
  s.add(upper, dark ? { color: '#24262b', rough: 0.75 } : { color: '#274668', rough: 0.75 }, turn)
  s.add(sole, { color: '#e4e2dc', rough: 0.8 }, turn.clone().multiply(at(0, -0.04, 0)))
  for (const k of [0, 1, 2]) s.add(new THREE.BoxGeometry(0.044, 0.005, 0.008), { color: '#e4e2dc' }, turn.clone().multiply(at(0, 0.036 - k * 0.0125, 0.02 + k * 0.026, 0.45)))
}

export function rider(s: Soup, p: Pose, helmet: boolean) {
  const cloth: Look = { color: p.shirt, rough: 0.8 }
  const trim: Look = { color: helmet ? '#ffe5a5' : '#274668', rough: 0.65 }
  const trousers: Look = { color: p.trousers, rough: 0.88 }
  jacket(s, p, cloth, trim, helmet)
  s.add(new THREE.SphereGeometry(0.16, 11, 6), trousers, at(p.hip.x, p.hip.y - 0.01, p.hip.z, 0, [1.0, 0.72, 0.88]))
  for (const [i, x] of ([-1, 1] as const).entries()) {
    arm(s, p, x, cloth, trim, helmet)
    leg(s, p, x, p.feet[i], trousers, helmet)
  }
  const c = V(0, p.neck.y + 0.16, p.neck.z + 0.05)
  s.add(new THREE.CylinderGeometry(0.05, 0.056, 0.13, 12), helmet ? BLACK : SKIN, at(c.x, c.y - 0.115, c.z - 0.03))
  if (helmet) fullFace(s, c.add(V(0, 0.022, -0.012)))
  else bareHead(s, c)
}

/** Point of the helmet shell by azimuth (0 is the front) and height angle. */
function shell(az: number, el: number, out: number): THREE.Vector3 {
  const [front, ring] = [Math.max(0, Math.cos(az)), Math.cos(el < 0 ? el * 0.72 : el)]
  const chin = 0.03 * front ** 2 * THREE.MathUtils.smoothstep(-el, 0.12, 0.5)
  return V(Math.sin(az) * ring * (0.129 + out), Math.sin(el) * (el < 0 ? 0.166 + out : 0.147 + out), Math.cos(az) * ring * (0.15 + out + front * 0.006) + chin)
}

function patch(az: readonly [number, number], el: (u: number) => readonly [number, number], cuts: readonly [number, number], out: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, ...cuts)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i) + 0.5, p.getY(i) + 0.5]
    const [low, high] = el(u)
    p.setXYZ(i, ...shell(az[0] + (az[1] - az[0]) * u, low + (high - low) * v, out).toArray())
  }
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  return g
}

const VISOR = 1.22
const eyes = (u: number): [number, number] => { const side = Math.abs(u * 2 - 1) ** 3; return [-0.2 + side * 0.13, 0.46 - side * 0.2] }

function fullFace(s: Soup, c: THREE.Vector3) {
  const place = at(c.x, c.y, c.z)
  s.add(patch([-Math.PI, Math.PI], () => [-1.02, Math.PI / 2], [24, 12], 0), { paint: 1, rough: 0.2, metal: 0.2 }, place)
  s.add(patch([-VISOR, VISOR], eyes, [14, 5], 0.004), { color: '#0b0d10', rough: 0.05, metal: 0.4 }, place)
  const rim = Array.from({ length: 36 }, (_, i) => {
    const upper = i < 18
    const u = upper ? i / 17 : 1 - (i - 18) / 17
    return shell((u * 2 - 1) * VISOR, eyes(u)[upper ? 1 : 0], 0.003)
  })
  s.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 36, 0.0045, 3, true), BLACK, place)
  const lip = Array.from({ length: 24 }, (_, i) => shell((i / 24) * Math.PI * 2, -1.02, -0.003))
  s.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip, true), 18, 0.012, 4, true), BLACK, place)
  s.add(patch([Math.PI * 0.42, Math.PI * 1.58], () => [0.02, 0.13], [11, 1], 0.0025), { color: '#61afe4', rough: 0.3 }, place)
  s.add(patch([Math.PI * 0.42, Math.PI * 1.58], () => [-0.06, -0.01], [11, 1], 0.0025), { color: '#fff4da', rough: 0.3 }, place)
  for (const x of [-1, 1]) {
    const pivot = shell(x * 1.38, 0.1, 0.002)
    s.add(new THREE.CylinderGeometry(0.02, 0.024, 0.012, 12).rotateZ(-x * Math.PI / 2), BLACK, at(c.x + pivot.x, c.y + pivot.y, c.z + pivot.z))
  }
  s.add(patch([-0.16, 0.16], () => [-0.62, -0.52], [3, 1], 0.002), BLACK, place)
  s.add(patch([-0.13, 0.13], () => [0.72, 0.8], [3, 1], 0.002), BLACK, place)
}

function bareHead(s: Soup, c: THREE.Vector3) {
  s.add(new THREE.SphereGeometry(0.1, 18, 14), SKIN, at(c.x, c.y, c.z, 0, [0.86, 1.17, 1]))
  s.add(new THREE.SphereGeometry(0.104, 16, 10), HAIR, at(c.x, c.y + 0.012, c.z - 0.022, 0, [0.88, 1.05, 0.95]))
  s.add(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI, Math.PI * 0.62, Math.PI * 0.34), HAIR, at(c.x, c.y - 0.004, c.z + 0.004, 0, [0.89, 1.19, 1.05]))
  s.add(new THREE.SphereGeometry(0.016, 10, 8), SKIN, at(c.x, c.y - 0.01, c.z + 0.102, -0.2, [0.85, 1.6, 1]))
  s.add(new THREE.SphereGeometry(0.02, 8, 5), { color: '#8e4a40', rough: 0.6 }, at(c.x, c.y - 0.053, c.z + 0.09, 0, [1.1, 0.3, 0.6]))
  for (const x of [-1, 1]) {
    s.add(new THREE.SphereGeometry(0.031, 12, 8), { color: '#08090a', rough: 0.05 }, at(c.x + x * 0.037, c.y + 0.018, c.z + 0.081, 0, [1, 0.8, 0.45]))
    s.add(new THREE.BoxGeometry(0.005, 0.007, 0.09), BLACK, at(c.x + x * 0.083, c.y + 0.024, c.z + 0.035))
    s.add(new THREE.SphereGeometry(0.024, 8, 6), SKIN, at(c.x + x * 0.089, c.y, c.z - 0.008, 0.15, [0.35, 1.2, 0.75]))
  }
  s.add(new THREE.BoxGeometry(0.02, 0.006, 0.006), BLACK, at(c.x, c.y + 0.024, c.z + 0.098))
  s.add(cap(), NAVY, at(c.x, c.y + 0.05, c.z))
}

function cap(): THREE.BufferGeometry {
  const rows: Size[] = [[-0.004, 0.092, 0.107], [0.02, 0.099, 0.116], [0.042, 0.1, 0.122], [0.058, 0.084, 0.108], [0.068, 0.045, 0.062]]
  return loft(rows.map(([y, w, d], k) => Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2
    const [front, peak] = [Math.max(0, Math.sin(a)), k < 2 ? 0.045 - k * 0.012 : 0]
    return V(Math.cos(a) * w, y - front * peak * 0.4, Math.sin(a) * d + front ** 2 * peak - 0.008)
  }).reverse()))
}
