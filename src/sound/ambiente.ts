import type { Banco } from './banco'
import type { BarrioId } from '../rules'
import { azar, suave } from './dsp'
import { type Lugar, type Oyente, type Pileta, ubicar } from './espacio'
import { bajoTecho, type Clima, PAISAJES, type Suceso } from './lugares'
import { ganancia, type Mezcla, Perilla } from './mezcla'

const PASO = 0.1
/** Segundos en cero antes de soltar una cama: el volumen ya se apagó del todo. */
const REPOSO = 6
interface Cama { p: Perilla; f: AudioBufferSourceNode; g: GainNode; cero: number }
interface Agenda { sucesos: readonly Suceso[]; faltan: number[]; ultimo: number[] }

/** Vida que nadie pide: cuándo aparece, a qué distancia y qué tan seguido. */
const SUCESOS: readonly Suceso[] = [
  { grupo: 'gorrion', cada: 3.2, gan: 0.36, cerca: 6, dist: [6, 28], cuando: (c, n) => bajoTecho(c) * (1 - n) * (1 - c.rain) },
  { grupo: 'benteveo', cada: 19, gan: 0.55, cerca: 9, dist: [18, 60], cuando: (c, n) => bajoTecho(c) * (1 - n) * (1 - c.rain) },
  { grupo: 'hornero', cada: 47, gan: 0.36, cerca: 9, dist: [15, 45], cuando: (c, n) => (c.hours < 11 || c.hours > 17 ? 1 : 0.4) * bajoTecho(c) * (1 - n) * (1 - c.rain) },
  { grupo: 'paloma', cada: 38, gan: 0.26, cerca: 5, dist: [6, 16], cuando: (c, n) => bajoTecho(c) * (1 - n) * (1 - c.rain) },
  { grupo: 'ladrido', cada: 26, gan: 0.42, cerca: 9, dist: [35, 130], cuando: (c, n) => (0.25 + 0.75 * n) * bajoTecho(c), tono: 0.12 },
  { grupo: 'bocina', cada: 13, gan: 0.5, cerca: 10, dist: [70, 260], cuando: (c, n) => (1 - 0.75 * n) * (1 - suave((c.altitude - 250) / 500)) },
  { grupo: 'bocinaBondi', cada: 34, gan: 0.55, cerca: 12, dist: [90, 280], cuando: (c, n) => (1 - 0.6 * n) * (1 - suave((c.altitude - 250) / 500)) },
  { grupo: 'chirrido', cada: 70, gan: 0.35, cerca: 9, dist: [90, 220], cuando: () => 1 },
  { grupo: 'aire', cada: 28, gan: 0.5, cerca: 9, dist: [45, 120], cuando: (c, n) => bajoTecho(c) * (1 - 0.7 * n) },
  { grupo: 'sirena', cada: 140, gan: 0.45, cerca: 14, dist: [220, 420], cuando: (_, n) => 0.6 + 0.6 * n },
  { grupo: 'persiana', cada: 55, gan: 0.45, cerca: 7, dist: [30, 80], cuando: (c) => bajoTecho(c) * (Math.abs(c.hours - 8.5) < 1.2 || Math.abs(c.hours - 20.5) < 1.2 ? 1 : 0) },
  { grupo: 'puerta', cada: 24, gan: 0.4, cerca: 6, dist: [20, 60], cuando: (c, n) => bajoTecho(c) * (1 - 0.5 * n) },
  { grupo: 'truenoLejos', cada: 32, gan: 0.6, cerca: 300, dist: [300, 900], cuando: (c) => (c.rain > 0.45 ? 1 : 0) },
]

/** La radio de un vecino: una ventana fija cerca, que cambia cuando uno se aleja. */
class Radio {
  private x = 0
  private z = 0
  private fuente: AudioBufferSourceNode | null = null
  private cambia = 0
  private vuelta = 0
  private readonly g: GainNode
  private readonly filtro: BiquadFilterNode
  private readonly pan: StereoPannerNode
  private readonly kG: Perilla
  private readonly kF: Perilla
  private readonly kP: Perilla
  constructor(private readonly m: Mezcla, private readonly b: Banco, private readonly r: () => number) {
    const { ctx } = m
    this.pan = ctx.createStereoPanner()
    this.pan.connect(m.bus.ambiente)
    this.g = ganancia(ctx, 0, this.pan)
    this.g.connect(ganancia(ctx, 0.5, m.eco))
    this.filtro = ctx.createBiquadFilter()
    this.filtro.type = 'lowpass'
    this.filtro.connect(this.g)
    this.kG = new Perilla(this.g.gain, 0.25)
    this.kF = new Perilla(this.filtro.frequency, 0.25)
    this.kP = new Perilla(this.pan.pan, 0.12)
  }
  update(dt: number, o: Oyente, nivel: number, l: Lugar) {
    const t = this.m.ctx.currentTime, d = Math.hypot(this.x - o.x, this.z - o.z)
    this.cambia -= dt
    if (d > 45 || this.cambia < 0) {
      this.kG.a(0, t)
      if (this.cambia > -1.2 && this.fuente) { if (d > 45 && this.cambia > 0) this.cambia = 0; return }
      this.mudar(o, t)
    }
    ubicar(o, this.x, this.z, l, 5)
    this.kG.a(0.34 * nivel * l.gan, t)
    this.kF.a(Math.min(2600, l.corte), t)
    this.kP.a(l.pan, t)
  }
  private mudar(o: Oyente, t: number) {
    const mu = this.b.get(['radio/cumbia', 'radio/relator'][this.vuelta % 2])
    if (!mu) return
    this.vuelta++
    this.cambia = 50 + 50 * this.r()
    const a = this.r() * 6.28, lejos = 9 + 13 * this.r()
    this.x = o.x + Math.cos(a) * lejos
    this.z = o.z + Math.sin(a) * lejos
    const vieja = this.fuente
    if (vieja) { vieja.onended = () => vieja.disconnect(); vieja.stop(t) }
    this.fuente = this.m.ctx.createBufferSource()
    this.fuente.buffer = mu.buffer
    this.fuente.loop = true
    this.fuente.connect(this.filtro)
    this.fuente.start(t, this.r() * mu.buffer.duration)
  }
}

