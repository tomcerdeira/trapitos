import type { Car } from '../cars/types'
import type { Blip } from '../hud/types'
import type { Vec2 } from '../core/types'
import { clearLine } from '../people/solid'
import type { Npc } from '../people/types'
import { plata } from '../rules'
import { type Trouble, type World, near } from './world'

const CATCH = 1.7
const SIGHT = 42
const LOSE_SECONDS = 9
const CHASE_SECONDS = 4
const DAZED = 1.8
const JAIL_FROM_DAY = 2
const BRIBE = 0.3
const BEG_FAILS = 0.6
const RUN = [0, 4.4, 5.3, 6.1] // the player jogs at 4.2 and sprints at 6.5

export interface Ley {
  cost(part: number): number
  pay(cost: number): number
  arrest(patrol: Car, cops: Npc[]): void
  blame(): void
  readonly canBlame: boolean
}

export class Heat implements Trouble {
  readonly over = false
  private value = 0
  private hidden = 0
  private patrol: Car | null = null
  private cops: Npc[] = []
  private lastSeen: Vec2 | null = null
  private asking = false
  private chase = 0
  private dazed = 0
  constructor(private w: World, private law: Ley) {}

  get stars(): 0 | 1 | 2 | 3 { return Math.min(3, Math.floor(this.value)) as 0 | 1 | 2 | 3 }

  add(k: number): void {
    if (this.w.save.calma) return
    const before = this.stars
    this.value = Math.min(3.4, this.value + k)
    if (this.stars > before) { this.hidden = 0; this.w.sound.play('sirena', this.patrol ?? undefined); this.w.sound.play('handy', this.patrol ?? undefined, undefined, 0.5); this.w.hud.say('Radio policial', 'Atención, móviles: trapito en actitud de laburo.', 3, 'charla') }
  }

  update(dt: number, fleeing = false): void {
    if (!this.stars) { this.value = Math.max(0, this.value - dt * 0.012); return }
    const p = this.w.player.pos
    if (fleeing) {
      this.hidden = 0
      this.board()
      if ((this.chase -= dt) > 0) return
      this.chase = CHASE_SECONDS
      this.patrol = this.w.traffic.hail('patrulla', p)
      return
    }
    if (!this.patrol) this.patrol = this.w.traffic.hail('patrulla', p)
    if (this.patrol.state === 'listo' && !this.cops.length) this.deploy(this.patrol)
    const seen = [...this.cops, this.patrol].some((o) => near(o, p) < SIGHT && clearLine(this.w.city, o, p, 0))
    if (seen || !this.lastSeen) this.lastSeen = { x: p.x, z: p.z }
    this.dazed -= dt
    for (const c of this.dazed > 0 ? [] : this.cops) {
      c.mood = 'corre'
      this.w.crowd.goTo(c, this.lastSeen, RUN[this.stars])
      if (near(c, p) < CATCH && !this.asking && this.w.player.mode === 'libre') {
        if (this.stars === 3 && this.hasJail) return this.jail()
        void this.caught()
      }
    }
    this.hidden = seen || !this.cops.length ? 0 : this.hidden + dt
    if (this.hidden < LOSE_SECONDS) return
    this.w.hud.shout('Los perdiste', 'bien')
    this.w.sound.play('bien')
    this.close()
  }

  private deploy(car: Car) {
    this.w.sound.play('puerta', car)
    if (this.w.player.mode === 'libre') this.w.player.gesture('nervios')
    const n = this.stars > 1 ? 2 : 1
    for (let i = 0; i < n; i++) this.cops.push(this.w.crowd.spawn('policia', car.x + Math.cos(car.heading) * (1.8 - i * 3.6), car.z - Math.sin(car.heading) * (1.8 - i * 3.6)))
  }

  private async caught() {
    this.asking = true
    const { w } = this
    w.player.mode = 'quieto'
    w.sound.play('silba', w.player.pos, 2)
    const { law, hasJail } = this
    const bribe = hasJail ? law.cost(BRIBE) : Math.min(w.save.money, law.cost(BRIBE))
    // Any sheet that closes picks the last one.
    const options = [
      ...(bribe && w.save.money >= bribe ? [{ que: 'pagar', label: `Pagar ${plata(bribe)}` }] : []),
      ...(law.canBlame ? [{ que: 'culpar', label: 'Culpar a otro trapito' }] : []),
      { que: 'correr', label: 'Salir corriendo' },
      { que: 'llorar', label: 'Llorar la carta' },
    ]
    const i = await w.hud.choice('Documentos, por favor', 'El oficial te mira el trapo. Después, el bolsillo.', options.map((o) => o.label))
    if (w.player.mode === 'quieto') w.player.mode = 'libre'
    if (!this.asking) return
    this.asking = false
    const { que } = options[i]
    if (que === 'correr') return this.bolt()
    if (que === 'culpar') {
      law.blame()
      w.hud.shout('Zafaste', 'bien', 'Se llevaron al de la otra cuadra. Se va a enterar')
      w.sound.play('bien')
      return this.close()
    }
    const lucky = que === 'llorar' && Math.random() < 0.45 + w.save.self.labia * 0.08
    const cost = lucky ? 0 : que === 'pagar' ? bribe : law.cost(BEG_FAILS)
    if (hasJail && cost > w.save.money) return this.jail()
    const paid = law.pay(cost)
    w.hud.shout(lucky ? 'Zafaste' : 'Te vaciaron', lucky ? 'bien' : 'mal', lucky ? 'Tiene un primo trapito' : `-${plata(paid)}`)
    w.sound.play(lucky ? 'bien' : 'mal')
    this.close()
  }
  private get hasJail() { return this.w.save.day >= JAIL_FROM_DAY }
  private bolt() {
    const { w } = this
    this.dazed = DAZED
    for (const c of this.cops) c.mood = 'habla'
    this.add(1)
    w.sound.play('whoosh', w.player.pos)
    w.hud.shout('¡Rajá!', 'mal', 'Corré antes de que reaccionen')
  }
  private jail() {
    const { cops, patrol } = this
    this.cops = []
    this.patrol = null
    this.close()
    this.law.arrest(patrol!, cops)
  }

  private board() {
    this.cops.forEach((c) => this.w.crowd.remove(c))
    this.cops = []
    this.lastSeen = null
  }
  resume(): void {
    this.chase = 0
    if (this.patrol) this.w.traffic.dismiss(this.patrol)
    this.patrol = null
  }

  get blips(): Blip[] { return [...this.cops, ...(this.patrol ? [this.patrol] : [])].map((o) => ({ x: o.x, z: o.z, kind: 'policia' })) }
  get objective() { return this.stars ? 'Perdé a la yuta: corré y doblá en la esquina' : null }
  get prompts() { return [] }
  close(): void {
    if (this.asking) { this.asking = false; this.w.hud.close() }
    this.value = this.hidden = this.chase = this.dazed = 0
    this.board()
    if (this.patrol) this.w.traffic.dismiss(this.patrol)
    this.patrol = null
  }
}
