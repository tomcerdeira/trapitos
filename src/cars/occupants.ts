import * as THREE from 'three'
import { shareUniforms } from '../core/uniforms'
import type { Baked, Track } from '../people/bake'
import { Batch, type Dress } from '../people/batch'
import { makeBilletes } from '../people/props'
import { Rig, type Side, SIDES, outward } from '../people/rig'
import { makeBotin } from '../people/botin'
import type { BotinId } from '../ventas'
import { ELBOW, GRIP, SHOULDER } from './bust'
import { Soup } from './soup'

const place = ([x, y, z]: readonly [number, number, number]) => `${x}, ${y}, ${z}`

export function driverMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute float aJoint;
attribute vec4 aPose;
attribute vec4 aPay;
attribute vec3 aTint;
attribute vec4 aMat;
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
mat3 basis(vec3 axis) {
  vec3 y = normalize(axis), z = normalize(cross(vec3(1., 0., 0.), y));
  return mat3(cross(y, z), y, z);
}
mat3 segment(vec3 from, vec3 to) {
  mat3 frame = basis(to);
  frame[1] *= length(to) / length(from);
  return frame * transpose(basis(from));
}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb *= mix(vec3(1.0), aTint, aMat.x);`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
bool head = position.y > -0.154;
mat3 rot = mat3(1.);
vec3 pivot = vec3(0.), dest = vec3(0.);
if (head) {
  objectNormal.yz = turn(aPose.y) * objectNormal.yz;
  objectNormal.zx = turn(aPose.x) * objectNormal.zx;
} else if (aJoint != 0.) {
  float side = sign(aJoint);
  vec3 shoulder = vec3(side * ${place(SHOULDER)});
  vec3 elbow = vec3(side * ${place(ELBOW)});
  vec3 grip = vec3(side * ${place(GRIP)});
  vec3 wrist = vec3(turn(aPose.z * 1.45) * vec2(grip.x, 0.), 0.);
  wrist.yz = turn(.42) * wrist.yz + grip.yz;
  if (side > 0. && aPay.w > 0.) wrist = aPay.xyz;
  float panic = max(aPose.w, 0.), exitPose = max(-aPose.w, 0.);
  wrist = mix(wrist, vec3(side * .091, .085, .022), panic);
  wrist = mix(wrist, vec3(side * .22, -.78, .08), exitPose);
  vec3 bend = mix(elbow, vec3(side * .34, -.19, .17), panic);
  bend = mix(bend, vec3(side * .23, -.51, -.025), exitPose);
  if (side > 0.) bend = mix(bend, vec3(.43, -.14, .11), aPay.w);
  if (abs(aJoint) == 1.) {
    pivot = dest = shoulder;
    rot = segment(elbow - shoulder, bend - shoulder);
  } else if (abs(aJoint) == 2.) {
    pivot = elbow;
    dest = bend;
    rot = segment(grip - elbow, wrist - bend);
  } else {
    pivot = grip;
    dest = wrist;
    rot[0].xy = turn(aPose.z * 1.45) * rot[0].xy;
    rot[1].xy = turn(aPose.z * 1.45) * rot[1].xy;
  }
  objectNormal = rot * objectNormal;
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (head) {
  transformed.yz = turn(aPose.y) * transformed.yz;
  transformed.zx = turn(aPose.x) * transformed.zx;
} else if (aJoint != 0.) transformed = dest + rot * (position - pivot);`)
  }
  mat.customProgramCacheKey = () => 'conductor'
  return mat
}

