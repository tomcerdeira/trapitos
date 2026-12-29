import type { Car } from '../cars/types'
import { Changas } from './changas'
import { farAway } from '../people/correa'
import type { Npc } from '../people/types'
import type { Slot } from '../city/slots'
import type { Frame } from '../core/types'
import { VENUES } from '../futbol/venues'
import type { Blip, HudState, LessonId } from '../hud/types'
import { planAt } from '../cars/flota'
import { tipOf } from '../cars/personality'
import { BARRIOS, CARDS, type Card, type CarPlan, type Conocido, HOT_MULT, NO_SPOT, PEGADITO_CM, type Goal, type GoalId, type Media, type Pendiente, type Rng, type Stats, aMedias, choriIncome, conHincha, crashCost, emptyStats, frescos, goalBonus, goalsFor, marcar, matchDay, metaId, metasDe, perdidasHoy, pick, planCar, planVuelta, plata, priceFor, recordar, seeded, shuffled, zonaCaliente } from '../rules'
import { type Esquina, type Lugar, type TrapitoId, aguanta, costoBanda, fianza, defendida, esquinaDe, hayLugar, libre, mias, perdida, puedePedir, sucesoDe, trapito } from '../imperio'
import { PRENDA_BONUS, falta, meta, puedeIr, prenda } from '../ropa'
import { type Llamado, SABOR } from '../sabor'
import { COSAS, abierta, lleva, precio } from '../ventas'
import type { Producto } from '../kiosco'
import { whip, whistle } from './detalles'
import { Desquite } from './desquite'
import { type Contrincante, Duel, jefe } from './duel'
import { Encargo } from './encargo'
import { Energia } from './energia'
import { Colega } from './colega'
import { Encounters, wantsValet } from './encounters'
import { Comisario, Gente, Rulo, contrincante } from './gente'
import { Heat, type Ley } from './heat'
import { Mareo } from './mareo'
import { Pedido } from './llamada'
import { Job, type JobResult, perfectKerb } from './job'
import { Matchday } from './matchday'
import { Meada } from './meada'
import { Novia } from './novia'
import { Oficios } from './oficios'
import { Rival, wantsRival } from './rival'
import { Ritmo, between } from './ritmo'
import { Threats } from './threats'
import { Transa } from './transa'
import { count } from '../stats'
import { learn, nextLesson, practice, practicing } from './tutorial'
import { Valet, type ValetResult } from './valet'
import { Ventas } from './ventas'
import { type Cuadra, type Dano, type Parked, type Trouble, type World, near } from './world'

const CALL_RANGE = 26
const DAY_START = 16.5
const DAY_HOURS = 7.5
const FIRST_DAYS_SECONDS = [180, 300, 360]
const DAY_SECONDS = 420
const MIDNIGHT = 0.999
const RULO_CARS = 2
const TREAT_CARS = 3
const TREAT_AT = 95
const TREAT_WAIT = 120
const BACK = { bien: { pay: 1.5, fear: 4 }, mal: { pay: 0.7, fear: -5 } }
const BACK_AGAIN = 0.2
const FREE_SLOTS = 5
const IN_THE_WAY = 4
const WHIP_PAUSE = 0.55
const COMBO = ['latigazo', 'reves', 'giro'] as const
const COMBO_SECONDS = 1.6
const VALET_PAY = 2.6
const REPEAT: readonly GoalId[] = ['vidrios', 'chupetines', 'botellas']
const CALL_EVERY = 55
const FIRST_CALL = [20, 70] as const
const HELP_DAYS = 3
const STORY_PAY = 1500
const FEAR = 8
const FINE_LEAST = 10_000
const SCARCE = 3
const SQUEEZE_EVERY = 1
const FREE_EVERY = 3
const ELBOW_ROOM = 14
const BOSS_AT = 16
const FAN_DRIVERS = 0.7
const PUMP_WAIT = 28
const PUMP_PAY = 1.5
const SAVED_SECONDS = 7
const PEE_CLEANING = 1500
const PRACTICE_PRICE_SECONDS = 12
const VISIT_FROM_DAY = 3
const VISIT_FIRST = [60, 150] as const
const VISIT_AGAIN = [70, 300] as const
const VISIT_DAYS = 0.25
const ALARM = [60, 200] as const
const DEALER_FROM_DAY = 4
const DEALER_FIRST = [70, 170] as const
const DEALER_AGAIN = [80, 330] as const
const DEALER_DAYS = 0.15
const DEALER_BY_CAR = 0.5
const RIDE_SECONDS = 25
const DIZZY_PAY = 1.5
const LOW = 0.2
const BANDA_SECOND_LEVEL = 3
const BEATEN = 0.2
const IN_JAIL = { fianza: 45, visita: 75, truco: 60 }
const GRUDGE = [40, 70] as const
const GRUDGE_PART = 0.4
const CARTA = 'carta/'
const YAMILA_CAME = 'visita/yamila'
const FAFA_CAME = 'visita/fafa'
const cardId = (c: Card): string => CARTA + c.title
const FED = { seconds: 90, pay: 1.2 }
const TUNED = { seconds: 150, pay: 1.15 }
const MATE_ENERGY = 0.3
const RESERVED_PAY = 1.4

export class Shift {
  readonly stats: Stats
  combo = 0
  job: Job | null = null
  valet: Valet | null = null
  duel: Duel | null = null
  encargo: Encargo | null = null
  private desquite: Desquite | null = null
  private rival: Rival | null = null
  private meada: Meada | null = null
  novia: Novia | null = null
  private visit = Infinity
  private selfie = false
  private gente: Gente
  private caller: Comisario | Rulo | Transa | Pedido | null = null
  private alarm: number
  private asking = false
  private pitched = false
  private fed = 0
  private tuned = 0
  private reserved = false
  private readonly hot: boolean
  private urge = Infinity
  private readonly ritmo: Ritmo
  private fear = 0
  private ring = between(Math.random, FIRST_CALL)
  private pending: Pendiente | undefined
  private attack: Lugar | undefined
  private back: Llamado | null = null
  private card: Card
  private telling = Math.random() < 0.5
  readonly heat: Heat
  readonly energia: Energia
  private mareo = new Mareo()
  private dealer = Infinity
  private ride: { car: Car; left: number } | null = null
  readonly encounters: Encounters
  readonly ventas: Ventas
  readonly matchday: Matchday | null
  private changas: Changas
  private oficios: Oficios
  readonly colegas: readonly Colega[]
  private squeeze = 0
  private relief = 0
  private packed = false
  private parked: Parked[] = []
  private threats: Threats
  private row = 0
  private rng: Rng
  private t = 0
  private ended = false
  private gone = false
  private whip = 0
  private lastWhip = -9
  private jailed = false
  private grudge = Infinity
  private whips = 0
  private clock = 0
  private savedFor = 0
  private readonly seconds: number
  private treat: 'espera' | 'llega' | null
  private known: readonly Conocido[]
  private greeted: boolean

