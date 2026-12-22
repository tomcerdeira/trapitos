import * as THREE from 'three'

// Todo el esqueleto se calcula en el espacio del personaje (origen entre los pies, frente +z).
// Así la piel no pierde precisión aunque el personaje esté a kilómetros del origen.

export type Side = 'L' | 'R'
export const SIDES: readonly Side[] = ['L', 'R']
/** Hacia afuera del cuerpo: la izquierda del personaje es +x. */
export const outward = (s: Side): 1 | -1 => (s === 'L' ? 1 : -1)

interface Limb { a: number; b: number; end: number; la: number; lb: number; axisA: THREE.Vector3; axisB: THREE.Vector3; hinge: THREE.Vector3; hingeB: THREE.Vector3 }
interface Finger { bone: number; rest: THREE.Quaternion; axis: THREE.Vector3; k: number; straight: number }

const v1 = new THREE.Vector3()
const v2 = new THREE.Vector3()
const v3 = new THREE.Vector3()
const dir = new THREE.Vector3()
const perp = new THREE.Vector3()
const hingeM = new THREE.Vector3()
const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()
const m1 = new THREE.Matrix4()
const m2 = new THREE.Matrix4()

/** Rotación que lleva el par local (eje, bisagra) al par pedido. */
function basis(axis: THREE.Vector3, hinge: THREE.Vector3, toAxis: THREE.Vector3, toHinge: THREE.Vector3, out: THREE.Quaternion) {
  m1.makeBasis(axis, hinge, v3.crossVectors(axis, hinge))
  m2.makeBasis(toAxis, toHinge, v3.crossVectors(toAxis, toHinge))
  return out.setFromRotationMatrix(m2.multiply(m1.transpose()))
}

export class Rig {
  readonly bones: THREE.Object3D[] = []
  readonly pos: THREE.Vector3[] = []
  readonly rot: THREE.Quaternion[] = []
  /** Rotación de cada hueso en reposo, para deshacer lo que ningún clip repone. */
  readonly rest: THREE.Quaternion[] = []
  readonly restPos: THREE.Vector3[] = []
  private kept: THREE.Quaternion[] = []
  private keptPos: THREE.Vector3[] = []
  private parent: number[] = []
  private index = new Map<string, number>()
  readonly arm: Record<Side, Limb>
  readonly leg: Record<Side, Limb>
  private fingers: Record<Side, Finger[][]>
  private handAxis: Record<Side, { fingers: THREE.Vector3; palm: THREE.Vector3 }>
  readonly handLen: number

  constructor(readonly skeletonRoot: THREE.Object3D) {
    skeletonRoot.traverse((o) => {
      if (o === skeletonRoot || (o as THREE.Mesh).isMesh) return
      this.index.set(o.name.replace('Bip01_', ''), this.bones.length)
      this.parent.push(o.parent ? this.bones.indexOf(o.parent) : -1)
      this.bones.push(o)
      this.pos.push(new THREE.Vector3())
      this.rot.push(new THREE.Quaternion())
      this.rest.push(o.quaternion.clone())
      this.restPos.push(o.position.clone())
      this.kept.push(o.quaternion.clone())
      this.keptPos.push(o.position.clone())
    })
    this.fk()
    this.arm = { L: this.limb('L', 'UpperArm', 'Forearm', 'Hand', 1), R: this.limb('R', 'UpperArm', 'Forearm', 'Hand', 1) }
    this.leg = { L: this.limb('L', 'Thigh', 'Calf', 'Foot', -1), R: this.limb('R', 'Thigh', 'Calf', 'Foot', -1) }
    this.handAxis = { L: this.palm('L'), R: this.palm('R') }
    this.fingers = { L: this.fingerChain('L'), R: this.fingerChain('R') }
    this.handLen = this.pos[this.id('R_Hand')].distanceTo(this.pos[this.id('R_Finger1')]) * 1.75
  }

  id(name: string): number {
    const i = this.index.get(name)
    if (i === undefined) throw new Error(`Falta el hueso ${name}`)
    return i
  }

