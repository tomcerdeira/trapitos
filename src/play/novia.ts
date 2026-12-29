import type { Blip, HudState } from '../hud/types'
import type { Vec2 } from '../core/types'
import { CALLADO, CALLADO_ENOJO, ENOJO, type Hechos, type Pregunta, RECLAMOS, type Respuesta, SALUDO, SIN_UN_PESO, type Visita, mezcladas, preguntas, reclamo } from '../novia'
import type { NoviaClip } from '../people/bake'
import { angleTo, insideBuilding, overlaps, solids } from '../people/solid'
import type { Npc } from '../people/types'
import { frescos, marcar, shuffled, type Rng, pick, plata } from '../rules'
import { lleva, sinUno } from '../ventas'
import { type Trouble, type World, near } from './world'

const YAMILA = 'Yamila'
const VOS = 'Vos'
const FROM = 26
const TALK = 1.2
const TEXT_SECONDS = 6
const HUG = 0.46
const WAIT_AT = 2.4
const WALK = 2.5
const RUN = 4.6
const PATIENCE = 40
const ANSWER_SECONDS = 9
const SWEET = 0.34
const SOUR = 0.72
const GONE = 30
const LEAVE_SECONDS = 16
const CLAIMS = 0.5
const SCENES = ['¡Vecinos! ¡Salgan a mirar! ¡Este es el señor que no contesta!', '¡Miren bien, chicas! ¡Este está soltero desde ahora!', '¡Me voy a lo de mi vieja! ¡Y me llevo el ventilador!'] as const
const COLD = ['En casa seguimos hablando. Y llevá pan.', 'Te salvó que tengo turno en la peluquería.', 'No te perdoné. Te di una prórroga.'] as const
const HUGS = ['Vení, tonto. Te hice un sánguche de milanesa.', 'Dale, vení. Te guardé tarta de la buena.', 'Sos un desastre, pero sos mi desastre. Tomá, una empanada.'] as const

const SHOTS = { ella: { turn: 0.66, zoom: 0.62 }, juntos: { turn: 1.25, zoom: 0.72 }, him: { turn: 2.3, zoom: 0.72 } } as const
type Shot = keyof typeof SHOTS

type Final = 'bien' | 'frio' | 'mal' | 'plantada'

export class Novia implements Trouble {
  over = false
  enojo: number
  private phase: 'llega' | 'charla' | 'va' = 'llega'
  private npc: Npc
  private patience = PATIENCE
  private readonly text: string
  private shown = TEXT_SECONDS
  private asked = 0
  private readonly topics: readonly (typeof preguntas)[number][]
  private readonly claims: boolean
  private wait = 0
  private next: (() => void) | null = null
  private side: 1 | -1 = 1
  private hugging = false
  private promised = false
  private waited = false
  private told = false
  private t = 0
  private exit: Vec2

  constructor(private w: World, private rng: Rng, private mult: number, private facts: () => Hechos, private earn: (delta: number) => void, private done: (how: Final) => void, private selfie = false) {
    const { city, player: { pos } } = w
    const edge = city.nearestEdge(pos.x, pos.z)!
    const { t, side } = city.onEdge(edge, pos.x, pos.z)
    const back = edge.dx * Math.sin(w.rig.yaw) + edge.dz * Math.cos(w.rig.yaw) > 0 ? -1 : 1
    const fits = t + back * FROM > 2 && t + back * FROM < edge.length - 2
    const walk = (Math.sign(side) || 1) * Math.max(Math.abs(side), edge.width / 2 + 1.5)
    this.exit = city.pointOn(edge, t + (fits ? back : -back) * FROM, walk)
    this.npc = w.crowd.spawn('novia', this.exit.x, this.exit.z)
    const last = w.save.novia
    this.enojo = ENOJO[last ?? 'nueva']
    this.topics = shuffled(rng, preguntas).slice(0, rng() < 0.5 ? 1 : 2)
    this.claims = last === 'promesa' || rng() < CLAIMS
    w.sound.play('telefono')
    navigator.vibrate?.(180)
    this.text = selfie ? '¿Y ese de la foto? Ya voy para allá.' : last === 'plantada' ? 'Ya sé en qué cuadra estás. No te muevas.' : '¿Dónde estás? Dejá, ya te vi.'
  }