  constructor(private w: World, readonly home: Cuadra, private level: number, private over: () => void, carried?: Media) {
    const firstDay = w.save.day === 1
    const half = carried ?? aMedias(w.save)
    this.stats = half ? { ...emptyStats(), ...half.stats, best: half.stats.best || Infinity } : emptyStats() // JSON turns Infinity into null
    this.t = half?.t ?? 0
    this.pending = half?.encargo
    this.attack = half?.ataque
    this.pitched = !!half?.pitched
    this.hot = zonaCaliente(w.save, new Date()) === home.barrio.id
    this.seconds = FIRST_DAYS_SECONDS[w.save.day - 1] ?? DAY_SECONDS
    this.treat = !firstDay ? null : half?.treat === undefined || (half.treat && !w.traffic.has('limo')) ? 'espera' : half.treat
    this.known = shuffled(Math.random, w.save.conocidos)
    this.greeted = !this.known.length
    this.rng = seeded(w.save.day * 977 + home.edge.id)
    this.ritmo = new Ritmo(seeded(w.save.day * 7919 + home.edge.id), half?.eventos)
    this.threats = new Threats(w, this.rng, (d) => this.earn(d), () => this.spot.perro > 0, this.ritmo, half?.chorros ?? 0)
    this.heat = new Heat(w, this.law)
    this.energia = new Energia(w)
    this.encounters = new Encounters(w, this.rng, level, firstDay, home, this.ritmo)
    this.ventas = new Ventas(w, this.rng, home.barrio, () => this.boost(false), (paid, what, done) => {
      if (paid > 0 && lleva(w.save).includes(what)) { this.stats.sold++; w.update(learn(w.save, 'ofrecer')) }
      if (what === 'vidrios' && done) this.stats.vidrios++
      if (what === 'chupetines') this.stats.chupetines++
      this.earn(paid)
      this.reached()
    })
    const venue = VENUES[home.barrio.id]
    this.matchday = venue && matchDay(w.save.day) ? new Matchday(w, this.rng, venue, home, () => { this.encounters.gol(); if (!this.busy && w.player.mode === 'libre') w.player.gesture('baile') }) : null
    this.colegas = Colega.ofDay(w, home)
    const possible: Partial<Record<GoalId, boolean>> = { ventas: lleva(w.save).length > 0, regalo: !!w.save.novia, saludo: this.colegas.length > 0, cancha: !!this.matchday }
    const metas = metasDe(w.save, this.rng, this.stats, (id) => possible[id] ?? true)
    w.update({ metas, ...marcar(w.save, ...metas.hoy.map((id) => metaId({ id }))) })
    this.changas = new Changas(w, this.rng, home, this.colegas, {
      wants: (id) => (id !== 'regalo' || !this.novia || this.novia.over) && (REPEAT.includes(id) ? !!w.save.metas?.hoy.includes(id) : this.goals.some((g) => g.id === id)),
      open: (id) => this.goals.some((g) => g.id === id),
      clean: (car) => this.ventas.clean(car),
      did: (what, paid = 0) => {
        this.stats[what]++
        this.earn(paid)
        if (what === 'regalos') { this.fed = FED.seconds; this.visit = Infinity }
        this.reached()
      },
    })
    this.oficios = new Oficios(w, this.rng, home, {
      spot: () => this.spot,
      paid: (money) => this.earn(money),
      fed: (worth) => { this.energia.add(MATE_ENERGY * worth); this.fed = FED.seconds },
      tuned: () => { this.tuned = TUNED.seconds },
      petted: () => this.threats.petted(),
      saved: () => { this.reserved = true; this.oneMore() },
    })
    if (firstDay) { this.telling = false; this.ring = 70 }
    w.look.env.hours = this.hours
    this.card = frescos(w.save, shuffled(this.rng, [...CARDS, SABOR[home.barrio.id].historia]), cardId)[0]
    const today = (id: string) => w.save.memoria?.[id] === w.save.day
    if (!today(YAMILA_CAME) && (w.save.novia ? !firstDay && this.rng() < VISIT_DAYS : w.save.day >= VISIT_FROM_DAY)) { this.visit = between(this.rng, w.save.novia ? VISIT_AGAIN : VISIT_FIRST); this.ritmo.keep() }
    const met = w.save.fafafa || w.save.fafa
    if (!today(FAFA_CAME) && (met ? !firstDay && this.rng() < DEALER_DAYS : w.save.day >= DEALER_FROM_DAY && w.save.novia)) { this.dealer = between(this.rng, met ? DEALER_AGAIN : DEALER_FIRST); this.ritmo.keep() }
    this.alarm = ALARM[0] + this.rng() * (ALARM[1] - ALARM[0])
    this.gente = new Gente(w, this.rng, home, (l) => this.takeOn(l, false))
    this.openSlots()
  }

  caughtOnCamera() {
    if (this.novia || this.w.save.day < VISIT_FROM_DAY) return
    this.selfie = true
    this.visit = 0
  }

  private chair() {
    if (this.busy || this.trouble || this.canAvenge || this.ventas.prompts.length || this.w.player.mode !== 'libre') return null
    const seat = this.w.chairAt()
    return seat && near(seat, this.w.player.pos) < 1.6 ? seat : null
  }

  standUp() {
    if (!this.w.player.sitting) return
    this.w.player.seat(null)
    this.w.sound.play('silla', this.w.player.pos)
    this.w.player.mode = 'libre'
  }

  private ringside(): { x: number; z: number } {
    const { city, player } = this.w
    const { edge } = this.home
    const { t } = city.onEdge(edge, player.pos.x, player.pos.z)
    const ahead = edge.dx * Math.sin(player.heading) + edge.dz * Math.cos(player.heading) < 0 ? -1 : 1
    const fits = t + ahead * BOSS_AT > 0 && t + ahead * BOSS_AT < edge.length
    return city.pointOn(edge, t + (fits ? ahead : -ahead) * BOSS_AT, 0)
  }
  private fight(foe: Contrincante, done: (won: boolean) => void) { this.duel = new Duel(this.w, foe, (won) => { this.duel = null; if (!won) this.energia.spend(BEATEN); done(won) }) }
  challenge(done: (won: boolean) => void): void { this.fight(jefe(this.w, this.ringside(), this.level), done) }

  takeOn(l: Lugar, defending: boolean): void {
    const { w } = this
    const e = esquinaDe(w.save, l)
    if (!e || this.duel) return
    this.job?.cancel()
    const { who, line, look } = contrincante(e)
    const loot = costoBanda(e)
    if (!defending) this.gente.clear(l)
    const foe = (hp: number, says: string): Contrincante => {
      const at = this.ringside()
      return { npc: w.crowd.spawn(look ? 'traidor' : 'rival', at.x, at.z, look), who, line: says, hp, goal: defending ? 'Defendé tu esquina' : 'Recuperá la esquina', lost: 'Se quedó con la esquina' }
    }
    const end = (won: boolean) => {
      if (defending) this.settled()
      if (won) {
        w.update(defending ? defendida(w.save, l) : libre(w.save, l))
        this.earn(loot)
        w.hud.shout('La esquina es tuya', 'bien', `+${plata(loot)}`)
        w.sound.play('conquista')
      } else if (defending) w.update(perdida(w.save, l))
      this.gente.refresh()
    }
    const hp = 3 + Math.floor(this.level / 2)
    const alone = !!look || this.level < BANDA_SECOND_LEVEL
    this.fight(foe(hp, line), (won) => won && !alone ? this.fight(foe(hp, '¡Ahora te toca conmigo!'), end) : end(won))
  }

