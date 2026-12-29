import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import type { View } from '../../people/view'
import type { Hueso } from '../../puesto/perro/huesos'
import { type Rng, shuffled } from '../../rules'
import type { World } from '../world'
import type { Juego, Punta } from './faena'
import { aim, follow, onPlane } from './lado'

const ITCHES: readonly Hueso[] = ['cabeza', 'cadera', 'pecho', 'lomo']
const ROUNDS = 3
const SECONDS_EACH = 1.8
const REACH = 0.34
const WARM = 0.45
const HOT = 0.68
const RUB_SPEED = 0.25
const FOV = 40
const SCRATCH: Agarre = { at: new THREE.Vector3(0.005, -0.02, 0.03), up: new THREE.Vector3(-1, 0, 0), fingers: new THREE.Vector3(0.12, 1, -0.25), curl: [0.4, 0.55, 0.55, 0.55, 0.5] }

export class Rascar implements Juego {
  readonly seconds = 25
  private mano: Mano
  private tool = new THREE.Group()
  private itches: readonly Hueso[]
  private round = 0
  private fill = 0
  private heat = 0
  private rubbing = 0
  private lastX = 0
  private lastY = 0
  private pant = 0
  private at: THREE.Vector3 | null = null
  private side: THREE.Vector3

  constructor(private w: World, rng: Rng) {
    const { puesto: { dog }, player } = w
    this.itches = shuffled(rng, ITCHES).slice(0, ROUNDS)
    const { position, rotation: { y } } = dog.malla
    const left = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y))
    this.side = left.multiplyScalar(Math.sign(left.dot(player.pos.clone().sub(position))) || 1)
    this.mano = player.arm()
    dog.mimar(0)
    w.crowd.root.add(this.tool, this.mano.root)
  }

  get part() { return Math.min(1, (this.round + this.fill) / ROUNDS) }
  get text() {
    if (this.part >= 1) return '¡Mejores amigos!'
    if (!this.rubbing) return 'Apretá y rascalo. Buscá dónde le gusta'
    return this.heat > HOT ? '¡Ahí, ahí!' : this.heat > WARM ? 'Tibio. Es cerca' : 'Frío. Probá en otro lado'
  }

  shot(out: View) {
    const { position } = this.w.puesto.dog.malla
    out.look.copy(position).add(new THREE.Vector3(0, 0.33, 0))
    out.pos.copy(position).addScaledVector(this.side, 1.15).add(new THREE.Vector3(0, 0.95, 0))
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { w: { puesto: { dog }, camera }, tool, side } = this
    const back = dog.malla.position.clone().add(new THREE.Vector3(0, 0.3, 0)).addScaledVector(side, 0.1)
    const hit = p.ray.intersectObject(dog.malla)[0]
    const point = hit?.point ?? onPlane(p.ray, side, back)
    const speed = Math.hypot(p.x - this.lastX, p.y - this.lastY) / Math.max(dt, 1e-3)
    ;[this.lastX, this.lastY] = [p.x, p.y]
    this.rubbing = p.down && hit ? Math.max(0, (speed > RUB_SPEED ? 0.35 : this.rubbing) - dt) : 0
    this.feel(point, dt)
    const goal = point.clone().addScaledVector(side, p.down ? 0.015 : 0.09)
    this.at = follow(this.at, goal, dt * 24)
    tool.position.copy(this.at)
    if (this.rubbing) tool.position.y += Math.sin(performance.now() / 28) * 0.006
    tool.position.y += (rise - 1) * 0.5
    aim(tool, new THREE.Vector3(0, 1, 0).addScaledVector(side, -0.35), side.clone().add(new THREE.Vector3(0, 0.5, 0)))
    this.mano.hold(tool, SCRATCH, camera)
  }

  private feel(point: THREE.Vector3, dt: number) {
    const { w: { puesto: { dog }, sound } } = this
    if (this.part >= 1) return dog.mimar(0.6)
    const itch = dog.hueso(this.itches[this.round], new THREE.Vector3())
    this.heat = this.rubbing ? Math.max(0, 1 - point.distanceTo(itch) / REACH) : 0
    const hot = this.heat > HOT * 0.85
    dog.mimar(hot ? 1 : this.heat)
    if (!hot) return
    this.fill += dt / SECONDS_EACH
    if ((this.pant -= dt) < 0) { this.pant = 0.9; sound.play('ternura', dog.malla.position, 0.4) }
    if (this.fill < 1) return
    this.fill = 0
    this.round++
    sound.play(this.round < ROUNDS ? 'bien' : 'ladrido', dog.malla.position)
  }

  close() {
    for (const o of [this.tool, this.mano.root]) o.removeFromParent()
    this.w.puesto.dog.mimar(null)
  }
}
