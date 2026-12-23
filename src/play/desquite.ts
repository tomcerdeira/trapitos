import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Npc } from '../people/types'
import { type Rng, pick, plata } from '../rules'
import { type Dano, type Trouble, type World, near } from './world'

type Venganza = Dano | 'auto'
interface Acto { label: string; done: string; taps: number; sound: Parameters<World['sound']['play']>[0]; heat: number }

const REACH = 3
const SECONDS = 22
const WAIT = 1.3
/** These are not driven away: too long, or not from this planet. */
const NOT_THESE = ['limo', 'bus', 'ufo', 'flete']
const ORDER: Venganza[] = ['rayado', 'vidrio', 'gomas', 'auto']
const ACTOS: Record<Venganza, Acto> = {
  rayado: { label: 'Rayarle el auto', done: 'De punta a punta', taps: 5, sound: 'limpiavidrios', heat: 0.3 },
  vidrio: { label: 'Romper el vidrio y manotear', done: '¡Crash!', taps: 3, sound: 'golpe', heat: 1.1 },
  gomas: { label: 'Desinflarle las gomas', done: 'Quedó en llanta', taps: 4, sound: 'rociador', heat: 0.2 },
  auto: { label: 'Llevarte el auto', done: '', taps: 1, sound: 'puerta', heat: 2 },
}
const PROMPT: Record<Venganza, string> = { rayado: 'Rayar', vidrio: 'Pegarle al vidrio', gomas: 'Desinflar', auto: 'Subir' }
const LET_GO = 'Dejarlo ir'

/** What was inside. `value` in multiples of the rate. */
const LOOT: readonly { text: string; value: number }[] = [
  { text: 'Un estéreo con cable y todo', value: 2.6 },
  { text: 'Un termo de los caros', value: 2 },
  { text: 'Las monedas del cenicero', value: 0.6 },
  { text: 'Una campera de cuero', value: 2.3 },
  { text: 'Un celu cargando', value: 3 },
  { text: 'Una empanada de ayer', value: 0 },
  { text: 'Un matafuego vencido', value: 0.5 },
]

/** The driver left without paying and the car stayed alone with you. */
export class Desquite implements Trouble {
  over = false
  private plan: Venganza | null = null
  private left = SECONDS
  private wait = WAIT
  private taps = 0
  private owner: Npc

  constructor(private w: World, private rng: Rng, readonly car: Car, private rate: number, private done: (what: Venganza, money: number, heat: number) => void) {
    const h = car.heading
    this.owner = w.crowd.spawn('conductor', car.x + Math.cos(h) * 1.6, car.z - Math.sin(h) * 1.6)
    w.player.mode = 'quieto'
    w.player.face(car)
  }

  private async ask() {
    const { w, car } = this
    const list = ORDER.filter((v) => v !== 'auto' || !NOT_THESE.includes(car.plan.spec.kind))
    const i = await w.hud.choice('No te pagó', `${car.plan.driver.name} se fue sin poner un peso. El auto quedó solo.`, [...list.map((v) => ACTOS[v].label), LET_GO])
    if (this.over) return
    w.player.face(null)
    w.player.mode = 'libre'
    if (!list[i]) return this.close()
    this.plan = list[i]
  }

  update(dt: number): void {
    const { w, car, plan } = this
    this.stroll()
    // Game time, not a timer: the menu must not open over the pause.
    if (this.wait > 0 && (this.wait -= dt) <= 0) void this.ask()
    if (!plan) return
    if ((this.left -= dt) < 0 || car.state !== 'estacionado') { w.hud.shout('Se te pasó la bronca', 'neutro'); return this.close() }
    if (!this.reach() || !w.input.pressed('usar')) return
    const acto = ACTOS[plan]
    this.taps++
    w.player.gesture(plan === 'vidrio' ? 'latigazo' : this.taps % 2 ? 'izquierda' : 'derecha')
    w.sound.play(acto.sound, car)
    if (plan === 'rayado') w.traffic.damage(car, 'rayado', w.player.pos, this.taps / acto.taps)
    if (this.taps >= acto.taps) this.finish(plan, acto)
  }
  private stroll() {
    const { owner, car, w } = this
    const d = near(owner, car) || 1
    if (d < 30) w.crowd.goTo(owner, { x: owner.x + ((owner.x - car.x) / d) * 12 + Math.sin(car.heading) * 8, z: owner.z + ((owner.z - car.z) / d) * 12 + Math.cos(car.heading) * 8 }, 1.7)
  }
  private reach() { const { car } = this; const p = this.w.player.pos; const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)]; const [x, z] = [p.x - car.x, p.z - car.z]; return Math.abs(x * s + z * c) < car.plan.spec.len / 2 + 1 && Math.abs(x * c - z * s) < REACH }

  private finish(plan: Venganza, acto: Acto) {
    const { w, car } = this
    let money = 0
    if (plan !== 'auto') w.traffic.damage(car, plan, w.player.pos)
    if (plan === 'vidrio') {
      const got = pick(this.rng, LOOT)
      money = Math.round((got.value * this.rate) / 100) * 100
      w.sound.play('choque', car)
      w.sound.play('alarma', car)
      w.hud.shout(money ? `+${plata(money)}` : acto.done, money ? 'plata' : 'neutro', got.text)
    } else if (acto.done) w.hud.shout(acto.done, 'bien', plan === 'rayado' ? 'El próximo te va a pagar más fácil' : 'Cuando vuelva, le cobrás el inflado')
    this.close()
    this.done(plan, money, acto.heat)
  }

  close(): void {
    if (this.over) return
    this.over = true
    this.w.crowd.remove(this.owner)
    if (this.plan) return
    this.w.player.face(null)
    if (this.w.player.mode === 'quieto') this.w.player.mode = 'libre'
  }
  get blips(): Blip[] { return this.plan ? [{ x: this.car.x, z: this.car.z, kind: 'mision' }] : [] }
  get objective() { return this.plan ? `Acercate al auto: ${Math.max(0, Math.ceil(this.left))} s` : null }
  get prompts(): HudState['prompts'] {
    if (!this.plan || !this.reach()) return []
    const n = ACTOS[this.plan].taps - this.taps
    return [{ action: 'usar', label: n > 1 ? `${PROMPT[this.plan]}: ${n}` : PROMPT[this.plan] }]
  }
}
