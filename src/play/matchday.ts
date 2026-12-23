import type { Car } from '../cars/types'
import type { Slot } from '../city/slots'
import { Match, TEAMS } from '../futbol/match'
import { CALM } from '../people/crowd'
import { type Rng, conHincha, planCar } from '../rules'
import type { World } from './world'

type Phase = 'espera' | 'previa' | 'juega' | 'salida' | 'fin'

/** Seconds of work before the first fans show up. All of it fits in a day of 420. */
const FIRST = 55
const SPREAD = 55
const BEFORE = 45
export const PLAY = 125
const AFTER = 36
const PACKED = 76
const RUSH = 1.65
/** Everything costs more when the block is full. */
const DEAR = 1.25

/** Cars that find a spot without you. */
const ALONE = 2
const GIVE_UP = 45
interface Alone { car: Car; slot: Slot; t: number; drift: number }

/** Match day at the Bombonera: the peak hour of the trapito. */
export class Matchday {
  phase: Phase = 'espera'
  match: Match | null = null
  private left: number
  private alone: Alone[] = []

  constructor(private w: World, private rng: Rng, private home: { x: number; z: number }, private onGoal: () => void) { this.left = FIRST + rng() * SPREAD }

  /** Fans still need a spot. */
  get rush(): boolean { return this.phase === 'previa' || this.phase === 'juega' }
  get boost(): number { return this.rush ? DEAR : 1 }
  /** How loud the stadium is, from 0 to 1. */
  get noise(): number { return { espera: 0, previa: 0.55, juega: 0.75 + 0.25 * (this.match?.heat ?? 0), salida: 0.4, fin: 0 }[this.phase] }
  get score(): string | null {
    const m = this.match
    return m && `${TEAMS[0]} ${m.score[0]} - ${m.score[1]} ${TEAMS[1]} · ${Math.min(90, Math.floor((m.age / PLAY) * 90) + 1)}'`
  }
  get objective(): string | null {
    if (this.phase === 'previa') return 'Hay partido: cobrá precio de partido'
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

  /** Somebody parks in one of these on their own, and there goes your spot. */
  parkAlone(slots: readonly Slot[]): void {
    if (!slots.length || this.alone.length >= ALONE) return
    const slot = slots[Math.floor(this.rng() * slots.length)]
    const car = this.w.traffic.spawnSeeker(conHincha(this.rng, planCar(this.rng, 0)), slot)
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
    this.crowd(RUSH, false)
    stadium.gates(look.quality)
    sound.play('bocina', this.home)
    hud.shout('¡Hay partido en la Bombonera!', 'bien', 'Llegan autos de todos lados. Hay menos lugares y se paga más')
  }
  private kickoff() {
    const { hud, sound, stadium } = this.w
    this.phase = 'juega'
    this.left = PLAY
    this.match = new Match(this.rng)
    this.match.onGoal = (team) => {
      if (!team) return this.onGoal()
      sound.play('mal')
      hud.shout(`Gol de ${TEAMS[1]}`, 'mal', 'Silencio en el barrio')
    }
    stadium.kickoff(this.match)
    sound.play('silbido')
    hud.shout('Empezó el partido', 'neutro', `${TEAMS[0]} contra ${TEAMS[1]}`)
  }
  private whistle() {
    const { hud, sound } = this.w
    this.match!.over = true
    sound.play('silbido')
    const [a, b] = this.match!.score
    this.phase = 'salida'
    this.left = AFTER
    this.crowd(1.3, true)
    hud.shout('Terminó el partido', a > b ? 'bien' : a < b ? 'mal' : 'neutro', `${TEAMS[0]} ${a} - ${b} ${TEAMS[1]}`)
  }
  private crowd(cars: number, away: boolean) {
    const { traffic, crowd, stadium } = this.w
    traffic.setRush(cars)
    crowd.setDensity(PACKED)
    crowd.setFans({ x: stadium.at.x, z: stadium.at.z, away })
  }
  /** Puts the barrio back as it was, wherever it is. */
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
