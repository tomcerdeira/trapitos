import * as THREE from 'three'
import { type Kind, Soup } from './soup'

const SKIN = ['#c98f6b', '#a86f4c', '#e0b090', '#8a5a3c', '#d6a07c', '#b57f5c', '#c38a66']
const HAIR = ['#17110d', '#3a2416', '#6b6b6b', '#241a14', '#8a6a3a', '#0f0f10', '#cfcac2']
const m = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz))

/** Persona sentada vista por la ventanilla. El origen es el centro de la cabeza, mirando a +z. */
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
const limb = (s: Soup, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string) => {
  const d = b.clone().sub(a)
  const g = new THREE.CapsuleGeometry(r, d.length(), 3, 8)
  s.add(g, { color, rough: 0.85 }, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)))
}
const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Conductor con las manos en el volante. */
export function driverBust(i: number): Soup {
  const s = bust('#ffffff', i, 0, 1)
  for (const x of [-1, 1]) {
    limb(s, P(x * 0.2, -0.28, 0), P(x * 0.24, -0.46, 0.14), 0.042, '#ffffff')
    limb(s, P(x * 0.24, -0.46, 0.14), P(x * 0.15, -0.38, 0.42), 0.034, SKIN[i % SKIN.length])
  }
  return s
}
export { limb }
