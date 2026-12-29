import type { Grupo } from '../rules'
import type { Banco } from './banco'

export type Bus = 'musica' | 'voces' | 'efectos' | 'motores' | 'ambiente' | 'ui' | 'banda'
const NIVEL: Record<Bus, number> = { musica: 0.95, voces: 1.6, efectos: 1.5, motores: 0.95, ambiente: 1.2, ui: 1.25, banda: 1.2 }
export const GRUPO: Record<Bus, Grupo> = { musica: 'musica', banda: 'musica', voces: 'voces', efectos: 'efectos', ui: 'efectos', motores: 'calle', ambiente: 'calle' }
/** Full volume of these is lower than the rest, about 4 dB. */
const SUAVE: Record<Grupo, number> = { musica: 0.65, calle: 0.65, voces: 1, efectos: 1 }
type Espacio = 'calle' | 'abierto' | 'sala'
const ABIERTA = 20000
const ESPACIOS: readonly Espacio[] = ['calle', 'abierto', 'sala']

export class Perilla {
  private ultimo = NaN
  constructor(private readonly p: AudioParam, private readonly tau = 0.06) {}
  a(v: number, t: number, tau = this.tau) {
    if (Math.abs(v - this.ultimo) <= Math.abs(v) * 0.004 + 1e-5) return
    this.ultimo = v
    this.p.setTargetAtTime(v, t, tau)
  }
  ya(v: number, t: number) { this.ultimo = v; this.p.setValueAtTime(v, t) }
}
export function ganancia(ctx: BaseAudioContext, v: number, a?: AudioNode): GainNode {
  const g = ctx.createGain()
  g.gain.value = v
  if (a) g.connect(a)
  return g
}

/** The standard compressor raises the level on its own: (1 / curve(0 dB)) ^ 0.6. This undoes it. */
function compresor(ctx: BaseAudioContext, umbral: number, razon: number, ataque: number, suelta: number, a: AudioNode) {
  const c = ctx.createDynamicsCompressor(), regalo = -0.6 * umbral * (1 - 1 / razon)
  c.threshold.value = umbral
  c.knee.value = 0
  c.ratio.value = razon
  c.attack.value = ataque
  c.release.value = suelta
  c.connect(ganancia(ctx, 10 ** (-regalo / 20), a))
  return c
}
function techo(ctx: BaseAudioContext, a: AudioNode) {
  const w = ctx.createWaveShaper(), n = 4097, curva = new Float32Array(n)
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, m = Math.abs(x) * 2; curva[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.26 * Math.tanh((m - 0.7) / 0.26)) }
  w.curve = curva
  w.connect(a)
  return ganancia(ctx, 0.5, w)
}

export interface Mezcla {
  readonly ctx: BaseAudioContext
  readonly bus: Record<Bus, GainNode>
  readonly eco: GainNode
  /** For a send taken before its bus, so that volume 0 also silences the echo. */
  readonly ecos: Record<Bus, GainNode>
  readonly sala: GainNode
  silenciar(m: boolean): void
  volumen(g: Grupo, v: number): void
  agachar(segundos: number, db: number, cuando: number): void
  fondo(nivel: number, tapado: boolean): void
  lugar(pesos: Record<Espacio, number>): void
  pulso(): void
}

export function crearMezcla(ctx: BaseAudioContext, banco: Banco): Mezcla {
  const llave = ganancia(ctx, 1, ctx.destination)
  const suma = compresor(ctx, -15, 2.5, 0.012, 0.22, compresor(ctx, -5, 20, 0.002, 0.09, techo(ctx, llave)))
  const agacheMusica = ganancia(ctx, 1, suma), agacheAmbiente = ganancia(ctx, 1, suma), agacheMotores = ganancia(ctx, 1, suma)
  const tapa = ctx.createBiquadFilter(), fondo = ganancia(ctx, 1, agacheMusica)
  tapa.type = 'lowpass'
  tapa.frequency.value = ABIERTA
  tapa.connect(fondo)
  const kTapa = new Perilla(tapa.frequency, 0.12), kFondo = new Perilla(fondo.gain, 0.35)
  const bus = Object.fromEntries((Object.keys(NIVEL) as Bus[]).map((k) => [k, ganancia(ctx, NIVEL[k], k === 'musica' ? tapa : k === 'ambiente' || k === 'banda' ? agacheAmbiente : k === 'motores' ? agacheMotores : suma)])) as Record<Bus, GainNode>
  const eco = ganancia(ctx, 1), sala = ganancia(ctx, 1)
  const ecos = Object.fromEntries((Object.keys(NIVEL) as Bus[]).map((k) => [k, ganancia(ctx, 1, eco)])) as Record<Bus, GainNode>
  const vueltas = ESPACIOS.map((k) => ({ k, conv: ctx.createConvolver(), g: ganancia(ctx, k === 'calle' ? 1 : 0, suma) }))
  const salaMusica = ctx.createConvolver()
  for (const v of vueltas) v.conv.connect(v.g)
  salaMusica.connect(ganancia(ctx, 0.8, bus.musica))
  const perillas = vueltas.map((v) => new Perilla(v.g.gain, 0.5))
  // Each echo is loaded when it arrives from the workshop, during the loading screen: preparing one blocks for several milliseconds.
  for (const { id, conv, de } of [...vueltas.map((v) => ({ id: `ir/${v.k}`, conv: v.conv, de: eco })), { id: 'ir/sala', conv: salaMusica, de: sala }]) banco.alLlegar(id, (m) => { conv.buffer = m.buffer; de.connect(conv) })
  let hasta = 0, hondo = 0, futuros: { segundos: number; db: number; cuando: number }[] = []
  const agachar = (segundos: number, db: number, cuando: number) => {
    const ahora = ctx.currentTime
    if (cuando > ahora + 0.05) { futuros.push({ segundos, db, cuando }); return }
    if (ahora > hasta) hondo = 0
    if (ahora + segundos <= hasta && db <= hondo) return
    hasta = Math.max(hasta, ahora + segundos)
    hondo = Math.max(hondo, db)
    for (const [g, k] of [[agacheMusica.gain, 1], [agacheAmbiente.gain, 0.4], [agacheMotores.gain, 0.5]] as const) {
      g.cancelScheduledValues(ahora)
      g.setTargetAtTime(10 ** (-hondo * k / 20), ahora, 0.035)
      g.setTargetAtTime(1, hasta, 0.28)
    }
  }
  return {
    ctx, bus, eco, ecos, sala,
    silenciar: (m) => llave.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.025),
    volumen(g, v) {
      const nivel = v * v * SUAVE[g]
      for (const b of Object.keys(NIVEL) as Bus[]) {
        if (GRUPO[b] !== g) continue
        bus[b].gain.setTargetAtTime(NIVEL[b] * nivel, ctx.currentTime, 0.025)
        ecos[b].gain.setTargetAtTime(nivel, ctx.currentTime, 0.025)
      }
    },
    agachar,
    fondo(nivel, tapado) { kTapa.a(tapado ? 850 : ABIERTA, ctx.currentTime); kFondo.a(nivel * (tapado ? 0.75 : 1), ctx.currentTime) },
    lugar: (pesos) => perillas.forEach((p, i) => p.a(pesos[ESPACIOS[i]], ctx.currentTime)),
    pulso() {
      if (!futuros.length) return
      const llegan = futuros.filter((f) => f.cuando <= ctx.currentTime + 0.05)
      futuros = futuros.filter((f) => !llegan.includes(f))
      for (const f of llegan) agachar(f.segundos, f.db, ctx.currentTime)
    },
  }
}