  private get canReturn() { return !this.busy && !this.trouble && !this.canAvenge && !this.w.player.sitting && this.w.player.mode === 'libre' && farAway(this.home, this.w.player.pos) && !this.atKiosk }
  private get atKiosk() { return !this.busy && !this.trouble && !this.canAvenge && !this.w.player.sitting && this.w.player.mode === 'libre' && !practicing(this.w.save) && !this.ventas.prompts.length && !this.gente.prompts.length && this.energia.atKiosk && !this.chair() }
  consume(p: Producto): void {
    this.energia.add(p.energy)
    if (p.pee) this.urge = Math.min(this.urge, p.pee)
    this.w.player.gesture('mate')
    this.stats.kiosco++
    this.reached()
  }

  private free() { return this.home.slots.filter((s) => this.w.traffic.isFree(s)) }
  private openSlots() {
    const mid = [...this.home.slots].sort((p, q) => near(p, this.home) - near(q, this.home))
    this.w.traffic.keepFree(mid.filter((_, i) => i < 3 || i % 3 === 0).slice(0, FREE_SLOTS + this.spot.conos))
  }
  private stranger(s: Slot) {
    const car = this.w.traffic.carAt(s.id)
    return car?.state === 'estacionado' && car !== this.encargo?.car && !this.parked.some((q) => q.car === car)
  }
  private oneMore() {
    const { player: { pos }, traffic } = this.w
    traffic.keepFree([...this.home.slots].sort((a, b) => near(a, pos) - near(b, pos)).filter((s) => this.stranger(s)).slice(0, 1))
  }
  private get hours() { return (DAY_START + Math.min(MIDNIGHT, this.t / this.seconds) * DAY_HOURS) % 24 }
  get media(): Media {
    const asked = this.pitched && !(this.caller instanceof Rulo && this.caller.active)
    return { day: this.w.save.day, barrio: this.home.barrio.id, t: this.t, stats: { ...this.stats }, encargo: this.encargo?.saved ?? this.pending, ataque: this.attack, treat: this.treat, pitched: asked, eventos: this.ritmo.count, chorros: this.threats.thieves }
  }
  /** Where the car waits that you were driving before the reload. */
  get wheel() { return this.pending?.volante }
  get onMission(): boolean { return !!this.encargo?.accepted }
  private get spot() { return { ...NO_SPOT, ...this.w.save.spots[this.home.barrio.id] } }
  private boost(perfect: boolean) { return (this.hot ? HOT_MULT / this.home.barrio.mult : 1) * (1 + this.spot.parlante * 0.15) * (1 + this.w.save.ropa.length * PRENDA_BONUS) * (this.matchday?.boost ?? 1) * (this.fed > 0 ? FED.pay : 1) * (this.tuned > 0 ? TUNED.pay : 1) * this.encounters.boost(perfect) }

  private earn(delta: number) {
    if (!delta) return
    this.stats.earned += delta
    this.w.update({ money: Math.max(0, this.w.save.money + delta), total: this.w.save.total + Math.max(0, delta) })
  }

  private candidate(): Slot | null {
    const p = this.w.player.pos
    const s = this.free().sort((a, b) => near(a, p) - near(b, p))[0]
    return s && near(s, p) < CALL_RANGE ? s : null
  }
  private get busy() { return this.jailed || !!this.job || !!this.valet || !!this.duel || !!this.encargo?.driving || this.avenging || !!this.meada?.peeing || !!this.novia?.talking || !!this.caller?.talking || this.asking || this.ventas.busy || this.changas.busy || this.oficios.busy || this.threats.playing }

  private get avenging() { return !!this.desquite && !this.desquite.waiting }
  private get canAvenge() { return !!this.desquite?.waiting && this.desquite.ready && !this.busy && !this.trouble?.prompts.some((p) => p.action === 'usar') && !this.w.player.sitting && this.w.player.mode === 'libre' }
  private get eventful() { return !!this.trouble || !!this.caller?.active || !!this.ride || !!this.rival || this.asking || this.encounters.showing }

  private whistle(slot: Slot) {
    const { w } = this
    if (!w.save.total) count('silba')
    w.player.gesture('silbar')
    whistle(w)
    const special = this.encounters.takeSpecial()
    const first = practicing(w.save)
    const back = special || first || this.matchday?.rush ? null : this.comeBack()
    const mood = back && BACK[back.bien ? 'bien' : 'mal']
    const seek = special || back ? undefined : w.traffic.cars.filter((c) => c.state === 'busca').sort((a, b) => near(a, slot) - near(b, slot))[0]
    const car = seek && near(seek, slot) < 90 ? seek : w.traffic.spawnSeeker(back ? planVuelta(this.rng, back) : special ? planCar(this.rng, 0, special) : planAt(this.rng, slot, Math.min(3, this.level)), slot)
    if (!first) car.plan = { ...car.plan, place: this.home.barrio.id }
    const fan = !special && !!this.matchday?.rush && car.plan.spec.kind !== 'taxi' && this.rng() < FAN_DRIVERS
    if (fan) car.plan = conHincha(this.rng, car.plan)
    if (this.hot) car.plan = { ...car.plan, bravo: true }
    const reserved = this.reserved ? RESERVED_PAY : 1
    this.reserved = false
    const valet = !first && !back && this.stats.parked > 1 && wantsValet(this.rng, car.plan.spec.kind)
    const line = !special && !fan && !back && this.rng() < 0.55 ? pick(this.rng, SABOR[this.home.barrio.id].llegan) : undefined
    this.job = new Job(w, car, slot, {
      line, fear: this.fear + (mood?.fear ?? 0), match: () => !!this.matchday?.rush,
      barrio: this.home.barrio, combo: this.combo, boost: (p) => this.boost(p) * reserved * (mood?.pay ?? 1) * (this.mareo.on ? DIZZY_PAY : 1), rng: this.rng, seconds: first ? PRACTICE_PRICE_SECONDS : undefined, gift: !!special && !!this.treat,
      keys: valet ? (c, s) => this.takeKeys(c, s) : undefined,
    }, (r) => this.settle(r))
    this.rival?.close()
    this.rival = null
    if (!first && !valet && !special && this.stats.parked && wantsRival(this.rng)) this.rival = new Rival(w, this.rng, this.job, this.level, (d) => { this.duel = d })
  }

  private comeBack(): Conocido | null {
    const [who, ...rest] = this.known
    if (!who || (this.greeted && this.rng() > BACK_AGAIN)) return null
    this.greeted = true
    this.known = rest
    this.w.update({ conocidos: this.w.save.conocidos.filter((c) => c !== who) })
    if (who.bien) this.w.hud.shout('¡Te conoce!', 'bien', 'Le cuidaste bien el auto. Paga más')
    else this.w.hud.shout('¡Tiene bronca!', 'mal', 'La otra vez le arruinaste el auto')
    return who
  }
  private remember(plan: CarPlan, well: boolean) { this.w.update({ conocidos: recordar(this.w.save.conocidos, plan, well) }) }

