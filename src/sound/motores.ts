import type { Banco } from './banco'
import { mezclar } from './dsp'
import { type Lugar, type Oyente, type Pileta, ubicar } from './espacio'
import { ganancia, type Mezcla, Perilla } from './mezcla'
import type { Emitter } from './sound'

type Clase = Emitter['kind']
/** rpm of each loop, idle, and rpm per m/s in each gear. */
const CLASES = {
  auto: { bajo: 'motor/autoBajo', alto: 'motor/autoMedio', rb: 850, ra: 2300, ralenti: 820, sube: 2700, baja: 1350, marchas: [520, 300, 205, 155, 122], nivel: 0.62, cerca: 4 },
  bondi: { bajo: 'motor/bondiBajo', alto: 'motor/bondiAlto', rb: 620, ra: 1600, ralenti: 600, sube: 1950, baja: 1000, marchas: [420, 235, 150, 105], nivel: 1, cerca: 6 },
  moto: { bajo: 'motor/motoBajo', alto: 'motor/motoAlto', rb: 1700, ra: 6200, ralenti: 1600, sube: 6800, baja: 3600, marchas: [1150, 700, 500, 390], nivel: 0.6, cerca: 4 },
} as const
const CANALES = 8
const PASO = 0.05
const SONIDO = 343
/** The real effect at 40 km/h is barely noticeable: it is exaggerated a little. */
const DOPPLER = 1.6

class Lazo {
  readonly g: GainNode
  private readonly f: AudioBufferSourceNode
  private readonly nivel: Perilla
  private readonly tono: Perilla
  constructor(ctx: BaseAudioContext, b: Banco, id: string, private readonly base: number, salida: AudioNode, corrido: number) {
    const m = b.get(id)!
    this.g = ganancia(ctx, 0, salida)
    this.f = ctx.createBufferSource()
    this.f.buffer = m.buffer
    this.f.loop = true
    this.f.connect(this.g)
    this.f.start(0, corrido * m.buffer.duration)
    this.nivel = new Perilla(this.g.gain)
    this.tono = new Perilla(this.f.playbackRate, 0.05)
  }
  poner(rpm: number, nivel: number, t: number) { this.tono.a(rpm / this.base, t); this.nivel.a(nivel, t) }
  afinar(rpm: number, t: number) { this.tono.ya(rpm / this.base, t) }
  cortar(t: number) { this.f.stop(t); this.f.onended = () => { this.f.disconnect(); this.g.disconnect() } }
}