  /** Recalcula posiciones y rotaciones desde los huesos locales. */
  fk(from = 0) {
    for (let i = from; i < this.bones.length; i++) {
      const p = this.parent[i]
      const o = this.bones[i]
      if (p < 0) { this.pos[i].copy(o.position); this.rot[i].copy(o.quaternion); continue }
      this.pos[i].copy(o.position).applyQuaternion(this.rot[p]).add(this.pos[p])
      this.rot[i].multiplyQuaternions(this.rot[p], o.quaternion)
    }
  }
  /** El mixer no reescribe un canal que no cambió: hay que devolverle los huesos como los dejó. */
  save() { this.bones.forEach((b, i) => { this.kept[i].copy(b.quaternion); this.keptPos[i].copy(b.position) }) }
  restore() { this.bones.forEach((b, i) => { b.quaternion.copy(this.kept[i]); b.position.copy(this.keptPos[i]) }) }
  reset() { this.bones.forEach((b, i) => { b.quaternion.copy(this.rest[i]); b.position.copy(this.restPos[i]) }) }

  /** Fija la rotación de un hueso en el espacio del personaje. */
  private setRot(i: number, q: THREE.Quaternion) {
    const p = this.parent[i]
    this.bones[i].quaternion.copy(p < 0 ? q : qb.copy(this.rot[p]).invert().multiply(q))
  }
  place(i: number, q: THREE.Quaternion) { this.setRot(i, q); this.fk(i) }
  /** Gira un hueso alrededor de un eje del personaje, por encima de la animación. */
  turn(i: number, axis: THREE.Vector3, angle: number) {
    if (Math.abs(angle) < 1e-5) return
    qa.setFromAxisAngle(axis, angle).multiply(this.rot[i])
    this.setRot(i, qa)
    this.fk(i)
  }

  private limb(s: Side, a: string, b: string, c: string, bend: 1 | -1): Limb {
    const [ia, ib, ic] = [this.id(`${s}_${a}`), this.id(`${s}_${b}`), this.id(`${s}_${c}`)]
    const axisA = this.bones[ib].position.clone().normalize()
    const axisB = this.bones[ic].position.clone().normalize()
    // Bisagra en reposo: el codo cierra hacia adelante y la rodilla hacia atrás.
    const d = v1.copy(this.pos[ic]).sub(this.pos[ia]).normalize()
    const h = new THREE.Vector3().crossVectors(d, v2.set(0, 0, bend)).normalize()
    const local = (i: number, axis: THREE.Vector3) => { const l = h.clone().applyQuaternion(this.rot[i].clone().invert()); return l.addScaledVector(axis, -l.dot(axis)).normalize() }
    return { a: ia, b: ib, end: ic, la: this.bones[ib].position.length(), lb: this.bones[ic].position.length(), axisA, axisB, hinge: local(ia, axisA), hingeB: local(ib, axisB) }
  }

  private palm(s: Side) {
    const [h, f1, f2, f4] = ['Hand', 'Finger1', 'Finger2', 'Finger4'].map((n) => this.pos[this.id(`${s}_${n}`)])
    const f = f2.clone().sub(h).normalize()
    const across = f4.clone().sub(f1)
    const p = new THREE.Vector3().crossVectors(f, across).multiplyScalar(s === 'R' ? 1 : -1)
    p.addScaledVector(f, -p.dot(f)).normalize()
    const inv = this.rot[this.id(`${s}_Hand`)].clone().invert()
    return { fingers: f.applyQuaternion(inv), palm: p.applyQuaternion(inv) }
  }

  private fingerChain(s: Side): Finger[][] {
    const hand = this.id(`${s}_Hand`)
    const { fingers, palm } = this.palm(s)
    const f = fingers.applyQuaternion(this.rot[hand])
    const p = palm.applyQuaternion(this.rot[hand])
    const across = this.pos[this.id(`${s}_Finger4`)].clone().sub(this.pos[this.id(`${s}_Finger1`)]).normalize()
    const closing = new THREE.Vector3().crossVectors(f, p).normalize()
    const thumb = this.pos[this.id(`${s}_Finger01`)].clone().sub(this.pos[this.id(`${s}_Finger0`)]).normalize()
    const oppose = thumb.cross(p.multiplyScalar(0.7).addScaledVector(across, 0.6)).normalize()
    return [0, 1, 2, 3, 4].map((n) => ['', '1', '2'].flatMap((joint, depth) => {
      const bone = this.index.get(`${s}_Finger${n}${joint}`)
      if (bone === undefined) return []
      const axis = (n === 0 ? oppose : closing).clone().applyQuaternion(this.rot[bone].clone().invert())
      return [{ bone, rest: this.rest[bone], axis, k: n === 0 ? 0.55 : [1.25, 1.55, 1][depth], straight: n === 0 ? 0.5 : [1.9, 0.5, 0.25][depth] }]
    }))
  }

