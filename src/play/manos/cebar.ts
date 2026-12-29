import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import { makeBotin } from '../../people/botin'
import { mateModel } from '../../people/props'
import type { Npc } from '../../people/types'
import { type View, newView } from '../../people/view'
import { Model, box, once } from '../../people/shapes'
import { cajon } from '../../puesto/muebles'
import { seeded } from '../../rules'
import type { World } from '../world'
import type { Cliente } from './elegir'
import type { Juego, Punta } from './faena'
import { follow, onPlane } from './lado'

const ROUNDS = 2
const FILL_SECONDS = 2.6
const SPILL_SECONDS = 1.6
const FULL = 1
const POUR = 2
const REST = 0.75
const FLOWS_AT = 1.7
const MOUTH = 0.05
const SPOUT = 0.177
const TABLE = 0.524
const SIZE = 1.5
const GIVE_SECONDS = 1.7
const APART = 0.62
const MISS_PENALTY = 0.2
const MATE = new THREE.Vector3(-0.06, TABLE + 0.05 * SIZE, 0)
const HANDLE: Agarre = { at: new THREE.Vector3(0.084, 0, 0), up: new THREE.Vector3(0, 1, 0), fingers: new THREE.Vector3(-0.35, 0, -1), curl: [0.8, 1, 1.05, 1.05, 1.05] }

const boardModel = once(() => new Model().add({ color: '#a8743f', rough: 0.8 }, box(0.6, 0.024, 0.36, 0.006)))