class Voz {
  id = -1
  visto = false
  private libre = 0
  private lazos: Lazo[] = []
  private clase: Clase = 'auto'
  private readonly filtro: BiquadFilterNode
  private readonly pan: StereoPannerNode
  private readonly total: GainNode
  private readonly rueda: GainNode
  private readonly kNivel: Perilla
  private readonly kPan: Perilla
  private readonly kCorte: Perilla
  private readonly kRueda: Perilla
  private dist = 0
  private doppler = 1
  private rapidez = 0
  private marcha = 0
  private rpm = 800
  private carga = 0
  private iba = false
  private fase: number
  constructor(private readonly m: Mezcla, private readonly b: Banco, private readonly soplos: Pileta, n: number) {
    const { ctx } = m
    this.pan = ctx.createStereoPanner()
    this.pan.connect(m.bus.motores)
    this.total = ganancia(ctx, 0, this.pan)
    this.filtro = ctx.createBiquadFilter()
    this.filtro.type = 'lowpass'
    this.filtro.Q.value = 0.4
    this.filtro.connect(this.total)
    this.rueda = ganancia(ctx, 0, this.filtro)
    this.kNivel = new Perilla(this.total.gain, 0.09)
    this.kPan = new Perilla(this.pan.pan)
    this.kCorte = new Perilla(this.filtro.frequency)
    this.kRueda = new Perilla(this.rueda.gain)
    this.fase = n * 1.7
  }
  rodar(fuente: AudioNode) { fuente.connect(this.rueda) }
  disponible(t: number) { return this.id < 0 && t >= this.libre }
  tomar(e: Emitter, l: Lugar) {
    const c = CLASES[e.kind], { ctx } = this.m
    if (!this.b.get(c.alto) || !this.b.get(c.bajo)) return
    this.id = e.id
    this.clase = e.kind
    this.lazos = [new Lazo(ctx, this.b, c.bajo, c.rb, this.filtro, (this.fase * 0.31) % 1), new Lazo(ctx, this.b, c.alto, c.ra, this.filtro, (this.fase * 0.77) % 1)]
    this.dist = l.dist
    this.doppler = 1
    this.rapidez = Math.abs(e.speed)
    this.rpm = c.ralenti
    this.iba = this.rapidez > 3
    for (const k of this.lazos) k.afinar(this.rpm, ctx.currentTime)
  }
  soltar(t: number) {
    this.id = -1
    this.libre = t + 0.6
    this.kNivel.a(0, t)
    for (const l of this.lazos) l.cortar(t + 0.55)
    this.lazos = []
  }
  mover(e: Emitter, l: Lugar, dt: number, t: number) {
    const c = CLASES[this.clase], v = Math.abs(e.speed), acel = (v - this.rapidez) / dt
    this.rapidez = v
    const radial = Math.max(-45, Math.min(45, (l.dist - this.dist) / dt))
    this.dist = l.dist
    this.doppler = mezclar(this.doppler, 1 / (1 + DOPPLER * radial / SONIDO), 0.45)
    if (v * c.marchas[this.marcha] > c.sube && this.marcha < c.marchas.length - 1) this.marcha++
    else if (v * c.marchas[this.marcha] < c.baja && this.marcha > 0) this.marcha--
    this.carga = mezclar(this.carga, Math.max(0, Math.min(1, 0.22 + acel * 0.35)), 0.25)
    this.fase += dt
    const meta = Math.max(c.ralenti * (1 + 0.018 * Math.sin(this.fase * 5.3) + 0.012 * Math.sin(this.fase * 11.9)), v * c.marchas[this.marcha])
    this.rpm = mezclar(this.rpm, meta, 0.4)
    const k = Math.max(0, Math.min(1, (this.rpm - c.rb) / (c.ra - c.rb))), fuerza = 0.5 + 0.35 * k + 0.45 * this.carga
    this.lazos[0].poner(this.rpm * this.doppler, Math.cos(k * Math.PI / 2) * fuerza, t)
    this.lazos[1].poner(this.rpm * this.doppler, Math.sin(k * Math.PI / 2) * fuerza, t)
    this.kRueda.a(Math.min(1.1, (v / 13) ** 1.5) * (this.clase === 'bondi' ? 0.9 : 0.75), t)
    this.kCorte.a(Math.min(l.corte, 1100 + 2600 * k + 5200 * this.carga + v * 260), t)
    this.kPan.a(l.pan, t)
    this.kNivel.a(l.gan * c.nivel, t)
    if (this.clase === 'bondi' && this.iba && v < 0.4) this.soplos.tirar(this.b.get('aire'), { gan: 0.55 * l.gan, pan: l.pan, corte: l.corte, eco: l.eco * 0.6 })
    this.iba = v > 3 || (this.iba && v >= 0.4)
  }
}

/** The player's engine: three loops crossfaded by revs, not positioned. */
class Propio {
  private lazos: Lazo[] = []
  private readonly filtro: BiquadFilterNode
  private readonly kCorte: Perilla
  private rpm = 850
  private carga = 0
  constructor(private readonly m: Mezcla, private readonly b: Banco) {
    this.filtro = m.ctx.createBiquadFilter()
    this.filtro.type = 'lowpass'
    this.filtro.Q.value = 0.7
    this.filtro.connect(ganancia(m.ctx, 0.62, m.bus.motores))
    this.kCorte = new Perilla(this.filtro.frequency)
  }
  poner(on: { rpm: number; load: number } | null, t: number) {
    if (!on) { for (const l of this.lazos) { l.poner(this.rpm, 0, t); l.cortar(t + 0.5) } this.lazos = []; return }
    if (!this.lazos.length) {
      if (!this.b.get('motor/autoAlto') || !this.b.get('motor/autoMedio') || !this.b.get('motor/autoBajo')) return
      this.rpm = on.rpm
      this.lazos = ([['motor/autoBajo', 850], ['motor/autoMedio', 2300], ['motor/autoAlto', 4600]] as const).map(([id, base], i) => new Lazo(this.m.ctx, this.b, id, base, this.filtro, i * 0.3))
    }
    this.rpm = mezclar(this.rpm, Math.max(650, Math.min(7200, on.rpm)), 0.5)
    this.carga = mezclar(this.carga, Math.max(0, Math.min(1, on.load)), 0.4)
    const x = Math.max(0, Math.min(2, this.rpm < 2300 ? (this.rpm - 850) / 1450 : 1 + (this.rpm - 2300) / 2300)), fuerza = 0.55 + 0.45 * this.carga + 0.1 * x
    this.lazos.forEach((l, i) => l.poner(this.rpm * (1 + 0.006 * Math.sin(t * 27 + i)), Math.cos(Math.min(1, Math.abs(x - i)) * Math.PI / 2) * fuerza, t))
    this.kCorte.a(700 + this.rpm * 0.7 + 5500 * this.carga, t)
  }
}

