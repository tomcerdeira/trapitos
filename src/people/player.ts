import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clips, model } from '../assets'
import type { City } from '../city/city'
import type { Input } from '../core/inputTypes'
import { spread } from '../core/spread'
import type { Box } from '../cars/types'
import type { Frame, Vec2 } from '../core/types'
import type { Persona } from '../persona'
import type { Puesta } from '../ropa'
import { robado, type VentaId } from '../ventas'
import { U } from '../core/uniforms'
import { accessories } from './accessories'
import { Acting } from './acting'
import { Aspecto, loadFace } from './aspecto'
import { type Capsule, Cloth } from './cloth'
import { holdBack } from './correa'
import { Mano } from './mano'
import { Locomotion } from './motion'
import { CH, PoseRig } from './pose'
import { Head, Outfit } from './outfit'
import { makeHats } from './sombreros'
import { makeBotin } from './botin'
import { makeGoods, makePhone, makeBilletes, makeMate, makeRamo } from './props'
import type { Prop } from './gestures'
import { Rig, SIDES, type Side, detach } from './rig'
import { type NearBoxes, angleTo, clearSpot, damp, duty, overlaps, around, slide, solids } from './solid'
import type { Gesture, Player, PlayerMode } from './types'

const WALK = 1.7
const JOG = 4.2
const SPRINT = 6.5
const RADIUS = 0.34
const BODY = 0.16
const SAFE = 0.7
const KNOCK = 3.6
const STUN = 0.42
const LUNGE = 0.4
const ARM = 1.45
const ACCEL = 17
const FIRST_STEP = 0.52
const STARTING = 0.35
const BRAKE = 25
const OWN_TEXTURE_SIZE = 1024

/** The hands need the place of the rag. */
const NO_RAG: ReadonlySet<Gesture> = new Set<Gesture>(['abrazo', 'saludoMano', 'chocaCinco', 'manosArriba', 'esposado', 'cartel', 'cabeza', 'rendido'])

const clamp = THREE.MathUtils.clamp