  private takeKeys(car: Car, slot: Slot) {
    this.job = null
    this.valet = new Valet(this.w, car, slot, (r) => this.returnKeys(r), (k) => this.heat.add(k))
  }
  private returnKeys(r: ValetResult) {
    this.valet = null
    const { barrio } = this.home
    const spec = r.car.plan.spec
    const pay = r.grade === 'choque' ? -crashCost(barrio, spec) : priceFor(barrio, spec, 'voluntad') * VALET_PAY * (r.grade === 'clavado' ? 1.4 : 1) * this.boost(r.grade === 'clavado') * Math.max(0.2, 1 - r.damage * 0.5)
    const paid = Math.round(pay / 100) * 100
    this.w.hud.shout(r.late ? '¡Volvió el dueño!' : r.grade === 'choque' ? '¿Qué le hiciste?' : `+${plata(paid)}`, paid > 0 ? 'plata' : 'mal', r.damage > 0.2 ? 'Te descontó los rayones' : undefined)
    this.w.hud.say(r.car.plan.driver.name, paid > 0 ? pick(this.rng, [...r.car.plan.driver.gracias, ...SABOR[barrio.id].gracias]) : r.car.plan.driver.chau[0], 3)
    this.w.sound.play(paid > 0 ? 'billete' : 'mal')
    if (r.grade === 'clavado') this.w.crowd.applaud(r.car)
    if (r.late) this.heat.add(0.6)
    this.record({ car: r.car, slot: r.slot, plan: r.car.plan, grade: r.grade, kerb: r.kerb, price: 'voluntad', paid }, !r.late)
    if (r.late) this.w.traffic.leave(r.car)
  }

  private settle(r: JobResult | null) {
    this.job = null
    if (this.gone) return
    if (this.treat === 'llega' && !this.encounters.special) { if (r) this.treat = null; else this.encounters.limo() }
    if (!r) return
    if (r.lost) { this.parked.push({ car: r.car, slot: r.slot, paid: 0, backIn: 60 + this.rng() * 60, kerb: r.kerb, victim: false }); return }
    this.fear = 0
    if (r.paid > 0 && (r.price === 'voluntad' || r.price === 'tarifa')) this.stats[r.price]++
    if (r.price === 'picante' || r.price === 'partido') this.heat.add(r.paid > 0 ? 0.3 : 0.55)
    if (r.grade === 'choque') this.heat.add(0.4)
    this.record(r)
    if (r.refused) this.desquite?.close()
    if (r.refused) this.desquite = new Desquite(this.w, this.rng, r.car, (b) => precio(this.home.barrio, b, this.boost(false)), (what, heat) => this.avenge(r.car, what, heat))
    else if (r.grade !== 'choque') this.ventas.arrive(r.car)
  }
  private avenge(car: Car, what: Dano | 'auto', heat: number) {
    if (what !== 'auto') { this.heat.add(heat); this.remember(car.plan, false) }
    else {
      const trip = Encargo.steal(this.w, this.rng, this.home.barrio, car, (paid, ok) => { this.earn(paid); if (ok) this.heat.close(); else this.heat.resume() })
      if (!trip) { this.w.hud.shout('No arranca', 'mal'); this.w.sound.play('noArranca', car); return }
      this.encargo = trip
      this.gotEven()
      this.heat.add(heat)
      this.parked = this.parked.filter((p) => p.car !== car)
      return
    }
    this.gotEven()
    if (what === 'rayado') this.fear = FEAR
    this.parked = this.parked.map((p) => (p.car === car ? { ...p, dano: what, backIn: what === 'gomas' ? PUMP_WAIT : p.backIn } : p))
  }
  private gotEven() { this.stats.desquites++; this.reached() }
  private complain(p: Parked) {
    const { w } = this
    const who = p.car.plan.driver.name
    if (p.dano === 'gomas') {
      const paid = Math.round((priceFor(this.home.barrio, p.car.plan.spec, 'tarifa') * PUMP_PAY) / 100) * 100
      w.hud.say(who, '¡Cuatro gomas bajas! ¿No tenés un inflador, maestro?', 3.5)
      w.hud.shout(`+${plata(paid)}`, 'plata', 'Le cobraste el inflado')
      w.sound.play('billete')
      this.earn(paid)
      w.traffic.damage(p.car, null, p.car)
      return
    }
    w.hud.say(who, p.dano === 'rayado' ? '¡¿Quién me rayó el auto?!' : '¡Me rompieron el vidrio! ¡Policía!', 3.5)
    this.heat.add(p.dano === 'vidrio' ? 1 : 0.35)
  }

  private record(r: JobResult, stays = true) {
    const cm = Math.max(1, Math.round(r.kerb * 100))
    const s = this.stats
    s.parked++
    if (r.grade !== 'choque') this.w.update(practice(this.w.save))
    this.row = r.grade === 'clavado' ? this.row + 1 : 0
    if (r.grade === 'clavado') { s.perfect++; this.combo++ } else if (r.grade !== 'bien') this.combo = 0
    s.row = Math.max(s.row, this.row)
    if (r.grade === 'choque') s.crashes++
    else { s.best = Math.min(s.best, cm); if (cm < PEGADITO_CM) s.pegaditos++ }
    s.maxCombo = Math.max(s.maxCombo, this.combo)
    if (r.price === 'picante' && r.paid > 0) s.picantes++
    if (r.grade === 'choque' || !stays) this.remember(r.plan, false)
    else if (r.paid > 0 && r.grade !== 'lejos') this.remember(r.plan, true)
    this.earn(r.paid + choriIncome(this.home.barrio, this.spot.chori))
    if (stays) this.parked.push({ car: r.car, slot: r.slot, paid: Math.max(0, r.paid), backIn: 60 + this.rng() * 60, kerb: r.kerb, victim: false })
    this.reached()
    this.keep()
  }
  /** After the end the save already holds the next day. A place that is not yours yet can not keep the day. */
  keep() {
    if (this.ended || this.gone || !this.w.save.owned.includes(this.home.barrio.id)) return
    this.w.update({ media: this.media })
  }
  private get starting() { return this.w.save.day === 1 && this.stats.parked < 2 }
  private get goals(): Goal[] {
    const { day, metas } = this.w.save
    return goalsFor(day).filter((g) => metas?.hoy.includes(g.id) && !metas.pagas.includes(g.id) && !g.lost?.(this.stats))
  }
  private reached() {
    const { w: { save }, stats } = this
    if (this.starting) return
    const done = this.goals.filter((g) => g.count(stats) >= g.of)
    if (!done.length || !save.metas) return
    this.w.update({ metas: { ...save.metas, pagas: [...save.metas.pagas, ...done.map((g) => g.id)] } })
    const bonus = goalBonus(this.home.barrio, save.day) * done.length
    this.earn(bonus)
    this.w.hud.shout('¡Objetivo cumplido!', 'meta', [...done.map((g) => g.text), `+${plata(bonus)}`].join(' · '))
    this.w.sound.play('objetivo', undefined, undefined, 0.5)
  }