const turned = (points: readonly (readonly [number, number])[], tall: number) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y * tall)), 14)
function leg(build: (s: Soup) => void) {
  const s = new Soup()
  build(s)
  const g = s.build()
  return g.setAttribute('color', g.attributes.aCol)
}
export const LEG = 0.41
export const thigh = (color: string) => leg((s) => {
  s.add(turned([[0, -0.6], [0.05, -0.57], [0.064, -0.48], [0.07, -0.25], [0.084, 0.15], [0.092, 0.42], [0.07, 0.56], [0, 0.6]], LEG), { color, rough: 0.9 })
})
export const shin = (color: string) => leg((s) => {
  s.add(turned([[0.052, -0.46], [0.05, -0.4], [0.054, -0.15], [0.063, 0.2], [0.062, 0.45], [0.04, 0.56], [0, 0.58]], LEG), { color, rough: 0.9 })
  const sole = new THREE.Shape().moveTo(-0.034, -0.05).bezierCurveTo(-0.036, -0.085, 0.036, -0.085, 0.034, -0.05).bezierCurveTo(0.03, 0.03, 0.05, 0.08, 0.044, 0.13).bezierCurveTo(0.036, 0.195, -0.036, 0.195, -0.044, 0.13).bezierCurveTo(-0.05, 0.08, -0.03, 0.03, -0.034, -0.05)
  const layer = (depth: number, y: number, color: string) => s.add(new THREE.ExtrudeGeometry(sole, { depth, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 }).rotateX(Math.PI / 2), { color, rough: 0.6 }, new THREE.Matrix4().setPosition(0, y, 0))
  layer(0.012, -LEG / 2 - 0.045, '#d8d5cc')
  layer(0.03, -LEG / 2 - 0.008, '#26282c')
  s.add(new THREE.SphereGeometry(1, 12, 8).scale(0.043, 0.05, 0.085), { color: '#26282c', rough: 0.6 }, new THREE.Matrix4().makeRotationX(0.35).setPosition(0, -LEG / 2 - 0.004, 0.032))
})

function prop(group: THREE.Group) {
  group.scale.setScalar(1)
  group.updateMatrixWorld()
  const soup = new Soup()
  group.traverse(o => {
    if (o instanceof THREE.Mesh) soup.add(o.geometry, { color: o.material.color.clone().multiplyScalar(1 - 0.55 * o.material.metalness) }, o.matrixWorld)
  })
  return soup
}

export function bills() {
  const g = makeBilletes()
  g.scale.setScalar(1)
  g.traverse((o) => { o.visible = true })
  const hand = new THREE.Group().add(g)
  hand.matrixAutoUpdate = false
  return hand
}

type Lie = readonly [rx: number, ry: number, rz: number, size: number]
const FLAT: Lie = [0, 0, 0, 1]
const LYING: Partial<Record<BotinId, Lie>> = {
  estereo: [0, 0.35, 0, 1], celu: [-Math.PI / 2, 0, 0.5, 1], campera: [-1.05, 0, 0.12, 0.62], termo: [0, 0.6, Math.PI / 2, 1],
  guitarra: [-0.32, 0, 0.1, 0.72], herramientas: [0, 0.12, 0, 0.8], matafuego: [0, 0.5, Math.PI / 2, 0.9],
}
/** Rests on y = 0, centered over the seat, in the pose that the thing takes when somebody drops it there. */
export function lootGeometry(id: BotinId) {
  const [rx, ry, rz, size] = LYING[id] ?? FLAT
  const g = prop(makeBotin(id)).build()
  g.setAttribute('color', g.attributes.aCol)
  g.scale(size, size, size).rotateZ(rz).rotateX(rx).rotateY(ry)
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  return g.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2)
}

