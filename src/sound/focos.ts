import type { Banco } from './banco'
import { type Lugar, type Oyente, ubicar } from './espacio'
import { ganancia, type Mezcla, Perilla } from './mezcla'
import type { Musica } from './musica'
import type { Banda } from './temas'

const PASO = 0.1
const CAMAS_LIMIT = 5
const CALLA_SECONDS = 0.8

interface Def { gan: number; cerca: readonly number[]; cama?: string; banda?: Banda; corte?: readonly number[]; piso?: readonly number[] }
const FOCOS = {
  brasa: { cama: 'brasa', gan: 0.5, cerca: [3.5] }, jadeo: { cama: 'jadeo', gan: 0.42, cerca: [2.5] }, murmullo: { cama: 'murmullo', gan: 0.7, cerca: [5] }, relator: { cama: 'radio/relator', gan: 0.5, cerca: [4] },
  parlante: { banda: 'cumbia', gan: 0.7, cerca: [3, 5], corte: [1900, 4200], piso: [420, 200] }, boliche: { banda: 'fiesta', gan: 0.72, cerca: [7], piso: [60] },
  tango: { banda: 'tango', gan: 1, cerca: [7] }, folclore: { banda: 'folclore', gan: 1, cerca: [8] }, vals: { banda: 'vals', gan: 0.9, cerca: [7] },
  fiesta: { banda: 'fiesta', gan: 0.8, cerca: [8], piso: [90] }, murga: { banda: 'murga', gan: 1, cerca: [8] }, comparsa: { banda: 'comparsa', gan: 1, cerca: [9] },
} as const satisfies Record<string, Def>
export type FocoName = keyof typeof FOCOS
export interface Foco { stop(): void }

interface Puesto { def: Def; nivel: number; at: { x: number; z: number }; lugar: Lugar }
interface Voz { fuente: AudioBufferSourceNode; pan: StereoPannerNode; gan: Perilla; lado: Perilla; corte: Perilla }

export class Focos {
  private puestos: readonly Puesto[] = []
  private readonly voces = new Map<Puesto, Voz>()
  private reloj = PASO
  constructor(private readonly m: Mezcla, private readonly b: Banco, private readonly musica: Musica) {}

  poner(nombre: FocoName, at: { x: number; z: number }, nivel = 1): Foco {
    const p: Puesto = { def: FOCOS[nombre], nivel, at, lugar: { dist: 0, pan: 0, gan: 0, corte: 0, eco: 0 } }
    this.puestos = [...this.puestos, p]
    return { stop: () => { this.puestos = this.puestos.filter((x) => x !== p) } }
  }
  update(dt: number, o: Oyente) {
    this.reloj += dt
    if (this.reloj < PASO) return
    this.reloj = 0
    for (const p of this.puestos) ubicar(o, p.at.x, p.at.z, p.lugar, segun(p.def.cerca, p.nivel))
    const cercanos = [...this.puestos].sort((x, y) => y.lugar.gan - x.lugar.gan), banda = cercanos.find((p) => p.def.banda)
    this.musica.escuchar(banda ? { banda: banda.def.banda!, lugar: banda.lugar, nivel: banda.def.gan, corte: segun(banda.def.corte, banda.nivel) ?? 18000, piso: segun(banda.def.piso, banda.nivel) ?? 40 } : null)
    const suenan = cercanos.filter((p) => p.def.cama && p.lugar.gan > 0.03).slice(0, CAMAS_LIMIT)
    for (const [p, v] of this.voces) if (!suenan.includes(p)) this.callar(p, v)
    for (const p of suenan) this.sonar(p)
  }
  private callar(p: Puesto, { fuente, pan, gan }: Voz) {
    const t = this.m.ctx.currentTime
    gan.a(0, t)
    fuente.stop(t + CALLA_SECONDS)
    fuente.onended = () => pan.disconnect()
    this.voces.delete(p)
  }
  private sonar(p: Puesto) {
    const t = this.m.ctx.currentTime, v = this.voces.get(p) ?? this.abrir(p)
    if (!v) return
    v.gan.a(p.def.gan * p.lugar.gan, t)
    v.lado.a(p.lugar.pan, t)
    v.corte.a(p.lugar.corte, t)
  }
  private abrir(p: Puesto): Voz | null {
    const mu = this.b.get(p.def.cama!)
    if (!mu) return null
    const { ctx, bus } = this.m, pan = ctx.createStereoPanner(), g = ganancia(ctx, 0, pan), filtro = ctx.createBiquadFilter(), fuente = ctx.createBufferSource()
    pan.connect(bus.ambiente)
    filtro.type = 'lowpass'
    filtro.connect(g)
    fuente.buffer = mu.buffer
    fuente.loop = true
    fuente.connect(filtro)
    fuente.start(ctx.currentTime, Math.random() * mu.buffer.duration)
    const v: Voz = { fuente, pan, gan: new Perilla(g.gain, 0.15), lado: new Perilla(pan.pan, 0.12), corte: new Perilla(filtro.frequency, 0.2) }
    this.voces.set(p, v)
    return v
  }
}
function segun(xs: readonly number[], nivel: number): number
function segun(xs: readonly number[] | undefined, nivel: number): number | undefined
function segun(xs: readonly number[] | undefined, nivel: number) { return xs?.[Math.min(xs.length, nivel) - 1] }