export class Ambiente {
  private readonly r = azar(77)
  private readonly camas = new Map<string, Cama>()
  private readonly comunes = this.agenda(SUCESOS)
  private propios = this.agenda([])
  private barrio: BarrioId | null = null
  private readonly radio: Radio
  private readonly l: Lugar = { dist: 0, pan: 0, gan: 0, corte: 0, eco: 0 }
  private reloj = 0
  constructor(private readonly m: Mezcla, private readonly b: Banco, private readonly pileta: Pileta) { this.radio = new Radio(m, b, this.r) }

  private agenda(sucesos: readonly Suceso[]): Agenda { return { sucesos, faltan: sucesos.map((s) => s.cada * this.r()), ultimo: sucesos.map(() => -1) } }

  update(dt: number, o: Oyente, c: Clima, barrio: BarrioId) {
    this.reloj += dt
    if (this.reloj < PASO) return
    if (barrio !== this.barrio) {
      if (this.barrio) for (const { id } of PAISAJES[this.barrio].camas) this.nivel(id, 0, this.m.ctx.currentTime)
      this.barrio = barrio
      this.propios = this.agenda(PAISAJES[barrio].sucesos)
    }
    const { camas, pesos, radio } = PAISAJES[barrio], paso = this.reloj, t = this.m.ctx.currentTime, noche = 1 - suave((c.hours - 5.5) / 1.5) * (1 - suave((c.hours - 19) / 1.7)), alto = suave((c.altitude - 25) / 320), suelo = bajoTecho(c), adentro = c.indoors ? 0.3 : 1
    this.reloj = 0
    this.nivel('viento', (0.03 + 0.36 * alto + 0.08 * c.rain) * adentro * (pesos.viento ?? 1), t)
    this.nivel('ciudad', (0.2 - 0.07 * noche) * (1 - 0.45 * alto) * adentro * (pesos.ciudad ?? 1), t)
    this.nivel('lluvia', c.rain * 0.46 * (1 - 0.7 * alto) * adentro, t)
    this.nivel('chapa', c.rain * suelo * (c.indoors ? 0.7 : 0.2), t)
    this.nivel('murmullo', Math.min(1, c.crowd) * 0.42 * suelo * (c.indoors ? 1.3 : 1) * (pesos.murmullo ?? 1), t)
    this.nivel('grillos', noche * suelo * (1 - c.rain) * 0.055 * adentro * (pesos.grillos ?? 1), t)
    for (const x of camas) this.nivel(x.id, x.nivel(c, noche) * adentro, t)
    this.descansar(t)
    this.m.lugar({ calle: (1 - alto) * (c.indoors ? 0 : 0.75), abierto: 0.25 + 0.6 * alto, sala: c.indoors ? 0.9 : 0 })
    this.radio.update(paso, o, radio * suelo * (1 - 0.8 * c.rain) * (c.hours > 1.5 && c.hours < 7 ? 0 : 1), this.l)
    this.sucesos(this.comunes, paso, o, c, noche, pesos)
    this.sucesos(this.propios, paso, o, c, noche, pesos)
  }
  private nivel(k: string, v: number, t: number) {
    let x = this.camas.get(k)
    if (!x) {
      const mu = this.b.get(k)
      if (!mu || v < 0.002) return
      const { ctx } = this.m, f = ctx.createBufferSource(), g = ganancia(ctx, 0, this.m.bus.ambiente)
      f.buffer = mu.buffer
      f.loop = true
      f.connect(g)
      f.start(t, this.r() * mu.buffer.duration)
      this.camas.set(k, x = { p: new Perilla(g.gain, 0.7), f, g, cero: 0 })
    }
    if (v >= 0.002) x.cero = 0
    else if (!x.cero) x.cero = t
    x.p.a(v < 0.002 ? 0 : v, t)
  }
  /** Una cama muda gasta lo mismo que una que suena: se suelta y vuelve a armarse si hace falta. */
  private descansar(t: number) {
    for (const [k, x] of this.camas) if (x.cero && t - x.cero > REPOSO) { x.f.stop(t); x.f.disconnect(); x.g.disconnect(); this.camas.delete(k) }
  }
  private sucesos({ sucesos, faltan, ultimo }: Agenda, dt: number, o: Oyente, c: Clima, noche: number, pesos: Readonly<Record<string, number>>) {
    sucesos.forEach((s, i) => {
      faltan[i] -= dt * Math.max(0, s.cuando(c, noche)) * (pesos[s.grupo] ?? 1)
      if (faltan[i] > 0) return
      faltan[i] = s.cada * (0.45 + 1.1 * this.r())
      const ids = this.b.variantes(s.grupo)
      if (!ids.length) return
      let n = Math.floor(this.r() * ids.length)
      if (n === ultimo[i]) n = (n + 1) % ids.length
      ultimo[i] = n
      const a = this.r() * 6.28, d = s.dist[0] + (s.dist[1] - s.dist[0]) * this.r(), l = ubicar(o, o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, this.l, s.cerca)
      this.pileta.tirar(this.b.get(ids[n]), { gan: s.gan * l.gan * (c.indoors ? 0.4 : 1), pan: l.pan, corte: l.corte, eco: l.eco, tono: 1 + (this.r() - 0.5) * (s.tono ?? 0.06) })
    })
  }
}