  private get toldToday() { const { memoria, day } = this.w.save; return Object.entries(memoria ?? {}).some(([id, seen]) => seen === day && id.startsWith(CARTA)) }
  private async story(c: Card) {
    const { w, home } = this
    w.update(marcar(w.save, cardId(c)))
    this.asking = true
    const i = await w.hud.choice(c.title, c.text, c.options.map((o) => o.label))
    this.asking = false
    if (this.gone) return
    const { text, money } = c.options[i].roll(this.rng)
    const paid = Math.round((money * STORY_PAY * home.barrio.mult) / 100) * 100
    this.earn(paid)
    w.hud.shout(paid ? `${paid > 0 ? '+' : '-'}${plata(Math.abs(paid))}` : 'Nada', paid > 0 ? 'plata' : paid < 0 ? 'mal' : 'neutro', text)
    if (paid) w.sound.play(paid > 0 ? 'billete' : 'mal')
  }
  private log(call: Llamado, lost: boolean) {
    const { save } = this.w
    const others = perdidasHoy(save).filter((p) => p.call.who !== call.who)
    this.w.update({ perdidas: lost ? [{ day: save.day, call }, ...others] : others })
  }
  private get occupied(): string | null {
    if (this.call && !this.call.says) return 'Primero atendé la llamada que está sonando.'
    if (this.encargo || this.pending) return 'Primero terminá la misión que tenés.'
    if (this.heat.stars) return 'Primero perdé a la yuta.'
    if (this.novia?.active) return 'Primero hablá con Yamila.'
    if (this.job || this.valet) return 'Primero terminá con este auto.'
    if (this.matchday?.rush) return 'Ahora no. Está llegando la gente al partido.'
    if (this.closing) return 'Ya no hay tiempo. Se termina el día.'
    return this.busy || this.trouble || this.treat === 'llega' ? 'Ahora no. Primero resolvé lo que está pasando.' : null
  }
  callBack(call: Llamado): void {
    const why = this.occupied
    if (why) this.w.hud.say('Tu celu', why, 4)
    else this.back = call
  }
  private errand(dt: number) {
    const leave = () => this.job?.cancel()
    const paid = (money: number) => this.earn(money)
    if (this.pending) {
      this.encargo = Encargo.resume(this.w, this.rng, this.home.barrio, this.pending, leave, paid)
      this.pending = undefined
      this.keep()
    }
    if (this.back) {
      const call = this.back
      this.back = null
      this.encargo = Encargo.find(this.w, this.rng, this.home.barrio, this.parked.map((p) => p.car), leave, paid, call)
      if (!this.encargo) { this.w.hud.say('Tu celu', 'No hay ningún auto para llevar cerca. Probá en otro lado.', 4); return }
      this.encargo.search()
      this.ring = CALL_EVERY
      this.log(call, false)
      this.keep()
    }
    if (this.avenging || this.novia?.active || this.treat === 'llega' || (this.matchday?.rush && !this.encargo)) return
    if (this.encargo) {
      const { encargo, onMission } = this
      encargo.update(dt)
      if (encargo.over) {
        this.encargo = null
        if (encargo.lost) this.log(encargo.lost, true)
      }
      if (onMission !== this.onMission) {
        if (encargo.saved) this.log(encargo.saved.call, false)
        this.keep()
      }
      return
    }
    if (this.busy || this.heat.stars || this.threats.current || this.stats.parked < 2 || this.caller?.active || this.meada?.over === false || this.closing || (this.ring -= dt) > 0 || !this.ritmo.open) return
    this.ring = CALL_EVERY
    this.telling = !this.telling
    if (this.telling) {
      if (this.toldToday) return
      this.ritmo.start()
      return void this.story(this.card)
    }
    this.encargo = Encargo.find(this.w, this.rng, this.home.barrio, this.parked.map((p) => p.car), leave, paid)
    if (this.encargo) this.ritmo.start()
  }
  private pack(dt: number) {
    if ((this.squeeze -= dt) > 0) return
    this.squeeze = SQUEEZE_EVERY
    const p = this.w.player.pos
    const free = this.free().filter((s) => s.id !== this.job?.slot.id).sort((a, b) => near(a, p) - near(b, p))
    if (free.length > SCARCE) {
      this.w.traffic.fill(free.slice(SCARCE))
      this.matchday!.parkAlone(free.slice(SCARCE).filter((s) => near(s, p) > ELBOW_ROOM && this.w.traffic.isFree(s)))
    }
    const close = (q: { x: number; z: number }) => near(q, p) < CALL_RANGE
    this.relief = this.busy || free.some(close) ? 0 : this.relief + SQUEEZE_EVERY
    if (this.relief < FREE_EVERY) return
    this.relief = 0
    const other = this.home.slots.filter(close).find((s) => this.stranger(s))
    if (other) this.w.traffic.leave(this.w.traffic.carAt(other.id)!)
    else for (const q of this.parked.filter((q) => !q.victim && close(q.slot)).slice(0, 1)) q.backIn = 0
  }
  get canPeek(): boolean { return !this.w.stadium.holds(this.w.player.pos) && this.matchday?.phase === 'juega' && !this.busy && !this.trouble && this.w.player.mode === 'libre' }

  private owners(dt: number) {
    for (const p of this.parked) {
      const busy = this.desquite?.car === p.car || this.ventas.busy
      if (!busy && this.w.traffic.blocks(p.car)) p.backIn = Math.min(p.backIn, IN_THE_WAY)
      if (p.victim || (p.backIn -= dt) > 0) continue
      if (p.dano) { this.complain(p); this.w.traffic.leave(p.car); continue }
      const extra = Math.round((p.paid * 0.35) / 100) * 100
      if (extra) { this.earn(extra); this.w.sound.play('moneda', p.car) }
      this.w.traffic.leave(p.car)
    }
    this.parked = this.parked.filter((p) => p.backIn > 0 || p.victim)
  }

  private swing(dt: number): boolean {
    const { w } = this
    this.whip = Math.max(0, this.whip - dt)
    this.clock += dt
    if (this.whip || w.player.mode !== 'libre' || !w.input.pressed('latigazo')) return false
    this.whip = WHIP_PAUSE
    this.whips = this.clock - this.lastWhip < COMBO_SECONDS ? (this.whips + 1) % COMBO.length : 0
    this.lastWhip = this.clock
    w.player.gesture(COMBO[this.whips])
    whip(w)
    return true
  }

