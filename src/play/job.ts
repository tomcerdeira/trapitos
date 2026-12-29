import type { Car, GuideState } from '../cars/types'
import type { Slot } from '../city/slots'
import { type Barrio, type CarPlan, type Grade, NO_SELF, type Price, type Rng, type Save, comboMult, crashCost, pick, plata, priceFor, resolveTip, tipAmount } from '../rules'
import type { PriceAsk } from '../hud/types'
import { SABOR } from '../sabor'
import { count } from '../stats'
import { CHAMUYO_CHANCE, chamuyar } from './chamuyo'
import { sweetTalk } from './detalles'
import { confuse, stopDelaySeconds } from './mareo'
import { type World, near } from './world'

type Phase = 'llega' | 'espera' | 'guiar' | 'pausa' | 'cedido' | 'cobrar' | 'fin'
export interface JobResult { car: Car; slot: Slot; plan: CarPlan; grade: Grade; kerb: number; price: Price; paid: number; refused?: boolean; lost?: boolean }
interface Terms { barrio: Barrio; combo: number; boost: (perfect: boolean) => number; rng: Rng; free?: boolean; keys?: (car: Car, slot: Slot) => void; line?: string; fear?: number; match?: () => boolean; seconds?: number; gift?: boolean }

const REACH = 13
const STOP = { back: 0, turn: 0 }
const GIVE_UP = 14
const FAR_ENOUGH = 0.72
const BEEP_FROM = 0.55
const close = (progress: number) => Math.min(1, (progress - BEEP_FROM) / (1 - BEEP_FROM))
export const perfectKerb = (trapo: number): number => 0.22 + trapo * 0.04

function gradeGuide(g: GuideState, { trapo, mate }: Save['self']): Grade {
  if (g.bumps >= 3) return 'choque'
  if (g.kerb <= perfectKerb(trapo) && g.angle < 4 + mate && !g.bumps) return 'clavado'
  return g.kerb <= 0.75 && g.angle < 10 + mate * 2 ? 'bien' : 'lejos'
}

const THANKS_CHANCE = 1 / 3
const OBJECTION_MS = 450 // the key that chose the price must not answer the driver too
const SHOUT: Record<Grade, string[]> = {
  clavado: ['¡Clavado!', '¡Una pinturita!', '¡Ni con la mano!', '¡De manual!', '¡Para el cuadrito!', '¡Quirúrgico!', '¡Besó el cordón!'],
  bien: ['¡Ahí va bien!', '¡Entró!', '¡Joya!', '¡De una!', '¡Prolijito!', '¡Ahí quedó!'],
  lejos: ['Quedó medio lejos', 'Y... entró', 'Zafa', 'De lejos parece bien', 'El cordón está allá', 'Peor es nada'],
  choque: ['¡Crunch!', '¡Lo hiciste acordeón!', '¡Uh, el paragolpes!', '¡Eso no sale con saliva!', '¡Era de frenar!', '¡Chau, óptica!'],
}

export class Job {
  missed = false
  phase: Phase = 'llega'
  state: (GuideState & { side: 1 | -1; view: 1 | -1 }) | null = null
  private t = 0
  private lastCall = 0
  private lastBeep = 0
  private stopAt = Infinity
  private pending: Omit<JobResult, 'price' | 'paid'> | null = null
  private spot = { x: 0, z: 0, heading: 0 }

  constructor(private w: World, readonly car: Car, readonly slot: Slot, private terms: Terms, private done: (r: JobResult | null) => void) {
    w.traffic.call(car, slot)
  }

  get choosingPrice() { return this.phase === 'cobrar' && !this.pending }

  update(dt: number): void {
    this.t += dt
    if (this.phase === 'cobrar' && this.pending && this.t >= (this.terms.free ? 1.1 : 0.7)) {
      const result = this.pending
      this.pending = null
      if (!this.terms.free) return void this.ask(result)
      this.release()
      return this.end({ ...result, price: 'voluntad', paid: 0 })
    }
    if (this.phase === 'llega') this.waitCar()
    else if (this.phase === 'espera') this.waitPlayer()
    else if (this.phase === 'guiar') this.steer(dt)
    else if (this.phase === 'pausa') this.w.traffic.guide(this.car, STOP, dt)
    else if (this.phase === 'cedido') this.watch(dt)
  }

