import * as THREE from 'three'
import type { CarPlan } from '../rules'
import { dye } from '../people/wardrobe'
import { type Kind, Soup } from './soup'

const SKIN = ['#c98f6b', '#a86f4c', '#e0b090', '#8a5a3c', '#d6a07c', '#b57f5c', '#c38a66']
const HAIR = ['#17110d', '#3a2416', '#6b6b6b', '#241a14', '#8a6a3a', '#0f0f10', '#cfcac2']
const shirts = ['#30527a', '#8c3b2e', '#d8d2c2', '#3f5a42', '#202227', '#b58a3e'].map(color => dye(color, 1))
const faces: Record<string, number> = {
  Hincha: 0, Tachero: 0, 'Recién recibida': 1, 'Mamá al volante': 1, Influencer: 1,
  Jubilado: 2, 'Economista de la tele': 2, Turista: 3, Cheto: 3, 'Porteño de ley': 0,
}

const models = ['m01', 'f01', 'm08', 'm16'] as const
export const driverFace = (plan: CarPlan) => faces[plan.driver.name] ?? 0
export const driverShirt = (plan: CarPlan) => shirts[(plan.color.charCodeAt(2) || 0) % shirts.length]
export const driverPants = '#232b40'
export const stepOut = 0.85
const [pants, hairs] = [dye(driverPants, 1), models.map((_, i) => dye(HAIR[i], 1))]
export function streetDriver(plan: CarPlan) {
  const face = driverFace(plan)
  return { model: models[face], dress: { shirt: driverShirt(plan), pants, hair: hairs[face] } }
}

const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const m = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(P(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), P(sx, sy, sz))
const { smoothstep } = THREE.MathUtils

const LOOKS = [
  { skin: '#c08a68', hair: '#17110d', tail: false }, { skin: '#d9a585', hair: '#a37f4d', tail: true },
  { skin: '#b98565', hair: '#6f6e6d', tail: false }, { skin: '#d8a888', hair: '#ab8a5a', tail: false },
]
export const SHOULDER = [0.19, -0.275, -0.03] as const
export const ELBOW = [0.28, -0.48, 0.13] as const
export const GRIP = [0.16, -0.338, 0.429] as const

/** Skull, cheeks, jaw and chin over the directions of a sphere. */
function skull(d: THREE.Vector3): THREE.Vector3 {
  const low = Math.max(0, -d.y)
  const front = smoothstep(d.z, -0.35, 0.5)
  const crown = 1 + 0.28 * smoothstep(d.y, 0.25, 0.95)
  const x = d.x * 0.08 * (1 - 0.3 * low ** 1.8) * crown
  const y = d.y * (d.y > 0 ? 0.122 : 0.108 + 0.012 * front)
  const z = d.z * (d.z > 0 ? 0.093 - 0.006 * smoothstep(d.y, 0.2, 0.9) : 0.104) * (1 - 0.5 * low * (1 - front)) * crown + 0.018 * low * front
  return P(x, y, z)
}
function shaped(round: number, tall: number, keep: (p: THREE.Vector3, d: THREE.Vector3) => number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, round, tall)
  const at = g.attributes.position
  const d = P(0, 0, 0)
  const lift: number[] = []
  for (let i = 0; i < at.count; i++) {
    const p = skull(d.fromBufferAttribute(at, i))
    lift.push(keep(p, d))
    p.addScaledVector(d, lift[i])
    at.setXYZ(i, p.x, p.y, p.z)
  }
  const index = g.index!.array
  const seen: number[] = []
  for (let i = 0; i < index.length; i += 3) if (Math.max(lift[index[i]], lift[index[i + 1]], lift[index[i + 2]]) >= 0) seen.push(index[i], index[i + 1], index[i + 2])
  g.setIndex(seen)
  g.computeVertexNormals()
  return g
}
/** Grows out of the skull above a hairline that goes from the forehead over the ears to the nape. */
const hairCap = (round: number, tall: number) => shaped(round, tall, (p) => {
  const line = p.z > 0.02 ? THREE.MathUtils.lerp(0.005, 0.071, smoothstep(p.z, 0.02, 0.07)) : THREE.MathUtils.lerp(-0.068, 0.005, smoothstep(p.z, -0.05, 0.02))
  return THREE.MathUtils.lerp(-0.006, 0.013, smoothstep(p.y - line, -0.012, 0.022))
})