  get talking() { return this.phase === 'charla' }
  get message() { return this.phase === 'llega' && this.shown > 0 ? { who: YAMILA, says: this.text } : null }
  get active() { return !this.over && this.phase !== 'va' }

  update(dt: number, _whipped = false, held = false): void {
    if (this.over) return
    this.shown -= dt
    if (this.phase === 'llega') this.come(dt, held)
    else if (this.phase === 'charla') this.talk(dt)
    else this.walkOff(dt)
  }

  private come(dt: number, held: boolean) {
    const { w, npc } = this
    const { pos } = w.player
    const d = near(npc, pos)
    const street = w.city.groundAt(pos.x, pos.z) < 0.1
    if (!held && !street && d < TALK + 0.5 && w.player.mode === 'libre') return this.begin()
    if (!held && (this.patience -= dt) < 0) return this.stoodUp()
    const wait = held || street
    if (d > (wait ? WAIT_AT : TALK)) { npc.mood = 'camina'; w.crowd.goTo(npc, pos, w.player.speed > 3 || d > FROM * 1.4 ? RUN : WALK); return }
    this.look(dt)
    npc.mood = held ? 'brazos' : 'jarra'
    if (held && !this.waited) { this.waited = true; w.hud.say(YAMILA, 'Dale, terminá con eso. Yo te espero.', 3) }
    if (!held && !this.told) { this.told = true; w.hud.say(YAMILA, '¡Salí de la calle, que te van a pisar!', 3); w.sound.play('reclamo', npc) }
  }
  private stoodUp() {
    const { w } = this
    w.hud.say(YAMILA, '¡Corré, corré! ¡A casa vas a tener que volver!', 4)
    w.sound.play('reclamo', this.npc)
    w.hud.shout('La dejaste plantada', 'mal', 'Se va a acordar')
    this.finish('plantada')
  }

  private look(dt: number) {
    const { pos } = this.w.player
    this.npc.heading += angleTo(this.npc.heading, Math.atan2(pos.x - this.npc.x, pos.z - this.npc.z)) * (1 - Math.exp(-9 * dt))
  }
  private later(seconds: number, next: () => void) { this.wait = seconds; this.next = next }

  private begin() {
    const { w } = this
    this.phase = 'charla'
    w.player.mode = 'quieto'
    w.player.face(this.npc)
    this.side = this.blocked(1) <= this.blocked(-1) ? 1 : -1
    w.crowd.scene = this.middle
    this.shot('juntos')
    if (this.selfie) {
      this.npc.mood = 'pide'
      w.hud.say(YAMILA, 'A ver, prestame el celu.', 2.5, 'ya')
      this.later(1.4, () => {
        w.player.gesture('entregarCelu')
        this.later(1.1, () => {
          this.npc.mood = 'revisaCelu'
          w.hud.say(YAMILA, 'Ah, para las fotos sí tenés tiempo.', 2.8, 'ya')
          this.later(2.8, () => this.ask())
        })
      })
      return
    }
    this.says(this.fresh(SALUDO[w.save.novia ?? 'nueva'], (x) => x), 'jarra', 3)
    this.later(3, () => this.ask())
  }

  private talk(dt: number) {
    const { w, npc } = this
    const { pos } = w.player
    const d = near(npc, pos) || 1
    const goal = this.hugging ? HUG : this.selfie && !this.asked ? 0.83 : TALK
    const step = Math.max(-1.4 * dt, Math.min(1.4 * dt, goal - d))
    npc.x += ((npc.x - pos.x) / d) * step
    npc.z += ((npc.z - pos.z) / d) * step
    this.look(dt)
    if (this.hugging) w.player.gesture('abrazo')
    if (!this.next || (this.wait -= dt) > 0) return
    const { next } = this
    this.next = null
    next()
  }