export class Motores {
  private readonly voces: Voz[]
  private readonly propio: Propio
  private pedido: { rpm: number; load: number } | null = null
  private reloj = 0
  private rueda: AudioBufferSourceNode | null = null
  private readonly lugar: Lugar = { dist: 0, pan: 0, gan: 0, corte: 0, eco: 0 }
  private readonly mejores: { e: Emitter | null; d: number }[] = Array.from({ length: CANALES }, () => ({ e: null, d: 0 }))
  constructor(private readonly m: Mezcla, private readonly b: Banco, soplos: Pileta) {
    this.voces = Array.from({ length: CANALES }, (_, n) => new Voz(m, b, soplos, n))
    this.propio = new Propio(m, b)
    m.bus.motores.connect(ganancia(m.ctx, 0.16, m.eco))
  }
  conductor(on: { rpm: number; load: number } | null) { this.pedido = on }
  update(dt: number, o: Oyente, trafico: readonly Emitter[]) {
    this.reloj += dt
    if (this.reloj < PASO) return
    const paso = this.reloj, t = this.m.ctx.currentTime
    this.reloj = 0
    this.propio.poner(this.pedido, t)
    if (!this.rueda) this.arrancarRueda()
    this.elegir(o, trafico)
    for (const v of this.voces) v.visto = false
    for (const { e } of this.mejores) { const v = e && this.voces.find((x) => x.id === e.id); if (v) v.visto = true }
    for (const v of this.voces) if (v.id >= 0 && !v.visto) v.soltar(t)
    for (const { e } of this.mejores) {
      if (!e) continue
      const l = ubicar(o, e.x, e.z, this.lugar, CLASES[e.kind].cerca)
      let v = this.voces.find((x) => x.id === e.id)
      if (!v) { v = this.voces.find((x) => x.disponible(t)); v?.tomar(e, l) }
      if (v && v.id === e.id) v.mover(e, l, paso, t)
    }
  }
  private arrancarRueda() {
    const m = this.b.get('rodadura')
    if (!m) return
    this.rueda = this.m.ctx.createBufferSource()
    this.rueda.buffer = m.buffer
    this.rueda.loop = true
    this.rueda.start()
    for (const v of this.voces) v.rodar(this.rueda)
  }
  /** The nearest ones. One already sounding gets 25% leeway so it does not jump from one to another. */
  private elegir(o: Oyente, trafico: readonly Emitter[]) {
    for (const m of this.mejores) { m.e = null; m.d = 160 }
    for (const e of trafico) {
      const crudo = Math.hypot(e.x - o.x, e.z - o.z, o.altura) * (e.kind === 'bondi' ? 0.7 : 1)
      if (crudo > 160) continue
      const d = this.voces.some((v) => v.id === e.id) ? crudo * 0.75 : crudo
      let i = CANALES - 1
      if (d >= this.mejores[i].d) continue
      const ultimo = this.mejores[i]
      while (i > 0 && this.mejores[i - 1].d > d) { this.mejores[i] = this.mejores[i - 1]; i-- }
      ultimo.e = e
      ultimo.d = d
      this.mejores[i] = ultimo
    }
  }
}