const BODY = ['Bip01', 'Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
const LIMBS = ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger1', 'Finger11', 'Finger2', 'Finger21', 'Finger3', 'Finger31', 'Finger4', 'Finger41']
const NAMES = [...BODY, ...SIDES.flatMap((s) => LIMBS.map((n) => `${s}_${n}`)), ...SIDES.flatMap((s) => ['Thigh', 'Calf', 'Foot', 'Toe0'].map((n) => `${s}_${n}`))]
const PARENTS = [-1, 0, 1, 2, 3, 4, 5, 5, 7, 8, 9, 10, 11, 10, 13, 10, 15, 10, 17, 10, 19, 5, 21, 22, 23, 24, 25, 24, 27, 24, 29, 24, 31, 24, 33, 2, 35, 36, 37, 2, 39, 40, 41]
const HIDDEN = { near: /Calf|Foot|Toe/, far: /Pelvis|Thigh|Calf|Foot|Toe/ }
const HEAD = /Head|Neck/
const ROOM = 32
const BUDGET = { near: 6000, far: 900 }
const SAMPLES = 40
const FACE = new THREE.Vector3(0, 0.1, 0.02)
const RECLINE = 0.24
const COLUMN = -0.42
const CLOSED = { L: [0.25, 0.6, 0.62, 0.6, 0.55], R: [0.15, 0, 0, 0, 0] }
const FIST = { L: [0.5, 0.9, 0.92, 0.9, 0.85], R: [0.3, 0.1, 0.1, 0.1, 0.1] }
const OPEN = { L: [0, -0.05, -0.05, -0.05, -0.05], R: [-0.3, -0.62, -0.62, -0.65, -0.62] }
const BALL = new THREE.Vector3(0, 0.035, -0.11)
const TUCKED = new THREE.Matrix4().makeTranslation(FACE).multiply(new THREE.Matrix4().makeScale(0.72, 0.72, 0.72)).multiply(new THREE.Matrix4().makeTranslation(FACE.clone().negate()))
const PINCH = [0.95, 0.55, 0.62, 0.75, 0.8]
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const UP = new THREE.Quaternion()

/** What the person at the wheel does in this frame. `out` and `steps` go from 0 (seated) to 1 (standing in the street). */
export interface DriverPose { yaw: number; nod: number; steer: number; panic: number; reach: number; wave: number; sway: number; turn: number; out: number; steps: Record<Side, number>; floor: number; mood: number; rider: boolean }

/** Somebody astride a bike, in the space of the bike. `grip` is the left one, `feet` are the balls of the feet, and a `helmet` fixes the center of the head. */
export interface RidePose { hip: THREE.Vector3; helmet: THREE.Vector3 | null; lean: number; grip: THREE.Vector3; feet: Record<Side, THREE.Vector3>; yaw: number; nod: number }

function boneMatrix({ data, width }: { data: ArrayLike<number>; width: number }, row: number, bone: number, out = new THREE.Matrix4()) {
  const o = (row * width + bone * 3) * 4
  const [a, b, c] = [o, o + 4, o + 8].map((i) => [data[i], data[i + 1], data[i + 2], data[i + 3]] as const)
  return out.set(...a, ...b, ...c, 0, 0, 0, 1)
}

/** Center of the skin that each bone shares with its parent: the fallback where a joint never bends. */
function seams(g: THREE.BufferGeometry): THREE.Vector3[] {
  const { position: p, skinIndex, skinWeight } = g.attributes
  const sums = PARENTS.map(() => new THREE.Vector4())
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 4; k++) {
    const w = skinWeight.getComponent(i, k)
    if (!w) continue
    const bone = skinIndex.getComponent(i, k)
    let shared = 1e-5
    for (let j = 0; j < 4; j++) if (skinIndex.getComponent(i, j) === PARENTS[bone]) shared += skinWeight.getComponent(i, j)
    const s = w * shared
    sums[bone].add(new THREE.Vector4(p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s, s))
  }
  return sums.map((s) => new THREE.Vector3(s.x, s.y, s.z).divideScalar(s.w || 1))
}

