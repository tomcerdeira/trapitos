import type { BarrioId } from '../rules'
import type { Instrumento, Nota, Tema } from './armonia'
import type { Banco } from './banco'
import { azar, type Rng, suave } from './dsp'
import { type Lugar } from './espacio'
import { ganancia, type Mezcla, Perilla } from './mezcla'
import { type Banda, BANDAS, CALLES, TEMAS } from './temas'

export type Animo = keyof typeof TEMAS | 'calle' | 'noche' | 'silencio'
const URGENTES: readonly Animo[] = ['tension', 'persecucion', 'titulo']
const deCalle = (a: Animo | Banda) => a === 'calle' || a === 'noche'
type Pista = 'centro' | 'bajo' | 'izq' | 'der' | 'canto' | 'aire'
const PISTAS: Record<Pista, readonly [number, number]> = { centro: [0, 0.06], bajo: [0, 0.02], izq: [-0.38, 0.14], der: [0.4, 0.14], canto: [0.06, 0.24], aire: [0, 0.4] }
interface Timbre { pista: Pista; gan: number; ms: number; suelta?: number }
const TIMBRES: Record<Instrumento, Timbre> = {
  keytar: { pista: 'canto', gan: 0.33, ms: 3, suelta: 0.05 }, acordeon: { pista: 'der', gan: 0.27, ms: 6, suelta: 0.045 }, bandoneon: { pista: 'canto', gan: 0.29, ms: 9, suelta: 0.07 },
  cuerdas: { pista: 'aire', gan: 0.2, ms: 0, suelta: 0.28 }, piano: { pista: 'izq', gan: 0.6, ms: 4, suelta: 0.12 }, organo: { pista: 'izq', gan: 0.19, ms: 2, suelta: 0.02 },
  bajo: { pista: 'bajo', gan: 0.3, ms: 7, suelta: 0.04 }, contrabajo: { pista: 'bajo', gan: 0.42, ms: 6, suelta: 0.07 }, sub: { pista: 'bajo', gan: 0.4, ms: 0 },
  guiraLarga: { pista: 'der', gan: 1.05, ms: -5 }, guiraCorta: { pista: 'der', gan: 0.9, ms: -4 }, conga: { pista: 'izq', gan: 0.72, ms: 2 }, tumba: { pista: 'izq', gan: 0.72, ms: 3 }, congaDedo: { pista: 'izq', gan: 0.55, ms: 1 }, congaSlap: { pista: 'izq', gan: 0.75, ms: 1 },
  campana: { pista: 'der', gan: 0.2, ms: 0 }, octapad0: { pista: 'izq', gan: 0.34, ms: 0 }, octapad1: { pista: 'centro', gan: 0.36, ms: 0 }, octapad2: { pista: 'der', gan: 0.38, ms: 0 }, timbal0: { pista: 'izq', gan: 0.6, ms: 0 }, timbal1: { pista: 'der', gan: 0.6, ms: 0 },
  guitarra: { pista: 'izq', gan: 0.56, ms: 4, suelta: 0.05 }, violin: { pista: 'canto', gan: 0.27, ms: 12, suelta: 0.06 }, pizz: { pista: 'der', gan: 0.5, ms: 3, suelta: 0.05 }, rhodes: { pista: 'izq', gan: 0.34, ms: 6, suelta: 0.07 },
  bronce: { pista: 'der', gan: 0.32, ms: 5, suelta: 0.05 }, vidrio: { pista: 'aire', gan: 0.24, ms: 0, suelta: 0.3 }, hondo: { pista: 'bajo', gan: 0.27, ms: 3, suelta: 0.06 },
  leguero: { pista: 'centro', gan: 0.44, ms: 2 }, legueroAro: { pista: 'centro', gan: 0.6, ms: 0 }, redoblante: { pista: 'centro', gan: 0.42, ms: 2 }, murguero: { pista: 'centro', gan: 0.36, ms: 0 }, chapon0: { pista: 'der', gan: 0.5, ms: 0 }, chapon1: { pista: 'der', gan: 0.62, ms: 0 }, patada: { pista: 'centro', gan: 0.36, ms: 0 },
  bombo: { pista: 'centro', gan: 0.42, ms: 0 }, escobilla0: { pista: 'der', gan: 0.75, ms: -2 }, escobilla1: { pista: 'izq', gan: 0.5, ms: 0 }, aro: { pista: 'centro', gan: 0.7, ms: 2 }, tic: { pista: 'der', gan: 0.6, ms: 0 },
  palmas: { pista: 'aire', gan: 1, ms: 4 }, eh: { pista: 'aire', gan: 0.55, ms: 0 }, subida: { pista: 'aire', gan: 0.4, ms: 0 }, platillo: { pista: 'aire', gan: 0.7, ms: 0 },
}
const FIJOS: Partial<Record<Instrumento, string>> = { conga: 'conga0', tumba: 'conga1', guiraLarga: 'guiraLarga*', guiraCorta: 'guiraCorta*', congaDedo: 'congaDedo*', leguero: 'leguero*', legueroAro: 'legueroAro*', redoblante: 'redoblante*', palmas: 'palmas*' }
const ANTICIPO = 0.7
const VOCES_MAX = 60
const CRUCE_MAX = 32

