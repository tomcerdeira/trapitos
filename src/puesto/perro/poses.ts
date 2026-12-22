import type * as THREE from 'three'
import { HUESOS, type Hueso } from './huesos'

type YZ = readonly [y: number, z: number]
/** Postura del cuerpo. Los apoyos son [y, z] de la muñeca o el garrón en el espacio del perro. */
export interface Pose {
  /** Altura y avance de la cadera, y cuánto se arquea cada tramo (negativo levanta el frente). */
  y: number; z: number; cadera: number; lomo: number; pecho: number; cuello: number; cabeza: number
  manoI: YZ; manoD: YZ; pataI: YZ; pataD: YZ
  /** Rumbo del pie: 0 como parado. */
  pieMano: number; piePata: number; piePataD: number
  /** Cuánto se abren las patas de atrás. */
  abre: number; abreD: number; cola: number
  /** 1 estira la cola en el piso. */
  reposo: number
}
export const PARADO: Pose = { y: 0.47, z: -0.22, cadera: 0, lomo: 0, pecho: 0, cuello: 0, cabeza: 0, manoI: [0.075, 0.13], manoD: [0.075, 0.13], pataI: [0.135, -0.3], pataD: [0.135, -0.3], pieMano: 0, piePata: 0, piePataD: 0, abre: 0, abreD: 0, cola: 0, reposo: 0 }
export const SENTADO: Pose = { y: 0.15, z: -0.2, cadera: -0.85, lomo: 0.08, pecho: 0.14, cuello: 0.3, cabeza: 0.32, manoI: [0.075, 0.13], manoD: [0.075, 0.115], pataI: [0.045, -0.2], pataD: [0.045, -0.2], pieMano: 0, piePata: -1.25, piePataD: -1.25, abre: 0.3, abreD: 0.3, cola: -0.3, reposo: 1 }
export const RASCA: Pose = { ...SENTADO, z: -0.18, cadera: -0.8, lomo: 0.2, cuello: 0.55, cabeza: 0.35, pataD: [0.4, 0.05], piePataD: -2.3, abreD: 0.55 }
export const ECHADO: Pose = { y: 0.128, z: -0.22, cadera: -0.2, lomo: 0, pecho: 0.02, cuello: 0.22, cabeza: 0.06, manoI: [0.03, 0.245], manoD: [0.03, 0.225], pataI: [0.05, -0.26], pataD: [0.05, -0.26], pieMano: -1.3, piePata: -1.38, piePataD: -1.38, abre: 0.4, abreD: 0.4, cola: -0.85, reposo: 1 }
export const DUERME: Pose = { ...ECHADO, cadera: -0.12, lomo: 0.04, pecho: 0.1, cuello: 1.25, cabeza: -0.95 }
export const LADRA: Pose = { ...PARADO, z: -0.25, cadera: -0.05, pecho: -0.06, cuello: -0.12, cabeza: 0.1, cola: -0.25 }

const mezclar = (a: number, b: number, k: number) => a + (b - a) * k
export function acercar(p: Pose, meta: Pose, k: number): Pose {
  const o = {} as Record<string, unknown>
  for (const n of Object.keys(p) as (keyof Pose)[]) { const [a, b] = [p[n], meta[n]]; o[n] = typeof a === 'number' ? mezclar(a, b as number, k) : [mezclar(a[0], (b as YZ)[0], k), mezclar(a[1], (b as YZ)[1], k)] }
  return o as unknown as Pose
}

const TAU = Math.PI * 2
/** Ángulo en el plano del costado: abajo es pi, adelante es pi / 2. */
const rumbo = (y: number, z: number) => { const a = Math.atan2(z, y); return a < -1 ? a + TAU : a }
const resto = (h: Hueso, k: Hueso): YZ => [HUESOS[k][1][1] - HUESOS[h][1][1], HUESOS[k][1][2] - HUESOS[h][1][2]]
interface Pata { a: Hueso; b: Hueso; c: Hueso; r1: number; r2: number; l1: number; l2: number; dobla: 1 | -1 }
const pata = (a: Hueso, b: Hueso, c: Hueso, dobla: 1 | -1): Pata => {
  const [p, q] = [resto(a, b), resto(b, c)]
  return { a, b, c, r1: rumbo(...p), r2: rumbo(...q), l1: Math.hypot(...p), l2: Math.hypot(...q), dobla }
}
const PATAS = { manoI: pata('brazoI', 'codoI', 'manoI', 1), manoD: pata('brazoD', 'codoD', 'manoD', 1), pataI: pata('musloI', 'rodillaI', 'pataI', -1), pataD: pata('musloD', 'rodillaD', 'pataD', -1) }

/** Dos huesos que llegan a un apoyo, con el pie en un rumbo dado. `giro` es la inclinación del hueso padre. */
function apoyar(h: Record<Hueso, THREE.Bone>, q: Pata, raiz: YZ, giro: number, [y, z]: YZ, pie: number) {
  const d = Math.min(q.l1 + q.l2 - 1e-3, Math.max(Math.abs(q.l1 - q.l2) + 1e-3, Math.hypot(y - raiz[0], z - raiz[1])))
  const base = rumbo(y - raiz[0], z - raiz[1])
  const a1 = base + q.dobla * Math.acos((q.l1 ** 2 + d ** 2 - q.l2 ** 2) / (2 * q.l1 * d))
  const [ky, kz] = [raiz[0] + Math.cos(a1) * q.l1, raiz[1] + Math.sin(a1) * q.l1]
  const a2 = rumbo(raiz[0] + Math.cos(base) * d - ky, raiz[1] + Math.sin(base) * d - kz)
  const [g1, g2] = [a1 - q.r1, a2 - q.r2]
  h[q.a].rotation.x = g1 - giro; h[q.b].rotation.x = g2 - g1; h[q.c].rotation.x = pie - g2
}
const seguir = (de: YZ, giro: number, [y, z]: YZ): YZ => [de[0] + y * Math.cos(giro) - z * Math.sin(giro), de[1] + y * Math.sin(giro) + z * Math.cos(giro)]

export function posar(h: Record<Hueso, THREE.Bone>, p: Pose) {
  h.cadera.position.set(0, p.y, p.z)
  h.cadera.rotation.x = p.cadera; h.lomo.rotation.x = p.lomo; h.pecho.rotation.x = p.pecho
  h.cuello.rotation.x = p.cuello; h.cabeza.rotation.x = p.cabeza
  const cad: YZ = [p.y, p.z]
  const [g1, g2] = [p.cadera + p.lomo, p.cadera + p.lomo + p.pecho]
  const pecho = seguir(seguir(cad, p.cadera, resto('cadera', 'lomo')), g1, resto('lomo', 'pecho'))
  for (const [n, q] of Object.entries(PATAS) as [keyof typeof PATAS, Pata][]) {
    const atras = q.dobla < 0
    const raiz = atras ? seguir(cad, p.cadera, resto('cadera', q.a)) : seguir(pecho, g2, resto('pecho', q.a))
    apoyar(h, q, raiz, atras ? p.cadera : g2, p[n], atras ? (n === 'pataD' ? p.piePataD : p.piePata) : p.pieMano)
  }
  h.musloI.rotation.z = p.abre; h.musloD.rotation.z = -p.abreD
  h.rodillaI.rotation.z = -p.abre; h.rodillaD.rotation.z = p.abreD
  h.cola1.rotation.x = p.cola; h.cola2.rotation.x = -0.5 * p.reposo; h.cola3.rotation.x = -0.6 * p.reposo
}
