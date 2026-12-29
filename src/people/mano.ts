import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { model } from '../assets'
import { Rig, detach } from './rig'

const SHOULDER = new THREE.Vector3(0.27, -0.42, 0.02)
const ELBOW = new THREE.Vector3(0.5, -0.8, 0.2)
const STRETCH = 0.94
const WHOLE = 0.85
const FIST = [0.9, 0.95, 1, 1, 1]
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)

/** Where the hand holds a thing, in the space of that thing. `up` goes toward the index finger. */
export interface Agarre { at: THREE.Vector3; up: THREE.Vector3; fingers: THREE.Vector3; curl?: readonly number[] }

function armOnly(body: THREE.SkinnedMesh, first: THREE.Object3D): THREE.BufferGeometry {
  const own = new Set<number>()
  first.traverse((o) => { const i = body.skeleton.bones.indexOf(o as THREE.Bone); if (i >= 0) own.add(i) })
  const { skinIndex, skinWeight } = body.geometry.attributes
  const mine = (v: number) => [0, 1, 2, 3].reduce((sum, k) => sum + (own.has(skinIndex.getComponent(v, k)) ? skinWeight.getComponent(v, k) : 0), 0) > WHOLE
  const index = body.geometry.index!
  const kept: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const tri = [0, 1, 2].map((k) => index.getX(i + k))
    if (tri.every(mine)) kept.push(...tri)
  }
  const g = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(body.geometry.attributes)) g.setAttribute(name, a)
  // Without this, skin that also follows the chest stays behind when the sleeve grows.
  const root = body.skeleton.bones.indexOf(first as THREE.Bone)
  const only = skinIndex.clone() as THREE.BufferAttribute
  for (let v = 0; v < only.count; v++) for (let k = 0; k < 4; k++) if (!own.has(only.getComponent(v, k))) only.setComponent(v, k, root)
  return g.setAttribute('skinIndex', only).setIndex(kept)
}

export class Mano {
  readonly root = new THREE.Group()
  private rig: Rig
  private bones: THREE.Object3D
  private wrist = new THREE.Vector3()
  private grip = new THREE.Vector3()

  constructor(player: THREE.SkinnedMesh) {
    const { meshes, bones } = detach(cloneSkinned(model('trapito')))
    const body = meshes.find((m) => /body/.test((m.material as THREE.Material).name))!
    this.bones = bones
    this.rig = new Rig(bones)
    body.geometry = armOnly(body, this.rig.bones[this.rig.id('R_UpperArm')])
    body.material = player.material
    body.receiveShadow = true
    this.root.add(body)
    const hand = this.rig.id('R_Hand')
    this.rig.gripPoint('R', this.grip)
    this.grip.sub(this.rig.pos[hand]).applyQuaternion(this.rig.rot[hand].clone().invert())
  }

  /** The real arm is shorter than the way to the glass: only the sleeve grows, back to the shoulder. */
  private stretch(shoulder: THREE.Vector3) {
    const { rig: { arm: { R: arm }, bones, pos } } = this
    const elbow = arm.axisA.clone().multiplyScalar(arm.la)
    const long = this.root.worldToLocal(shoulder).distanceTo(pos[arm.b])
    const grow = Math.max(0, long / arm.la - 1)
    const [x, y, z] = arm.axisA.toArray()
    const m = new THREE.Matrix4().set(1 + grow * x * x, grow * x * y, grow * x * z, 0, grow * x * y, 1 + grow * y * y, grow * y * z, 0, grow * x * z, grow * y * z, 1 + grow * z * z, 0, 0, 0, 0, 1)
    m.setPosition(elbow.clone().sub(elbow.clone().applyMatrix4(m)))
    bones[arm.a].matrixWorld.multiply(m)
  }

  hold(tool: THREE.Object3D, { at, up, fingers, curl = FIST }: Agarre, camera: THREE.Camera): void {
    const { rig, root } = this
    const [hand, arm] = [rig.id('R_Hand'), rig.arm.R]
    tool.updateWorldMatrix(true, false)
    rig.reset()
    rig.fk()
    rig.curl('R', curl)
    root.quaternion.copy(camera.quaternion).multiply(HALF_TURN)
    const inside = root.quaternion.clone().invert()
    const turn = tool.getWorldQuaternion(new THREE.Quaternion()).premultiply(inside)
    const [f, u] = [fingers, up].map((v) => v.clone().applyQuaternion(turn).normalize())
    const palm = f.clone().cross(u).negate()
    rig.aimHand('R', f, palm, 1)
    this.wrist.copy(this.grip).applyQuaternion(rig.rot[hand])
    const goal = at.clone().applyMatrix4(tool.matrixWorld)
    const eye = (v: THREE.Vector3) => v.clone().applyQuaternion(camera.quaternion).add(camera.position)
    const wrist = goal.clone().sub(this.wrist.clone().applyQuaternion(root.quaternion))
    const shoulder = eye(SHOULDER)
    const away = wrist.clone().sub(shoulder)
    const reach = (arm.la + arm.lb) * STRETCH
    if (away.length() > reach) shoulder.copy(wrist).addScaledVector(away.normalize(), -reach)
    root.position.copy(shoulder).sub(rig.pos[arm.a].clone().applyQuaternion(root.quaternion))
    root.updateMatrixWorld(true)
    const local = wrist.sub(root.position).applyQuaternion(inside)
    const pole = eye(ELBOW).sub(shoulder).applyQuaternion(inside).normalize()
    rig.reach(arm, local, pole)
    rig.aimHand('R', f, palm, 1)
    this.bones.updateMatrixWorld(true)
    this.stretch(eye(SHOULDER))
    root.updateMatrixWorld(true)
  }
}
