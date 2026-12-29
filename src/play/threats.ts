import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Npc } from '../people/types'
import { type Rng, pick, plata } from '../rules'
import { type Parked, type Trouble, type World, near } from './world'
import { sweetTalk } from './detalles'
import { Faena } from './manos/faena'
import { Soplar } from './manos/soplar'
import { type Ritmo, between } from './ritmo'

const WHIP = 2.8
const WORK_SECONDS = 9
const WHISTLE_REACH = 24
const WHISTLE_LEAST = 4
const DOG_SLOWS = 2
const THIEVES_A_DAY = 2

class Thief implements Trouble {
  over = false
  private left = WORK_SECONDS
  private hits = 0
  private stun = 0
  private flee = 12
  private faena: Faena | null = null
  constructor(private w: World, readonly npc: Npc, readonly target: Parked, dog: boolean, private need: number, private settle: (money: number, saved: boolean) => void) { target.victim = true; if (dog) this.left *= DOG_SLOWS }

  update(dt: number, whipped: boolean) {
    const { npc, target, w } = this
    this.faena?.update(dt)
    if (!this.faena && this.hears && w.player.mode === 'libre' && w.input.pressed('usar')) this.blow()
    if (npc.mood === 'corre' && this.hits >= this.need) {
      if ((this.flee -= dt) < 0 || near(npc, w.player.pos) > 45) this.close()
      else w.crowd.goTo(npc, this.away(), 6)
      return
    }
    if (whipped && near(npc, w.player.pos) < WHIP) this.hit()
    if ((this.stun -= dt) > 0) return
    if (!w.crowd.goTo(npc, this.wheel(target.car), 2.4)) return
    npc.mood = 'trabaja'
    if ((this.left -= dt) > 0) return
    w.traffic.honk(target.car)
    this.settle(-1, false)
    this.hits = this.need
    npc.mood = 'corre'
  }
  private hit() {
    this.hits++
    this.stun = 0.9
    this.npc.mood = 'golpe'
    this.w.sound.play('golpe', this.npc)
    this.w.slow(0.1, 0.07)
    this.w.crowd.burst({ x: this.npc.x, y: this.w.player.pos.y + 1.2, z: this.npc.z }, { x: 0, z: 0 })
    this.w.rig.punch({ x: this.npc.x - this.w.player.pos.x, z: this.npc.z - this.w.player.pos.z }, 0.6)
    if (this.hits >= this.need) this.scare()
  }
  private scare() {
    this.hits = this.need
    this.npc.mood = 'corre'
    this.settle(1, true)
  }
  private get hears() {
    const far = near(this.npc, this.w.player.pos)
    return this.w.save.self.silbato > 0 && this.hits < this.need && far > WHISTLE_LEAST && far < WHISTLE_REACH
  }
  get playing() { return !!this.faena }
  private blow() {
    const { w, npc } = this
    w.player.face(npc)
    this.faena = new Faena(w, new Soplar(w, npc, w.save.self.silbato), null, (how) => {
      this.faena = null
      w.player.face(null)
      if (how === 'hecho' && this.hits < this.need) this.scare()
    })
  }
  private wheel(c: Car) { const h = c.heading; return { x: c.x + Math.sin(h) * 1.4 + Math.cos(h) * 1.35, z: c.z + Math.cos(h) * 1.4 - Math.sin(h) * 1.35 } }
  private away() { const p = this.w.player.pos; const d = near(this.npc, p) || 1; return { x: this.npc.x + ((this.npc.x - p.x) / d) * 20, z: this.npc.z + ((this.npc.z - p.z) / d) * 20 } }
  close() { this.faena?.close(); this.over = true; this.target.victim = false; this.w.crowd.remove(this.npc) }
  get blips(): Blip[] { return [{ x: this.npc.x, z: this.npc.z, kind: 'chorro' }] }
  get objective() { return this.npc.mood === 'corre' && this.hits >= this.need ? null : 'Corré al chorro y dale con el trapo' }
  get prompts(): HudState['prompts'] {
    if (this.faena) return this.faena.prompts
    return [...(near(this.npc, this.w.player.pos) < 7 ? [{ action: 'latigazo' as const, label: 'Trapazo' }] : []), ...(this.hears ? [{ action: 'usar' as const, label: 'Tocar el silbato' }] : [])]
  }
}

const ARGUE = 4
const TOW_SECONDS = 14