  /** Cierra los dedos: 0 abiertos, 1 puño. Pulgar, índice, mayor, anular, meñique. `flat` los deja rectos. */
  curl(s: Side, amounts: ArrayLike<number>, offset = 0, flat = 0) {
    this.fingers[s].forEach((chain, n) => {
      for (const f of chain) this.bones[f.bone].quaternion.copy(f.rest).multiply(qa.setFromAxisAngle(f.axis, amounts[offset + n] * THREE.MathUtils.lerp(f.k, f.straight, flat)))
    })
  }

  /** Dos huesos hasta `target`; `pole` es hacia dónde sale el codo o la rodilla. */
  reach(l: Limb, target: THREE.Vector3, pole: THREE.Vector3) {
    const s = this.pos[l.a]
    dir.subVectors(target, s)
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l.la - l.lb) * 1.08, (l.la + l.lb) * 0.998)
    dir.normalize()
    perp.copy(pole).addScaledVector(dir, -pole.dot(dir))
    if (perp.lengthSq() < 1e-6) perp.set(0, 0, -1).addScaledVector(dir, dir.z)
    perp.normalize()
    const cos = THREE.MathUtils.clamp((l.la * l.la + d * d - l.lb * l.lb) / (2 * l.la * d), -1, 1)
    const sin = Math.sqrt(1 - cos * cos)
    // La bisagra es normal al plano hombro, codo, mano.
    hingeM.crossVectors(perp, dir).normalize()
    const upper = v1.copy(dir).multiplyScalar(cos).addScaledVector(perp, sin).normalize()
    const elbow = v2.copy(s).addScaledVector(upper, l.la)
    this.setRot(l.a, basis(l.axisA, l.hinge, upper, hingeM, qa))
    this.fk(l.a)
    const fore = v1.copy(s).addScaledVector(dir, d).sub(elbow).normalize()
    this.setRot(l.b, basis(l.axisB, l.hingeB, fore, hingeM, qa))
    this.fk(l.b)
  }

  /** Centro del puño y, si se pide, la dirección por la que asoma lo que agarra (el meñique). */
  gripPoint(s: Side, out: THREE.Vector3, exit?: THREE.Vector3) {
    const hand = this.id(`${s}_Hand`)
    const [f1, f4] = [this.pos[this.id(`${s}_Finger1`)], this.pos[this.id(`${s}_Finger4`)]]
    out.addVectors(f1, f4).multiplyScalar(0.5)
    out.add(v1.copy(this.handAxis[s].palm).applyQuaternion(this.rot[hand]).multiplyScalar(0.03))
    exit?.subVectors(f4, f1).normalize()
  }

  palmOf(s: Side) { return this.handAxis[s].palm.clone().applyQuaternion(this.rot[this.id(`${s}_Hand`)]) }

  /** Orienta la mano y reparte la torsión con el antebrazo. */
  aimHand(s: Side, fingers: THREE.Vector3, palm: THREE.Vector3, weight: number) {
    const l = this.arm[s]
    const ax = this.handAxis[s]
    const f = fingers.clone().normalize()
    const p = palm.clone().addScaledVector(f, -palm.dot(f)).normalize()
    const goal = basis(ax.fingers, ax.palm, f, p, new THREE.Quaternion())
    goal.copy(this.rot[l.end].clone().slerp(goal, weight))
    const axis = l.axisB.clone().applyQuaternion(this.rot[l.b])
    const rel = goal.clone().multiply(this.rot[l.end].clone().invert())
    const twist = 2 * Math.atan2(rel.x * axis.x + rel.y * axis.y + rel.z * axis.z, rel.w)
    const wrapped = Math.atan2(Math.sin(twist), Math.cos(twist))
    this.turn(l.b, axis, THREE.MathUtils.clamp(wrapped, -1.9, 1.9) * 0.55)
    this.setRot(l.end, goal)
    this.fk(l.end)
  }
}

/** Separa huesos y mallas: las mallas van a la escena y los huesos quedan sueltos en el origen. */
export function detach(body: THREE.Object3D): { meshes: THREE.SkinnedMesh[]; bones: THREE.Object3D } {
  const meshes: THREE.SkinnedMesh[] = []
  body.updateMatrixWorld(true)
  body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o) })
  for (const m of meshes) {
    m.removeFromParent()
    m.position.set(0, 0, 0)
    m.quaternion.identity()
    m.scale.setScalar(1)
    m.bindMode = 'detached'
    m.bind(m.skeleton, new THREE.Matrix4())
    m.frustumCulled = false
  }
  return { meshes, bones: body }
}
