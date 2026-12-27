import type { Mesa } from '../hud/types'
import { type Jugada, type Mano, type Quien, jugar, leToca, otro, pensar, posibles, repartir, tantos, vueltas } from '../truco'

const HANDS = 2
const THINKS = 1.25
const DEALS = 2.4
const READ = 2.3
const HAND_OVER = 3
const SUBE = ['', '¡Truco!', '¡Quiero retruco!', '¡Quiero vale cuatro!']
const CALLS = { envido: '¡Envido!', real: '¡Real envido!', quiero: '¡Quiero!', no: 'No quiero.' }

export interface Voz { deal(): void; say(his: boolean, loud: boolean): void; card(): void; point(won: boolean): void }

/** Two hands of truco. With a tie, one more. */
export class Partida {
  private m: Mano
  private score: [number, number] = [0, 0]
  private hand = 1
  private wait = DEALS
  private said: Mesa['dice'] = { de: 1, line: 'Dos manos. Y sin hacer señas.', fuerte: false }
  private news: string | null = null

  constructor(private show: (m: Mesa | null, pick?: (j: Jugada) => void) => void, private voice: Voz, private done: (won: boolean) => void) {
    this.m = repartir(Math.random, 0)
    this.voice.deal()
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
    if (j.que === 'carta') { this.voice.card(); if (this.said?.de === q) this.said = null }
    else {
      const fuerte = j.que !== 'quiero' && j.que !== 'no'
      this.said = { de: q, fuerte, line: j.que === 'sube' ? SUBE[before] : m.canto?.que === 'truco' && j.que === 'envido' ? '¡El envido está primero!' : CALLS[j.que] }
      this.voice.say(q === 1, fuerte)
    }
    this.news = this.result(m)
    if (envido && !m.envido) { this.wait = READ; this.voice.point(envido.gana === 0) }
    if (gana !== null) { this.wait = HAND_OVER; this.voice.point(gana === 0) }
    this.draw()
  }

  private next() {
    this.score = [this.score[0] + this.m.puntos[0], this.score[1] + this.m.puntos[1]]
    if (this.hand >= HANDS && this.score[0] !== this.score[1]) { this.close(); return this.done(this.score[0] > this.score[1]) }
    this.hand++
    this.said = this.news = null
    this.wait = DEALS
    this.voice.deal()
    this.m = repartir(Math.random, otro(this.m.mano))
    this.draw()
  }

  private result(before: Mano): string | null {
    const { envido, gana } = this.m
    if (gana !== null) return gana === 0 ? 'Ganaste la mano' : 'Perdiste la mano'
    if (!envido || before.envido) return null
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
      mano: hand > HANDS ? 'Desempate' : `Mano ${hand} de ${HANDS}`, vale: m.vale, ronda: hand, reparte: otro(m.mano),
      dadas: m.dadas[0], mias: m.cartas[0], mesa: m.mesa, vueltas: vueltas(m.mesa),
      dice: this.said, aviso: this.news,
      tiro: can.some((j) => j.que === 'carta'),
      cantos: can.flatMap((j) => (j.que === 'carta' ? [] : [{ label: labels[j.que], note: j.que === 'envido' ? `Tenés ${tantos(m.dadas[0])}` : undefined, jugada: j }])),
    }, (j) => {
      if (leToca(this.m) === 0 && this.m.gana === null && this.m === m) this.play(0, j)
    })
  }
  close() { this.show(null) }
}
