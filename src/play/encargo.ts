import type { Car } from '../cars/types'
import { pathLength, route } from '../city/route'
import type { Vec2 } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { type Barrio, type Pendiente, type Rng, type Volante, pick, plata } from '../rules'
import { SABOR, type Llamado } from '../sabor'
import { Ring, missed } from './llamada'
import { drift } from './mareo'
import { type Trouble, type World, near } from './world'

const FIND_SECONDS = 60
const FIND: [number, number] = [25, 95]
const TRIP: [number, number] = [420, 800]
const PACE = 9.5
const SPARE = 16
const ARRIVE = 9
const PAY = 11_000
const STOLEN_PAY = 7000

const CALLS: readonly Llamado[] = [
  { who: 'La Turca', ask: 'Nene, dejé el auto por ahí y ya estoy en el restaurante. Traémelo entero.', bye: 'Sos un ángel. No le cuentes a mi marido.' },
  { who: 'El doctor Paz', ask: 'Trapito, tengo audiencia en diez minutos. Necesito mi auto en la otra punta.', bye: 'Caso ganado. Mandame la factura. Mentira, no.' },
  { who: 'Un DJ', ask: 'Amigo, los parlantes están en el baúl y la fiesta arrancó. Volá.', bye: 'Te anoto en la lista. Más uno.' },
  { who: 'Doña Marta', ask: 'Querido, hay un lechón en el asiento de atrás. Que llegue caliente.', bye: 'Quedate a comer. Bueno, llevate un sanguchito.' },
]

const CHOP: Llamado = { who: 'El desarmadero', ask: '', bye: 'Lindo fierro. Vos no viste nada.' }

export class Encargo implements Trouble {
  over = false
  damage = 0
  private phase: 'suena' | 'buscar' | 'manejar' = 'suena'
  private left = 0
  private total = 1
  private path: Vec2[] = []
  private readonly ring: Ring
  private slot: string
  /** Nobody answered this one. */
  lost: Llamado | null = null

  private constructor(private w: World, private readonly barrio: Barrio, readonly car: Car, private readonly to: Vec2, private readonly call: Llamado, private done: (paid: number, ok: boolean) => void, private leave = () => {}) {
    this.ring = new Ring(w)
    this.slot = car.slot?.id ?? '' // taking the wheel clears the slot of the car
  }

  static steal(w: World, rng: Rng, barrio: Barrio, car: Car, done: (paid: number, ok: boolean) => void): Encargo | null {
    const to = Encargo.end(w, rng, car)
    if (!to) return null
    const e = new Encargo(w, barrio, car, to, CHOP, done)
    e.ride()
    return e
  }
  private static end(w: World, rng: Rng, car: Car): Vec2 | null {
    const ends = w.city.edgesNear(car.x, car.z, TRIP[1]).filter((e) => e.road > 6 && e.length > 60)
    for (let i = 0; i < 6 && ends.length; i++) {
      const e = pick(rng, ends)
      const to = w.city.pointOn(e, e.length / 2, 0)
      const far = near(to, car)
      if (far > TRIP[0] && far < TRIP[1] && route(w.city, car, to).length > 3) return to
    }
    return null
  }

  /** taken: cars that already have an owner on the way. leave: drops what you were doing before you get in. */
  static find(w: World, rng: Rng, barrio: Barrio, taken: readonly Car[], leave: () => void, done: (paid: number, ok: boolean) => void, call = pick(rng, [SABOR[barrio.id].llamado, ...CALLS])): Encargo | null {
    const p = w.player.pos
    const cars = w.traffic.cars.filter((c) => c.state === 'estacionado' && !taken.includes(c) && !['taxi', 'bus', 'limo', 'ufo', 'flete'].includes(c.plan.spec.kind) && near(c, p) > FIND[0] && near(c, p) < FIND[1])
    if (!cars.length) return null
    const car = pick(rng, cars)
    const to = Encargo.end(w, rng, car)
    return to && new Encargo(w, barrio, car, to, call, done, leave)
  }
  /** The street parks the same cars after a reload. If this one is gone, the caller asks for another. */
  static resume(w: World, rng: Rng, barrio: Barrio, { call, slot, to, left, volante }: Pendiente, leave: () => void, done: (paid: number, ok: boolean) => void): Encargo | null {
    const mine = volante && w.traffic.driven(slot, volante)
    if (mine) {
      const e = new Encargo(w, barrio, mine, to, call, done, leave)
      e.slot = slot
      e.ride({ ...volante, left })
      return e
    }
    const car = w.traffic.carAt(slot)
    const e = car?.state === 'estacionado' ? new Encargo(w, barrio, car, to, call, done, leave) : Encargo.find(w, rng, barrio, [], leave, done, call)
    e?.search(volante ? undefined : left)
    return e
  }

  get stolen(): boolean { return this.call === CHOP }
  get driving(): boolean { return this.phase === 'manejar' }
  get route(): readonly Vec2[] | undefined { return this.driving ? this.path : undefined }

  update(dt: number): void {
    const { input, player } = this.w
    if (this.phase === 'suena') {
      const now = this.ring.update(dt)
      if (now === 'atiende') this.search()
      if (now === 'pierde') { this.lost = this.call; missed(this.w, this.call.who); this.close() }
      return
    }
    this.left -= dt
    if (this.phase === 'buscar') {
      if (player.mode === 'libre' && near(player.pos, this.car) < 3.4 && input.pressed('usar')) { this.leave(); this.ride() }
      else if (this.left < 0) this.finish(false)
    } else this.drive(dt)
  }