const RINGS = [[-0.14, 0.058, 0.062, -0.018], [-0.172, 0.09, 0.076, -0.024], [-0.202, 0.15, 0.09, -0.03], [-0.238, 0.2, 0.1, -0.03], [-0.31, 0.21, 0.113, -0.024], [-0.44, 0.176, 0.114, -0.02], [-0.6, 0.164, 0.117, -0.015], [-0.76, 0.168, 0.12, -0.01]] as const
function chest(round: number): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = []
  for (const [y, w, d, z] of RINGS) for (let i = 0; i < round; i++) {
    const a = (i / round) * Math.PI * 2
    const [c, n] = [Math.cos(a), Math.sin(a)]
    pos.push(Math.sign(c) * Math.abs(c) ** 0.85 * w, y, z + Math.sign(n) * Math.abs(n) ** 0.85 * d)
  }
  for (let r = 1; r < RINGS.length; r++) for (let i = 0; i < round; i++) {
    const [a, b] = [(r - 1) * round + i, (r - 1) * round + ((i + 1) % round)]
    index.push(a, b, a + round, b, b + round, a + round)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const neck = (round: number) => new THREE.LatheGeometry([[0.07, -0.19], [0.056, -0.155], [0.05, -0.125], [0.052, -0.085], [0.05, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)), round)

interface Person { shirt: string; skin: string; hair: string; kind: Kind; paint: number; fine: number }
function upper({ shirt, skin, hair, kind, paint, fine }: Person): Soup {
  const s = new Soup()
  const flesh = { color: skin, rough: 0.62, kind }
  const [round, tall] = [12 * fine, 10 * fine]
  const tone = (k: number) => new THREE.Color(skin).multiplyScalar(k)
  const dot = (color: THREE.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, d: number, rough = 0.7) =>
    s.add(new THREE.SphereGeometry(1, 6, 4), { color, kind, rough }, m(x, y, z, w, h, d))
  s.add(shaped(round, tall, () => 0), flesh).add(hairCap(round, tall), { color: hair, rough: 0.9, kind })
  s.add(neck(8 * fine), flesh, m(0, 0, -0.018)).add(chest(12 * fine), { color: shirt, rough: 0.92, kind, paint })
  s.add(new THREE.CylinderGeometry(0.0055, 0.0155, 0.05, 6), flesh, m(0, -0.012, 0.0935, 1, 1, 0.95, -0.24))
  dot(tone(0.62), 0, -0.06, 0.0905, 0.021, 0.0042, 0.006)
  for (const x of [-1, 1]) {
    dot(tone(0.95), x * 0.08, -0.005, -0.008, 0.007, 0.028, 0.016)
    dot('#2a1f1b', x * 0.031, 0.014, 0.0775, 0.0125, 0.0048, 0.008, 0.2)
    dot(hair, x * 0.033, 0.031, 0.0785, 0.018, 0.0034, 0.0075, 0.9)
  }
  return s
}

export function bust(shirt: string, i: number, kind: Kind = 0, paint = 0): Soup {
  return upper({ shirt, skin: SKIN[i % SKIN.length], hair: HAIR[i % HAIR.length], kind, paint, fine: 1 })
}

const sleeve = (r: number, length: number) => {
  const h = length / 2
  const profile = [[0, -h - r * 0.8], [r * 0.6, -h - r * 0.55], [r * 0.82, -h], [r * 0.9, -h * 0.4], [r * 1.04, h * 0.35], [r, h], [r * 0.7, h + r * 0.65], [0, h + r * 0.9]]
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 10)
}
/** From the thick end `a` to the thin end `b`. */
export const limb = (s: Soup, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, paint = 0) => {
  const d = a.clone().sub(b)
  s.add(sleeve(r, d.length()), { color, paint, rough: 0.85 }, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(P(0, 1, 0), d.normalize()), P(1, 1, 1)))
}
export function grip(s: Soup, at: THREE.Vector3, color: string, bars = false) {
  const side = Math.sign(at.x)
  const hand = new THREE.Matrix4().makeRotationZ(bars ? -side * Math.PI / 2 : 0).setPosition(at)
  const skin = { color, rough: 0.72 }
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    s.add(g, skin, hand.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(side * x, y, z)))
  put(new THREE.CapsuleGeometry(0.024, 0.036, 3, 8).scale(0.62, 1.08, 1.5), 0.029, -0.002, -0.022, 0, side * 0.5)
  for (const [i, y] of [0.031, 0.0105, -0.01, -0.03].entries()) {
    const finger = new THREE.TorusGeometry(0.0235, 0.0098 - i * 0.0006, 5, 6, 3.6).rotateX(Math.PI / 2)
    if (side < 0) finger.rotateZ(Math.PI)
    put(finger, 0, y, 0, 0, side * 0.35)
  }
  put(new THREE.CapsuleGeometry(0.0105, 0.036, 2, 6), 0.006, 0.043, -0.021, 0.5, 0, side * 0.75)
}

export function driverBust(i: number): THREE.BufferGeometry {
  const { skin, hair, tail } = LOOKS[i]
  const s = upper({ shirt: '#ffffff', skin, hair, kind: 0, paint: 1, fine: 2 })
  if (tail) limb(s, P(0, 0.055, -0.125), P(0, -0.1, -0.145), 0.03, hair)
  const joints = new Array<number>(s.vertices).fill(0)
  const mark = (joint: number) => { while (joints.length < s.vertices) joints.push(joint) }
  for (const x of [-1, 1]) {
    const [shoulder, elbow, hand] = [SHOULDER, ELBOW, GRIP].map(([a, b, c]) => P(x * a, b, c))
    limb(s, shoulder.clone().add(P(-x * 0.012, -0.012, 0)), elbow, 0.058, '#ffffff', 1)
    mark(x)
    limb(s, elbow, hand.clone().add(P(x * 0.03, 0, -0.045)), 0.041, skin)
    mark(x * 2)
    grip(s, hand, skin)
    mark(x * 3)
  }
  return s.build().setAttribute('aJoint', new THREE.Int8BufferAttribute(joints, 1))
}
