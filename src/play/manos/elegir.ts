import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import type { View } from '../../people/view'
import { Model, ball, once, ring, rod } from '../../people/shapes'
import { type Rng, pick } from '../../rules'
import type { World } from '../world'
import type { Juego, Punta } from './faena'

interface Gusto { color: string; gusto: string; tint: string }
const GUSTOS: readonly Gusto[] = [
  { color: 'rojo', gusto: 'frutilla', tint: '#c01c2c' }, { color: 'verde', gusto: 'manzana', tint: '#3c9a34' },
  { color: 'amarillo', gusto: 'limón', tint: '#e8bd1c' }, { color: 'violeta', gusto: 'uva', tint: '#6b2f96' },
]
const ORDERS = 3
const LONG = 0.15
const FAN = 0.3
const LIFTED = 0.035
const FLY = 0.42
const SULK = 1.1
const FOV = 44
const IN_HAND = new THREE.Vector3(0.11, -0.275, -0.62)
const GRIP: Agarre = { at: new THREE.Vector3(0, 0, 0), up: new THREE.Vector3(0, 1, 0), fingers: new THREE.Vector3(-0.45, 0, -1) }
const PENALTY = 0.15
const YES = ['¡Ese!', 'Ese mismo.', 'Qué bueno.', 'Gracias, maestro.']
const NO = ['Ese no, maestro.', 'No, ese no.', '¿Sos daltónico?']

const models = GUSTOS.map(({ tint }) => once(() => {
  const m = new Model()
  m.add({ color: '#e6e0d2', rough: 0.75 }, rod(0.0032, LONG + 0.06, 10), [0, LONG / 2 - 0.03, 0])
  m.add({ color: tint, rough: 0.12 }, ball(0.027, 28), [0, LONG + 0.02, 0])
  m.add({ color: '#f3e9dc', rough: 0.2 }, ring(0.0268, 0.0017, 32), [0, LONG + 0.02, 0], [Math.PI / 2, 0, 0])
  return m
}))

interface Chupetin extends Gusto { root: THREE.Group; up: number }
export interface Cliente { view(out: View): void; mouth(): THREE.Vector3 }

/** The customer asks for one of the four lollipops in the hand. */
export class Elegir implements Juego {
  readonly seconds = 20
  private misses = 0
  private hand = new THREE.Group()
  private mano: Mano
  private fan: Chupetin[]
  private given = 0
  private wanted: Chupetin
  private order = ''
  private flying: { c: Chupetin; t: number; from: THREE.Vector3 } | null = null
  private sulk = 0
  private answer = ''

  constructor(private w: World, private rng: Rng, private who: Cliente) {
    this.mano = w.player.arm()
    this.fan = GUSTOS.map((g, i) => ({ ...g, root: models[i]().group(new THREE.Group()), up: 0 })).map((c) => ({ c, k: rng() })).sort((a, b) => a.k - b.k).map(({ c }) => c)
    for (const { root } of this.fan) this.hand.add(root)
    w.crowd.root.add(this.hand, this.mano.root)
    this.wanted = this.ask()
  }

  get part() { return this.given / ORDERS }
  /** The share of the price that the customer pays. */
  get worth() { return this.part * Math.max(0.4, 1 - PENALTY * this.misses) }
  get text() { return this.sulk > 0 || this.part >= 1 ? this.answer : this.order }
  shot(out: View) { this.who.view(out); out.fov = FOV; out.roll = 0 }

  private ask(): Chupetin {
    const c = pick(this.rng, this.fan)
    const other = pick(this.rng, this.fan.filter((x) => x !== c))
    this.order = [`Dame el ${c.color}.`, `Otro para la nena. El de ${c.gusto}.`, `El ${other.color} no. El de ${c.gusto}.`][this.given]
    return c
  }

  update(dt: number, p: Punta, rise: number) {
    const { w: { camera }, hand, fan } = this
    hand.quaternion.copy(camera.quaternion)
    hand.position.copy(IN_HAND).add(new THREE.Vector3(0, (rise - 1) * 0.4, 0)).applyQuaternion(camera.quaternion).add(camera.position)
    this.sulk -= dt
    const free = !this.flying && this.sulk <= 0
    const mine = fan.filter((c) => c !== this.flying?.c)
    const at = (c: Chupetin) => Math.abs(c.root.localToWorld(new THREE.Vector3(0, LONG, 0)).project(camera).x - p.x)
    const near = free ? [...mine].sort((a, b) => at(a) - at(b))[0] : undefined
    mine.forEach((c, i) => {
      const lean = (i - (mine.length - 1) / 2) * FAN
      c.up += ((c === near ? LIFTED : 0) - c.up) * Math.min(1, dt * 16)
      c.root.rotation.set(-0.1, 0, -lean)
      c.root.position.set(0, c.up, 0).applyEuler(c.root.rotation)
    })
    if (near && p.hit) this.give(near)
    if (this.flying) this.fly(this.flying, dt)
    this.mano.hold(hand, GRIP, camera)
  }

  private give(c: Chupetin) {
    this.flying = { c, t: 0, from: c.root.getWorldPosition(new THREE.Vector3()) }
    this.w.crowd.root.attach(c.root)
    this.w.sound.play('whoosh', this.w.player.pos, 0.4)
  }
  private fly(f: NonNullable<Elegir['flying']>, dt: number) {
    const { w, rng } = this
    f.t = Math.min(1, f.t + dt / FLY)
    const k = f.t * f.t * (3 - 2 * f.t)
    f.c.root.position.lerpVectors(f.from, this.who.mouth(), k)
    f.c.root.position.y += Math.sin(k * Math.PI) * 0.06
    f.c.root.rotateY(dt * 6)
    if (f.t < 1) return
    this.flying = null
    const right = f.c === this.wanted
    this.answer = pick(rng, right ? YES : NO)
    w.sound.play(right ? 'bien' : 'mal', w.player.pos)
    this.sulk = SULK * (right ? 0.6 : 1)
    if (!right) {
      this.misses++
      this.hand.add(f.c.root)
      return
    }
    f.c.root.removeFromParent()
    this.fan = this.fan.filter((c) => c !== f.c)
    if (++this.given < ORDERS) this.wanted = this.ask()
  }

  close() { for (const o of [this.hand, this.mano.root, ...this.fan.map((c) => c.root)]) o.removeFromParent() }
}
