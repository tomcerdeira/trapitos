import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clips, model } from '../assets'
import type { City } from '../city/city'
import type { Input } from '../core/inputTypes'
import type { Frame, Vec2 } from '../core/types'
import { U, shareUniforms } from '../core/uniforms'
import { Acting } from './acting'
import { extraClips } from './clips'
import { type Capsule, Cloth } from './cloth'
import { Locomotion, fitClip } from './motion'
import { CH, PoseRig } from './pose'
import { makeMate } from './props'
import { Rig, SIDES, type Side, detach } from './rig'
import { type NearBoxes, angleTo, clearSpot, duty, overlaps, around, slide, solids } from './solid'
import type { Gesture, Player, PlayerMode } from './types'

export const WALK = 1.7
export const JOG = 4.2
export const SPRINT = 6.5
const RADIUS = 0.34
const SAFE = 0.7
/** Velocidad con que sale despedido, y segundos sin control. */
const KNOCK = 3.6
const STUN = 0.42
const ACCEL = 17
const BRAKE = 25
const SHOES = ['#ffffff', '#f4f4f0', '#d7262b', '#1d6fe0', '#f0b51e']

const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))
const clamp = THREE.MathUtils.clamp

/** Zapatillas teñidas según la mejora, sin tocar el resto de la textura. */
function wearShoes(meshes: THREE.SkinnedMesh[], shoe: { value: THREE.Vector4 }) {
  for (const o of meshes) {
    const m = (o.material as THREE.MeshStandardMaterial).clone()
    o.material = m
    o.castShadow = o.receiveShadow = true
    if (!/body/.test(m.name)) continue
    m.onBeforeCompile = (s) => {
      shareUniforms(s)
      s.uniforms.uShoe = shoe
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec4 uShoe;\nvoid main() {').replace('#include <map_fragment>', `#include <map_fragment>
        if (vMapUv.y > 0.72 && abs(abs(vMapUv.x - 0.5) - 0.185) < 0.1) diffuseColor.rgb = mix(diffuseColor.rgb, uShoe.rgb * (0.35 + 2.2 * dot(diffuseColor.rgb, vec3(0.33))), uShoe.a);
        // Las manos vienen de otro cuerpo: se las lleva al tono de la cara.
        if (vMapUv.y > 0.8 && abs(vMapUv.x - 0.5) > 0.24 && diffuseColor.r > diffuseColor.b * 1.25 && diffuseColor.r > 0.08) diffuseColor.rgb *= vec3(0.42, 0.33, 0.26);`)
    }
    m.customProgramCacheKey = () => 'trapito-zapatillas'
  }
}

class Trapito implements Player {
  readonly root = new THREE.Group()
  readonly pos = new THREE.Vector3()
  heading = 0
  private _mode: PlayerMode = 'libre'
  private body = new THREE.Group()
  private rig: Rig
  private poses: PoseRig
  private loco: Locomotion
  private acting = new Acting()
  private cloth = new Cloth()
  private mate = makeMate()
  private shoe = { value: new THREE.Vector4(1, 1, 1, 0) }
  private vel: Vec2 = { x: 0, z: 0 }
  private speedBonus = 1
  private blow: { x: number; z: number; t: number } | null = null
  private target: Vec2 | null = null
  private lean = { pitch: 0, roll: 0, turn: 0 }
  private look = { yaw: 0, pitch: 0 }
  private lift: Record<Side, number> = { L: 0, R: 0 }
  private capsules: Capsule[] = [0.155, 0.15, 0.1, 0.1].map((r) => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r }))
  private hand = new THREE.Vector3()
  private down = new THREE.Vector3()
  private cheer: THREE.AnimationClip | null = null
  private sink: number

  constructor(private city: City, private input: Input, private yaw: () => number) {
    const { meshes, bones } = detach(cloneSkinned(model('trapito')))
    wearShoes(meshes, this.shoe)
    this.body.add(...meshes)
    this.root.add(this.body, this.cloth.group)
    this.body.add(this.mate)
    this.rig = new Rig(bones)
    this.poses = new PoseRig(this.rig)
    const foot = this.rig.id('L_Foot')
    const flat = this.rig.pos[foot].y
    this.loco = new Locomotion(this.rig, clips)
    this.loco.update(0, 0, 0)
    this.rig.fk()
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).defines = { ...(o.material as THREE.Material).defines, NO_REVEAL: '' } })
    this.sink = flat - Math.min(this.rig.pos[foot].y, this.rig.pos[this.rig.id('R_Foot')].y)
    this.acting.onStart = (d) => this.loco.overlay(d?.clip ? this.cheer : null)
    void extraClips().then((m) => { this.cheer = fitClip(this.rig, m.get('festejo')!) })
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z) }
  get mode() { return this._mode }
  set mode(m: PlayerMode) {
    this._mode = m
    this.root.visible = m !== 'manejar'
    this.acting.ready = m === 'guiar'
    if (m !== 'libre') this.cloth.reset()
  }

  gesture(g: Gesture) { this.acting.play(g) }
  face(p: Vec2 | null) { this.target = p }
  setObstacles(near: NearBoxes) { solids.near = near }
  setGear(trapo: number, zapatillas: number) {
    this.cloth.setLevel(trapo)
    const k = clamp(Math.round(zapatillas), 0, SHOES.length - 1)
    const c = new THREE.Color(SHOES[k])
    this.shoe.value.set(c.r, c.g, c.b, k ? 1 : 0)
    this.speedBonus = 1 + k * 0.03
  }
  teleport(x: number, z: number, heading: number) {
    this.pos.set(x, 0, z)
    this.city.collide(this.pos, RADIUS)
    this.settle()
    this.pos.y = this.city.groundAt(this.pos.x, this.pos.z)
    this.heading = heading
    this.vel = { x: 0, z: 0 }
    this.lift = { L: 0, R: 0 }
    this.cloth.reset()
  }

  hurt(from: Vec2) {
    const [dx, dz] = [this.pos.x - from.x, this.pos.z - from.z]
    const l = Math.hypot(dx, dz) || 1
    this.blow = { x: dx / l, z: dz / l, t: 0 }
    this.vel = { x: (dx / l) * KNOCK, z: (dz / l) * KNOCK }
    this.acting.hurt()
  }
  private settle() { const q = clearSpot(this.city, this.pos, RADIUS); this.pos.x = q.x; this.pos.z = q.z }

  update(f: Frame) {
    const dt = Math.min(f.dt, 0.05)
    if (this._mode === 'manejar' || dt <= 0) return
    const turning = this.move(dt)
    this.animate(dt, f.t, turning)
    this.root.position.set(0, 0, 0)
    this.body.position.copy(this.pos)
    this.body.rotation.set(this.lean.pitch * 0.011, this.heading, 0, 'YXZ')
    this.body.updateMatrix()
    this.swingCloth(dt, f.t)
  }

  /** Velocidad pedida en mundo. */
  private wish(): Vec2 {
    if (this.blow) return { x: 0, z: 0 }
    if (this._mode === 'guiar') return this.toPost()
    if (this._mode !== 'libre' || !this.input.enabled) return { x: 0, z: 0 }
    const { x, y } = this.input.move
    const m = Math.min(1, Math.hypot(x, y))
    if (m < 0.08) return { x: 0, z: 0 }
    const v = (this.input.held('correr') ? SPRINT : m < 0.5 ? (WALK * m) / 0.5 : THREE.MathUtils.lerp(WALK, JOG, (m - 0.5) / 0.5)) * this.speedBonus
    const a = this.yaw()
    const [s, c] = [Math.sin(a), Math.cos(a)]
    return { x: ((s * y - c * x) / m) * v, z: ((c * y + s * x) / m) * v }
  }

  /** Guiando va solo a su lugar en la vereda y se corre si el auto se le viene encima. */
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
    const want = this.wish()
    const before = this.speed
    const [dx, dz] = [want.x - this.vel.x, want.z - this.vel.z]
    const gap = Math.hypot(dx, dz)
    const slowing = Math.hypot(want.x, want.z) < before - 0.1 || want.x * this.vel.x + want.z * this.vel.z < 0
    const k = Math.min(1, ((this.blow ? KNOCK / STUN : slowing ? BRAKE : ACCEL) * dt) / (gap || 1))
    this.vel = { x: this.vel.x + dx * k, z: this.vel.z + dz * k }
    const [ox, oz] = [this.pos.x, this.pos.z]
    if (this.speed > 1e-3) {
      const boxes = solids.near(this.pos.x, this.pos.z, 6)
      if (slide(this.city, this.pos, this.vel.x * dt, this.vel.z * dt, RADIUS, boxes)) this.vel = { x: (this.pos.x - ox) / dt, z: (this.pos.z - oz) / dt }
    } else {
      const boxes = solids.near(this.pos.x, this.pos.z, 6)
      // Algo apareció encima: sale al lugar libre más cercano.
      if (boxes.some((b) => overlaps(b, this.pos.x, this.pos.z, -0.2))) this.settle()
      else if (boxes.length) slide(this.city, this.pos, 0, 0, RADIUS, boxes)
    }
    const turning = this.turn(dt, want)
    const accel = this.blow ? 0 : (this.speed - before) / dt
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    // El golpe dobla el cuerpo para el lado que lo empujan.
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
    if (this.blow) rate = 0
    else if (Math.hypot(want.x, want.z) > 0.1) { goal = Math.atan2(want.x, want.z); rate = 15 - this.speed * 0.9 }
    else if (this.target && this._mode !== 'libre' || this.target && this.speed < 0.2) { goal = Math.atan2(this.target!.x - this.pos.x, this.target!.z - this.pos.z); rate = 7 }
    const diff = angleTo(this.heading, goal)
    const step = Math.abs(diff) < 0.015 ? 0 : clamp(diff * (1 - Math.exp(-rate * dt)), -11 * dt, 11 * dt)
    this.heading = angleTo(0, this.heading + step)
    this.lean.turn = damp(this.lean.turn, step / dt, 12, dt)
    return this.lean.turn
  }

  private animate(dt: number, t: number, turning: number) {
    const { rig, poses, acting, loco } = this
    loco.update(dt, this.speed, turning)
    acting.update(dt)
    const p = acting.springs.x.slice()
    const still = 1 - loco.moving
    for (let i = CH.hip; i < CH.L; i++) p[i] *= still
    const breath = Math.sin(t * 1.75) * (1 - loco.moving * 0.6)
    p[CH.spine] += this.lean.pitch + breath * 0.9
    p[CH.spine + 2] += -this.lean.roll * 0.55
    p[CH.hip + 1] += this.sink + breath * 0.0025 - (loco.warp - 1) * 0.09 * loco.moving
    rig.fk()
    poses.captureFeet()
    poses.body(p)
    this.lookAround(dt, turning)
    this.plant(dt)
    poses.legs(p, { L: this.lift.L + this.sink, R: this.lift.R + this.sink }, THREE.MathUtils.lerp(1, loco.warp, loco.moving))
    poses.arms(p)
    rig.skeletonRoot.updateMatrixWorld(true)
    this.showMate(dt)
  }

  /** La cabeza va adelante del cuerpo; el pecho la sigue un poco. */
  private lookAround(dt: number, turning: number) {
    const p = this.target
    let yaw = p ? angleTo(this.heading, Math.atan2(p.x - this.pos.x, p.z - this.pos.z)) : angleTo(this.heading, this.yaw())
    if (Math.abs(yaw) > 1.9) yaw = 0
    const lead = clamp(turning * 0.16, -0.5, 0.5)
    const busy = this.acting.current ? 0.35 : 1
    this.look.yaw = damp(this.look.yaw, clamp(yaw * 0.8, -1.05, 1.05) * busy + lead, 6, dt)
    const deg = (this.look.yaw * 180) / Math.PI
    this.poses.bendSpine(0, deg * 0.24, 0)
    this.poses.bendHead(-this.lean.pitch * 0.6, deg * 0.72, this.lean.roll * 0.4)
  }

  /** Cada pie busca su propio piso: el cordón se sube, no se atraviesa. */
  private plant(dt: number) {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    for (const side of SIDES) {
      const q = this.rig.pos[this.rig.leg[side].end]
      const ground = this.city.groundAt(this.pos.x + q.x * c + (q.z + 0.08) * s, this.pos.z - q.x * s + (q.z + 0.08) * c)
      this.lift[side] = damp(this.lift[side], clamp(ground - this.pos.y, -0.2, 0.2), 20, dt)
    }
    const low = Math.min(this.lift.L, this.lift.R, 0)
    if (low < -0.002) { this.rig.bones[this.rig.id('Bip01')].position.y += low; this.rig.fk() }
  }

  private showMate(dt: number) {
    const on = this.acting.prop === 'mate'
    const k = damp(this.mate.scale.x, on ? 1 : 0, on ? 12 : 9, dt)
    this.mate.scale.setScalar(Math.max(k, 0.001))
    this.mate.visible = k > 0.03
    if (!this.mate.visible) return
    this.rig.gripPoint('L', this.mate.position)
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

export function createPlayer(city: City, input: Input, yaw: () => number): Player { return new Trapito(city, input, yaw) }