interface EnVivo { banda: Banda; lugar: Lugar; nivel: number; corte: number; piso: number }
interface Bandeja { salida: GainNode; pistas: Record<Pista, GainNode>; tema: Tema | null; animo: Animo | Banda; barrio: BarrioId; r: Rng; compas: number; inicio: number; notas: Nota[]; cursor: number; calla: number; hasta: number; fuentes: Set<AudioBufferSourceNode> }

export class Musica {
  private readonly bandejas: Bandeja[]
  private activa = 0
  private pedido: Animo = 'silencio'
  private lugar: BarrioId = 'boca'
  private arranques = 0
  private tension = 0
  private readonly vivo: Bandeja
  private pedida: EnVivo | null = null
  private fondo = 1
  private readonly perillas: Record<'gan' | 'pan' | 'corte' | 'piso', Perilla>
  constructor(private readonly m: Mezcla, private readonly b: Banco) {
    this.bandejas = [0, 1].map(() => this.bandeja(m.bus.musica, m.sala))
    const { ctx } = m, pan = ctx.createStereoPanner(), nivel = ganancia(ctx, 0, pan), corte = ctx.createBiquadFilter(), piso = ctx.createBiquadFilter()
    pan.connect(m.bus.ambiente)
    nivel.connect(ganancia(ctx, 0.35, m.eco))
    corte.type = 'lowpass'
    piso.type = 'highpass'
    piso.connect(corte).connect(nivel)
    this.vivo = this.bandeja(piso)
    this.perillas = { gan: new Perilla(nivel.gain, 0.2), pan: new Perilla(pan.pan, 0.12), corte: new Perilla(corte.frequency, 0.2), piso: new Perilla(piso.frequency, 0.2) }
  }

  poner(a: Animo) { this.pedido = a }
  /** The band that plays in the street, the nearest one, or none. */
  escuchar(v: EnVivo | null) { this.pedida = v }
  mudar(b: BarrioId) {
    if (b === this.lugar) { void this.b.pedir(b); return }
    this.lugar = b
    this.limpiar()
    void this.b.pedir(b)
  }
  get barrio(): BarrioId {
    const y = this.bandejas[this.activa]
    return y.tema && deCalle(y.animo) && deCalle(this.pedido) ? y.barrio : this.lugar
  }
  private limpiar() { this.b.conservar([this.lugar, ...this.bandejas.filter((x) => x.tema && deCalle(x.animo)).map((x) => x.barrio)]) }

