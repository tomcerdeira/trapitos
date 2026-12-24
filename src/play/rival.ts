import type { Blip } from '../hud/types'
import type { Npc } from '../people/types'
import { type Rng, pick } from '../rules'
import { Duel } from './duel'
import type { Job } from './job'
import { type World, near } from './world'

const CHANCE = 0.3
const FROM = 20
const RUN = 5.2
const CLOSE = 2.6
const GONE = 32
const GOODBYE_SECONDS = 9
const NAME = 'Otro trapito'

const COMES = ['¡Pará, pará! ¡Ese auto es mío!', '¡Eh, pibe! ¡Ese lo vi yo primero!', '¡Correte, que de este me encargo yo!']
const LATE = ['Uh, llegué tarde.', 'La próxima es mía, eh.']
const WINS = ['Gracias por el laburo, pichón.', 'Andá a aprender y volvé.']
const LOSES = ['¡Bueno, bueno! ¡Quedátelo!', '¡Me arruinaste el trapo!']

export const wantsRival = (rng: Rng): boolean => rng() < CHANCE

export class Rival {
  over = false
  private npc: Npc | null = null
  private state: 'espera' | 'viene' | 'habla' | 'pelea' | 'guia' | 'va' = 'espera'
  private readonly at: number
  private bye = GOODBYE_SECONDS

  constructor(private w: World, private rng: Rng, private job: Job, private level: number, private fight: (d: Duel | null) => void) {
    this.at = 0.12 + rng() * 0.2
  }
  get near(): boolean { return this.state === 'viene' || this.state === 'habla' }

  update(dt: number, calm: boolean): void {
    const { w, job, npc } = this
    if (this.state === 'espera') {
      if (job.phase === 'fin' || job.phase === 'cobrar') this.over = true
      else if (job.phase === 'guiar' && (job.state?.progress ?? 0) > this.at && calm) this.enter()
      return
    }
    if (!npc) return
    if (this.state === 'viene') {
      if (job.phase !== 'guiar') {
        if (job.missed) { npc.mood = 'festeja'; this.say(['¡Con vos estacionan de oído!']) }
        else this.say(LATE)
        this.state = 'va'
        return
      }
      npc.mood = 'corre'
      w.crowd.goTo(npc, w.player.pos, RUN)
      if (near(npc, w.player.pos) < CLOSE) void this.ask(npc)
    } else if (this.state === 'guia') {
      w.crowd.goTo(npc, w.city.pointOn(w.city.edges[job.slot.edge], job.slot.t - 5, job.slot.side * (w.city.edges[job.slot.edge].road / 2 + 1)), 3)
      if (job.phase !== 'fin') return
      npc.mood = 'festeja'
      this.say(WINS)
      this.state = 'va'
    } else if (this.state === 'va') {
      const p = w.player.pos
      const d = near(npc, p) || 1
      if ((this.bye -= dt) < 0 || d > GONE) return this.close()
      if (this.bye < GOODBYE_SECONDS - 1.4) { npc.mood = 'camina'; w.crowd.goTo(npc, { x: npc.x + ((npc.x - p.x) / d) * 15, z: npc.z + ((npc.z - p.z) / d) * 15 }, 3.2) }
    }
  }

  private enter() {
    const { w, job } = this
    const e = w.city.edges[job.slot.edge]
    const t = job.slot.t < e.length / 2 ? Math.min(e.length - 2, job.slot.t + FROM) : Math.max(2, job.slot.t - FROM)
    const p = w.city.pointOn(e, t, job.slot.side * (e.road / 2 + 1.4))
    this.npc = w.crowd.spawn('rival', p.x, p.z)
    this.state = 'viene'
    this.say(COMES)
    w.sound.play('silbido', p)
  }
  private say(lines: readonly string[]) { this.w.hud.say(NAME, pick(this.rng, lines), 3) }

  private async ask(npc: Npc) {
    const { w, job } = this
    this.state = 'habla'
    npc.mood = 'habla'
    job.hold()
    w.player.face(npc)
    const i = await w.hud.choice('Te quieren sacar el laburo', 'Otro trapito se metió en el medio y dice que este auto es suyo.', ['Pelear a trapazos', 'Dejárselo'])
    if (this.over) return
    w.player.face(null)
    if (i !== 0) return this.give()
    this.state = 'pelea'
    w.player.mode = 'libre'
    this.fight(new Duel(w, { npc, who: NAME, line: '¡Vení, que te enseño a usar el trapo!', hp: 3 + Math.floor(this.level / 2), goal: 'Echá al otro trapito a trapazos', lost: 'Te ganó', keep: true }, (won) => this.settle(won)))
  }
  private settle(won: boolean) {
    this.fight(null)
    if (!won) return this.give()
    this.w.hud.shout('El auto es tuyo', 'bien', 'Terminá de estacionarlo')
    this.say(LOSES)
    this.state = 'va'
    this.job.resume()
  }
  private give() { if (this.npc) this.npc.mood = 'camina'; this.job.give(); this.state = 'guia' }

  close(): void {
    if (this.over) return
    this.over = true
    if (this.npc) this.w.crowd.remove(this.npc)
  }
  get blips(): Blip[] { return this.npc && this.state === 'viene' ? [{ x: this.npc.x, z: this.npc.z, kind: 'jefe' }] : [] }
}
