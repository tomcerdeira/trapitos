import type { Car } from '../cars/types'
import type { Slot } from '../city/slots'
import { Match } from '../futbol/match'
import type { Venue } from '../futbol/venues'
import { CALM } from '../people/crowd'
import { planAt } from '../cars/flota'
import { type Rng, conHincha } from '../rules'
import type { World } from './world'

type Phase = 'espera' | 'previa' | 'juega' | 'salida' | 'fin'

const FIRST = 55
const SPREAD = 55
const BEFORE = 45
const PLAY = 125
const AFTER = 36
const PACKED = 76
const RUSH = 1.65
const DEAR = 1.25

const ALONE = 2
const GIVE_UP = 45
interface Alone { car: Car; slot: Slot; t: number; drift: number }

export class Matchday {
  phase: Phase = 'espera'
  match: Match | null = null
  private left: number
  private alone: Alone[] = []

  constructor(private w: World, private rng: Rng, readonly venue: Venue, private home: { x: number; z: number }, private onGoal: () => void) { this.left = FIRST + rng() * SPREAD }

  get rush(): boolean { return this.phase === 'previa' || this.phase === 'juega' }
  get boost(): number { return this.rush ? DEAR : 1 }
  get noise(): number { return { espera: 0, previa: 0.55, juega: 0.75 + 0.25 * (this.match?.heat ?? 0), salida: 0.4, fin: 0 }[this.phase] }
  get score(): string | null {
    const { match: m, venue: { teams } } = this
    return m && `${teams[0]} ${m.score[0]} - ${m.score[1]} ${teams[1]} · ${Math.min(90, Math.floor((m.age / PLAY) * 90) + 1)}'`
  }
  get rivalGoal(): string { return `Gol de ${this.venue.teams[1]}` }
  get objective(): string | null {
    if (this.phase === 'previa') return 'Hay partido: podés cobrar más. Fijate quién maneja'
    return this.phase === 'juega' ? this.score : null
  }

  update(dt: number): void {
    if (this.phase === 'fin') return
    this.match?.update(dt)
    this.steer(dt)
    if ((this.left -= dt) > 0) return
    if (this.phase === 'espera') this.start()
    else if (this.phase === 'previa') this.kickoff()
    else if (this.phase === 'juega') this.whistle()
    else this.close()
  }

  parkAlone(slots: readonly Slot[]): void {
    if (!slots.length || this.alone.length >= ALONE) return
    const slot = slots[Math.floor(this.rng() * slots.length)]
    const car = this.w.traffic.spawnSeeker(conHincha(this.rng, planAt(this.rng, slot, 0)), slot)
    this.w.traffic.call(car, slot)
    this.alone.push({ car, slot, t: 0, drift: 0 })
  }
  private steer(dt: number) {
    const { traffic } = this.w
    this.alone = this.alone.filter((a) => {
      a.t += dt
      if (a.car.state === 'listo') traffic.startGuide(a.car)
      if (a.car.state === 'guiado') {
        const g = traffic.guide(a.car, { back: 1, turn: Math.max(-1, Math.min(1, -a.drift * 2)) }, dt)
        a.drift = g.drift
        if (g.progress > 0.97) { traffic.park(a.car); return false }
      }
      if (a.t < GIVE_UP) return true
      traffic.dismiss(a.car)
      return false
    })
  }

  start(): void {
    const { hud, sound, stadium, look } = this.w
    this.phase = 'previa'
    this.left = BEFORE
    stadium.gates(this.venue, look.quality)
    this.crowd(RUSH, false)
    sound.play('bocina', this.home)
    hud.shout(this.venue.hail, 'bien', 'Llegan autos de todos lados. Hay menos lugares y se paga más')
  }
  private kickoff() {
    const { w: { hud, sound, stadium }, venue: { teams } } = this
    this.phase = 'juega'
    this.left = PLAY
    this.match = new Match(this.rng)
    this.match.onGoal = (team) => {
      if (!team) return this.onGoal()
      sound.play('mal')
      hud.shout(this.rivalGoal, 'mal', 'Silencio en el barrio')
    }
    stadium.kickoff(this.match)
    sound.play('silba', undefined, 2)
    hud.shout('Empezó el partido', 'neutro', `${teams[0]} contra ${teams[1]}`)
  }
  private whistle() {
    const { w: { hud, sound }, venue: { teams } } = this
    this.match!.over = true
    sound.play('silba', undefined, 3)
    const [a, b] = this.match!.score
    this.phase = 'salida'
    this.left = AFTER
    this.crowd(1.3, true)
    hud.shout('Terminó el partido', a > b ? 'bien' : a < b ? 'mal' : 'neutro', `${teams[0]} ${a} - ${b} ${teams[1]}`)
  }
  private crowd(cars: number, away: boolean) {
    const { traffic, crowd, stadium } = this.w
    traffic.setRush(cars)
    crowd.setDensity(PACKED)
    crowd.setFans({ x: stadium.at.x, z: stadium.at.z, away, shirts: this.venue.fans })
  }
  close(): void {
    this.phase = 'fin'
    this.match = null
    const { traffic, crowd, stadium } = this.w
    for (const a of this.alone) traffic.dismiss(a.car)
    this.alone = []
    traffic.setRush(1)
    crowd.setDensity(CALM)
    crowd.setFans(null)
    stadium.close()
  }
}