  private get middle(): Vec2 { const { pos } = this.w.player; return { x: (pos.x + this.npc.x) / 2, z: (pos.z + this.npc.z) / 2 } }
  private blocked(side: 1 | -1): number {
    const { city, player: { pos } } = this.w
    const line = Math.atan2(this.npc.x - pos.x, this.npc.z - pos.z)
    let n = 0
    for (const { turn, zoom } of Object.values(SHOTS)) for (let d = 0.8; d <= 4.2 * zoom; d += 0.3) for (const off of [-0.35, 0, 0.35]) {
      const yaw = line + side * turn
      const { x, z } = this.middle
      const p = { x: x - Math.sin(yaw) * d + Math.cos(yaw) * off, z: z - Math.cos(yaw) * d - Math.sin(yaw) * off }
      if (insideBuilding(city, p.x, p.z, 0.2)) n += 2
      else if (solids.near(p.x, p.z, 2).some((b) => overlaps(b, p.x, p.z, 0.1))) n++
    }
    return n
  }
  private shot(s: Shot) {
    const tall = this.w.camera.aspect < 1
    const { pos } = this.w.player
    const { turn, zoom } = SHOTS[s]
    this.w.rig.stage = { yaw: Math.atan2(this.npc.x - pos.x, this.npc.z - pos.z) + this.side * turn, pitch: 0.03, zoom: tall ? zoom * 1.25 : zoom, low: tall ? 0.5 : 0.28, at: this.middle }
  }

  private says(line: string, pose: NoviaClip, seconds: number) {
    this.npc.mood = pose
    this.w.hud.say(YAMILA, line, seconds, 'ya')
    this.w.sound.play(pose === 'dolida' || pose === 'abraza' || pose === 'huele' ? 'ternura' : 'reclamo', this.npc)
  }
  private move(by: number) { this.enojo = Math.min(1, Math.max(0, this.enojo + by)) }

  /** She does not repeat what she said the last time. */
  private fresh<T>(list: readonly T[], text: (x: T) => string): T {
    const { w } = this
    const id = (x: T) => `yamila/${text(x)}`
    const [first] = frescos(w.save, shuffled(this.rng, list), id)
    w.update(marcar(w.save, id(first)))
    return first
  }
  private ask() {
    const make = this.topics[this.asked++]
    if (!make) return this.claims || lleva(this.w.save).includes('flores') ? this.claim() : this.ending()
    const p = mezcladas(this.rng, this.fresh(make(this.facts(), this.enojo), (q) => q.dice))
    this.shot('ella')
    this.says(p.dice, p.pose, ANSWER_SECONDS + 1)
    this.later(1.3, () => void this.listen(p))
  }
  private async listen(p: Pregunta) {
    const i = await this.w.hud.offer({ title: '¿Qué le decís?', options: p.opciones.map((o) => ({ name: o.dice })), seconds: ANSWER_SECONDS, valid: () => !this.over })
    if (this.over) return
    if (i === null) return this.silence(() => this.ask())
    this.reply(p.opciones[i], () => this.ask())
  }
  private silence(next: () => void) {
    this.move(CALLADO_ENOJO)
    this.says(pick(this.rng, CALLADO), 'senala', 2.6)
    this.later(2.6, next)
  }
  private reply(a: Respuesta, next: () => void) {
    const { w } = this
    this.shot('him')
    w.hud.say(VOS, a.dice, 2.5, 'ya')
    if (a.da) { w.player.hold(a.da); w.sound.play(`cosa/${a.da}`, w.player.pos); w.update({ botin: sinUno(w.save.botin, a.da) }) }
    w.player.gesture(a.gesto)
    this.later(2.5, () => {
      this.move(a.enojo)
      if (a.enojo > 0.15) w.rig.shake(0.12)
      this.shot(a.enojo > 0 ? 'ella' : 'juntos')
      this.says(a.contesta, a.pose, 3)
      this.later(3, next)
    })
  }

