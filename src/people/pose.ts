import * as THREE from 'three'
import { type Rig, type Side, SIDES, outward } from './rig'

// Una pose es una lista plana de canales. Cada canal persigue su valor con un resorte propio:
// caderas primero, columna después, manos al final. De ahí sale la acción superpuesta.

/** Brazo en unidades de brazo estirado desde el hombro: afuera, arriba, adelante. */
export interface ArmPose {
  at: [number, number, number]
  /** Grados que sube el codo: 0 cuelga, 90 a la altura del hombro. */
  elbow?: number
  fingers?: [number, number, number]
  palm?: [number, number, number]
  curl?: Curl
  /** 1: dedos casi rectos, doblados desde el nudillo (montoncito, pellizco). */
  flat?: number
  /** 1: `at` pasa a ser metros desde la boca y manda la punta de los dedos. */
  mouth?: number
}
export interface Pose {
  /** Grados: adelante, giro a la izquierda, inclinación a la izquierda. */
  spine?: [number, number, number]
  head?: [number, number, number]
  /** Metros: izquierda, arriba, adelante. */
  hip?: [number, number, number]
  hipTurn?: number
  L?: ArmPose
  R?: ArmPose
  /** Metros que se corre cada pie: izquierda, arriba, adelante. */
  footL?: [number, number, number]
  footR?: [number, number, number]
}

const ARM = 18
export const CH = { spine: 0, head: 3, hip: 6, hipTurn: 9, footL: 10, footR: 13, L: 16, R: 16 + ARM, size: 16 + ARM * 2 } as const
export type Curl = [number, number, number, number, number]
const FIST: Curl = [0.7, 0.8, 0.85, 0.9, 0.9]
const EASY: Curl = [0.2, 0.18, 0.24, 0.3, 0.34]

export function writePose(p: Pose, out: Float32Array) {
  out.fill(0)
  out.set(p.spine ?? [0, 0, 0], CH.spine)
  out.set(p.head ?? [0, 0, 0], CH.head)
  out.set(p.hip ?? [0, 0, 0], CH.hip)
  out[CH.hipTurn] = p.hipTurn ?? 0
  out.set(p.footL ?? [0, 0, 0], CH.footL)
  out.set(p.footR ?? [0, 0, 0], CH.footR)
  for (const s of SIDES) {
    const a = p[s]
    const o = CH[s]
    if (!a) { out.set(s === 'R' ? FIST : EASY, o + 12); continue }
    out[o] = 1
    out.set(a.at, o + 1)
    out[o + 4] = a.elbow ?? 20
    out[o + 5] = a.mouth ?? 0
    out.set(a.fingers ?? [0, 0.2, 1], o + 6)
    out.set(a.palm ?? [-1, 0, 0], o + 9)
    out.set(a.curl ?? (s === 'R' ? FIST : EASY), o + 12)
    out[o + 17] = a.flat ?? 0
  }
}

/** Frecuencia de cada canal en Hz: lo pesado va lento, la mano llega última pero rápida. */
const FREQ = new Float32Array(CH.size)
for (let i = 0; i < CH.size; i++) {
  if (i < CH.head) FREQ[i] = 3.6
  else if (i < CH.hip) FREQ[i] = 3
  else if (i < CH.L) FREQ[i] = 4
  else { const k = (i - CH.L) % ARM; FREQ[i] = k === 0 ? 3.4 : k < 6 ? 4.6 : k < 12 ? 4 : 5.5 }
}

export class PoseSprings {
  readonly x = new Float32Array(CH.size)
  private v = new Float32Array(CH.size)
  constructor() { writePose({}, this.x) }

  /** `snap` multiplica la rapidez: un latigazo no puede llegar tarde. */
  step(goal: Float32Array, dt: number, snap = 1) {
    const n = Math.max(1, Math.ceil(dt / 0.009))
    const h = dt / n
    for (let i = 0; i < CH.size; i++) {
      const w = FREQ[i] * snap * Math.PI * 2
      // Implícito: estable con cualquier paso.
      const damp = 1.44 * w * h
      const f = 1 / (1 + damp + w * w * h * h)
      for (let k = 0; k < n; k++) {
        this.v[i] = (this.v[i] + (goal[i] - this.x[i]) * w * w * h) * f
        this.x[i] += this.v[i] * h
      }
    }
    // Un brazo que recién entra no viaja desde el hombro: aparece en su lugar y sube el peso.
    for (const o of [CH.L, CH.R]) if (this.x[o] < 0.04 && goal[o] > 0) for (let k = 1; k < 12; k++) { this.x[o + k] = goal[o + k]; this.v[o + k] = 0 }
  }
  set(goal: Float32Array) { this.x.set(goal); this.v.fill(0) }
}

const DEG = Math.PI / 180
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)
const target = new THREE.Vector3()
const pole = new THREE.Vector3()
const fingers = new THREE.Vector3()
const palm = new THREE.Vector3()
const mouth = new THREE.Vector3()
const chest = new THREE.Quaternion()
const delta = new THREE.Quaternion()
const tmp = new THREE.Vector3()

const SPINE = [['Spine', 0.28], ['Spine1', 0.36], ['Spine2', 0.36]] as const
const HEAD = [['Neck', 0.4], ['Head', 0.6]] as const