/** The baked crowd keeps no skeleton: a joint is the point that a bone and its parent move alike in every pose. */
function jointsOf(b: Baked): THREE.Vector3[] {
  const sheet = b.texture.image as { data: Float32Array; width: number; height: number }
  const centers = seams(b.near)
  const [p, c] = [new THREE.Matrix4(), new THREE.Matrix4()]
  return PARENTS.map((parent, bone) => {
    const center = centers[bone]
    if (parent < 0) return center
    const [a, h] = [new Array<number>(9).fill(0), [0, 0, 0]]
    let scale = 0
    for (let i = 0; i < SAMPLES; i++) {
      const row = Math.floor((i / SAMPLES) * sheet.height)
      const [e, f] = [boneMatrix(sheet, row, parent, p).elements, boneMatrix(sheet, row, bone, c).elements]
      scale = e[0] * e[0] + e[1] * e[1] + e[2] * e[2]
      for (let r = 0; r < 3; r++) for (let j = 0; j < 3; j++) {
        const d = e[j * 4 + r] - f[j * 4 + r]
        h[j] -= d * (e[12 + r] - f[12 + r])
        for (let k = 0; k < 3; k++) a[j * 3 + k] += d * (e[k * 4 + r] - f[k * 4 + r])
      }
    }
    const pull = scale * 0.02
    for (let j = 0; j < 3; j++) { a[j * 4] += pull; h[j] += pull * center.getComponent(j) }
    return new THREE.Vector3(...h as [number, number, number]).applyMatrix3(new THREE.Matrix3().fromArray(a).invert())
  })
}

function skeleton(joints: readonly THREE.Vector3[]): THREE.Object3D {
  const root = new THREE.Object3D()
  const bones = NAMES.map((name) => Object.assign(new THREE.Object3D(), { name }))
  bones.forEach((bone, i) => {
    const parent = PARENTS[i]
    bone.position.copy(joints[i])
    if (parent >= 0) bone.position.sub(joints[parent])
    ;(bones[parent] ?? root).add(bone)
  })
  return root
}

const cellOf = (bone: string, coarse: number) => HEAD.test(bone) ? 0.0042 * Math.min(coarse, 1.6) : (/Finger/.test(bone) ? 0.007 : /Hand/.test(bone) ? 0.011 : 0.017) * coarse

interface Cut { up: number[]; down: number[] }
/** Joins vertices that share a bone, a cell and a patch of the texture. `down` holds what the car hides. */
function cut(g: THREE.BufferGeometry, stand: readonly THREE.Matrix4[], coarse: number, hidden: RegExp): Cut {
  const { position: p, uv, skinIndex, skinWeight } = g.attributes
  const cells = new Map<string, number>()
  const [to, low]: [number[], boolean[]] = [[], []]
  const at = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    let [bone, top] = [0, 0]
    for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > top) { top = skinWeight.getComponent(i, k); bone = skinIndex.getComponent(i, k) }
    at.fromBufferAttribute(p, i).applyMatrix4(stand[bone]).divideScalar(cellOf(NAMES[bone], coarse)).round()
    const key = `${bone} ${at.x} ${at.y} ${at.z} ${Math.round(uv.getX(i) * 24)} ${Math.round(uv.getY(i) * 24)}`
    if (!cells.has(key)) cells.set(key, i)
    to.push(cells.get(key)!)
    low.push(hidden.test(NAMES[bone]))
  }
  const out: Cut = { up: [], down: [] }
  const index = g.index!
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [to[index.getX(i)], to[index.getX(i + 1)], to[index.getX(i + 2)]]
    if (a !== b && b !== c && a !== c) ([a, b, c].filter((i) => low[i]).length > 1 ? out.down : out.up).push(a, b, c)
  }
  return out
}
/** The crowd mesh within a budget of triangles, hidden parts last: seated drivers draw only the first `seated` indices. */
function driverMesh(g: THREE.BufferGeometry, stand: readonly THREE.Matrix4[], lod: 'near' | 'far') {
  let coarse = lod === 'far' ? 2 : 1
  let parts = cut(g, stand, coarse, HIDDEN[lod])
  while (parts.up.length > BUDGET[lod] * 3 && coarse < 6) parts = cut(g, stand, coarse *= 1.12, HIDDEN[lod])
  const geometry = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) geometry.setAttribute(name, a)
  return { geometry: geometry.setIndex([...parts.up, ...parts.down]), seated: parts.up.length }
}