class Trapito implements Player {
  readonly root = new THREE.Group()
  readonly pos = new THREE.Vector3()
  heading = 0
  tired = false
  boost = 1
  traction = 1
  home: Vec2 | null = null
  private _mode: PlayerMode = 'libre'
  private body = new THREE.Group()
  private rig: Rig
  private poses: PoseRig
  private loco: Locomotion
  private acting = new Acting()
  private cloth = new Cloth()
  private props: Record<Prop, THREE.Group> = { celular: makePhone(), mate: makeMate(), botin: new THREE.Group(), ramo: makeRamo(), billetes: makeBilletes() }
  private goods: Partial<Record<VentaId, THREE.Group>> = {}
  private accessories: ReturnType<typeof accessories>
  private effort = 0
  private dirt = 0
  private bruise = 0
  private pivot = 0
  private seated: { from: THREE.Vector3; heading: number; height: number } | null = null
  private spot: { at: Vec2; face?: Vec2; speed: number } | null = null
  private basis = [new THREE.Vector3(), new THREE.Vector3()] as const
  private grip = new THREE.Matrix4()
  private outfit: Outfit
  private bodyMesh: THREE.SkinnedMesh
  private headLook: Head
  private hats = makeHats()
  private aspecto: Aspecto | null = null
  private makeAspecto: () => Promise<Aspecto>
  private headRest: THREE.Quaternion
  private vel: Vec2 = { x: 0, z: 0 }
  private speedBonus = 1
  private going = 0
  private jump: { high: number; seconds: number; isSeen: boolean; t: number } | null = null
  private blow: { x: number; z: number; t: number } | null = null
  private target: Vec2 | null = null
  private aim: { at: Vec2; t: number } | null = null
  private lean = { pitch: 0, roll: 0, turn: 0 }
  private look = { yaw: 0 }
  private gaze = new THREE.Vector3()
  private headRotation = new THREE.Quaternion()
  private lift: Record<Side, number> = { L: 0, R: 0 }
  private capsules: Capsule[] = [0.155, 0.15, 0.1, 0.1].map((r) => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r }))
  private hand = new THREE.Vector3()
  private down = new THREE.Vector3()
  private sink: number

  constructor(private city: City, private input: Input, private yaw: () => number, textureSize?: number) {
    const { meshes, bones } = detach(cloneSkinned(model('trapito')))
    for (const o of meshes) { o.material = (o.material as THREE.Material).clone(); o.castShadow = o.receiveShadow = true }
    const [head, body] = [/head/, /body/].map((n) => meshes.find((o) => n.test((o.material as THREE.Material).name))!)
    const whole = head.geometry
    this.outfit = new Outfit(body, textureSize)
    this.bodyMesh = body
    this.headLook = new Head(head, textureSize)
    const hair = this.hats.pelo as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
    this.makeAspecto = async () => new Aspecto({ head, body, hair, whole }, await loadFace(), textureSize ?? OWN_TEXTURE_SIZE)
    this.body.add(...meshes)
    this.root.add(this.body, this.cloth.group)
    this.body.add(...Object.values(this.props), ...Object.values(this.hats))
    this.rig = new Rig(bones)
    this.accessories = accessories(this.rig, this.body)
    for (const prop of Object.values(this.props)) { prop.visible = false; prop.scale.setScalar(0.001) }
    this.headRest = this.rig.rot[this.rig.id('Head')].clone().invert()
    this.poses = new PoseRig(this.rig)
    const foot = this.rig.id('L_Foot')
    const flat = this.rig.pos[foot].y
    this.loco = new Locomotion(this.rig, clips)
    this.loco.update(0, 0, 0)
    this.rig.fk()
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).defines = { ...(o.material as THREE.Material).defines, NO_REVEAL: '' } })
    this.sink = flat - Math.min(this.rig.pos[foot].y, this.rig.pos[this.rig.id('R_Foot')].y)
  }

  get currentGesture() { return this.acting.current }
  get sitting() { return !!this.seated }
  get speed() { return Math.hypot(this.vel.x, this.vel.z) }
  get stride() { return this.loco.phase }
  get mode() { return this._mode }
  set mode(m: PlayerMode) {
    this._mode = m
    this.root.visible = m !== 'manejar'
    this.acting.ready = m === 'guiar'
    if (m !== 'libre') this.cloth.reset()
  }

  get carrying() { return this.acting.carrying }
  set carrying(on: boolean) { this.acting.carrying = on }

  gesture(g: Gesture) { this.acting.play(g) }
  hold(id: VentaId) {
    const item = this.goods[id] ??= robado(id) ? makeBotin(id) : makeGoods(id)
    item.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material.defines ??= { NO_REVEAL: '' }
    })
    this.props.botin.clear().add(item)
  }
  private lent: Mano | null = null
  arm() { return this.lent ??= new Mano(this.bodyMesh) }
  face(p: Vec2 | null) { this.target = p }
  setObstacles(near: NearBoxes) { solids.near = near }
  private people: () => readonly Vec2[] = () => []
  setPeople(people: () => readonly Vec2[]) { this.people = people }
  /** A person already too close does not count, or the player gets stuck. */
  private bodies(): Box[] {
    if (this._mode !== 'libre' || this.aim) return []
    return this.people().filter((q) => { const d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z); return d < 1.5 && d > RADIUS + BODY - 0.05 })
      .map(({ x, z }) => ({ x, z, heading: 0, halfLen: BODY, halfWidth: BODY }))
  }
  async setGear(trapo: number, zapatillas: number, puesta: Puesta = {}, slowly = false) {
    this.cloth.setLevel(trapo)
    const k = clamp(Math.round(zapatillas), 0, 4)
    if (!slowly) this.outfit.wear(puesta, k)
    else if (!(await spread(this.outfit.change(puesta, k)))) return
    this.accessories.pouch.visible = trapo >= 1 && puesta.torso !== 'saco' && puesta.torso !== 'luces'
    this.accessories.chain.visible = trapo >= 3 || puesta.torso === 'luces'
    this.hats.crest.visible = trapo >= 2 && !puesta.cabeza
    this.hats.frames.visible = puesta.cara === 'anteojos' && k >= 2
    this.hats.boina.visible = puesta.cabeza === 'boina'
    this.hats.gorra.visible = puesta.cabeza === 'gorra'
    this.hats.pelo.visible = !puesta.cabeza
    this.hats.navidad.visible = puesta.cabeza === 'navidad'
    this.hats.anteojos.visible = puesta.cara === 'anteojos'
    this.speedBonus = 1 + k * 0.03
    if (slowly) this.accessories.update() // here and not in the next frame, which has work of its own
  }
  async wear(look: Persona, puesta: Puesta = {}) {
    await this.setGear(0, 0, puesta, true)
    this.aspecto ??= await this.makeAspecto()
    this.aspecto.wear(look)
    this.body.scale.setScalar(this.aspecto.height)
  }
  headAt(out: THREE.Vector3) {
    this.root.updateWorldMatrix(true, true)
    this.body.localToWorld(out.copy(this.rig.pos[this.rig.id('Head')]))
  }
  handAt(out: THREE.Vector3) { this.rig.gripPoint('R', out); this.toWorld(out) }
  teleport(x: number, z: number, heading: number) {
    this.seat(null)
    this.pos.set(x, 0, z)
    this.city.collide(this.pos, RADIUS)
    this.settle()
    this.pos.y = this.city.groundAt(this.pos.x, this.pos.z)
    this.heading = heading
    this.pivot = 0
    this.vel = { x: 0, z: 0 }
    this.lift = { L: 0, R: 0 }
    this.cloth.reset()
  }

  seat(at: Vec2 & { y: number; heading: number } | null) {
    if (at) {
      const ground = this.city.groundAt(at.x, at.z)
      this.seated = { from: this.seated?.from ?? this.pos.clone(), heading: this.seated?.heading ?? this.heading, height: at.y - ground }
      this.pos.set(at.x, ground, at.z)
      this.heading = at.heading
      this.vel = { x: 0, z: 0 }
      this.lean = { pitch: 0, roll: 0, turn: 0 }
      this.pivot = 0
    } else if (this.seated) {
      this.pos.copy(this.seated.from)
      this.heading = this.seated.heading
      this.seated = null
    } else return
    this.cloth.reset()
  }

  stand(at: Vec2 | null, face?: Vec2, speed = JOG) { this.spot = at && { at, face, speed } }
  guard(on: boolean) { this.acting.ready = on }
  lunge(at: Vec2) { this.aim = { at, t: LUNGE } }
  hurt(from: Vec2, down = false) {
    this.bruise = 1
    this.dirt = Math.min(1, this.dirt + (down ? 0.45 : 0.15))
    this.aim = null
    const [dx, dz] = [this.pos.x - from.x, this.pos.z - from.z]
    const l = Math.hypot(dx, dz) || 1
    this.blow = { x: dx / l, z: dz / l, t: 0 }
    this.vel = { x: (dx / l) * KNOCK, z: (dz / l) * KNOCK }
    this.acting.hurt(down)
  }
  air = 0
  launch(high: number, seconds: number, isSeen = false) { this.jump = { high, seconds, isSeen, t: 0 } }
  private settle() { const q = clearSpot(this.city, this.pos, RADIUS); this.pos.x = q.x; this.pos.z = q.z }

  update(f: Frame) {
    const dt = Math.min(f.dt, 0.05)
    if (this._mode === 'manejar' || dt <= 0) return
    if (this.seated) this.gesture('sentado')
    const turning = this.seated ? 0 : this.move(dt)
    this.animate(dt, f.t, turning)
    this.root.position.set(0, 0, 0)
    this.body.position.copy(this.pos)
    this.body.position.y += this.soar(dt) + this.acting.lift
    this.body.rotation.set(this.lean.pitch * 0.011, this.heading + this.acting.spin, 0, 'YXZ')
    this.body.updateMatrix()
    const action = this.acting.current
    this.cloth.group.visible = !this.carrying && !(action && (NO_RAG.has(action) || (action.startsWith('selfie') && action !== 'selfieTrapo')))
    if (!this.cloth.group.visible || this.acting.raisingRag) this.cloth.reset()
    if (this.cloth.group.visible) this.swingCloth(dt, f.t)
  }

  private wish(): Vec2 {
    if (this.blow || this.input.viewing) return { x: 0, z: 0 }
    if (this.aim) {
      const [dx, dz] = [this.aim.at.x - this.pos.x, this.aim.at.z - this.pos.z]
      const d = Math.hypot(dx, dz) || 1
      const v = Math.min(JOG, Math.max(0, d - ARM) * 7)
      return { x: (dx / d) * v, z: (dz / d) * v }
    }
    if (this._mode === 'guiar') return this.toPost()
    if (this.spot) {
      const [dx, dz] = [this.spot.at.x - this.pos.x, this.spot.at.z - this.pos.z]
      const d = Math.hypot(dx, dz)
      const v = Math.min(this.spot.speed, d * 7)
      return d < 0.03 ? { x: 0, z: 0 } : { x: (dx / d) * v, z: (dz / d) * v }
    }
    if (this._mode !== 'libre' || !this.input.enabled) return { x: 0, z: 0 }
    const { x, y } = this.input.move
    const m = Math.min(1, Math.hypot(x, y))
    if (m < 0.08) return { x: 0, z: 0 }
    const start = THREE.MathUtils.lerp(FIRST_STEP, 1, clamp(this.going / STARTING, 0, 1))
    const v = (this.input.held('correr') && !this.tired ? SPRINT : m < 0.5 ? (WALK * m) / 0.5 : THREE.MathUtils.lerp(WALK, JOG, (m - 0.5) / 0.5) * start) * this.speedBonus * this.boost
    const a = this.yaw() + 0.7 * U.uMareo.value.x * Math.sin(U.uTime.value * 1.3)
    const [s, c] = [Math.sin(a), Math.cos(a)]
    const want = { x: ((s * y - c * x) / m) * v, z: ((c * y + s * x) / m) * v }
    return this.home ? holdBack(want, this.home, this.pos) : want
  }

  private toPost(): Vec2 {
    if (!duty.post) return { x: 0, z: 0 }
    const goal = { ...duty.post }
    const car = this.target
    const boxes = solids.near(this.pos.x, this.pos.z, 6)
    const danger = car && boxes.find((b) => Math.hypot(b.x - car.x, b.z - car.z) < 0.8 && overlaps(b, goal.x, goal.z, SAFE))
    if (danger) { const d = Math.hypot(goal.x - danger.x, goal.z - danger.z) || 1; goal.x += ((goal.x - danger.x) / d) * SAFE; goal.z += ((goal.z - danger.z) / d) * SAFE }
    const [dx, dz] = [goal.x - this.pos.x, goal.z - this.pos.z]
    const d = Math.hypot(dx, dz)
    if (d < 0.18) return { x: 0, z: 0 }
    const v = Math.min(JOG, d * 3.2)
    const h = around(this.pos.x, this.pos.z, Math.atan2(dx, dz), RADIUS + 0.05, Math.min(3, d), boxes)
    return { x: Math.sin(h) * v, z: Math.cos(h) * v }
  }

  private move(dt: number): number {
    if (this.blow && (this.blow.t += dt) > STUN) this.blow = null
    if (this.aim && (this.aim.t -= dt) < 0) this.aim = null
    const want = this.wish()
    const before = this.speed
    this.going = before < 0.3 ? 0 : this.going + dt
    const [dx, dz] = [want.x - this.vel.x, want.z - this.vel.z]
    const gap = Math.hypot(dx, dz)
    const slowing = Math.hypot(want.x, want.z) < before - 0.1 || want.x * this.vel.x + want.z * this.vel.z < 0
    const k = Math.min(1, ((this.blow ? KNOCK / STUN : slowing ? BRAKE : ACCEL) * this.traction * dt) / (gap || 1))
    this.vel = { x: this.vel.x + dx * k, z: this.vel.z + dz * k }
    const [ox, oz] = [this.pos.x, this.pos.z]
    if (this.jump?.isSeen) {
      // The jump goes over everything, and who started it moves the player.
    } else if (this.spot) {
      this.pos.x += this.vel.x * dt
      this.pos.z += this.vel.z * dt
      this.city.collide(this.pos, RADIUS)
    } else if (this.speed > 1e-3) {
      const boxes = solids.near(this.pos.x, this.pos.z, 6)
      if (slide(this.city, this.pos, this.vel.x * dt, this.vel.z * dt, RADIUS, [...boxes, ...this.bodies()])) this.vel = { x: (this.pos.x - ox) / dt, z: (this.pos.z - oz) / dt }
    } else {
      const boxes = solids.near(this.pos.x, this.pos.z, 6)
      if (boxes.some((b) => overlaps(b, this.pos.x, this.pos.z, -0.2))) this.settle()
      else if (boxes.length) slide(this.city, this.pos, 0, 0, RADIUS, boxes)
    }
    const turning = this.turn(dt, want)
    const accel = this.blow ? 0 : (this.speed - before) / dt
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    const hit = this.blow ? 30 * (1 - this.blow.t / STUN) : 0
    const push = this.blow ?? { x: 0, z: 0 }
    this.lean.pitch = damp(this.lean.pitch, hit ? hit * (push.x * s + push.z * c) : clamp(accel * 0.85, -13, 11) + this.speed * 1.5, hit ? 26 : 9, dt)
    this.lean.roll = damp(this.lean.roll, hit ? hit * (push.x * c - push.z * s) : clamp(turning * this.speed * 0.85, -17, 17), hit ? 26 : 8, dt)
    this.pos.y = damp(this.pos.y, this.city.groundAt(this.pos.x, this.pos.z), 13, dt)
    return turning
  }

  private turn(dt: number, want: Vec2): number {
    let goal = this.heading
    let rate = 0
    if (this.blow || this.input.viewing) rate = 0
    else if (this.aim) { goal = Math.atan2(this.aim.at.x - this.pos.x, this.aim.at.z - this.pos.z); rate = 20 }
    else if (this.spot?.face && Math.hypot(want.x, want.z) < 0.8) { goal = Math.atan2(this.spot.face.x - this.pos.x, this.spot.face.z - this.pos.z); rate = 12 }
    else if (Math.hypot(want.x, want.z) > 0.1) { goal = Math.atan2(want.x, want.z); rate = 15 - this.speed * 0.9 }
    else if (this.target && this._mode !== 'libre' || this.target && this.speed < 0.2) { goal = Math.atan2(this.target!.x - this.pos.x, this.target!.z - this.pos.z); rate = 7 }
    const diff = angleTo(this.heading, goal)
    const target = Math.abs(diff) < 0.006 ? 0 : clamp(diff * rate, -11, 11)
    this.pivot = rate ? damp(this.pivot, target, 32, dt) : 0
    const step = clamp(this.pivot * dt, Math.min(0, diff), Math.max(0, diff))
    this.heading = angleTo(0, this.heading + step)
    this.lean.turn = damp(this.lean.turn, step / dt, 12, dt)
    return this.lean.turn
  }

  private animate(dt: number, t: number, turning: number) {
    const { rig, poses, acting, loco } = this
    const { jump } = this, isFlying = !!jump?.isSeen
    acting.flight = isFlying ? jump.t / jump.seconds : null
    loco.update(dt, isFlying ? 0 : this.speed, turning)
    this.effort = clamp(this.effort + dt * (this.speed > 4 ? 0.09 : -0.018), 0, 1)
    this.dirt = clamp(this.dirt + dt * this.speed * (0.00045 + U.uWet.value * 0.001), 0, 1)
    this.bruise = Math.max(0, this.bruise - dt / 65)
    acting.update(dt, this.input.enabled && this.mode === 'libre' && this.speed < 0.12 && !this.target && !this.spot, this.hats.boina.visible || !this.hats.pelo.visible, this.effort > 0.2)
    this.outfit.weather(U.uWet.value, this.effort, this.dirt)
    const p = acting.springs.x.slice()
    const still = 1 - loco.moving
    for (let i = CH.hip; i < CH.L; i++) p[i] *= still
    const breath = Math.sin(t * 1.75) * (1 - loco.moving * 0.6)
    p[CH.spine] += this.lean.pitch + breath * 0.9
    p[CH.spine + 2] += -this.lean.roll * 0.55 + 9 * U.uMareo.value.x * Math.sin(t * 1.9)
    p[CH.hip + 1] += this.sink + breath * 0.0025 - (loco.warp - 1) * 0.09 * loco.moving
    this.aspecto?.widen(rig)
    rig.fk()
    if (this.seated) p[CH.hip + 1] = this.seated.height - rig.pos[rig.id('Pelvis')].y
    poses.captureFeet()
    poses.body(p)
    this.lookAround(dt, turning)
    this.headLook.express(t, acting.current, this.bruise, this.effort, this.gaze, dt)
    this.aspecto?.smile()
    this.plant(dt)
    poses.legs(p, { L: this.lift.L + this.sink, R: this.lift.R + this.sink }, THREE.MathUtils.lerp(1, loco.warp, loco.moving))
    poses.arms(p)
    this.aspecto?.openArms(rig)
    const { R, L } = rig.arm
    this.outfit.sleeves(rig.pos[R.end].y - rig.pos[R.a].y, rig.pos[L.end].y - rig.pos[L.a].y)
    rig.skeletonRoot.updateMatrixWorld(true)
    this.showProps(dt, t)
    this.holdHats()
    this.accessories.update()
  }

  private lookAround(dt: number, turning: number) {
    const p = this.target
    let yaw = p ? angleTo(this.heading, Math.atan2(p.x - this.pos.x, p.z - this.pos.z)) : angleTo(this.heading, this.yaw())
    if (Math.abs(yaw) > 1.9) yaw = 0
    const lead = clamp(turning * 0.16, -0.5, 0.5)
    const busy = this.acting.current && !p ? 0.35 : 1
    this.look.yaw = damp(this.look.yaw, clamp(yaw * 0.8, -1.05, 1.05) * busy + lead, 6, dt)
    const deg = (this.look.yaw * 180) / Math.PI
    this.poses.bendSpine(0, deg * 0.24, 0)
    this.poses.bendHead(-this.lean.pitch * 0.6, deg * 0.72, this.lean.roll * 0.4)
    const action = this.currentGesture
    if (action === 'celular' || action === 'contar') this.gaze.set(0, -0.25, 1)
    else if (p) {
      this.headRotation.multiplyQuaternions(this.rig.rot[this.rig.id('Head')], this.headRest)
      this.gaze.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(this.headRotation.invert())
    } else this.gaze.set(lead, 0, 1)
  }

  private plant(dt: number) {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    for (const side of SIDES) {
      const q = this.rig.pos[this.rig.leg[side].end]
      const x = this.pos.x + q.x * c + q.z * s, z = this.pos.z - q.x * s + q.z * c
      const heel = this.city.groundAt(x - 0.04 * s, z - 0.04 * c)
      const toe = this.city.groundAt(x + 0.16 * s, z + 0.16 * c)
      const ground = Math.max(heel, toe)
      this.lift[side] = damp(this.lift[side], clamp(ground - this.pos.y, -0.2, 0.2), 20, dt)
    }
    const low = Math.min(this.lift.L, this.lift.R, 0)
    if (!this.seated && low < -0.002) { this.rig.bones[this.rig.id('Bip01')].position.y += low; this.rig.fk() }
  }

  private holdHats() {
    const i = this.rig.id('Head')
    for (const o of Object.values(this.hats)) if (o.visible) { o.position.copy(this.rig.pos[i]); o.quaternion.multiplyQuaternions(this.rig.rot[i], this.headRest) }
  }

  private showProps(dt: number, t: number) {
    for (const [name, o] of Object.entries(this.props)) {
      const on = this.acting.prop === name
      const k = this.acting.timedProp === name ? Number(on) : damp(o.scale.x, on ? 1 : 0, on ? 12 : 9, dt)
      o.scale.setScalar(Math.max(k, 0.001))
      o.visible = k > 0.03
      if (!o.visible) continue
      const [down, across] = this.basis
      this.rig.gripPoint('L', o.position, down)
      if (name === 'mate' || name === 'botin' || name === 'celular') {
        if (name === 'celular') {
          const passing = this.currentGesture === 'entregarCelu'
          o.rotation.x = passing ? 1.32 : 0.52
          if (passing) o.position.y += 0.006
        }
        continue
      }
      if (name === 'billetes') {
        o.children.forEach((note, i) => {
          const count = this.acting.current === 'contar' ? 0.32 * Math.sin(t * 17 + i * 1.6) : 0
          note.rotation.z = (i - 1) * 0.26 + count
        })
      }
      const palm = this.rig.palmOf('L')
      across.crossVectors(palm, down).normalize()
      if (name === 'billetes' && this.acting.timedProp) o.position.addScaledVector(across, -0.045).addScaledVector(palm, 0.012)
      o.quaternion.setFromRotationMatrix(this.grip.makeBasis(down, across, palm.crossVectors(down, across)))
    }
  }

  private soar(dt: number) {
    if (!this.jump) return this.air = 0
    const { high, seconds, isSeen } = this.jump, k = (this.jump.t += dt) / seconds, up = 4 * high * k * Math.max(0, 1 - k)
    if (k >= 1) {
      this.jump = null
      if (isSeen && !this.currentGesture) this.gesture('aterriza')
    }
    this.air = isSeen ? up : 0
    return up
  }

  private toWorld(v: THREE.Vector3) { return v.applyMatrix4(this.body.matrix) }

  private swingCloth(dt: number, t: number) {
    const { rig, capsules } = this
    rig.gripPoint('R', this.hand, this.down)
    this.toWorld(this.hand)
    this.down.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.heading)
    const limb = (c: Capsule, a: string, b: string) => { this.toWorld(c.a.copy(rig.pos[rig.id(a)])); this.toWorld(c.b.copy(rig.pos[rig.id(b)])) }
    limb(capsules[0], 'Pelvis', 'Spine2')
    limb(capsules[1], 'Spine2', 'Neck')
    limb(capsules[2], 'L_Thigh', 'L_Calf')
    limb(capsules[3], 'R_Thigh', 'R_Calf')
    const whip = this.acting.whip
    this.cloth.update(dt, t, this.hand, this.down, whip, capsules, this.pos.y, U.uWind.value)
    this.cloth.draw(this.pos, whip)
  }
}

export function createPlayer(city: City, input: Input, yaw: () => number, textureSize?: number): Player { return new Trapito(city, input, yaw, textureSize) }