export class Cebar implements Juego {
  readonly seconds = 30
  private mano: Mano
  private root = new THREE.Group()
  private mate = mateModel().group(new THREE.Group())
  private thermos = makeBotin('termo')
  private water = new THREE.MeshStandardMaterial({ color: '#dfe9dc', roughness: 0.1, transparent: true, opacity: 0.75 })
  private stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0028, 1, 8), this.water)
  private foam = new THREE.Mesh(new THREE.CircleGeometry(0.029, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b9c06a', roughness: 0.5 }))
  private puddle = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a3a24', roughness: 0.08, transparent: true, opacity: 0.7 }))
  private from: number
  private level = 0
  private tilt = REST
  private wet = 0
  private served = 0
  private misses = 0
  private giving = 0
  private look = 0
  private tip = ''
  private sip = 0
  private at: THREE.Vector3 | null = null

  constructor(private w: World, private npc: Npc, private who: Cliente, level: number) {
    const { player, puesto, crowd, city } = w
    this.from = 0.86 - 0.04 * level
    const [dx, dz] = [player.pos.x - npc.x, player.pos.z - npc.z]
    const far = Math.hypot(dx, dz) || 1
    const [x, z] = [npc.x + (dx / far) * APART, npc.z + (dz / far) * APART]
    this.root.position.set(x, city.groundAt(x, z), z)
    this.root.rotation.y = Math.atan2(dx, dz)
    this.root.add(puesto.make((o) => { cajon(o, 0, 0, 0, 0, seeded(3), null); cajon(o, 0, 0.25, 0, 0.06, seeded(4), null)}), this.mate, this.thermos, this.stream, this.puddle)
    this.mate.scale.setScalar(SIZE)
    this.mate.add(this.foam)
    const board = boardModel().group(new THREE.Group())
    board.position.y = TABLE - 0.012
    this.root.add(board)
    this.puddle.position.copy(MATE).setY(TABLE + 0.004)
    this.mano = player.arm()
    crowd.root.add(this.root, this.mano.root)
  }

  get gauge() { return this.giving || this.part >= 1 ? undefined : { at: this.level, from: this.from, to: FULL } }
  get part() { return Math.min(1, (this.served + (this.giving ? 1 : Math.min(1, this.level / this.from) * 0.9)) / ROUNDS) }
  get worth() { return Math.max(0.4, 1 - MISS_PENALTY * this.misses) }
  get text() {
    if (this.giving) return this.served ? 'Este es para vos' : 'Gracias, maestro. Está bárbaro.'
    return this.tip || (this.served ? 'Ahora cebate uno vos' : 'Mantené apretado sobre el mate. Soltá en lo verde')
  }

  shot(out: View) {
    this.root.updateWorldMatrix(true, false)
    const goal = this.giving && !this.served ? 1 : 0
    this.look += (goal - this.look) * 0.09
    const face = newView()
    this.who.view(face)
    out.pos.copy(this.root.localToWorld(new THREE.Vector3(0.04, 1.12, 0.62))).lerp(face.pos, this.look)
    out.look.copy(this.root.localToWorld(new THREE.Vector3(0.02, TABLE + 0.13, -0.02))).lerp(face.look, this.look)
    out.fov = 40
  }

  update(dt: number, p: Punta, rise: number) {
    const { root, thermos, w } = this
    root.updateWorldMatrix(true, false)
    const front = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld)
    const aimed = root.worldToLocal(onPlane(p.ray, front, root.localToWorld(MATE.clone())))
    const pour = p.down && !this.giving
    this.tilt += ((pour ? POUR : REST) - this.tilt) * Math.min(1, dt * 5)
    const goal = new THREE.Vector3(THREE.MathUtils.clamp(aimed.x, -0.3, 0.3), Math.max(TABLE + 0.24, Math.min(TABLE + 0.32, aimed.y)), 0)
    this.at = follow(this.at, goal, dt * 14)
    thermos.position.copy(this.at).add(new THREE.Vector3(Math.sin(this.tilt) * SPOUT, -Math.cos(this.tilt) * SPOUT + (rise - 1) * -0.4, 0.005))
    thermos.rotation.z = this.tilt
    this.flow(dt, this.at, pour)
    if (this.giving) this.give(dt)
    else this.rest()
    this.mano.hold(thermos, HANDLE, w.camera)
  }

  private rest() {
    this.mate.position.copy(MATE)
    this.mate.rotation.set(0, 0.5, 0)
    this.foam.position.set(0, 0.0412 + this.level * 0.0065, 0)
    this.foam.visible = this.level > 0.02
  }
  private flow(dt: number, spout: THREE.Vector3, pouring: boolean) {
    const flows = this.tilt > FLOWS_AT
    const inside = Math.abs(spout.x - MATE.x) < MOUTH
    this.stream.visible = flows
    const floor = inside ? MATE.y + 0.05 : TABLE
    this.stream.scale.y = Math.max(0.01, spout.y - floor)
    this.stream.position.set(spout.x, (spout.y + floor) / 2, 0.005)
    this.puddle.scale.setScalar(Math.max(0.001, this.wet))
    if (flows) {
      if ((this.sip -= dt) < 0) { this.sip = 0.7; this.w.sound.play('cebar', this.w.player.pos) }
      if (inside) this.level += dt / FILL_SECONDS
      else this.wet = Math.min(1, this.wet + dt / SPILL_SECONDS)
      this.tip = inside ? '' : 'Apuntale al mate'
    }
    if (this.level > FULL) this.overflow()
    else if (!pouring && !flows && this.level >= this.from && !this.giving) { this.giving = 1e-3; this.w.sound.play('bien', this.w.player.pos) }
  }
  private overflow() {
    this.level = 0
    this.misses++
    this.wet = 1
    this.tip = 'Se rebalsó. Cebá otro'
    this.w.sound.play('mal', this.w.player.pos)
  }

  private give(dt: number) {
    const { root, mate, w: { camera, sound, player } } = this
    this.giving += dt / GIVE_SECONDS
    const k = THREE.MathUtils.smoothstep(this.giving, 0.1, 0.55)
    const mouth = this.served ? camera.position.clone().add(new THREE.Vector3(0, -0.12, -0.24).applyQuaternion(camera.quaternion)) : this.who.mouth()
    const to = root.worldToLocal(mouth).add(new THREE.Vector3(0, -0.17, 0))
    mate.position.lerpVectors(MATE, to, k)
    mate.position.y += Math.sin(k * Math.PI) * 0.08
    const before = this.giving - dt / GIVE_SECONDS
    if (before < 0.55 && this.giving >= 0.55) sound.play('mate', player.pos, 3)
    if (this.giving < 1) return
    this.giving = this.level = 0
    this.served++
    this.tip = ''
    this.npc.mood = 'habla'
  }

  close() {
    for (const o of [this.root, this.mano.root]) o.removeFromParent()
    for (const m of [this.stream, this.foam, this.puddle]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  }
}