  private claim() {
    const { w } = this
    const { money, novia: last } = w.save
    const flowers = lleva(w.save).includes('flores')
    this.shot('ella')
    if (money < SIN_UN_PESO) {
      this.says('Dame lo que tengas. ¿Nada? ¿De verdad no tenés nada?', 'pide', 3.2)
      this.later(3, () => { w.player.gesture('hombros'); this.move(-0.15); this.later(1.6, () => this.ending()) })
      return
    }
    const all = reclamo(money, this.mult, this.enojo)
    const half = Math.round(all / 200) * 100
    const why = this.fresh(RECLAMOS, (x) => x)
    this.says(why, 'pide', ANSWER_SECONDS + 1)
    this.later(1.5, async () => {
      const options = [`Darle ${plata(all)}`, `Darle la mitad: ${plata(half)}`, flowers ? 'Darle flores' : last === 'promesa' ? 'No tengo un mango' : 'El domingo te la doy']
      const i = await w.hud.offer({ title: '¿Qué hacés?', options: options.map((name) => ({ name })), seconds: ANSWER_SECONDS, valid: () => !this.over })
      if (this.over) return
      const end = () => this.ending()
      if (i === null) this.silence(end)
      else if (i < 2) this.pay(i ? half : all, i ? -0.08 : -0.3, end)
      else if (flowers) this.flowers(end)
      else if (last === 'promesa') this.reply({ dice: options[2], gesto: 'hombros', enojo: 0.3, contesta: '¿Y ese fajo que tenés en la media?', pose: 'reclama' }, end)
      else { this.promised = true; this.reply({ dice: options[2], gesto: 'perdon', enojo: -0.02, contesta: 'El domingo. Lo estoy anotando, eh.', pose: 'senala' }, end) }
    })
  }
  private pay(sum: number, calm: number, end: () => void) {
    const { w } = this
    this.shot('juntos')
    w.hud.say(VOS, 'Tomá. Es lo que hay.', 2.5, 'ya')
    w.player.gesture('paga')
    this.later(1.1, () => {
      this.earn(-sum)
      w.sound.play('billete', this.npc)
      this.move(calm)
      this.later(1.4, () => {
        this.says(calm < -0.1 ? 'Así me gusta. Viste que se puede hablar.' : '¿La mitad? Entonces media sonrisa.', 'jarra', 2.8)
        this.later(2.8, end)
      })
    })
  }
  private flowers(end: () => void) {
    const { w } = this
    this.shot('juntos')
    w.hud.say(VOS, 'Son para vos.', 2.5, 'ya')
    w.player.gesture('regala')
    this.later(1.2, () => {
      w.sound.play('cosa/flores', this.npc)
      this.move(-0.35)
      this.later(1.3, () => {
        this.says('Ay, son hermosas. Igual no se come con flores.', 'huele', 3.2)
        this.later(3.2, end)
      })
    })
  }

  private ending() {
    const { w } = this
    if (this.enojo > SOUR) {
      this.shot('juntos')
      this.says(this.fresh(SCENES, (x) => x), 'cielo', 3.6)
      w.rig.shake(0.25)
      this.later(2, () => {
        w.hud.shout('¡Qué escándalo!', 'mal', 'Perdiste la racha')
        w.sound.play('mal')
        this.later(1.4, () => { w.hud.say('Una vecina', '¡Dejalo, nena! ¡Vos valés más!', 3); this.finish('mal') })
      })
    } else if (this.enojo > SWEET) {
      this.says(this.fresh(COLD, (x) => x), 'brazos', 3)
      this.later(2.8, () => { w.hud.shout('Zafaste por ahora', 'neutro'); this.finish('frio') })
    } else {
      this.shot('juntos')
      this.says(this.fresh(HUGS, (x) => x), 'abraza', 3.6)
      w.player.face(this.npc)
      this.hugging = true
      this.later(3.4, () => { w.hud.shout('¡Te perdonó!', 'bien', 'Con la panza llena cobrás 20% más'); w.sound.play('bien'); this.finish('bien') })
    }
  }

  private finish(how: Final) {
    const visita: Visita = how === 'plantada' || how === 'mal' ? how : this.promised ? 'promesa' : 'bien'
    this.w.update({ novia: visita })
    this.release()
    this.phase = 'va'
    this.t = 0
    this.done(how)
  }
  private walkOff(dt: number) {
    const { w, npc } = this
    this.t += dt
    npc.mood = 'camina'
    const arrived = w.crowd.goTo(npc, this.exit, 1.9)
    if (arrived || this.t > LEAVE_SECONDS || near(npc, w.player.pos) > GONE) this.close()
  }

  private release() {
    if (this.phase !== 'charla') return
    const { w } = this
    this.hugging = false
    w.player.face(null)
    w.player.mode = 'libre'
    w.rig.stage = null
    w.crowd.scene = null
  }
  close(): void {
    if (this.over) return
    this.release()
    this.over = true
    this.w.crowd.remove(this.npc)
  }

  get blips(): Blip[] { return this.phase === 'llega' ? [{ x: this.npc.x, z: this.npc.z, kind: 'novia' }] : [] }
  get objective() { return this.phase === 'llega' ? 'Yamila quiere hablar con vos' : null }
  get prompts(): HudState['prompts'] { return [] }
}