  update(tension: number, tapado: boolean) {
    this.tension = tension
    const t = this.m.ctx.currentTime, y = this.bandejas[this.activa]
    void this.b.pedir(this.lugar)
    const llego = this.pedido === 'silencio' || (this.b.get('bajo/28') && this.b.get('tic') && this.b.get('eh') && (!deCalle(this.pedido) || this.b.tiene(this.lugar)))
    if (llego && !y.tema) this.arrancar(y, this.pedido, t + 0.12, 0.012)
    else if (llego && y.hasta === Infinity && (this.pedido !== y.animo || (deCalle(y.animo) && y.barrio !== this.lugar)) && !this.bandejas[1 - this.activa].tema) this.cambiar(y, t)
    for (const x of this.bandejas) this.avanzar(x, t)
    this.tocarEnVivo(t)
    this.m.fondo(this.fondo, tapado)
  }
  private tocarEnVivo(t: number) {
    const v = this.vivo, p = this.pedida && !URGENTES.includes(this.pedido) ? this.pedida : null, cerca = p ? p.lugar.gan * p.nivel : 0, gan = cerca * suave((cerca - 0.12) / 0.2)
    this.fondo = 1 - suave((cerca - 0.16) / 0.2)
    this.perillas.gan.a(gan * 1.1, t)
    if (p) {
      this.perillas.pan.a(p.lugar.pan * 0.8, t)
      this.perillas.corte.a(Math.min(p.corte, p.lugar.corte), t)
      this.perillas.piso.a(p.piso, t)
      if (!v.tema && this.b.tiene(this.lugar)) this.empezar(v, p.banda, BANDAS[p.banda](), t + 0.05, 0.3)
    }
    if (v.tema && v.hasta === Infinity && (p?.banda !== v.animo || gan < 0.01)) { this.volumen(v, 0, t, 0.4); v.calla = t; v.hasta = t + 0.6 }
    this.avanzar(v, t)
  }

  private bandeja(destino: AudioNode, sala?: AudioNode): Bandeja {
    const { ctx } = this.m, salida = ganancia(ctx, 0, destino), envio = ganancia(ctx, 0, sala)
    const pistas = Object.fromEntries((Object.entries(PISTAS) as [Pista, readonly [number, number]][]).map(([k, [p, e]]) => {
      const pan = ctx.createStereoPanner(), g = ganancia(ctx, 1, pan), seco = ganancia(ctx, e)
      pan.pan.value = p
      pan.connect(salida)
      g.connect(seco).connect(envio)
      return [k, g]
    })) as Record<Pista, GainNode>
    const b: Bandeja = { salida, pistas, tema: null, animo: 'silencio', barrio: 'boca', r: azar(1), compas: 0, inicio: 0, notas: [], cursor: 0, calla: Infinity, hasta: Infinity, fuentes: new Set() }
    this.envios.set(b, envio)
    return b
  }
  private readonly envios = new Map<Bandeja, GainNode>()

  private volumen(b: Bandeja, v: number, t: number, seg: number) {
    for (const g of [b.salida.gain, this.envios.get(b)!.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, seg / 3) }
  }
  private arrancar(b: Bandeja, animo: Animo, t: number, entra: number) {
    if (animo === 'silencio') return
    this.empezar(b, animo, animo === 'calle' || animo === 'noche' ? CALLES[this.lugar](animo === 'noche') : TEMAS[animo](), t, entra)
  }
  private empezar(b: Bandeja, animo: Animo | Banda, tema: Tema, t: number, entra: number) {
    for (const f of b.fuentes) f.stop(t)
    Object.assign(b, { tema, animo, barrio: this.lugar, r: azar(2000 + this.arranques++ * 17), compas: 0, inicio: t, notas: [], cursor: 0, calla: Infinity, hasta: Infinity })
    this.volumen(b, tema.nivel ?? 1, t, entra)
    this.cargar(b)
  }
  private cambiar(y: Bandeja, t: number) {
    const dura = this.barra(y)
    let borde = y.inicio
    while (borde < t + 0.06) borde += dura
    if (borde > t + ANTICIPO) return
    y.hasta = borde + dura
    y.calla = borde + dura / 2
    this.volumen(y, 0, borde, dura * 0.8)
    this.activa = 1 - this.activa
    this.arrancar(this.bandejas[this.activa], this.pedido, borde, 0.012)
  }
  private readonly barra = (b: Bandeja) => (b.tema!.negras ?? 4) * 60 / b.tema!.bpm