  private start(phase: Encargo['phase'], seconds: number) { this.phase = phase; this.left = this.total = seconds }
  private search(left = FIND_SECONDS) {
    this.start('buscar', FIND_SECONDS)
    this.left = left
    this.w.hud.say(this.call.who, this.call.ask, 5)
    this.w.traffic.headlights(this.car)
  }
  private ride(kept?: Volante & { left?: number }) {
    const { w, car } = this
    this.path = route(w.city, car, this.to)
    this.start('manejar', pathLength(this.path) / PACE + SPARE)
    if (kept) { this.total = kept.total; this.left = kept.left ?? kept.total; this.damage = kept.damage }
    w.player.mode = 'manejar'
    w.player.root.visible = false
    w.rig.drive(car)
    w.sound.play('puerta', car)
    w.hud.shout('Pisalo', 'neutro', `Tenés ${Math.round(this.left)} segundos`)
  }
  private drive(dt: number) {
    const { w, car } = this
    this.damage += driveCar(w, car, dt)
    if (this.path.length > 2 && near(car, this.path[1]) < 16) this.path.splice(0, 1)
    this.path[0] = { x: car.x, z: car.z }
    if (this.path[1] && near(car, this.path[1]) > 230) this.path = route(w.city, car, this.to)
    if (near(car, this.to) < ARRIVE && Math.abs(car.speed) < 2.5) this.finish(true)
    else if (this.left < 0 || this.damage > 3) this.finish(false)
  }

  private finish(ok: boolean) {
    const { w } = this
    const drove = this.driving
    const paid = ok ? Math.round(((this.stolen ? STOLEN_PAY : PAY) * this.barrio.mult * Math.max(0.25, 1 - this.damage * 0.3) * (1 + Math.min(0.5, this.left / this.total))) / 100) * 100 : 0
    const broken = this.damage > 3
    this.close()
    if (drove) w.traffic.leave(this.car)
    w.hud.shout(ok ? `+${plata(paid)}` : broken ? '¿Eso era un auto?' : 'Llegaste tarde', ok ? 'plata' : 'mal', ok ? (this.damage < 0.1 ? 'Ni un rayón' : 'Te descontó los rayones') : undefined)
    if (ok) w.hud.say(this.call.who, this.call.bye, 4)
    w.sound.play(ok ? 'clavado' : 'mal')
    this.done(paid, ok)
    if (drove) w.goHome()
  }
  close(): void {
    if (this.over) return
    this.over = true
    if (this.driving) stepOut(this.w, this.car)
  }

  get accepted(): boolean { return !this.over && this.phase !== 'suena' }
  get saved(): Pendiente | undefined {
    if (!this.accepted || this.stolen) return
    const { call, slot, to, left, total, damage, car: { x, z, heading } } = this
    return { call, slot, to, left, volante: this.driving ? { x, z, heading, total, damage } : undefined }
  }
  get trip(): HudState['trip'] {
    if (this.phase === 'suena') return null
    if (this.phase === 'buscar') return { left: Math.max(0, this.left), total: this.total, meters: near(this.w.player.pos, this.car) }
    return { left: Math.max(0, this.left), total: this.total, meters: Math.round(pathLength(this.path)), damage: Math.min(1, this.damage / 3) }
  }
  get blips(): Blip[] { return this.phase === 'suena' ? [] : [{ ...(this.driving ? { x: this.to.x, z: this.to.z } : { x: this.car.x, z: this.car.z }), kind: 'mision' }] }
  get objective() {
    if (this.phase === 'suena') return `Llama ${this.call.who}`
    if (this.phase === 'buscar') return `Buscá el auto de ${this.call.who}`
    const e = this.w.city.nearestEdge(this.to.x, this.to.z)
    return e ? `Llevalo a ${this.w.streetName(e)}` : 'Seguí el recorrido'
  }
  get ringing(): string | null { return this.phase === 'suena' ? this.call.who : null }
  get prompts(): HudState['prompts'] {
    if (this.phase === 'buscar') return near(this.w.player.pos, this.car) < 3.4 ? [{ action: 'usar', label: 'Subir' }] : []
    if (!this.driving) return []
    return [{ action: 'ahi', label: 'Freno de mano' }]
  }
}

export function driveCar(w: World, car: Car, dt: number): number {
  const { input, traffic, sound, player, rig } = w
  const { hit } = traffic.drive(car, { throttle: input.move.y, steer: input.move.x + 0.7 * drift(1.3), brake: input.held('ahi') }, dt)
  player.pos.set(car.x, 0, car.z)
  sound.engine({ rpm: 900 + Math.abs(car.speed) * 190, load: Math.abs(input.move.y) })
  if (hit <= 1) return 0
  rig.shake(Math.min(1, hit / 8))
  return Math.min(1, hit / 12)
}

export function stepOut(w: World, car: Car): void {
  w.traffic.park(car)
  w.sound.engine(null)
  w.player.root.visible = true
  w.player.teleport(car.x + Math.cos(car.heading) * 1.7, car.z - Math.sin(car.heading) * 1.7, car.heading)
  w.player.mode = 'libre'
  w.rig.follow(w.player)
}
