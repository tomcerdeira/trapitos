import { stepOut, streetDriver } from '../cars/bust'
import type { Auto } from '../cars/auto'
import type { Actor } from '../people/actor'
import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Npc } from '../people/types'
import type { Rng } from '../rules'
import { type Botin, adentro } from '../ventas'
import { overlaps, solids } from '../people/solid'
import { Desinflar } from './manos/desinflar'
import { Faena } from './manos/faena'
import { Lado } from './manos/lado'
import { Rayar } from './manos/rayar'
import { Romper } from './manos/romper'
import { type Dano, type Trouble, type World, near } from './world'

type Venganza = Dano | 'auto'
interface Acto { label: string; done: string; heat: number }

const REACH = 3
const SECONDS = 22
const WAIT = 1.3
const STAND = 0.44
const GRAB_SECONDS = 7
const DIG = 1
const SHOW = 1.7
const TO_CAMERA = Math.PI * 0.8
const NOT_THESE = ['limo', 'bus', 'ufo', 'flete']
const ORDER: Venganza[] = ['rayado', 'vidrio', 'gomas', 'auto']
const ACTOS: Record<Venganza, Acto> = {
  rayado: { label: 'Rayarle el auto', done: 'De punta a punta', heat: 0.3 },
  vidrio: { label: 'Romper el vidrio y manotear', done: '¡Crash!', heat: 1.1 },
  gomas: { label: 'Desinflarle las gomas', done: 'Quedó en llanta', heat: 0.2 },
  auto: { label: 'Llevarte el auto', done: '', heat: 2 },
}
const PROMPT: Record<Venganza, string> = { rayado: 'Rayar', vidrio: 'Pegarle al vidrio', gomas: 'Desinflar', auto: 'Subir' }
const JUEGOS = { rayado: Rayar, vidrio: Romper, gomas: Desinflar }
const ENOUGH: Record<Dano, number> = { rayado: 0.5, vidrio: 1, gomas: 0.5 }
const LET_GO = 'Dejarlo ir'

export class Desquite implements Trouble {
  over = false
  private plan: Venganza | null = null
  private left = SECONDS
  private age = 0
  private asking = false
  private faena: Faena | null = null
  private side: 0 | 1 | -1 = 0
  private t = 0
  private got: { item: Botin | null; at: number } | null = null
  private owner: Npc | null = null

  constructor(private w: World, private rng: Rng, readonly car: Car, private price: (b: Botin) => number, private done: (what: Venganza, heat: number) => void) {}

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
    if (this.faena) return this.faena.update(dt)
    if (!this.side) this.left -= dt
    const late = this.left < 0 || car.state !== 'estacionado'
    if (!plan) return late ? this.close() : undefined
    if (late) { w.hud.shout('Se te pasó la bronca', 'neutro'); return this.close() }
    if (!this.side) {
      if (!this.reach() || !w.input.pressed('usar')) return
      if (plan === 'auto') return this.finish(plan, ACTOS[plan])
      return this.begin(plan)
    }
    this.loot(dt)
  }

  private beside(side: number, along: number, out = STAND) {
    const { x, z, heading, plan } = this.car
    const [s, c, w] = [Math.sin(heading), Math.cos(heading), side * (plan.spec.width / 2 + out)]
    return { x: x + s * along + c * w, z: z + c * along - s * w }
  }
  private inTheWay(plan: Dano, side: 1 | -1) {
    const { car } = this
    const spots = plan === 'rayado' ? [1.4, 0.7, 0, -0.7, -1.4] : plan === 'vidrio' ? [(car as Auto).paneZ] : [0.3, -0.3].map((k) => k * car.plan.spec.len)
    return spots.map((along) => this.beside(side, along)).filter((p) => solids.near(p.x, p.z, 2).some((b) => near(b, car) > 0.8 && overlaps(b, p.x, p.z, 0.25))).length
  }
  private begin(plan: Dano) {
    const { w, car } = this
    const { pos } = w.player
    const mine = (pos.x - car.x) * Math.cos(car.heading) - (pos.z - car.z) * Math.sin(car.heading) < 0 ? -1 : 1
    const other = mine === 1 ? -1 : 1
    const side = this.side = this.inTheWay(plan, mine) > this.inTheWay(plan, other) ? other : mine
    const spot = this.beside(side, plan === 'vidrio' ? (car as Auto).paneZ : 0)
    this.faena = new Faena(w, new JUEGOS[plan](new Lado(w, car, side)), car, (_, part) => this.stop(plan, part), { ...spot, heading: car.heading - (side * Math.PI) / 2 })
  }
  private stop(plan: Dano, part: number) {
    const { w, car } = this
    this.faena = null
    if (part < ENOUGH[plan]) { w.hud.shout('Se te pasó la bronca', 'neutro'); return this.close() }
    if (plan !== 'vidrio') return this.finish(plan, ACTOS[plan])
    w.player.mode = 'quieto'
    w.rig.stage = { yaw: car.heading - (this.side * Math.PI) / 2 + 0.9, pitch: 0.1, zoom: 0.66, low: 0.12 }
    void this.rummage()
  }
  private loot(dt: number) {
    const { w } = this
    this.t += dt
    const along = (this.car as Auto).paneZ
    const at = this.beside(this.side, along)
    const show = this.got?.item && w.rig.stage ? w.rig.stage.yaw - TO_CAMERA : null
    w.player.stand(at, show === null ? this.beside(this.side, along, -1) : { x: at.x + Math.sin(show) * 3, z: at.z + Math.cos(show) * 3 }, 3.4)
    if (this.got && this.t > this.got.at) this.finish('vidrio', ACTOS.vidrio)
  }
  private async rummage() {
    const { w } = this
    const digging = this.t + DIG
    const inside = adentro(this.rng)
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
    this.faena?.close()
    if (this.owner) this.w.crowd.remove(this.owner)
    if (this.side) { this.w.player.stand(null); this.w.rig.stage = null; this.w.player.mode = 'libre' }
    if (this.asking) this.release()
  }
  get blips(): Blip[] { return this.plan ? [{ x: this.car.x, z: this.car.z, kind: 'mision' }] : [] }
  get objective() { return this.side ? ACTOS[this.plan!].label : this.plan ? `Acercate al auto: ${Math.max(0, Math.ceil(this.left))} s` : null }
  get prompts(): HudState['prompts'] {
    if (!this.plan || (!this.side && !this.reach())) return []
    if (this.side) return this.faena?.prompts ?? []
    return [{ action: 'usar', label: PROMPT[this.plan] }]
  }
}