  hold(): void {
    const { pos, heading } = this.w.player
    this.spot = { x: pos.x, z: pos.z, heading }
    this.release()
    this.w.player.mode = 'quieto'
    this.phase = 'pausa'
    this.stopAt = Infinity
  }
  resume(): void {
    const { player, rig } = this.w
    if (near(player.pos, this.spot) > 2) player.teleport(this.spot.x, this.spot.z, this.spot.heading)
    this.phase = 'guiar'
    player.mode = 'guiar'
    rig.guide(player, this.car, this.slot)
  }
  give(): void {
    this.phase = 'cedido'
    this.t = 0
    this.w.player.mode = 'libre'
  }
  private watch(dt: number) {
    const { traffic, sound } = this.w
    const g = traffic.guide(this.car, { back: 1, turn: Math.max(-1, Math.min(1, -(this.state?.drift ?? 0) * 2)) }, dt)
    if (this.state) this.state = { ...this.state, ...g }
    if (this.t - this.lastCall > 1.1) { this.lastCall = this.t; sound.play('dale', this.car) }
    if (g.progress < 0.97 && this.t < GIVE_UP) return
    traffic.park(this.car)
    sound.play('billete', this.car)
    this.end({ car: this.car, slot: this.slot, plan: this.car.plan, grade: 'bien', kerb: g.kerb, price: 'voluntad', paid: 0, lost: true })
  }

  cancel(): void {
    if (this.phase === 'fin') return
    this.release()
    this.w.traffic.dismiss(this.car)
    this.end(null)
  }

  private waitCar() {
    if (this.car.state === 'listo') { this.phase = 'espera'; this.t = 0; this.w.sound.play('freno', this.car); if (this.terms.free) this.w.hud.say(this.car.plan.driver.name, this.car.plan.line, 4) }
    else if (this.t > 40) this.cancel()
  }

  private waitPlayer() {
    if (this.w.player.mode === 'libre' && near(this.w.player.pos, this.slot) < REACH) {
      if (this.terms.keys) { this.phase = 'fin'; this.terms.keys(this.car, this.slot); return }
      this.phase = 'guiar'
      this.w.player.mode = 'guiar'
      this.w.traffic.startGuide(this.car)
      this.w.rig.guide(this.w.player, this.car, this.slot)
      return
    }
    if (this.t > 25) { this.w.hud.say(this.car.plan.driver.name, 'Me cansé de esperar, maestro.', 3); this.w.traffic.honk(this.car); this.cancel() }
  }

  private steer(dt: number) {
    const { input, traffic, player, camera, sound } = this.w
    const m = input.move
    const right = -Math.cos(this.car.heading) * camera.matrixWorld.elements[0] + Math.sin(this.car.heading) * camera.matrixWorld.elements[2]
    const turn = m.x * (right >= 0 ? 1 : -1)
    const stopping = this.stopAt < Infinity
    const back = stopping ? 0 : Math.abs(m.y) > 0.25 ? -m.y : 0
    const oneWay = this.w.city.edges[this.slot.edge].oneWay
    const g = this.state = { ...traffic.guide(this.car, confuse({ back: this.t < this.stopAt && stopping ? 1 : back, turn }), dt), side: this.slot.side < 0 && !oneWay ? 1 : this.slot.side, view: right >= 0 ? 1 : -1 }
    player.face(this.car)
    if (Math.abs(m.x) > 0.35) player.gesture(m.x > 0 ? 'derecha' : 'izquierda')
    else if (back) player.gesture(back > 0 ? 'dale' : 'adelante')
    if (back > 0 && this.t - this.lastCall > 1) { this.lastCall = this.t; sound.play(Math.abs(m.x) > 0.35 ? 'quebra' : 'dale', this.car) }
    if (back > 0 && g.progress > BEEP_FROM && this.t - this.lastBeep > 0.6 - 0.48 * close(g.progress)) { this.lastBeep = this.t; sound.play('sensor', undefined, close(g.progress)) }
    sound.engine({ rpm: 850 + Math.abs(this.car.speed) * 700, load: Math.abs(back) })
    if (g.bumped) { this.w.rig.shake(0.5); sound.play('toque', this.car); navigator.vibrate?.(60) }
    if (!stopping && input.pressed('ahi') && g.progress > FAR_ENOUGH) this.stopAt = this.t + stopDelaySeconds()
    if (g.bumps >= 3 || (this.t >= this.stopAt && !g.sliding)) this.finish(g)
  }

  private release() {
    this.w.sound.engine(null)
    this.w.player.face(null)
    this.w.player.mode = 'libre'
    this.w.rig.follow(this.w.player)
  }

