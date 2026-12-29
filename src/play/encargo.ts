import type { Car } from '../cars/types'
import { Guia, pathLength, route } from '../city/route'
import type { Vec2 } from '../core/types'
import { URGENT } from '../hud/trip'
import type { Blip, HudState } from '../hud/types'
import { farAway } from '../people/correa'
import { type Barrio, type Clientes, type Pendiente, type Rng, type Volante, pick, plata } from '../rules'
import { SABOR, type Llamado } from '../sabor'
import { Ring, missed } from './llamada'
import { drift } from './mareo'
import { type Trouble, type World, near } from './world'

const FIND_SECONDS = 60
const FIND: [number, number] = [25, 95]
const TRIP: [number, number] = [420, 800]
const LONGEST = 1500 // m by the streets
const PACE = 9.5
const SPARE = 16
const ARRIVE = 9
const PAY = 11_000
const STOLEN_PAY = 7000
const FAVOR = 3 // a happy caller has three tickets in the draw
const MOOD_SECONDS = 3.4

const CALLS: readonly Llamado[] = [
  { who: 'La Turca', ask: 'Nene, dejé el auto por ahí y ya estoy en el restaurante. Traémelo entero.', bye: 'Sos un ángel. No le cuentes a mi marido.' },
  { who: 'El doctor Paz', ask: 'Trapito, tengo audiencia en diez minutos. Necesito mi auto en la otra punta.', bye: 'Caso ganado. Mandame la factura. Mentira, no.' },
  { who: 'Un DJ', ask: 'Amigo, los parlantes están en el baúl y la fiesta arrancó. Volá.', bye: 'Te anoto en la lista. Más uno.' },
  { who: 'Doña Marta', ask: 'Querido, hay un lechón en el asiento de atrás. Que llegue caliente.', bye: 'Quedate a comer. Bueno, llevate un sanguchito.' },
]

const CHOP: Llamado = { who: 'El desarmadero', ask: '', bye: 'Lindo fierro. Vos no viste nada.' }

const MOOD: Record<Clientes[string], { pay: number; note: string; lines: readonly string[] }> = {
  bien: { pay: 1.3, note: '¡Te conoce!', lines: ['La otra vez, ni un rayón. Hoy pago más.', 'Mi sobrino tiene registro, pero llamo acá. Hoy pago más.', 'Todo el edificio ya sabe quién maneja bien. Hoy pago más.'] },
  mal: { pay: 0.8, note: '¡Tiene bronca!', lines: ['El último auto volvió en una bolsa. Hoy pago menos.', 'El chapista ya me invita a los cumpleaños. Hoy pago menos.', 'Llamo acá porque no atendió nadie más. Hoy pago menos.'] },
}

export class Encargo implements Trouble {
  over = false
  damage = 0
  private phase: 'suena' | 'buscar' | 'manejar' = 'suena'
  private left = 0
  private total = 1
  private guia: Guia | null = null
  private readonly ring: Ring
  private slot: string
  private greeting = 0
  private readonly mood: (typeof MOOD)[Clientes[string]] | undefined
  /** Nobody answered this one. */
  lost: Llamado | null = null

  private constructor(private w: World, private readonly barrio: Barrio, readonly car: Car, private readonly to: Vec2, private readonly call: Llamado, private done: (paid: number, ok: boolean) => void, private leave = () => {}) {
    this.ring = new Ring(w)
    this.mood = MOOD[w.save.clientes[call.who]]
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
    for (let i = 0; i < 14 && ends.length; i++) {
      const e = pick(rng, ends)
      const to = w.city.pointOn(e, e.length / 2, 0)
      const far = near(to, car)
      if (far < TRIP[0] || far > TRIP[1]) continue
      const way = route(w.city, car, to, { drive: true })
      if (way.length > 3 && pathLength(way) < LONGEST) return to
    }
    return null
  }