  update(f: Frame): void {
    const { w } = this
    if (w.hud.open) return
    this.ritmo.update(f.dt, this.eventful)
    const { move } = w.input
    const using = w.input.pressed('usar')
    const wasSeated = w.player.sitting
    if (w.player.sitting) {
      if (using || this.trouble || this.busy || Math.hypot(move.x, move.y) > 0.15 || w.input.pressed('silbar') || w.input.pressed('latigazo')) this.standUp()
    } else if (using) {
      const seat = this.chair()
      if (seat) {
        w.player.mode = 'quieto'
        w.player.seat(seat)
        w.sound.play('silla', seat)
      }
    }
    if (using && !wasSeated && this.atKiosk) { w.openKiosk(); return }
    if (using && !wasSeated && this.canReturn) { w.goHome(); return }
    const whipped = this.swing(f.dt)
    if (this.mareo.update(f.dt)) this.sober()
    if (!practicing(w.save)) this.energia.update(f.dt, !!this.trouble && this.trouble !== this.heat, !this.busy && !this.trouble)
    if (this.duel) { this.duel.update(f.dt, whipped); return }
    if (this.novia?.talking) { this.novia.update(f.dt); return }
    this.t += f.dt
    this.fed -= f.dt
    this.tuned -= f.dt
    if (w.save.day === 2 && this.t > this.seconds / 2) count('mitad-2')
    w.look.env.hours = this.hours
    w.traffic.setDemand(this.home.x, this.home.z, this.free().length ? (this.matchday?.rush ? 4 : 2) : 0)
    this.matchday?.update(f.dt)
    for (const c of this.colegas) c.update(f.dt)
    const rush = !!this.matchday?.rush
    if (rush) this.pack(f.dt)
    else if (this.packed) this.openSlots()
    this.packed = rush
    this.job?.update(f.dt)
    this.valet?.update(f.dt)
    this.rival?.update(f.dt, !this.heat.stars && !this.threats.current)
    if (this.rival?.over) this.rival = null
    this.desquite?.update(f.dt, using && !wasSeated && this.canAvenge)
    if (this.desquite?.over) this.desquite = null
    const slot = this.busy || w.player.sitting ? null : this.candidate()
    if (slot && w.input.pressed('silbar')) this.whistle(slot)
    else if (this.canPeek && w.input.pressed('mirar')) w.peek()
    this.errand(f.dt)
    if (w.flying) return
    this.owners(f.dt)
    const handsFull = this.job?.phase === 'guiar' || this.job?.phase === 'cobrar' || !!this.valet || !!this.encargo || !!this.rival?.near || this.avenging || (!!this.meada && !this.meada.over) || !!this.novia?.active || !!this.caller?.active || !!this.ride || this.asking || this.ventas.busy || this.changas.busy || this.oficios.busy
    this.gente.update(f.dt, !w.player.sitting && !handsFull && !this.job && !this.trouble && !this.canAvenge && !this.ventas.prompts.length)
    if (this.duel) return
    this.ventas.update(f.dt, !wasSeated && !w.player.sitting && !this.busy && !this.trouble && !this.canAvenge && !this.gente.prompts.length)
    const act = using && !wasSeated && !this.nearby.length
    const offered = this.oficios.prompts.length > 0
    this.oficios.update(f.dt, this.strolling, act)
    this.changas.update(f.dt, this.strolling, act && !offered)
    if (!handsFull && !this.job && !this.trouble && !practicing(w.save)) this.firstDay()
    this.nature(f.dt, handsFull)
    this.girlfriend(f.dt, handsFull)
    this.business(f.dt, handsFull)
    this.drugs(f.dt, handsFull)
    this.revenge(f.dt, handsFull)
    if (this.duel) return
    this.encounters.update(f.dt, handsFull || !!this.matchday?.rush)
    this.threats.update(f.dt, this.parked, 2500 * this.home.barrio.mult, handsFull || this.heat.stars > 0 || this.closing, whipped)
    this.heat.update(f.dt, !!this.encargo?.stolen)
    if (this.lesson === 'guardado' && (this.savedFor += f.dt) > SAVED_SECONDS) w.update(learn(w.save, 'guardado'))
    if (!this.ended && this.closing && !this.busy && !this.trouble && !this.desquite) { this.ended = true; this.mareo.stop(); this.standUp(); this.over() }
  }

  /** The day is out of time. What already started goes on to its end, and nothing new starts. */
  private get closing() { return this.t > this.seconds + (this.treat ? TREAT_WAIT : 0) }

  private firstDay() {
    const { w, stats: { parked } } = this
    const late = parked > 0 && this.t > TREAT_AT
    if (this.treat !== 'llega' && !this.pitched && puedePedir(w.save) && w.player.mode === 'libre' && (parked >= RULO_CARS || late)) { this.pitched = true; this.caller = new Rulo(w) }
    else if (this.treat === 'llega' ? !this.encounters.special : this.treat === 'espera' && w.traffic.has('limo') && (parked >= TREAT_CARS || late)) { this.treat = 'llega'; this.encounters.limo() }
  }

  private nature(dt: number, handsFull: boolean) {
    if (this.meada && !this.meada.over) { this.meada.update(dt, this.avenging || !!this.valet || !!this.encargo?.driving || (!!this.job && this.job.phase !== 'llega' && this.job.phase !== 'espera')); return }
    if (this.treat || practicing(this.w.save) || (this.urge -= dt) > 0) return
    if (handsFull || this.job || this.trouble || this.closing || this.w.player.mode !== 'libre') return
    this.urge = Infinity
    this.meada?.clean()
    this.meada = new Meada(this.w, (how) => {
      if (how === 'visto') this.heat.add(1)
      if (how === 'encima') { this.combo = 0; this.earn(-Math.round((PEE_CLEANING * this.home.barrio.mult) / 100) * 100) }
    })
  }

  private girlfriend(dt: number, handsFull: boolean) {
    if (this.novia && !this.novia.over) { this.novia.update(dt, false, this.busy || !!this.job || !!this.encargo || this.heat.stars > 0 || !!this.threats.current); return }
    if (this.changas.dating || (this.visit -= dt) > 0 || practicing(this.w.save)) return
    if (handsFull || this.job || this.trouble || this.closing || this.w.player.mode !== 'libre' || !this.ritmo.calm) return
    this.visit = Infinity
    this.ritmo.startKept()
    this.w.update(marcar(this.w.save, YAMILA_CAME))
    this.novia = new Novia(this.w, this.rng, this.home.barrio.mult, () => ({ save: this.w.save, parked: this.stats.parked, earned: this.stats.earned, partido: this.matchday?.phase === 'juega' }), (d) => this.earn(d), (how) => {
      if (how === 'mal') this.combo = 0
      if (how === 'bien') this.fed = FED.seconds
    }, this.selfie)
  }