  private finish(g: GuideState) {
    if (this.phase !== 'guiar') return
    const { w, car, slot, terms } = this
    const seen = gradeGuide(g, terms.free ? NO_SELF : w.save.self)
    const grade = terms.gift && seen === 'choque' ? 'lejos' : seen
    this.phase = 'cobrar'
    if (grade !== 'choque' && !w.save.total) count('estaciona')
    w.player.mode = 'quieto'
    w.player.gesture(grade === 'choque' ? 'bronca' : 'ahi')
    w.sound.engine(null)
    w.sound.play(grade === 'choque' ? 'choque' : grade === 'clavado' ? 'clavado' : 'ahi', car)
    w.traffic.park(car)
    if (!terms.free) w.traffic.react(car, grade === 'choque' ? 'angry' : 'ask')
    this.missed = grade === 'choque' || grade === 'lejos'
    if (grade === 'choque') w.look.replay()
    if (grade === 'clavado') { w.crowd.applaud(car); w.slow(0.4, 0.6) }
    const cm = Math.max(1, Math.round(g.kerb * 100))
    const word = SHOUT[grade][Math.floor(terms.rng() * SHOUT[grade].length)]
    w.hud.shout(word, grade === 'clavado' ? 'bien' : grade === 'choque' ? 'mal' : 'neutro', grade === 'choque' ? undefined : `a ${cm} cm del cordón`)
    const result = { car, slot, plan: car.plan, grade, kerb: g.kerb }
    if (!terms.free && grade === 'choque') {
      const paid = -crashCost(terms.barrio, car.plan.spec)
      w.hud.say(car.plan.driver.name, car.plan.driver.chau[0], 3)
      this.release()
      return this.end({ ...result, price: 'voluntad', paid })
    }
    if (!terms.free) w.rig.negotiate()
    this.t = 0
    this.pending = result
  }

  private async ask(result: Omit<JobResult, 'price' | 'paid'>) {
    const { w, car, terms } = this
    const { grade } = result
    w.player.gesture('cobrar')
    sweetTalk(w)
    const boost = terms.boost(grade === 'clavado')
    const amounts = Object.fromEntries((['voluntad', 'tarifa', 'picante', ...(terms.match?.() ? ['partido' as const] : [])] as const).map((p) => [p, Math.round((priceFor(terms.barrio, car.plan.spec, p) * comboMult(terms.combo) * boost) / 100) * 100])) as PriceAsk['amounts']
    const price = await w.hud.askPrice({ plan: { ...car.plan, line: terms.line ?? car.plan.line }, amounts, seconds: terms.seconds ?? 7 })
    if (this.phase !== 'cobrar') return
    const first = resolveTip(terms.rng, { barrio: terms.barrio, plan: car.plan, price, grade, combo: terms.combo, labia: w.save.self.labia + (terms.fear ?? 0), boost })
    const tip = first.ok ? first : await this.insist(price, grade, boost)
    if (this.phase !== 'cobrar') return
    w.traffic.react(car, tip.ok ? 'pay' : 'refuse')
    if (!tip.ok || terms.rng() < THANKS_CHANCE) w.hud.say(car.plan.driver.name, pick(terms.rng, tip.ok ? [...car.plan.driver.gracias, ...SABOR[terms.barrio.id].gracias] : car.plan.driver.chau), 3)
    if (tip.ok) { w.hud.shout(`+${plata(tip.amount)}`, 'plata'); w.sound.play('billete') } else w.sound.play('mal')
    w.player.gesture(!tip.ok ? 'bronca' : grade === 'clavado' && terms.combo ? 'racha' : tip.amount >= amounts.tarifa ? 'contar' : 'recibir')
    this.release()
    if (tip.ok) w.rig.payment()
    this.end({ ...result, price, paid: tip.amount, refused: !tip.ok })
  }

  private async insist(price: Price, grade: Grade, boost: number) {
    const { w, car, terms } = this
    const no = { ok: false, amount: 0 }
    if (!w.save.self.labia || terms.rng() > CHAMUYO_CHANCE) return no
    await pause(OBJECTION_MS)
    if (this.phase !== 'cobrar' || !await chamuyar(w, terms.rng, car.plan.driver.name, () => this.phase === 'cobrar')) return no
    w.player.gesture('charla')
    w.sound.play('chamuyo', w.player.pos)
    return { ok: true, amount: tipAmount({ barrio: terms.barrio, plan: car.plan, price, grade, combo: terms.combo, boost }) }
  }

  private end(r: JobResult | null) { this.phase = 'fin'; this.done(r) }
}

export const pause = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms) })
