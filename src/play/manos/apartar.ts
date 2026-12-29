import * as THREE from 'three'
import type { Slot } from '../../city/slots'
import type { Agarre, Mano } from '../../people/mano'
import type { View } from '../../people/view'
import { cono } from '../../puesto/muebles'
import type { World } from '../world'
import type { Juego, Punta } from './faena'
import { follow, onPlane } from './lado'

const START = -2.3
const MARKS = [{ far: 2.4, off: -0.25 }, { far: 3.4, off: 0.3 }, { far: 4.2, off: 0 }] as const
const FARTHEST = 6
const CAR_HIT = 2.6
const CHARGE_SECONDS = 1.2
const LEAST = 0.12
const SLIDE = 3.4
const BACK = 0.3
const TIP = 0.5
const FOV = 46
const UP = new THREE.Vector3(0, 1, 0)
const GRIP: Agarre = { at: new THREE.Vector3(0, 0, 0), up: new THREE.Vector3(0, 0.2, -1), fingers: new THREE.Vector3(-0.8, -0.6, -0.2), curl: [0.6, 0.65, 0.7, 0.75, 0.8] }

interface Slide { cone: THREE.Group; from: THREE.Vector3; dir: THREE.Vector3; far: number; t: number }

export class Apartar implements Juego {
  readonly seconds = 34
  private root = new THREE.Group()
  private mano: Mano
  private hand = new THREE.Group()
  private cone: THREE.Group
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private placed = 0
  private charge = 0
  private held = false
  private slide: Slide | null = null
  private tip = ''
  private at: THREE.Vector3 | null = null
  private near: number

  constructor(private w: World, slot: Slot, level: number) {
    const { player, crowd, city } = w
    this.near = 0.32 + level * 0.06
    const along = Math.sin(slot.heading) * (player.pos.x - slot.x) + Math.cos(slot.heading) * (player.pos.z - slot.z)
    this.root.position.set(slot.x, city.groundAt(slot.x, slot.z), slot.z)
    this.root.rotation.y = slot.heading + (along > 0 ? Math.PI : 0)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(this.near * 0.7, this.near, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc93c', transparent: true, opacity: 0.9 }))
    this.mano = player.arm()
    this.cone = this.another()
    this.root.add(this.ring, this.hand)
    crowd.root.add(this.root, this.mano.root)
  }

  private another() {
    const cone = this.w.puesto.make((o) => cono(o, 0, 0, 0))
    this.root.add(cone)
    return cone
  }
  private get mark() { return MARKS[Math.min(this.placed, MARKS.length - 1)] }
  get part() { return this.placed / MARKS.length }
  get gauge() {
    if (this.slide || this.part >= 1) return undefined
    const { far } = this.mark
    return { at: this.strength, from: (far - this.near) / FARTHEST, to: (far + this.near) / FARTHEST }
  }
  get text() { return this.part >= 1 ? 'Lugar guardado' : this.tip || 'Mantené apretado y soltá en lo verde. Apuntá al círculo' }
  private get strength() { const k = this.charge % 2; return k > 1 ? 2 - k : k }

  shot(out: View) {
    this.root.updateWorldMatrix(true, false)
    out.pos.copy(this.root.localToWorld(new THREE.Vector3(0.1, 1.2, START - 1)))
    out.look.copy(this.root.localToWorld(new THREE.Vector3(0, 0.1, START + 1.55)))
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { root, ring, mark, w } = this
    root.updateWorldMatrix(true, false)
    const start = new THREE.Vector3(0, 0, START)
    ring.visible = this.part < 1
    ring.position.set(mark.off, 0.025, START + mark.far)
    const aimed = root.worldToLocal(onPlane(p.ray, UP, root.position))
    const dir = aimed.setY(0).sub(start).setZ(Math.max(0.6, aimed.z - START)).normalize()
    if (this.slide) this.move(this.slide, dt)
    else if (p.down) this.charge += dt / CHARGE_SECONDS
    else if (this.held && this.strength > LEAST) this.push(start, dir)
    else this.charge = 0
    this.held = p.down
    const back = start.clone().addScaledVector(dir, this.slide ? 0.25 : -BACK * this.strength)
    this.at = follow(this.at, back, dt * (this.slide ? 14 : 26))
    if (!this.slide) this.cone.position.copy(this.at)
    this.hand.position.copy(this.at).add(new THREE.Vector3(0, TIP + (rise - 1) * 0.6 + (this.slide ? 0.12 : 0), 0))
    this.mano.hold(this.hand, GRIP, w.camera)
  }

  private push(from: THREE.Vector3, dir: THREE.Vector3) {
    this.slide = { cone: this.cone, from: this.cone.position.clone(), dir, far: this.strength * FARTHEST + this.cone.position.distanceTo(from), t: 0 }
    this.charge = 0
    this.w.sound.play('cono', this.w.player.pos)
  }
  private move(s: Slide, dt: number) {
    const seconds = Math.sqrt((2 * s.far) / SLIDE)
    s.t = Math.min(1, s.t + dt / seconds)
    s.cone.position.copy(s.from).addScaledVector(s.dir, s.far * (1 - (1 - s.t) ** 2))
    s.cone.rotation.y += dt * 5 * (1 - s.t)
    if (this.hitsCar(s.cone)) return this.crash(s)
    if (s.t < 1) return
    const { mark } = this
    const off = Math.hypot(s.cone.position.x - mark.off, s.cone.position.z - START - mark.far)
    const good = off < this.near
    this.tip = good ? '' : s.cone.position.z - START < mark.far ? 'Más fuerte' : 'Más despacio'
    this.next(good, s)
  }
  private hitsCar(cone: THREE.Group) {
    const { x, z } = cone.getWorldPosition(new THREE.Vector3())
    return this.w.traffic.cars.some((c) => Math.hypot(c.x - x, c.z - z) < CAR_HIT)
  }
  private crash(s: Slide) {
    this.w.sound.play('toque', this.w.player.pos)
    this.w.rig.shake(0.25)
    this.tip = '¡Le pegaste al auto!'
    this.next(false, s)
  }
  private next(good: boolean, { cone }: Slide) {
    this.slide = null
    this.w.sound.play(good ? 'bien' : 'mal', this.w.player.pos)
    if (good) this.placed++
    else cone.removeFromParent()
    if (this.part < 1) { this.cone = this.another(); this.at = null }
    else this.cone = new THREE.Group()
  }

  close() {
    for (const o of [this.root, this.mano.root]) o.removeFromParent()
    this.ring.geometry.dispose()
    this.ring.material.dispose()
  }
}