/** Suma la pose a lo que dejó el clip. El orden importa: cadera, columna, cabeza, brazos. */
export class PoseRig {
  private restChest: THREE.Quaternion
  private restHead: THREE.Quaternion
  private spine: [number, number][]
  private head: [number, number][]
  private ids: { pelvis: number; chest: number; head: number }
  private hip: number
  private feet = { L: { pos: new THREE.Vector3(), rot: new THREE.Quaternion() }, R: { pos: new THREE.Vector3(), rot: new THREE.Quaternion() } }

  constructor(private rig: Rig) {
    this.ids = { pelvis: rig.id('Pelvis'), chest: rig.id('Spine2'), head: rig.id('Head') }
    this.hip = rig.id('Bip01')
    this.restChest = rig.rot[this.ids.chest].clone().invert()
    this.restHead = rig.rot[this.ids.head].clone().invert()
    this.spine = SPINE.map(([n, k]) => [rig.id(n), k])
    this.head = HEAD.map(([n, k]) => [rig.id(n), k])
  }

  /** Gira una cadena de huesos en ejes del personaje, en grados. */
  private chain(list: [number, number][], pitch: number, yaw: number, roll: number, w: number) {
    for (const [i, k] of list) {
      this.rig.turn(i, Y, yaw * DEG * k * w)
      this.rig.turn(i, X, pitch * DEG * k * w)
      this.rig.turn(i, Z, -roll * DEG * k * w)
    }
  }
  bendSpine(pitch: number, yaw: number, roll: number) { this.chain(this.spine, pitch, yaw, roll, 1) }
  bendHead(pitch: number, yaw: number, roll: number) { this.chain(this.head, pitch, yaw, roll, 1) }

  body(p: Float32Array) {
    const { rig } = this
    const root = rig.bones[this.hip]
    tmp.set(p[CH.hip], p[CH.hip + 1], p[CH.hip + 2])
    const parent = root.parent!
    root.position.add(tmp.applyQuaternion(delta.copy(parent.quaternion).invert()))
    rig.fk(0)
    rig.turn(this.ids.pelvis, Y, p[CH.hipTurn] * DEG)
    this.bendSpine(p[0], p[1], p[2])
    this.bendHead(p[3], p[4], p[5])
  }

  /** Guarda dónde dejó los pies el clip, antes de mover la cadera. */
  captureFeet() {
    for (const s of SIDES) {
      const i = this.rig.leg[s].end
      this.feet[s].pos.copy(this.rig.pos[i])
      this.feet[s].rot.copy(this.rig.rot[i])
    }
  }
  /** Pies clavados aunque baje la cadera. `lift`: metros que sube el piso bajo cada pie. `warp`: alarga el paso. */
  legs(p: Float32Array, lift: Record<Side, number>, warp = 1) {
    const hip = this.rig.pos[this.ids.pelvis].z
    for (const s of SIDES) {
      const l = this.rig.leg[s]
      const f = this.feet[s]
      const o = s === 'L' ? CH.footL : CH.footR
      target.copy(f.pos)
      target.z = hip + (target.z - hip) * warp
      target.add(tmp.set(p[o], p[o + 1] + lift[s], p[o + 2]))
      if (target.distanceToSquared(this.rig.pos[l.end]) < 1e-6) continue
      pole.subVectors(this.rig.pos[l.b], tmp.addVectors(this.rig.pos[l.a], this.rig.pos[l.end]).multiplyScalar(0.5)).normalize()
      pole.add(tmp.set(outward(s) * 0.22, 0.1, 0.9))
      this.rig.reach(l, target, pole)
      this.rig.place(l.end, f.rot)
    }
  }

  arms(p: Float32Array) {
    const { rig } = this
    chest.multiplyQuaternions(rig.rot[this.ids.chest], this.restChest)
    delta.multiplyQuaternions(rig.rot[this.ids.head], this.restHead)
    mouth.set(0, 0.05, 0.115).applyQuaternion(delta).add(rig.pos[this.ids.head])
    for (const s of SIDES) this.oneArm(s, p, CH[s])
  }

  private oneArm(s: Side, p: Float32Array, o: number) {
    const { rig } = this
    const w = THREE.MathUtils.clamp(p[o], 0, 1)
    rig.curl(s, p, o + 12, p[o + 17])
    if (w < 0.01) return
    const l = rig.arm[s]
    const side = outward(s)
    const long = l.la + l.lb
    const inChest = (k: number, out: THREE.Vector3) => out.set(p[k] * side, p[k + 1], p[k + 2]).applyQuaternion(chest)
    inChest(o + 6, fingers)
    inChest(o + 9, palm)
    inChest(o + 1, target)
    const near = THREE.MathUtils.clamp(p[o + 5], 0, 1)
    const wrist = tmp.copy(mouth).add(target).addScaledVector(fingers.normalize(), -rig.handLen)
    target.multiplyScalar(long).add(rig.pos[l.a]).lerp(wrist, near)
    target.lerpVectors(rig.pos[l.end], target, w)
    // Con el brazo a medio entrar, el codo sale de donde lo tiene el clip.
    const e = p[o + 4] * DEG
    pole.set(Math.sin(e) * side + 0.12 * side, -Math.cos(e), -0.35).applyQuaternion(chest).normalize()
    if (w < 1) {
      tmp.addVectors(rig.pos[l.a], rig.pos[l.end]).multiplyScalar(0.5)
      pole.multiplyScalar(w).add(tmp.subVectors(rig.pos[l.b], tmp).normalize().multiplyScalar(1 - w))
    }
    rig.reach(l, target, pole)
    rig.aimHand(s, fingers, palm, w)
  }
}