const spot = new THREE.Vector3()
const fingers = new THREE.Vector3()
const palm = new THREE.Vector3()
const pole = new THREE.Vector3()
const aim = new THREE.Vector3()
const goal = new THREE.Vector3()
const held = new THREE.Vector3()
const spin = new THREE.Quaternion()
const world = new THREE.Matrix4()

/** A crowd person at the wheel: same mesh and dyes as the one that walks away, with a skeleton posed here. */
export class Conductor {
  readonly meshes: THREE.InstancedMesh[]
  readonly tall: number
  readonly cash = new THREE.Matrix4()
  private rig: Rig
  private skin: THREE.Matrix4[]
  private rest: THREE.Vector3[]
  private batch: Batch
  private bones: THREE.DataTexture
  private data = new Float32Array(NAMES.length * 3 * ROOM * 4)
  private seated: number[]
  private used = 0
  private standing = false
  private tracks: Track[]
  private curls = [0, 0, 0, 0, 0]

  constructor(baked: Baked) {
    const row = baked.tracks.get('quieto')!.row
    const sheet = baked.texture.image as { data: Float32Array; width: number }
    const stand = NAMES.map((_, i) => boneMatrix(sheet, row, i))
    this.rest = jointsOf(baked).map((j, i) => j.applyMatrix4(stand[i]))
    this.rest[0].copy(this.rest[1])
    this.skin = stand.map((m, i) => new THREE.Matrix4().makeTranslation(this.rest[i].clone().negate()).multiply(m))
    this.rig = new Rig(skeleton(this.rest))
    this.tall = this.rest[6].y + FACE.y
    this.bones = new THREE.DataTexture(this.data, NAMES.length * 3, ROOM, THREE.RGBAFormat, THREE.FloatType)
    const [near, far] = [driverMesh(baked.near, stand, 'near'), driverMesh(baked.far, stand, 'far')]
    this.seated = [near.seated, far.seated]
    this.batch = new Batch({ ...baked, near: near.geometry, far: far.geometry, texture: this.bones }, ROOM)
    this.meshes = this.batch.meshes
    this.tracks = Array.from({ length: ROOM }, (_, i) => ({ row: i, frames: 1, seconds: 1, stride: 0, once: false, hands: [] }))
  }

  begin() { this.standing = false; this.used = 0 }

  add(seat: THREE.Matrix4, pose: DriverPose, dress: Dress, close: boolean): boolean {
    if (this.used >= ROOM) return false
    this.standing ||= pose.out > 0
    this.sit(pose)
    this.show(seat, dress, close, pose.mood, pose.panic > 0.2)
    return true
  }
  ride(bike: THREE.Matrix4, pose: RidePose, dress: Dress, close: boolean): boolean {
    if (this.used >= ROOM) return false
    this.standing = true
    this.straddle(pose)
    this.show(bike, dress, close, 0, false, !!pose.helmet)
    return true
  }
  private show(at: THREE.Matrix4, dress: Dress, close: boolean, mood: number, speaking: boolean, tucked = false) {
    const slot = this.used++
    const track = this.tracks[slot]
    track.expression = mood
    track.speaking = speaking
    this.write(slot, tucked)
    this.batch[close ? 'near' : 'far'].add(at, { track, at: 0, prev: null, prevAt: 0, mix: 0 }, dress, 1)
  }
  end() {
    for (const [i, mesh] of this.meshes.entries()) {
      mesh.geometry.setDrawRange(0, this.standing ? Infinity : this.seated[i])
      mesh.castShadow = this.standing
    }
    if (this.used) this.bones.needsUpdate = true
    this.batch.flush()
  }