class Tow implements Trouble {
  over = false
  private truck: Car
  private left = TOW_SECONDS
  private args = 0
  constructor(private w: World, readonly target: Parked, private settle: (money: number, saved: boolean) => void) {
    target.victim = true
    this.truck = w.traffic.hail('grua', target.slot)
  }
  update(dt: number) {
    if (this.truck.state !== 'listo') return
    const { w } = this
    if (this.reach() && w.input.pressed('usar')) {
      this.args++
      w.player.gesture(this.args % 2 ? 'charla' : 'bronca')
      if (this.args % 2 && w.save.self.labia) sweetTalk(w)
      else w.sound.play('quebra', w.player.pos)
      if (this.args >= Math.max(3, ARGUE - w.save.self.labia)) { w.hud.say('El de la grúa', 'Está bien, está bien. Pero que sea la última.', 3); this.settle(1, true); return this.close() }
    }
    if ((this.left -= dt) > 0) return
    this.settle(-1, false)
    w.traffic.leave(this.target.car)
    this.target.backIn = 0
    this.close()
  }
  private reach() { return near(this.w.player.pos, this.truck) < 8 || near(this.w.player.pos, this.target.car) < 6 }
  close() { this.over = true; this.target.victim = false; this.w.traffic.dismiss(this.truck) }
  get blips(): Blip[] { return [{ x: this.truck.x, z: this.truck.z, kind: 'grua' }] }
  get objective() { return this.truck.state === 'listo' ? `Discutile a la grúa: ${Math.ceil(this.left)} s` : 'Viene la grúa por el que quedó lejos del cordón' }
  get prompts() { return this.truck.state === 'listo' && this.reach() ? [{ action: 'usar' as const, label: '¡Ya sale, jefe!' }] : [] }
}

const FIRST_WAIT = [25, 80] as const
const WARN = [
  '¡Ese le está mirando las ruedas!', '¡Ojo con ese, que no viene a pasear!', '¡Che, el del auto! ¡Te lo están desarmando!',
  '¡Trapito! ¡Ese trajo un gato y no hace miau!', '¡Eh, que ese no es el gomero!', '¡Miralo al vivo, ya está agachado!', '¡Te dejan el auto arriba de un cajón!',
]
const TOWS = [
  '¡Ahí viene la grúa, pibe! ¡Por el que dejaste torcido!', '¡Guarda, la grúa! ¡Ese auto está en el medio de la calle!',
  '¡Grúa, grúa! ¡Y viene con hambre!', '¡Pibe, la grúa! ¡El que quedó lejos del cordón!', '¡Escondé el torcido, que llega la grúa!',
]

export class Threats {
  private now: Trouble | null = null
  private next: number
  private guards = 1
  constructor(private w: World, private rng: Rng, private money: (delta: number) => void, private dog: () => boolean, private ritmo: Ritmo, public thieves: number) { this.next = between(rng, FIRST_WAIT) }

  update(dt: number, parked: Parked[], fee: number, busy: boolean, whipped: boolean): void {
    if (this.now) {
      this.now.update(dt, whipped)
      if (this.now.over) this.now = null
      return
    }
    if (busy || !parked.length || (this.next -= dt) > 0 || !this.ritmo.open) return
    this.next = 50 + this.rng() * 45
    const crooked = parked.filter((p) => p.kerb > 0.6)
    if (crooked.length && this.w.traffic.has('grua') && this.rng() < 0.7) { this.ritmo.start(); this.now = this.tow(pick(this.rng, crooked), fee); return }
    if (this.thieves >= THIEVES_A_DAY) return
    this.thieves++
    this.ritmo.start()
    if (this.dog() && this.guards > 0) { this.guards--; this.w.bark(); return }
    this.now = this.thief(pick(this.rng, parked), fee, this.dog())
  }
  private tow(target: Parked, fee: number) {
    this.w.hud.say('Un remisero', pick(this.rng, TOWS), 4, 'ya')
    this.w.sound.play('bocinaBondi')
    return new Tow(this.w, target, this.settle(fee, '¡La grúa se fue sola!', '¡Se lo llevó la grúa!', 0.8, 2.2))
  }
  private thief(target: Parked, fee: number, dog: boolean) {
    const { car } = target
    const warn = pick(this.rng, WARN)
    if (dog) { this.w.bark(); this.w.hud.say('Tu perro', '¡Grrr! Lo tengo del pantalón.', 4, 'ya') } else this.w.hud.say('Una vecina', warn, 4, 'ya')
    this.w.sound.play('alarma', car)
    const npc = this.w.crowd.spawn('chorro', car.x + Math.sin(car.heading) * 38, car.z + Math.cos(car.heading) * 38)
    return new Thief(this.w, npc, target, dog, dog ? 1 : Math.max(1, 3 - this.w.save.self.silbato), this.settle(fee, '¡Tomatelás!', '¡Se llevó la rueda!', 1.2, 1.8))
  }
  private settle(fee: number, good: string, bad: string, win: number, lose: number) {
    return (sign: number, saved: boolean) => {
      const amount = Math.round((fee * (saved ? win : lose)) / 100) * 100 * sign
      this.w.hud.shout(saved ? good : bad, saved ? 'bien' : 'mal', `${sign > 0 ? '+' : '-'}${plata(Math.abs(amount))}`)
      this.w.sound.play(saved ? 'bien' : 'mal')
      this.money(amount)
    }
  }
  get current(): Trouble | null { return this.now }
  get playing(): boolean { return this.now instanceof Thief && this.now.playing }
  petted(): void { this.guards++ }
  clear(): void { this.now?.close(); this.now = null }
}