  private business(dt: number, handsFull: boolean) {
    const { w } = this
    if (this.caller && !this.caller.over) { this.caller.update(dt, this.busy || !!this.job || !!this.encargo || this.heat.stars > 0 || !!this.threats.current); return }
    if (this.attack && !this.asking) return this.callForHelp(this.attack)
    if (practicing(w.save) || (this.alarm -= dt) > 0) return
    if (handsFull || this.job || this.trouble || this.closing || w.player.mode !== 'libre' || !this.ritmo.open) return
    this.alarm = Infinity
    const what = sucesoDe(w.save, this.rng)
    if (!what) return
    this.ritmo.start()
    w.update({ suceso: w.save.day })
    if (what.que === 'comisario') this.caller = new Comisario(w, this.rng, () => this.heat.add(1.1))
    else this.callForHelp(what.en)
  }
  private drugs(dt: number, handsFull: boolean) {
    const { w } = this
    if (this.ride) {
      const { car } = this.ride
      if (car.state !== 'listo' && (this.ride.left -= dt) > 0) return
      this.ride = null
      const came = car.state === 'listo'
      if (!came) w.traffic.dismiss(car)
      return this.offerDrugs(came ? car : null)
    }
    if ((this.dealer -= dt) > 0 || practicing(w.save) || this.matchday?.rush) return
    if (handsFull || this.job || this.trouble || this.closing || w.player.mode !== 'libre' || this.caller?.over === false || !this.ritmo.calm) return
    this.dealer = Infinity
    this.ritmo.startKept()
    w.update(marcar(w.save, FAFA_CAME))
    if (this.rng() < DEALER_BY_CAR) this.ride = { car: w.traffic.hail('transa', w.player.pos), left: RIDE_SECONDS }
    else this.offerDrugs(null)
  }
  private offerDrugs(car: Car | null) { this.w.update({ fafa: true }); this.caller = new Transa(this.w, this.home.barrio, (cost) => this.trip(cost), car) }
  private trip(cost: number) {
    const { w } = this
    this.earn(-cost)
    w.update({ fafafa: true })
    this.energia.add(1)
    this.mareo.start()
    w.sound.play('mareo')
    w.hud.shout('¿Qué tenía eso?', 'mal', 'Los autos no te entienden, pero las propinas pagan 50% más')
  }
  private sober() {
    this.energia.spend(Math.max(0, this.energia.level - LOW))
    this.w.hud.say('Vos', 'Uf. Ya pasó. Qué bajón.', 3)
  }

  private get law(): Ley {
    const shift = this
    return {
      cost: (part) => Math.round((Math.max(FINE_LEAST * this.home.barrio.mult, this.stats.earned) * part) / 100) * 100,
      pay: (cost) => { const cut = Math.min(this.w.save.money, cost); this.earn(-cut); return cut },
      arrest: (patrol, cops) => void this.arrested(patrol, cops),
      blame: () => { this.grudge = GRUDGE[0] + this.rng() * (GRUDGE[1] - GRUDGE[0]) },
      get canBlame() { return shift.grudge === Infinity && shift.t + GRUDGE[1] < shift.seconds }, // he needs time to come back
    }
  }
  /** The save loses the rest of the day at once, so a reload is not a way out. */
  private async arrested(patrol: Car, cops: Npc[]) {
    const { w, home: { barrio } } = this
    const { t } = this
    this.jailed = true
    this.job?.cancel()
    this.rival?.close()
    this.desquite?.close()
    this.meada?.clean()
    this.threats.clear()
    this.rival = this.desquite = this.meada = null
    this.combo = 0
    this.t = this.seconds + TREAT_WAIT + 1
    this.keep()
    const how = await w.jail({ patrol, cops, barrio: barrio.id, bail: fianza(w.save, barrio), pay: (money) => this.earn(-money) })
    this.jailed = false
    if (this.gone) return
    if (how === 'noche') {
      this.encargo?.close()
      this.caller?.close()
      this.novia?.close()
      this.encargo = this.caller = this.novia = null
      return
    }
    this.t = t + IN_JAIL[how]
    this.keep()
  }
  private revenge(dt: number, handsFull: boolean) {
    const { w } = this
    if ((this.grudge -= dt) > 0) return
    if (handsFull || this.job || this.trouble || this.closing || w.player.mode !== 'libre' || !this.ritmo.calm) return
    this.grudge = Infinity
    this.ritmo.start()
    const at = this.ringside()
    this.fight({ npc: w.crowd.spawn('rival', at.x, at.z), who: 'El de la otra cuadra', line: 'Así que el trapito era yo. Vení que te explico.', hp: 3 + Math.floor(this.level / 2), goal: 'Le echaste la culpa. Defendete', lost: 'Te la cobró' }, (won) => {
      if (won) { w.hud.shout('Quedaron a mano', 'bien', 'No te vuelve a molestar'); w.sound.play('bien'); return }
      const paid = this.law.pay(this.law.cost(GRUDGE_PART))
      if (paid) w.hud.shout(`-${plata(paid)}`, 'mal', 'Se llevó lo suyo')
    })
  }

  private mine(l: Lugar) { return mias(this.w.save).find((x) => x.barrio === l.barrio && x.n === l.n) }
  private callForHelp(l: Lugar) {
    const e = this.mine(l)
    if (!e) return this.settled()
    this.attack = l
    this.caller = new Pedido(this.w, trapito(e.quien).name, (answered) => void this.attacked(l, answered))
    this.keep()
  }
  private settled() { this.attack = undefined; this.keep() }
  private async attacked(l: Lugar, answered: boolean) {
    const { w } = this
    const e = this.mine(l)
    if (!e) return this.settled()
    const { name } = trapito(e.quien)
    const place = BARRIOS.find((b) => b.id === l.barrio)!.name
    if (!answered) return this.alone(e, name, place)
    const cost = costoBanda(e)
    const here = l.barrio === this.home.barrio.id
    this.asking = true
    const pays = w.save.money >= cost
    const i = await w.hud.choice('Atacan tu esquina', `${name} pide ayuda. Una banda quiere la esquina de ${place}.`, [here ? 'Pelear a trapazos' : `Ir a ${place}`, ...(pays ? [`Pagarles ${plata(cost)}`] : []), `Que lo arregle ${name}`])
    this.asking = false
    if (this.gone) return
    if (i === 0) return w.fightFor(l, true)
    if (pays && i === 1) { this.settled(); this.earn(-cost); w.hud.shout(`-${plata(cost)}`, 'neutro', 'Se fueron con la plata'); return }
    this.alone(e, name, place)
  }
  private alone(e: Esquina & { quien: TrapitoId }, name: string, place: string) {
    const { w } = this
    const held = aguanta(e, this.rng)
    w.update(held ? defendida(w.save, e) : perdida(w.save, e))
    this.settled()
    w.sound.play(held ? 'bien' : 'mal')
    w.hud.shout(held ? `${name} aguantó` : `Perdiste la esquina de ${place}`, held ? 'bien' : 'mal', held ? 'Los echó a trapazos' : 'Podés ir a recuperarla')
  }

  private get trouble(): Trouble | null { return this.duel ?? this.valet ?? (this.avenging ? this.desquite : null) ?? (this.encargo?.driving ? this.encargo : null) ?? (this.heat.stars ? this.heat : null) ?? this.threats.current ?? (this.meada?.over === false ? this.meada : null) ?? (this.novia?.active ? this.novia : null) ?? (this.caller?.active ? this.caller : null) ?? this.encargo }

  get lesson(): LessonId | null {
    const { save } = this.w
    if (this.ventas.busy || this.valet || this.trouble) return null
    if (!practicing(save)) return this.job ? null : nextLesson(save, this.ventas.prompts.length > 0)
    if (!this.job) return this.candidate() ? 'silbar' : 'mover'
    if (this.job.phase === 'guiar') return (this.job.state?.progress ?? 0) > 0.8 ? 'frenar' : 'guiar'
    return this.job.phase === 'cobrar' ? 'precio' : null
  }

  get tension(): number { return this.duel || this.heat.stars || this.threats.current ? 1 : this.encargo?.driving ? 0.7 : 0 }

  get mood(): 'tension' | 'novia' | 'persecucion' | 'manejo' | 'sigilo' | null {
    if (this.duel) return 'tension'
    if (this.novia?.talking) return 'novia'
    if (this.heat.stars) return 'persecucion'
    if (this.encargo?.driving || this.valet) return 'manejo'
    return this.avenging || this.meada?.peeing ? 'sigilo' : null
  }

