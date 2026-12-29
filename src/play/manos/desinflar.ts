import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import type { View } from '../../people/view'
import { BLACK, Model, STEEL, once, ring, rod } from '../../people/shapes'
import type { Juego, Punta } from './faena'
import { type Lado, aim } from './lado'

const TURNS = [2.5, 1.5]
const AIR_SECONDS = 2
const CAP_SHARE = 0.4
const ON_VALVE = 0.17
const VALVE = 0.6
const PUFF_EVERY = 0.4
const BIG = 1.7
const FOV = 40
const PINCH: Agarre = { at: new THREE.Vector3(0.01, -0.13, 0.03), up: new THREE.Vector3(0, 0.25, 1), fingers: new THREE.Vector3(-0.1, 1, -0.2), curl: [0.55, 0.5, 0.62, 0.95, 1.05] }

const capModel = once(() => {
  const m = new Model()
  m.add(BLACK, rod(0.0075, 0.02, 14, 0.0065), [0, 0.028, 0])
  for (const y of [0.021, 0.026, 0.031]) m.add(BLACK, ring(0.0075, 0.0008, 14), [0, y, 0], [Math.PI / 2, 0, 0])
  return m
})
const stemModel = once(() => new Model().add({ color: '#26272a', rough: 0.7 }, rod(0.0065, 0.018, 14, 0.0055), [0, 0.006, 0]).add(STEEL, rod(0.0038, 0.02, 12), [0, 0.021, 0]))

/** Take the cap off the valve in circles, then press the valve. Both wheels of one side. */
export class Desinflar implements Juego {
  readonly seconds = 30
  private mano: Mano
  private tool = new THREE.Group()
  private cap = capModel().group(new THREE.Group())
  private stem = stemModel().group(new THREE.Group())
  private wheel = 0
  private turned = 0
  private air = 0
  private angle: number | null = null
  private z: number
  private at: THREE.Vector3 | null = null
  private puff = 0
  private falling = 0

  constructor(private lado: Lado) {
    this.z = this.valve(0).z
    this.mano = lado.w.player.arm()
    for (const o of [this.cap, this.stem]) o.scale.setScalar(BIG)
    lado.w.crowd.root.add(this.tool, this.cap, this.stem, this.mano.root)
  }

  private valve(i: number) {
    const { lado: { w, car, side, half } } = this
    const { wheels, dims } = w.traffic.shape(car)
    const spot = wheels.filter((s) => s.x * side > 0).sort((a, b) => b.z - a.z)[i] ?? { x: half * side * 0.92, y: 0.32, z: (i ? -0.3 : 0.3) * dims.len, r: 0.32 }
    return { x: Math.abs(spot.x) + w.traffic.skin(car).rim * spot.r * 0.55, y: spot.y + spot.r * VALVE, z: spot.z, r: spot.r }
  }
  private get open() { return this.turned >= TURNS[this.wheel] }
  get part() { return Math.min(1, (this.wheel + CAP_SHARE * Math.min(1, this.turned / TURNS[this.wheel]) + (1 - CAP_SHARE) * this.air) / TURNS.length) }
  get text() { return this.part >= 1 ? 'Quedó en llanta' : this.open ? 'Apretá la válvula y no la sueltes' : 'Apretá y girá en círculos para sacar la tapita' }

  shot(out: View) {
    const { lado } = this
    const v = this.valve(this.wheel)
    out.pos.copy(lado.at(lado.half + 0.82, v.y + 0.2, this.z + 0.1))
    out.look.copy(lado.at(v.x, v.y - 0.07, this.z))
    out.fov = FOV
    out.roll = 0
  }

  update(dt: number, p: Punta, rise: number) {
    const { lado, tool, cap, stem } = this
    const { camera } = lado.w
    lado.track()
    const v = this.valve(this.wheel)
    this.z += (v.z - this.z) * Math.min(1, dt * 4)
    const there = Math.abs(v.z - this.z) < 0.06
    const point = lado.at(v.x, v.y, v.z)
    const out = lado.way(1, 0, 0)
    for (const o of [cap, stem]) aim(o, out, new THREE.Vector3(0, 1, 0))
    stem.position.copy(point)
    const seen = point.clone().project(camera)
    const [dx, dy] = [(p.x - seen.x) * camera.aspect, p.y - seen.y]
    const near = Math.hypot(dx, dy) < ON_VALVE
    if (there && p.down && !this.open) this.twist(Math.atan2(dy, dx))
    else this.angle = null
    if (there && this.open && p.down && near) this.hiss(dt)
    this.falling = this.open ? this.falling + dt : 0
    cap.rotateY(this.turned * Math.PI * 2)
    cap.position.copy(point).addScaledVector(out, Math.min(1, this.turned / TURNS[this.wheel]) * 0.016 + Math.min(0.12, this.falling * 0.3))
    cap.position.y = Math.max(lado.frame.elements[13] + 0.01, cap.position.y - this.falling ** 2 * 4.9)
    const busy = p.down && there && (!this.open || near)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(out, point)
    const free = p.ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? point
    const goal = busy ? point.clone() : free.lerp(point, 0.25).addScaledVector(out, 0.05)
    if (busy && this.open) goal.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.005))
    this.at = this.at ? this.at.lerp(goal, 1 - Math.exp(-dt * 24)) : goal.clone()
    tool.position.copy(this.at).addScaledVector(out, 0.035)
    tool.position.y += (rise - 1) * 0.5
    const roll = busy && !this.open ? Math.sin(this.turned * Math.PI * 2) * 0.55 : 0
    aim(tool, out.clone().negate().add(new THREE.Vector3(0, 0.35, 0)), new THREE.Vector3(0, 1, 0).applyAxisAngle(out, roll))
    this.mano.hold(tool, PINCH, camera)
  }

  private twist(angle: number) {
    if (this.angle !== null) {
      const d = Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle))
      this.turned += Math.abs(d) / (Math.PI * 2)
    }
    this.angle = angle
    if (this.open) this.lado.w.sound.play('uiTap')
  }
  private hiss(dt: number) {
    const { lado: { w, car, half } } = this
    this.air += dt / AIR_SECONDS
    if ((this.puff -= dt) < 0) {
      this.puff = PUFF_EVERY
      w.sound.play('desinfla', car)
      w.traffic.damage(car, 'gomas', this.lado.at(half + 0.44, 0, this.valve(this.wheel).z), (this.wheel + this.air) / TURNS.length)
    }
    if (this.air < 1) return
    w.traffic.damage(car, 'gomas', this.lado.at(half + 0.44, 0, this.valve(this.wheel).z), (this.wheel + 1) / TURNS.length)
    if (this.wheel === TURNS.length - 1) { this.air = 1; return }
    this.wheel++
    this.turned = this.air = 0
  }

  close() { for (const o of [this.tool, this.cap, this.stem, this.mano.root]) o.removeFromParent() }
}
