import { stepOut, streetDriver } from '../cars/bust'
import type { Auto } from '../cars/auto'
import type { Actor } from '../people/actor'
import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Npc } from '../people/types'
import type { Rng } from '../rules'
import { type Botin, adentro } from '../ventas'
import { overlaps, solids } from '../people/solid'
import { type Dano, type Trouble, type World, near } from './world'

type Venganza = Dano | 'auto'
interface Acto { label: string; done: string; taps: number; heat: number }

const REACH = 3
const SECONDS = 22
const WAIT = 1.3
const STAND = 0.44
const WALK_SECONDS = 2.2
const SCRATCH = 0.55
const HIT_AT = 0.29
const GRAB_AT = 0.5
const GRAB_SECONDS = 7
const DIG = 1
const SHOW = 1.7
const TO_CAMERA = Math.PI * 0.8
const NOT_THESE = ['limo', 'bus', 'ufo', 'flete']
const ORDER: Venganza[] = ['rayado', 'vidrio', 'gomas', 'auto']
const ACTOS: Record<Venganza, Acto> = {
  rayado: { label: 'Rayarle el auto', done: 'De punta a punta', taps: 4, heat: 0.3 },
  vidrio: { label: 'Romper el vidrio y manotear', done: '¡Crash!', taps: 3, heat: 1.1 },
  gomas: { label: 'Desinflarle las gomas', done: 'Quedó en llanta', taps: 4, heat: 0.2 },
  auto: { label: 'Llevarte el auto', done: '', taps: 1, heat: 2 },
}
const PROMPT: Record<Venganza, string> = { rayado: 'Rayar', vidrio: 'Pegarle al vidrio', gomas: 'Desinflar', auto: 'Subir' }
const LET_GO = 'Dejarlo ir'

export class Desquite implements Trouble {
  over = false
  private plan: Venganza | null = null
  private left = SECONDS
  private age = 0
  private asking = false
  private taps = 0
  private side: 0 | 1 | -1 = 0
  private t = 0
  private beat = 0
  private part = 0
  private blows = 0
  private swinging = false
  private inside: Botin[] | null = null
  private got: { item: Botin | null; at: number } | null = null
  private detour: { x: number; z: number }[] = []
  private owner: Npc | null = null

  constructor(private w: World, private rng: Rng, readonly car: Car, private price: (b: Botin) => number, private done: (what: Venganza, heat: number) => void) {}

  /** The driver did not pay, and you are free to walk to the car or to forget it. */
  get waiting(): boolean { return !this.plan && !this.asking }
  get ready(): boolean { return this.age > WAIT && this.reach() }

  private async ask() {
    const { w, car } = this
    this.asking = true
    w.player.mode = 'quieto'
    w.player.face(car)
    const list = ORDER.filter((v) => v !== 'auto' || !NOT_THESE.includes(car.plan.spec.kind))
    const i = await w.hud.choice('No te pagó', `${car.plan.driver.name} se fue sin poner un peso. El auto quedó solo.`, [...list.map((v) => ACTOS[v].label), LET_GO])
    if (this.over) return
    if (!list[i]) return this.close()
    this.release()
    this.left = SECONDS
    this.plan = list[i]
  }

  private release() {
    this.asking = false
    this.w.player.face(null)
    if (this.w.player.mode === 'quieto') this.w.player.mode = 'libre'
  }

  update(dt: number, asks: boolean): void {
    const { w, car, plan } = this
    this.age += dt
    if (!this.owner && this.age >= stepOut) {
      const along = (car as Auto).exitZ
      const s = Math.sin(car.heading), c = Math.cos(car.heading)
      const owner = w.crowd.spawn('conductor', car.x + c * 1.6 + s * along, car.z - s * 1.6 + c * along) as Actor
      Object.assign(owner, streetDriver(car.plan))
      owner.heading = car.heading + 1.52
      owner.fade = owner.tall = 1
      this.owner = owner
    }
    if (this.owner) this.stroll(this.owner)
    if (asks) { void this.ask(); return }
    if (this.asking) return
    if (!this.side) this.left -= dt
    const late = this.left < 0 || car.state !== 'estacionado'
    if (!plan) return late ? this.close() : undefined
    if (late) { w.hud.shout('Se te pasó la bronca', 'neutro'); return this.close() }
    if (!this.side) {
      if (!this.reach() || !w.input.pressed('usar')) return
      if (plan === 'auto') return this.finish(plan, ACTOS[plan])
      this.begin(plan)
      this.taps = 1
    } else if (w.input.pressed('usar') && this.taps < ACTOS[plan].taps) this.taps++
    const [turn] = this.detour
    if (turn) {
      w.player.stand(turn, car, 4)
      if (near(w.player.pos, turn) < 0.35) this.detour = this.detour.slice(1)
      return
    }
    this.t += dt
    if (plan === 'rayado') this.scratch(dt)
    else if (plan === 'vidrio') this.smash()
    else if (plan === 'gomas') this.deflate()
  }