  get route() { return this.encargo ? this.encargo.route : this.strolling ? this.changas.route : undefined }
  get blips(): Blip[] {
    const list: Blip[] = [...(this.trouble?.blips ?? []), ...(this.rival?.blips ?? []), ...(this.duel ? [] : this.gente.blips)]
    if (this.ventas.busy || this.novia?.talking) return list
    if (this.duel || this.valet || this.encargo?.driving || this.job?.phase === 'guiar' || this.job?.phase === 'cobrar') return list
    if (this.job) return [...list, { x: this.job.slot.x, z: this.job.slot.z, kind: 'lugar' }, { x: this.job.car.x, z: this.job.car.z, kind: 'cliente' }]
    if (!this.trouble) list.push(...this.ventas.blips, ...this.energia.blips)
    if (this.strolling) list.push(...this.changas.blips)
    const p = this.w.player.pos
    for (const s of this.free().sort((a, b) => near(a, p) - near(b, p)).slice(0, 2)) list.push({ x: s.x, z: s.z, kind: 'lugar' })
    for (const c of this.w.traffic.cars) if (c.state === 'busca' && near(c, p) < 120) list.push({ x: c.x, z: c.z, kind: 'busca' })
    return list
  }

  private objective(slot: Slot | null): string | null {
    const now = this.goal(slot)
    if (!this.closing || this.novia?.talking) return now
    return [now, 'Último laburo del día'].filter(Boolean).join('\n')
  }
  private get call(): HudState['call'] {
    const who = this.avenging ? null : this.encargo?.ringing ?? (this.caller instanceof Pedido ? this.caller.ringing : null)
    return who ? { who, note: this.encargo?.note } : this.novia?.message ?? null
  }
  private goal(slot: Slot | null) {
    if (this.trouble?.objective) return this.trouble.objective
    if (this.job?.phase === 'guiar') return this.job.car.plan.place && !this.stats.parked ? tipOf(this.job.car.plan.place) : null
    const learning = this.w.save.day <= HELP_DAYS
    if (learning && this.job?.phase === 'llega') return 'Ahí viene. Parate cerca del lugar'
    if (learning && this.job?.phase === 'espera') return 'Acercate al lugar para guiarlo'
    if (this.job || this.ventas.busy || this.novia?.talking || this.caller?.talking) return null
    if (this.treat === 'llega') return slot ? 'Silbale a la limusina' : 'Andá hasta un lugar libre'
    if (this.starting) return slot ? 'Silbale a un auto' : 'Andá hasta un lugar libre'
    const { day, metas } = this.w.save
    const open = this.goals.map((g) => `${g.text}${g.of > 1 ? ` (${g.count(this.stats)}/${g.of})` : ''}: ${plata(goalBonus(this.home.barrio, day))}`)
    const done = goalsFor(day).filter((g) => metas?.pagas.includes(g.id)).map((g) => `✓ ${g.text}`)
    return [this.matchday?.objective, ...open, ...done].filter(Boolean).join('\n') || null
  }
  private get news() {
    const { save } = this.w
    const b = BARRIOS.find((x) => !save.owned.includes(x.id))
    return {
      telefono: perdidasHoy(save).length > 0 || hayLugar(save) || COSAS.some((c) => !save.cosas.includes(c.id) && abierta(save, c) && save.money >= c.cost) || (!!b && falta(save, b.id).some((r) => save.money >= prenda(r).cost)),
      mapa: !!b && puedeIr(save, b.id),
    }
  }

  private get strolling() { return !this.job && !this.encargo && !this.trouble && !this.busy && !this.canAvenge && !this.w.player.sitting && !this.starting && !practicing(this.w.save) && !this.gente.prompts.length }
  private get nearby(): HudState['prompts'] {
    return this.canAvenge ? [{ action: 'usar' as const, label: 'Desquitarte' }] : this.chair() ? [{ action: 'usar' as const, label: 'Sentarse' }] : this.atKiosk ? [{ action: 'usar' as const, label: 'Kiosco' }] : this.canReturn ? [{ action: 'usar' as const, label: 'Volver a tu cuadra' }] : !this.trouble && !this.busy && !this.gente.prompts.length ? this.ventas.prompts : []
  }
  private prompts(slot: Slot | null): HudState['prompts'] {
    if (this.job?.phase === 'guiar') return (this.job.state?.progress ?? 0) > 0.72 ? [{ action: 'ahi', label: '¡Ahí!' }] : []
    if (this.w.player.sitting) return [{ action: 'usar', label: 'Levantarse' }]
    if (this.ventas.busy) return this.ventas.prompts
    if (this.oficios.busy) return this.oficios.prompts
    const { nearby } = this
    const changas = nearby.length || !this.strolling ? [] : this.oficios.prompts.length ? this.oficios.prompts : this.changas.prompts
    return [...nearby, ...changas, ...(slot ? [{ action: 'silbar' as const, label: 'Silbar' }] : []), ...(!this.trouble && !this.busy && !this.canAvenge ? this.gente.prompts : []), ...(this.canPeek ? [{ action: 'mirar' as const, label: 'Mirar el partido' }] : []), ...(this.trouble?.prompts ?? []), ...this.freeWhip]
  }
  private get freeWhip(): HudState['prompts'] {
    const free = !this.trouble && !this.busy && this.w.player.mode === 'libre' && !practicing(this.w.save)
    return free ? [{ action: 'latigazo', label: 'Trapazo', thumb: true }] : []
  }

  hud(): HudState {
    const { w } = this
    const slot = this.busy ? null : this.candidate()
    const e = w.city.nearestEdge(w.player.pos.x, w.player.pos.z)
    const g = this.job?.phase === 'guiar' ? this.job.state : null
    return {
      money: w.save.money, hours: w.look.env.hours, heat: this.heat.stars, street: e ? w.streetName(e) : '', barrio: this.hot ? `${this.home.barrio.name} · pagan doble` : this.home.barrio.name, combo: this.combo, meta: meta(w.save), news: this.news, trip: this.encargo?.trip, pee: this.meada?.over === false ? this.meada.pee : null, enojo: this.novia?.talking ? this.novia.enojo : null, energy: this.energia.shown, call: this.call,
      prompts: this.prompts(slot), objective: this.objective(slot), guide: g ? { ...g, perfect: perfectKerb(w.save.self.trapo) } : null,
    }
  }
  quit(): void { this.standUp(); this.gone = true; this.w.player.tired = false; this.mareo.stop(); if (this.ride) this.w.traffic.dismiss(this.ride.car); this.job?.cancel(); this.valet?.close(); this.rival?.close(); this.desquite?.close(); this.meada?.clean(); this.novia?.close(); this.caller?.close(); this.gente.clear(); this.duel?.close(); this.encargo?.close(); this.threats.clear(); this.ventas.close(); this.changas.close(); this.oficios.close(); this.heat.close(); this.encounters.clear(); this.matchday?.close(); for (const c of this.colegas) c.close(); for (const p of this.parked) this.w.traffic.leave(p.car) }
}
