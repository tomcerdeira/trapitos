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
export function streetDriver(plan: CarPlan) {
  const face = driverFace(plan)
  return { model: models[face], dress: { shirt: driverShirt(plan), pants: dye(driverPants, 1), hair: dye(HAIR[face], 1) } }
}

const m = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz))

export function bust(shirt: string, i: number, kind: Kind = 0, paint = 0): Soup {
  const s = new Soup()
  const skin = { color: SKIN[i % SKIN.length], rough: 0.6, kind }
  const cloth = { color: shirt, rough: 0.9, kind, paint }
  s.add(new THREE.SphereGeometry(0.1, 10, 8), skin, m(0, 0, 0.005, 0.86, 1.16, 1))
  s.add(new THREE.SphereGeometry(0.108, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), { color: HAIR[i % HAIR.length], rough: 0.85, kind }, m(0, 0.018, -0.012, 0.9, 1.12, 1.04, -0.32))
  s.add(new THREE.SphereGeometry(0.018, 6, 5), skin, m(0, -0.012, 0.105))
  s.add(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8), skin, m(0, -0.13, -0.015))
  s.add(new THREE.CapsuleGeometry(0.15, 0.3, 3, 9), cloth, m(0, -0.44, -0.03, 1.18, 1, 0.72))
  s.add(new THREE.SphereGeometry(0.2, 10, 6), cloth, m(0, -0.27, -0.03, 1.06, 0.5, 0.62))
  return s
}
const limb = (s: Soup, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, paint = 0) => {
  const d = b.clone().sub(a)
  const g = new THREE.CapsuleGeometry(r, d.length(), 3, 8)
  s.add(g, { color, paint, rough: 0.85 }, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)))
}
const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export function grip(s: Soup, at: THREE.Vector3, color: string, bars = false) {
  const side = Math.sign(at.x)
  const hand = new THREE.Matrix4().makeRotationZ(bars ? -side * Math.PI / 2 : 0).setPosition(at)
  const skin = { color, rough: 0.75 }
  s.add(new THREE.SphereGeometry(1, 7, 5), skin, hand.clone().multiply(m(0, 0, -0.014, 0.038, 0.051, 0.04)))
  for (const y of [-0.03, -0.01, 0.01, 0.03]) {
    s.add(new THREE.SphereGeometry(1, 6, 4), skin, hand.clone().multiply(m(0, y, 0.016, 0.038, 0.013, 0.023)))
  }
  s.add(new THREE.SphereGeometry(1, 6, 4), skin, hand.clone().multiply(m(-side * 0.03, 0.021, -0.005, 0.018, 0.019, 0.035, 0.45)))
}

export function driverBust(i: number): THREE.BufferGeometry {
  const s = bust('#ffffff', i, 0, 1)
  const skin = SKIN[i]
  const hair = HAIR[i]
  const oval = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    s.add(new THREE.SphereGeometry(1, 7, 5), { color }, m(x, y, z, w, h, d))
  const ink = '#251c1c'
  oval(skin, 0, -0.053, 0.031, 0.069, 0.064, 0.063)
  oval('#713c33', 0, -0.055, 0.094, 0.024, 0.005, 0.004)
  oval('#202433', 0, -0.185, -0.021, 0.093, 0.035, 0.082)
  for (const x of [-1, 1]) {
    oval(skin, x * 0.085, -0.008, 0, 0.017, 0.028, 0.018)
    oval('#fff2de', x * 0.034, 0.008, 0.095, 0.018, 0.012, 0.009)
    oval(ink, x * 0.034, 0.008, 0.102, 0.009, 0.01, 0.005)
    oval(hair, x * 0.035, 0.03, 0.093, 0.024, 0.006, 0.006)
    if (i === 1) {
      oval(hair, x * 0.078, -0.026, -0.027, 0.035, 0.134, 0.069)
      oval('#efb73b', x * 0.088, -0.039, 0.037, 0.009, 0.015, 0.01)
    } else if (i === 2) {
      s.add(new THREE.TorusGeometry(0.027, 0.004, 4, 12), { color: ink }, m(x * 0.035, 0.008, 0.11, 1, 0.84))
    } else if (i === 3) {
      oval('#192838', x * 0.035, 0.008, 0.108, 0.034, 0.024, 0.01)
    }
  }
  if (i === 0) {
    oval('#274c7a', 0, 0.081, -0.009, 0.104, 0.076, 0.116)
    oval('#274c7a', 0, 0.065, 0.1, 0.099, 0.012, 0.076)
    oval('#f4d673', 0, 0.102, 0.099, 0.017, 0.017, 0.005)
  } else if (i === 1) {
    oval(hair, 0.043, 0.075, 0.054, 0.052, 0.044, 0.05)
    oval(hair, 0, 0.112, -0.089, 0.063, 0.063, 0.063)
  } else {
    oval(ink, 0, 0.012, 0.111, 0.014, 0.004, 0.004)
    if (i === 2) oval('#c4c1bc', 0, -0.038, 0.097, 0.039, 0.012, 0.013)
    else oval(hair, 0.021, 0.097, 0.05, 0.073, 0.052, 0.061)
  }
  const joints = new Array(s.vertices).fill(0)
  for (const x of [-1, 1]) {
    const elbow = P(x * 0.236, -0.456, 0.127)
    const hand = P(x * 0.16, -0.338, 0.429)
    limb(s, P(x * 0.18, -0.272, -0.01), elbow, 0.056, '#ffffff', 1)
    while (joints.length < s.vertices) joints.push(x)
    limb(s, elbow, hand, 0.038, skin)
    while (joints.length < s.vertices) joints.push(x * 2)
    grip(s, hand, skin)
    while (joints.length < s.vertices) joints.push(x * 3)
  }
  return s.build().setAttribute('aJoint', new THREE.Int8BufferAttribute(joints, 1))
}
export { limb }
