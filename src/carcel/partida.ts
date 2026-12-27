import type { Mesa } from '../hud/types'
import { type Jugada, type Mano, type Quien, jugar, leToca, otro, pensar, posibles, repartir, tantos, vueltas } from '../truco'

const HANDS = 2
const THINKS = 1.15
const READ = 1.9
const HAND_OVER = 3
const SUBE = ['', '¡Truco!', '¡Quiero retruco!', '¡Quiero vale cuatro!']
const CALLS = { envido: '¡Envido!', real: '¡Real envido!', quiero: '¡Quiero!', no: 'No quiero.' }

export interface Voz { say(talks: boolean): void; card(): void; point(won: boolean): void }

/** Two hands of truco. With a tie, one more. */
export class Partida {
  private m: Mano
  private score: [number, number] = [0, 0]
  private hand = 1
  private wait = THINKS
  private said: { de: Quien; line: string } | null = { de: 1, line: 'Dos manos. Sin señas, que no hay a quién.' }
  private laid: Quien | null = null

  constructor(private show: (m: Mesa | null, pick?: (j: Jugada) => void) => void, private voice: Voz, private done: (won: boolean) => void) {
    this.m = repartir(Math.random, 0)
    this.draw()
  }

  update(dt: number) {
    if ((this.wait -= dt) > 0) return
    if (this.m.gana !== null) return this.next()
    if (leToca(this.m) === 1) this.play(1, pensar(this.m, 1, Math.random))
  }

  private play(q: Quien, j: Jugada) {
    const { m } = this
    const before = m.canto?.que === 'truco' ? m.canto.vale : m.vale
    this.m = jugar(m, q, j)
    const { envido, gana } = this.m
    this.wait = THINKS
    this.laid = j.que === 'carta' ? q : null
    if (j.que === 'carta') { this.voice.card(); if (this.said?.de === q) this.said = null }
    else {
      this.said = { de: q, line: j.que === 'sube' ? SUBE[before] : m.canto?.que === 'truco' && j.que === 'envido' ? '¡El envido está primero!' : CALLS[j.que] }
      this.voice.say(q === 1)
    }
    if (envido && !m.envido) { this.wait = READ; this.voice.point(envido.gana === 0) }
    if (gana !== null) { this.wait = HAND_OVER; this.voice.point(gana === 0) }
    this.draw()
  }

  private next() {
    this.score = [this.score[0] + this.m.puntos[0], this.score[1] + this.m.puntos[1]]
    if (this.hand >= HANDS && this.score[0] !== this.score[1]) { this.close(); return this.done(this.score[0] > this.score[1]) }
    this.hand++
    this.said = null
    this.wait = THINKS
    this.laid = null
    this.voice.say(true)
    this.m = repartir(Math.random, otro(this.m.mano))
    this.draw()
  }

  private get news(): string | null {
    const { envido, gana, vale, canto, mesa } = this.m
    if (gana !== null) return gana === 0 ? 'Ganaste la mano' : 'Perdiste la mano'
    if (!envido || canto || mesa[0].length + mesa[1].length > 1) return vale > 1 ? `La mano vale ${vale}` : null
    const who = envido.gana === 0 ? 'Ganaste el envido' : 'Perdiste el envido'
    return envido.tantos ? `${who}: ${envido.tantos[0]} a ${envido.tantos[1]}` : who
  }

  private draw() {
    const { m, score, hand } = this
    const can = posibles(m, 0)
    const up = m.canto?.que === 'truco' ? m.canto.vale : m.vale
    const labels = { sube: ['', 'Truco', 'Retruco', 'Vale cuatro'][up], envido: 'Envido', real: 'Real envido', quiero: 'Quiero', no: 'No quiero' }
    this.show({
      puntos: [score[0] + m.puntos[0], score[1] + m.puntos[1]],
      mano: hand > HANDS ? 'Desempate' : `Mano ${hand} de ${HANDS}`,
      mias: m.cartas[0], suyas: m.cartas[1].length, mesa: m.mesa, recien: this.laid, vueltas: vueltas(m.mesa),
      dice: this.said, aviso: this.news,
      tiro: can.some((j) => j.que === 'carta'),
      cantos: can.flatMap((j) => (j.que === 'carta' ? [] : [{ label: labels[j.que], note: j.que === 'envido' ? `Tenés ${tantos(m.dadas[0])}` : undefined, jugada: j }])),
    }, (j) => {
      if (leToca(this.m) === 0 && this.m.gana === null && this.m === m) this.play(0, j)
    })
  }
  close() { this.show(null) }
}