  private beside(along: number, out: number) {
    const { x, z, heading, plan } = this.car
    const [s, c, w] = [Math.sin(heading), Math.cos(heading), this.side * (plan.spec.width / 2 + out)]
    return { x: x + s * along + c * w, z: z + c * along - s * w }
  }
  private inTheWay(plan: Venganza, side: 1 | -1) {
    const { car } = this
    this.side = side
    const spots = plan === 'rayado' ? [1.4, 0.7, 0, -0.7, -1.4] : plan === 'vidrio' ? [(car as Auto).paneZ] : [0.3, -0.3].map((k) => k * car.plan.spec.len)
    return spots.map((along) => this.beside(along, STAND)).filter((p) => solids.near(p.x, p.z, 2).some((b) => near(b, car) > 0.8 && overlaps(b, p.x, p.z, 0.25))).length
  }
  private begin(plan: Venganza) {
    const { w, car } = this
    const { pos } = w.player
    const mine = (pos.x - car.x) * Math.cos(car.heading) - (pos.z - car.z) * Math.sin(car.heading) < 0 ? -1 : 1
    const other = mine === 1 ? -1 : 1
    const swap = this.inTheWay(plan, mine) > this.inTheWay(plan, other)
    this.side = swap ? other : mine
    const end = Math.sign((pos.x - car.x) * Math.sin(car.heading) + (pos.z - car.z) * Math.cos(car.heading)) || 1
    if (swap) this.detour = [this.beside(end * (car.plan.spec.len / 2 + 0.45), -car.plan.spec.width - STAND), this.beside(end * (car.plan.spec.len / 2 + 0.45), STAND)]
    w.player.mode = 'quieto'
    const facing = plan === 'rayado' ? car.heading + (this.side > 0 ? Math.PI : 0) : car.heading - (this.side * Math.PI) / 2
    w.rig.stage = { yaw: facing + { rayado: 0.62, vidrio: 0.9, gomas: 0.75, auto: 0 }[plan], pitch: 0.1, zoom: plan === 'rayado' ? 0.74 : 0.66, low: { rayado: 0.3, vidrio: 0.12, gomas: 0.72, auto: 0 }[plan] }
  }
  private scratch(dt: number) {
    const { w, car } = this
    const goal = this.taps / ACTOS.rayado.taps
    const from = this.beside(this.side * 1.35, STAND)
    if (!this.part && near(w.player.pos, from) > 0.3 && this.t < WALK_SECONDS) return w.player.stand(from, this.beside(-this.side * 3, STAND), 3.4)
    w.player.gesture('raya')
    if (this.part < goal) {
      this.part = Math.min(goal, this.part + dt * SCRATCH)
      w.traffic.damage(car, 'rayado', w.player.pos, this.part)
      w.sound.play('rayon', w.player.pos)
    }
    const along = this.side * (1.35 - 2.7 * this.part)
    w.player.stand(this.beside(along + this.side * 0.12, STAND), this.beside(along - this.side * 3, STAND), 2)
    if (this.part >= 1) this.finish('rayado', ACTOS.rayado)
  }
  private smash() {
    const { w, car } = this
    const along = (car as Auto).paneZ
    const at = this.beside(along, STAND)
    const show = this.got?.item && w.rig.stage ? w.rig.stage.yaw - TO_CAMERA : null
    w.player.stand(at, show === null ? this.beside(along, -1) : { x: at.x + Math.sin(show) * 3, z: at.z + Math.cos(show) * 3 }, 3.4)
    if (near(w.player.pos, at) > 0.25 && this.t < WALK_SECONDS) { this.beat = this.t; return }
    const since = this.t - this.beat
    if (this.blows === ACTOS.vidrio.taps) {
      if (since > GRAB_AT && !this.inside) void this.rummage()
      if (this.got && this.t > this.got.at) this.finish('vidrio', ACTOS.vidrio)
      return
    }
    if (!this.swinging && this.blows < this.taps && since > (this.blows ? 0.45 : 0.12)) { this.swinging = true; this.beat = this.t; w.player.gesture('cascotazo'); w.sound.play('whoosh', at, 0.6); return }
    if (!this.swinging || since < HIT_AT) return
    this.swinging = false
    this.beat = this.t
    this.blows++
    const last = this.blows === ACTOS.vidrio.taps
    w.traffic.damage(car, 'vidrio', w.player.pos, this.blows / ACTOS.vidrio.taps)
    w.sound.play(last ? 'estallido' : 'vidrio', car)
    if (last) w.sound.play('alarma', car)
    w.rig.punch({ x: car.x - at.x, z: car.z - at.z }, last ? 0.9 : 0.5)
    w.rig.shake(last ? 0.45 : 0.2)
    if (last) w.slow(0.25, 0.55)
  }
  private async rummage() {
    const { w } = this
    const digging = this.t + DIG
    const inside = this.inside = adentro(this.rng)
    w.traffic.loot(this.car, inside.map((b) => b.id))
    w.player.gesture('manotea')
    const i = await w.hud.offer({ title: '¿Qué te llevás?', options: inside.map((b) => ({ name: b.name, price: this.price(b), pic: b.id })), seconds: GRAB_SECONDS, valid: () => !this.over })
    if (this.over) return
    const item = i === null ? null : inside[i]
    this.got = { item, at: Math.max(this.t, digging) + (item ? SHOW : 0) }
    if (!item) return
    w.traffic.loot(this.car, inside.filter((b) => b !== item).map((b) => b.id))
    w.update({ botin: [...w.save.botin, item.id] })
    w.sound.play(`cosa/${item.id}`, w.player.pos)
    w.player.hold(item.id)
    w.player.gesture('botin')
  }
  private deflate() {
    const { w, car } = this
    const { taps } = ACTOS.gomas
    const wheel = this.blows < taps / 2 ? 0.3 : -0.3
    const at = this.beside(car.plan.spec.len * wheel, STAND + 0.12)
    w.player.stand(at, this.beside(car.plan.spec.len * wheel, -1), 2.6)
    if (near(w.player.pos, at) > 0.25 && this.t - this.beat < WALK_SECONDS) return
    w.player.gesture('agacha')
    if (this.t - this.beat < (this.blows === taps ? 0.9 : 0.55)) return
    if (this.blows === taps) return this.finish('gomas', ACTOS.gomas)
    if (this.blows >= this.taps) return
    this.blows++
    this.beat = this.t
    w.traffic.damage(car, 'gomas', w.player.pos, this.blows / taps)
    w.sound.play('desinfla', w.player.pos)
  }