  private cargar(b: Bandeja) {
    const notas = b.tema!.compas(b.compas, b.r)
    if (this.tension > 0.12 && deCalle(b.animo)) for (let j = 0; j < (b.tema!.negras ?? 4) * 2; j++) {
      if (j % 2 === 0) notas.push({ i: 'sub', t: j / 2, m: b.tema!.pulso ?? 33, v: this.tension * (j % 4 ? 0.7 : 1) })
      notas.push({ i: 'tic', t: j / 2, v: this.tension * (j % 2 ? 0.35 : 0.6) })
    }
    b.notas = notas.sort((x, y) => x.t - y.t)
    b.cursor = 0
  }
  private avanzar(b: Bandeja, t: number) {
    if (!b.tema) return
    if (t > b.hasta) { b.tema = null; b.animo = 'silencio'; this.limpiar(); return }
    const negra = 60 / b.tema.bpm, dura = this.barra(b)
    for (;;) {
      if (b.cursor >= b.notas.length) {
        if (b.inicio + dura > t + ANTICIPO) return
        b.inicio += dura
        b.compas++
        this.cargar(b)
        continue
      }
      const n = b.notas[b.cursor], cuando = b.inicio + (n.t + ((n.t * 4) % 2 === 1 ? b.tema.swing : 0)) * negra
      if (cuando > t + ANTICIPO) return
      b.cursor++
      if (cuando > t - 0.02 && cuando < b.calla && (b === this.vivo || this.fondo > 0.03) && (b.calla === Infinity || this.bandejas[0].fuentes.size + this.bandejas[1].fuentes.size < CRUCE_MAX)) this.tocar(b, n, cuando, negra)
    }
  }
  private muestra(n: Nota, r: Rng): { id: string; tono: number } | null {
    if (n.m === undefined) {
      const f = FIJOS[n.i] ?? n.i
      if (!f.endsWith('*')) return { id: f, tono: 1 + (r() - 0.5) * 0.02 }
      const v = this.b.variantes(f.slice(0, -1))
      return v.length ? { id: v[Math.floor(r() * v.length)], tono: 1 + (r() - 0.5) * 0.04 } : null
    }
    let mejor = '', d = 99
    for (const id of this.b.variantes(`${n.i}/`)) { const x = n.m - Number(id.slice(n.i.length + 1)); if (Math.abs(x) < Math.abs(d)) { d = x; mejor = id } }
    return mejor ? { id: mejor, tono: 2 ** (d / 12) } : null
  }
  private tocar(b: Bandeja, n: Nota, cuando: number, negra: number) {
    const { ctx } = this.m, k = TIMBRES[n.i], q = this.muestra(n, b.r), mu = q && this.b.get(q.id)
    if (!q || !mu || b.fuentes.size > VOCES_MAX) return
    const t = Math.max(ctx.currentTime, cuando + (k.ms + (b.r() + b.r() - 1) * 7) / 1000), f = ctx.createBufferSource(), g = ctx.createGain()
    const v = k.gan * n.v ** 1.3 * (1 + (b.r() - 0.5) * 0.16)
    f.buffer = mu.buffer
    f.playbackRate.value = q.tono
    if (n.desde !== undefined && n.m !== undefined) { f.playbackRate.setValueAtTime(q.tono * 2 ** ((n.desde - n.m) / 12), t); f.playbackRate.exponentialRampToValueAtTime(q.tono, t + 0.075) }
    if (mu.lazo) { f.loop = true; [f.loopStart, f.loopEnd] = mu.lazo }
    f.start(t)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(v, t + 0.0025)
    if (n.d !== undefined && k.suelta) {
      const fin = t + Math.max(0.04, n.d * negra - 0.012)
      if (mu.lazo && n.d > 1.4) g.gain.linearRampToValueAtTime(v * 1.22, t + (fin - t) * 0.6)
      g.gain.setTargetAtTime(0, fin, k.suelta)
      f.stop(fin + k.suelta * 6)
    }
    f.connect(g).connect(b.pistas[k.pista])
    b.fuentes.add(f)
    f.onended = () => { f.disconnect(); g.disconnect(); b.fuentes.delete(f) }
  }
}
