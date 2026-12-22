import * as THREE from 'three'
import { type Kit, type Pintura, V, pintura } from './kit'

export interface Ropa { torso: Pintura; piernas: Pintura; piel: Pintura; pelo: Pintura; pollera?: Pintura; sombrero?: Pintura }
/** Arms: [hand x, hand y, hand z] relative to the shoulder on each side. */
export interface Pose { izq?: [number, number, number]; der?: [number, number, number]; paso?: number; inclina?: number; soloTorso?: boolean }

const ZAPATO = pintura('#1c1816', 0.4)

/** Life-size figure, 1.74 m, made with lathed shapes. */
export function figura(k: Kit, x: number, y: number, z: number, giro: number, r: Ropa, pose: Pose = {}): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pose.inclina ?? 0, giro, 0, 'YXZ')).setPosition(x, y, z)
  k.con(m, () => {
    const paso = pose.paso ?? 0.08
    if (!pose.soloTorso) for (const s of [-1, 1]) pierna(k, s, s * paso, r)
    if (r.pollera) k.torno('liso', [[0.3, 0.42], [0.25, 0.6], [0.2, 0.85], [0.13, 1.03]], 0, 0, 0, r.pollera, 16, true)
    k.con(new THREE.Matrix4().makeScale(1.32, 1, 0.82), () => k.torno('liso', [[0.125, 0.86], [0.14, 0.95], [0.118, 1.08], [0.142, 1.28], [0.148, 1.38], [0.1, 1.46], [0.05, 1.49]], 0, 0, 0, r.torso, 16, true))
    k.tubo('liso', V(0, 1.44, 0), V(0, 1.56, 0.01), 0.052, r.piel, 10)
    k.con(new THREE.Matrix4().makeScale(0.92, 1.18, 1.04).setPosition(0, 1.645, 0.015), () => k.geo('liso', CABEZA, r.piel))
    k.con(new THREE.Matrix4().makeScale(1, 1.1, 1.1).setPosition(0, 1.672, -0.012), () => k.geo('liso', PELO, r.pelo))
    k.caja('liso', 0, 1.635, 0.125, 0.024, 0.04, 0.03, r.piel)
    if (r.sombrero) k.torno('liso', [[0.19, 0], [0.185, 0.02], [0.108, 0.025], [0.105, 0.11], [0.06, 0.135], [0.001, 0.12]], 0, 1.715, 0, r.sombrero, 18)
    brazo(k, -1, pose.izq ?? [-0.08, -0.52, 0.06], r)
    brazo(k, 1, pose.der ?? [0.08, -0.52, 0.06], r)
  })
}
const CABEZA = new THREE.SphereGeometry(0.108, 16, 12)
const PELO = new THREE.SphereGeometry(0.111, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)

function pierna(k: Kit, s: number, avance: number, r: Ropa) {
  const [cadera, rodilla, tobillo] = [V(s * 0.09, 0.9, 0), V(s * 0.1, 0.49, avance * 0.7 + 0.03), V(s * 0.105, 0.08, avance)]
  const p = r.pollera ? r.piel : r.piernas
  k.tubo('liso', cadera, rodilla, 0.088, p, 10, 0.062).tubo('liso', rodilla, tobillo, 0.062, p, 10, 0.045)
  k.caja('liso', tobillo.x, 0.045, avance + 0.06, 0.09, 0.09, 0.27, ZAPATO)
}
function brazo(k: Kit, s: number, mano: [number, number, number], r: Ropa) {
  const h = V(s * 0.19, 1.4, 0)
  const m = V(h.x + mano[0], h.y + mano[1], mano[2])
  const d = h.distanceTo(m)
  const codo = h.clone().add(m).multiplyScalar(0.5)
  const falta = Math.sqrt(Math.max(0, 0.29 ** 2 - (d / 2) ** 2))
  codo.x += s * falta * 0.75
  codo.y -= falta * 0.45
  k.tubo('liso', h, codo, 0.05, r.torso, 9, 0.04).tubo('liso', codo, m, 0.04, r.torso, 9, 0.03)
  k.con(new THREE.Matrix4().makeTranslation(h.x, h.y, 0), () => k.geo('liso', HOMBRO, r.torso))
  k.con(new THREE.Matrix4().makeTranslation(m.x, m.y, m.z), () => k.geo('liso', MANO, r.piel))
}
const HOMBRO = new THREE.SphereGeometry(0.056, 9, 7)
const MANO = new THREE.SphereGeometry(0.042, 9, 7)

export const PIEL = ['#c98f6b', '#a66d4a', '#e0ac86', '#8a5638'].map((c) => pintura(c, 0.62))
export const PELOS = ['#1d1512', '#3a2517', '#7a5228', '#0f0e10'].map((c) => pintura(c, 0.7))
export const TELAS = ['#1f2a44', '#8a1f24', '#d9d2c3', '#2f4a35', '#c98a1e', '#3b3b40', '#6b2f5a', '#1c1c1f'].map((c) => pintura(c, 0.85))