  private stroll(owner: Npc) {
    const { car, w } = this
    const d = near(owner, car) || 1
    if (d < 30) w.crowd.goTo(owner, { x: owner.x + ((owner.x - car.x) / d) * 12 + Math.sin(car.heading) * 8, z: owner.z + ((owner.z - car.z) / d) * 12 + Math.cos(car.heading) * 8 }, 1.7)
  }
  private reach() { const { car } = this; const p = this.w.player.pos; const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)]; const [x, z] = [p.x - car.x, p.z - car.z]; return Math.abs(x * s + z * c) < car.plan.spec.len / 2 + 1 && Math.abs(x * c - z * s) < REACH }

  private finish(plan: Venganza, acto: Acto) {
    const { w } = this
    if (plan === 'vidrio') {
      const item = this.got?.item
      w.hud.shout(item?.name ?? 'No agarraste nada', item ? 'bien' : 'neutro', item ? 'Ofrecelo al próximo que estacione' : undefined)
    } else if (acto.done) w.hud.shout(acto.done, 'bien', plan === 'rayado' ? 'El próximo te va a pagar más fácil' : 'Cuando vuelva, le cobrás el inflado')
    this.close()
    this.done(plan, acto.heat)
  }

  close(): void {
    if (this.over) return
    this.over = true
    if (this.owner) this.w.crowd.remove(this.owner)
    if (this.side) { this.w.player.stand(null); this.w.rig.stage = null; this.w.player.mode = 'libre' }
    if (this.asking) this.release()
  }
  get blips(): Blip[] { return this.plan ? [{ x: this.car.x, z: this.car.z, kind: 'mision' }] : [] }
  get objective() { return this.side ? ACTOS[this.plan!].label : this.plan ? `Acercate al auto: ${Math.max(0, Math.ceil(this.left))} s` : null }
  get prompts(): HudState['prompts'] {
    if (!this.plan || (!this.side && !this.reach())) return []
    const n = ACTOS[this.plan].taps - this.taps
    if (!n) return []
    return [{ action: 'usar', label: n > 1 ? `${PROMPT[this.plan]}: ${n}` : PROMPT[this.plan] }]
  }
}
