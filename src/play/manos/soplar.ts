import * as THREE from 'three'
import type { Vec2 } from '../../core/types'
import type { Agarre, Mano } from '../../people/mano'
import { Model, ball, box, once, ring, rod } from '../../people/shapes'
import type { Npc } from '../../people/types'
import type { View } from '../../people/view'
import type { World } from '../world'
import type { Juego, Punta } from './faena'

const FILL_SECONDS = 1.15
const CHOKE_AT = 1.12
const LEAST_AIR = 0.25
const ZONE_TOP = 0.96
const CAMERA_UP = 2.3
const CAMERA_BACK = [6, 4, 2, -2, -4, -6]
const ROOM = 2.2
const TINTS = ['', '#e8590c', '#b4b8bb', '#d9a520']
const AT_MOUTH = new THREE.Vector3(0.012, -0.062, -0.3)
const HELD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0.8, 0))
const GRIP: Agarre = { at: new THREE.Vector3(0.012, -0.02, -0.012), up: new THREE.Vector3(0, 0.3, -1), fingers: new THREE.Vector3(-1, 0.25, 0), curl: [0.6, 0.7, 0.95, 1.05, 1.1] }

const models = TINTS.map((color) => once(() => {
  const look = { color, rough: 0.3, metal: color === TINTS[1] ? 0 : 0.85 }
  return new Model().add(look, rod(0.013, 0.02, 24), [0, 0, 0], [0, 0, Math.PI / 2]).add(look, box(0.02, 0.012, 0.034, 0.003), [0, 0.007, 0.022]).add(look, ring(0.007, 0.0014, 16), [0, -0.003, -0.019], [0, Math.PI / 2, 0]).add({ color: '#2a1a10', rough: 1 }, ball(0.005, 10), [0, 0.009, -0.002])
}))

export class Soplar implements Juego {
  readonly seconds = 8
  private mano: Mano
  private whistle: THREE.Group
  private eye = new THREE.Vector3()
  private air = 0
  private spent = false
  private done = false
  private tip = ''
  private from: number

  constructor(private w: World, private npc: Npc, private level: number) {
    const { player, crowd } = w
    this.from = 0.76 - level * 0.05
    this.whistle = models[level]().group(new THREE.Group())
    this.stand()
    this.mano = player.arm()
    crowd.root.add(this.whistle, this.mano.root)
  }

  get gauge() { return this.done ? undefined : { at: this.air, from: this.from, to: ZONE_TOP } }
  get part() { return this.done ? 1 : 0 }
  get text() { return this.done ? '¡PRIIIII!' : this.tip || 'Mantené apretado para tomar aire. Soltá en lo verde' }

  shot(out: View) {
    out.pos.copy(this.eye)
    out.look.set(this.npc.x, this.npc.root.position.y + 1.1, this.npc.z)
    out.fov = 34
  }
  private stand() {
    const { w: { city, player: { pos }, traffic }, npc } = this
    const e = city.nearestEdge(npc.x, npc.z)
    if (!e) return this.eye.copy(pos).setY(pos.y + CAMERA_UP)
    const { t } = city.onEdge(e, npc.x, npc.z)
    const side = city.onEdge(e, pos.x, pos.z).t < t ? -1 : 1
    const clear = ({ x, z }: Vec2) => {
      const [dx, dz] = [npc.x - x, npc.z - z]
      return Math.min(...traffic.cars.map((c) => {
        const k = THREE.MathUtils.clamp(((c.x - x) * dx + (c.z - z) * dz) / (dx * dx + dz * dz), 0, 1)
        return Math.hypot(c.x - x - dx * k, c.z - z - dz * k)
      }))
    }
    const spots = CAMERA_BACK.map((back) => city.pointOn(e, t + side * back, 0))
    const { x, z } = spots.find((s) => clear(s) > ROOM) ?? spots.sort((p, q) => clear(q) - clear(p))[0]
    return this.eye.set(x, city.groundAt(x, z) + CAMERA_UP, z)
  }

  update(dt: number, p: Punta, rise: number) {
    const { w: { camera }, whistle } = this
    if (p.down && !this.spent) this.breathe(dt)
    else if (!p.down) { if (this.air > 0 && !this.spent) this.blow(); this.spent = false; this.air = 0 }
    const shake = this.done ? 0.003 : this.air * 0.0015
    whistle.position.copy(AT_MOUTH).add(new THREE.Vector3((Math.random() - 0.5) * shake, (rise - 1) * 0.35 + this.air * 0.012, this.air * 0.03)).applyQuaternion(camera.quaternion).add(camera.position)
    whistle.quaternion.copy(camera.quaternion).multiply(HELD)
    this.mano.hold(whistle, GRIP, camera)
  }

  private breathe(dt: number) {
    this.air += dt / FILL_SECONDS
    if (this.air < CHOKE_AT) return
    this.spent = true
    this.air = 0
    this.tip = 'Te ahogaste. Soltá y probá de nuevo'
    this.w.sound.play('esfuerzo', this.w.player.pos)
  }
  private blow() {
    const { w: { sound, player, rig }, air, from, level } = this
    if (this.done || air < LEAST_AIR) return
    if (air < from || air > ZONE_TOP) { this.tip = air < from ? 'Salió finito. Más aire' : 'Mucho aire. Soltá antes'; sound.play('silba', player.pos, 1); return }
    this.done = true
    sound.play('silba', player.pos, level)
    rig.shake(0.35)
  }

  close() { for (const o of [this.whistle, this.mano.root]) o.removeFromParent() }
}