  private sit(pose: DriverPose) {
    const { rig } = this
    const back = RECLINE * (1 - pose.out) - 0.5 * Math.sin(pose.out * Math.PI)
    rig.reset()
    rig.fk()
    const head = rig.id('Head')
    rig.turn(0, X, -back)
    rig.turn(rig.id('Neck'), X, back * 0.55)
    rig.turn(head, X, back * 0.45)
    rig.bones[0].position.sub(spot.copy(FACE).add(rig.pos[head]))
    rig.fk()
    for (const [bone, k] of [[rig.id('Neck'), 0.35], [head, 0.65]] as const) {
      rig.turn(bone, X, pose.nod * k)
      rig.turn(bone, Y, pose.yaw * k)
    }
    for (const s of SIDES) { this.arm(s, pose); this.leg(s, pose) }
  }

  private straddle(pose: RidePose) {
    const { rig } = this
    const [pelvis, neck, head] = ['Pelvis', 'Neck', 'Head'].map((n) => rig.id(n))
    rig.reset()
    rig.fk()
    rig.turn(0, X, pose.lean * 0.7)
    rig.turn(rig.id('Spine1'), X, pose.lean * 0.5)
    rig.turn(neck, X, -pose.lean * 0.55)
    rig.turn(head, X, -pose.lean * 0.65)
    if (pose.helmet) spot.copy(pose.helmet).sub(FACE).sub(rig.pos[head])
    else spot.copy(pose.hip).sub(rig.pos[pelvis])
    rig.bones[0].position.add(spot)
    rig.fk()
    for (const [bone, k] of [[neck, 0.35], [head, 0.65]] as const) {
      rig.turn(bone, X, pose.nod * k)
      rig.turn(bone, Y, pose.yaw * k)
    }
    for (const s of SIDES) {
      const side = outward(s)
      spot.copy(pose.grip).setX(side * pose.grip.x)
      fingers.set(side * 0.4, -0.4, 0.85)
      palm.set(0, -1, -0.45)
      pole.set(side * 0.7, -1, -0.35)
      this.curls.splice(0, 5, ...FIST[s])
      rig.curl(s, this.curls)
      rig.fk()
      this.hold(s)
      const limb = rig.leg[s]
      spot.copy(pose.feet[s]).add(BALL).setY(pose.feet[s].y + this.rest[limb.end].y + BALL.y)
      rig.reach(limb, spot, pole.set(side * 0.12, 0.4, 1))
      rig.place(limb.end, spin.setFromAxisAngle(X, 0.12))
    }
  }