  /** taken: cars that already have an owner on the way. leave: drops what you were doing before you get in. */
  static find(w: World, rng: Rng, barrio: Barrio, taken: readonly Car[], leave: () => void, done: (paid: number, ok: boolean) => void, call = pick(rng, [SABOR[barrio.id].llamado, ...CALLS].flatMap((c) => Array<Llamado>(w.save.clientes[c.who] === 'bien' ? FAVOR : 1).fill(c)))): Encargo | null {
    const p = w.player.pos
    const cars = w.traffic.cars.filter((c) => c.state === 'estacionado' && !w.traffic.blocks(c) && !taken.includes(c) && !['taxi', 'bus', 'limo', 'ufo', 'flete'].includes(c.plan.spec.kind) && near(c, p) > FIND[0] && near(c, p) < FIND[1] && !(w.player.home && farAway(w.player.home, c)))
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
  get route(): readonly Vec2[] | undefined { return this.guia?.path }

  update(dt: number): void {
    const { input, player } = this.w
    if (this.phase === 'suena') {
      const now = this.ring.update(dt)
      if (now === 'atiende') this.search()
      if (now === 'pierde') { this.lost = this.call; missed(this.w, this.call.who); this.close() }
      return
    }
    this.countDown(dt)
    if (this.phase === 'buscar') {
      this.guia ??= new Guia(this.w.city, { x: this.car.x, z: this.car.z })
      this.guia.update(dt, player.pos)
      if (this.greeting > 0 && (this.greeting -= dt) <= 0) this.ask()
      if (player.mode === 'libre' && near(player.pos, this.car) < 3.4 && input.pressed('usar')) { this.leave(); this.ride() }
      else if (this.left < 0) this.finish(false)
    } else this.drive(dt)
  }

  private start(phase: Encargo['phase'], seconds: number) { this.phase = phase; this.left = this.total = seconds }
  private countDown(dt: number) {
    const before = Math.ceil(this.left)
    const now = Math.ceil(this.left -= dt)
    if (now < before && now > 0 && now <= URGENT) this.w.sound.play('sensor', undefined, now <= 3 ? 1 : 0.2)
  }
  private ask() { this.w.hud.say(this.call.who, this.call.ask, 5) }
  search(left = FIND_SECONDS) {
    this.start('buscar', FIND_SECONDS)
    this.left = left
    if (this.mood) { this.greeting = MOOD_SECONDS; this.w.hud.say(this.call.who, pick(Math.random, this.mood.lines), MOOD_SECONDS) } else this.ask()
    this.w.traffic.headlights(this.car)
  }
  private ride(kept?: Volante & { left?: number }) {
    const { w, car } = this
    this.guia = new Guia(w.city, this.to, true)
    this.guia.update(0, car, car.heading)
    this.start('manejar', this.guia.meters / PACE + SPARE)
    if (kept) { this.total = kept.total; this.left = kept.left ?? kept.total; this.damage = kept.damage }
    w.player.mode = 'manejar'
    w.player.root.visible = false
    w.rig.drive(car)
    w.sound.play('puerta', car)
    w.hud.shout('Pisalo', 'neutro', `Tenés ${Math.round(this.left)} segundos`, 'ya')
  }
  private drive(dt: number) {
    const { w, car } = this
    this.damage += driveCar(w, car, dt)
    this.guia!.update(dt, car, car.heading)
    if (near(car, this.to) < ARRIVE && Math.abs(car.speed) < 2.5) this.finish(true)
    else if (this.left < 0 || this.damage > 3) this.finish(false)
  }

  private finish(ok: boolean) {
    const { w } = this
    const drove = this.driving
    const paid = ok ? Math.round(((this.stolen ? STOLEN_PAY : PAY) * this.barrio.mult * (this.mood?.pay ?? 1) * Math.max(0.25, 1 - this.damage * 0.3) * (1 + Math.min(0.5, this.left / this.total))) / 100) * 100 : 0
    const broken = this.damage > 3
    this.remember(ok)
    this.close()
    if (drove) w.traffic.leave(this.car)
    w.hud.shout(ok ? `+${plata(paid)}` : broken ? '¿Eso era un auto?' : 'Llegaste tarde', ok ? 'plata' : 'mal', ok ? (this.damage < 0.1 ? 'Ni un rayón' : 'Te descontó los rayones') : undefined)
    if (ok) w.hud.say(this.call.who, this.call.bye, 4)
    w.sound.play(ok ? 'clavado' : 'mal')
    this.done(paid, ok)
    if (drove) w.goHome()
  }
  private remember(ok: boolean) {
    if (this.stolen) return
    const { [this.call.who]: last, ...rest } = this.w.save.clientes
    const now = this.damage > 3 ? 'mal' : !ok ? last : this.damage < 0.1 || last === 'bien' ? 'bien' : undefined
    if (now !== last) this.w.update({ clientes: now ? { ...rest, [this.call.who]: now } : rest })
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
    if (this.phase === 'buscar') return { left: Math.max(0, this.left), total: this.total, meters: this.guia?.meters ?? near(this.w.player.pos, this.car) }
    return { left: Math.max(0, this.left), total: this.total, meters: Math.round(this.guia!.meters), damage: Math.min(1, this.damage / 3), turn: this.turn }
  }
  private get turn() {
    const next = this.guia?.next
    return next?.street ? { side: next.side, meters: next.meters, street: this.w.streetName(next.street) } : undefined
  }
  get blips(): Blip[] { return this.phase === 'suena' ? [] : [{ ...(this.driving ? { x: this.to.x, z: this.to.z } : { x: this.car.x, z: this.car.z }), kind: 'mision' }] }
  get objective() {
    if (this.phase === 'suena') return `Llama ${this.call.who}`
    if (this.phase === 'buscar') return `Buscá el auto de ${this.call.who}`
    const e = this.w.city.nearestEdge(this.to.x, this.to.z)
    return e ? `Llevalo a ${this.w.streetName(e)}` : 'Seguí el recorrido'
  }
  get ringing(): string | null { return this.phase === 'suena' ? this.call.who : null }
  get note(): string | undefined { return this.phase === 'suena' ? this.mood?.note : undefined }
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