  private arm(s: Side, pose: DriverPose) {
    const { rig } = this
    const side = outward(s)
    const pays = s === 'L' ? pose.reach : 0
    const waves = s === 'L' ? pose.wave : 0
    if (pose.rider) this.lap(side)
    else this.wheel(side, pose.steer)
    if (pays) this.toward(pays, goal.set(0.64, 0.01, 0.2), aim.set(1, -0.05, 0.25), held.set(-0.05, 0.85, -0.3), [0.1, 1, -0.3])
    if (waves) this.toward(waves, goal.set(0.33 + pose.sway, 0.02, 0.2), aim.set(0.1 + pose.sway * 2, 1, 0.1), held.set(0.35, 0, 1), [0.7, -1, 0])
    if (pose.panic) this.toward(pose.panic, goal.set(side * 0.097, 0.075, 0.015), aim.set(-side * 0.35, 0.85, -0.4), held.set(-side, -0.3, -0.1), [side, -0.45, 0.5])
    const [open, pinch] = [Math.max(pose.panic, waves), pays]
    for (let i = 0; i < 5; i++) this.curls[i] = THREE.MathUtils.lerp(THREE.MathUtils.lerp(CLOSED[s][i], PINCH[i], pinch), OPEN[s][i], open)
    rig.curl(s, this.curls)
    rig.fk()
    this.hold(s)
    if (pays) this.pinch(s)
    this.relax(rig.id(`${s}_Clavicle`), LIMBS.length, pose.turn)
  }
  private relax(from: number, count: number, k: number) {
    if (!k) return
    for (let i = from; i < from + count; i++) this.rig.bones[i].quaternion.slerp(UP, k)
    this.rig.fk()
  }
  private wheel(side: number, steer: number) {
    spin.setFromAxisAngle(X, -COLUMN)
    const a = steer * 1.45
    spot.set(side * 0.16 * Math.cos(a), side * 0.16 * Math.sin(a), 0).applyQuaternion(spin)
    spot.y -= 0.338
    spot.z += 0.429
    palm.set(-side * Math.cos(a), -side * Math.sin(a), 0).applyQuaternion(spin)
    fingers.set(-side * 0.25, 0, 1).applyQuaternion(spin)
    pole.set(side * 0.45, -1, -0.1)
  }
  private lap(side: number) {
    spot.set(side * 0.1, -0.5, 0.33)
    palm.set(0, -1, 0.1)
    fingers.set(-side * 0.5, -0.1, 1)
    pole.set(side * 0.8, -0.6, -0.5)
  }
  private toward(k: number, at: THREE.Vector3, reach: THREE.Vector3, face: THREE.Vector3, bend: readonly [number, number, number]) {
    const arc = Math.sin(k * Math.PI) * 0.1
    spot.lerp(at, k)
    spot.z += arc
    fingers.lerp(reach, k)
    palm.lerp(face, k)
    pole.lerp(at.set(...bend), k)
  }
  private hold(s: Side) {
    const { rig } = this
    fingers.normalize()
    goal.copy(spot).addScaledVector(fingers, -0.09)
    for (let i = 0; i < 2; i++) {
      rig.reach(rig.arm[s], goal, pole)
      rig.aimHand(s, fingers, palm, 1)
      rig.gripPoint(s, held)
      goal.add(spot).sub(held)
    }
  }
  private pinch(s: Side) {
    const { rig } = this
    const thumb = rig.pos[rig.id(`${s}_Finger01`)], index = rig.pos[rig.id(`${s}_Finger11`)]
    const normal = rig.palmOf(s)
    aim.copy(fingers).addScaledVector(normal, -fingers.dot(normal)).normalize()
    held.lerpVectors(thumb, index, 0.6)
    this.cash.makeBasis(goal.crossVectors(aim, normal), aim, normal).setPosition(held)
  }

  private leg(s: Side, pose: DriverPose) {
    const { rig } = this
    const limb = rig.leg[s]
    const side = outward(s)
    const step = pose.steps[s]
    const ground = this.rest[limb.end]
    spot.set(side * 0.13, -0.84, rig.pos[limb.a].z + 0.66)
    goal.set(ground.x - this.rest[6].x, ground.y - this.tall, ground.z - this.rest[6].z - FACE.z)
    spot.lerp(goal, step)
    spot.y = Math.max(spot.y, pose.floor + ground.y) + Math.sin(step * Math.PI) * 0.12
    pole.set(side * 0.18, 1, 0.35 + step)
    rig.reach(limb, spot, pole)
    rig.place(limb.end, spin.setFromAxisAngle(X, -0.5 * (1 - step)))
    this.relax(limb.a, 4, THREE.MathUtils.smoothstep(pose.out, 0.94, 1))
  }

  private write(slot: number, tucked: boolean) {
    const { rig } = this
    const head = rig.id('Head')
    rig.pos.forEach((at, i) => {
      world.makeRotationFromQuaternion(rig.rot[i]).setPosition(at)
      if (tucked && i === head) world.multiply(TUCKED)
      const e = world.multiply(this.skin[i]).elements
      const o = (slot * NAMES.length + i) * 12
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.data[o + r * 4 + c] = e[c * 4 + r]
    })
  }
}
