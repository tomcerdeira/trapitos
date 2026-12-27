import { type BarrioId, type Grupo, VOLUMEN } from '../rules'
import type { VentaId } from '../ventas'
import { Ambiente } from './ambiente'
import { type Banco, crearBanco } from './banco'
import { azar, SR } from './dsp'
import { type Lugar, type Oyente, Pileta, ubicar } from './espacio'
import { type Foco, Focos, type FocoName } from './focos'
import { type Bus, crearMezcla, GRUPO, type Mezcla } from './mezcla'
import { Motores } from './motores'
import { type Animo, Musica } from './musica'

interface Listener { x: number; z: number; yaw: number }
export interface Emitter { id: number; x: number; z: number; speed: number; kind: 'auto' | 'bondi' | 'moto' }
export interface Sound {
  unlock(): void
  setMuted(m: boolean): void
  setVolume(g: Grupo, v: number): void
  update(dt: number, l: Listener, traffic: readonly Emitter[], s: { hours: number; rain: number; indoors?: boolean; altitude: number; crowd: number; tension: number; match: number; menu?: boolean }): void
  /** `amount`: strength (crash, hit, steps), upgrade level (mate, silba, trapazo, chamuyo), closeness 0-1 (sensor), streak (good, clavado), 3 or more = "dale, dale, daaale", km (thunder with no place). */
  play(name: SfxName, at?: { x: number; z: number }, amount?: number, wait?: number): void
  loop(name: FocoName, at: { x: number; z: number }, level?: number): Foco
  music(mood: Animo): void
  place(id: BarrioId): void
  engine(on: { rpm: number; load: number } | null): void
}

interface Def { gan: number; bus?: Bus; cerca?: number; eco?: number; vaiven?: number; agacha?: readonly [number, number]; pausa?: number; canta?: boolean; fuerza?: boolean; nivel?: boolean }
const DEFS = {
  pasoVereda: { gan: 0.26, vaiven: 0.12, eco: 0.1, pausa: 0.09, fuerza: true }, pasoCalle: { gan: 0.26, vaiven: 0.12, eco: 0.08, pausa: 0.09, fuerza: true },
  silbido: { gan: 0.2, bus: 'voces', cerca: 9, eco: 0.42, vaiven: 0.04, agacha: [0.7, 6] },
  dale: { gan: 0.62, bus: 'voces', cerca: 7, eco: 0.2, vaiven: 0.05, agacha: [0.35, 5], pausa: 0.16 }, ahi: { gan: 0.72, bus: 'voces', cerca: 8, eco: 0.26, vaiven: 0.03, agacha: [0.6, 7] }, quebra: { gan: 0.66, bus: 'voces', cerca: 7, eco: 0.22, vaiven: 0.04, agacha: [0.5, 5], pausa: 0.25 },
  bocina: { gan: 0.4, cerca: 7, eco: 0.3, vaiven: 0.08 }, bocinaBondi: { gan: 0.5, cerca: 9, eco: 0.35, vaiven: 0.03 },
  freno: { gan: 0.16, cerca: 6, eco: 0.2, vaiven: 0.1, pausa: 0.3 }, chirrido: { gan: 0.34, cerca: 7, eco: 0.25, vaiven: 0.08, pausa: 0.25, fuerza: true },
  choque: { gan: 1, cerca: 9, eco: 0.3, vaiven: 0.06, agacha: [0.9, 6], fuerza: true }, toque: { gan: 0.6, cerca: 6, eco: 0.14, vaiven: 0.1, pausa: 0.12, fuerza: true },
  alarma: { gan: 0.26, cerca: 7, eco: 0.3 }, puerta: { gan: 0.5, cerca: 6, eco: 0.14, vaiven: 0.07 },
  carta: { gan: 0.5, vaiven: 0.08, eco: 0.12 }, reparte: { gan: 0.4, eco: 0.12 }, mesazo: { gan: 0.6, vaiven: 0.05, eco: 0.3 },
  reja: { gan: 0.7, cerca: 8, eco: 0.5, agacha: [1.2, 5] }, esposas: { gan: 0.5, cerca: 6, eco: 0.12 },
  moneda: { gan: 0.34, vaiven: 0.06, eco: 0.08 }, billete: { gan: 0.4, vaiven: 0.1, eco: 0.05 },
  clavado: { gan: 0.6, bus: 'ui', eco: 0.1, agacha: [0.9, 6], canta: true }, bien: { gan: 0.5, bus: 'ui', eco: 0.1, canta: true }, mal: { gan: 0.4, bus: 'ui', eco: 0.08, agacha: [0.7, 5] },
  latigo: { gan: 0.8, cerca: 6, eco: 0.3, vaiven: 0.08 }, golpe: { gan: 0.62, cerca: 6, eco: 0.14, vaiven: 0.12, fuerza: true },
  sirena: { gan: 0.3, cerca: 12, eco: 0.4 }, ladrido: { gan: 0.5, cerca: 7, eco: 0.25, vaiven: 0.1 },
  trueno: { gan: 1.7, eco: 0.3, vaiven: 0.1, agacha: [1.6, 5] }, gol: { gan: 0.95, bus: 'voces', cerca: 60, eco: 0.35, agacha: [3, 9] },
  whoosh: { gan: 0.4, vaiven: 0.12, eco: 0.05, pausa: 0.08, fuerza: true }, vuelo: { gan: 0.55 },
  uiTap: { gan: 0.5, bus: 'ui' }, uiAbrir: { gan: 0.36, bus: 'ui' }, uiCerrar: { gan: 0.34, bus: 'ui' }, compra: { gan: 0.42, bus: 'ui', eco: 0.05 }, telefono: { gan: 0.34, bus: 'ui', agacha: [1.7, 4] },
  ovni: { gan: 0.5, cerca: 30, eco: 0.5, agacha: [3.5, 7] }, sensor: { gan: 0.17, bus: 'ui', pausa: 0.05 }, paloma: { gan: 0.4, cerca: 5, eco: 0.15, vaiven: 0.08 }, persiana: { gan: 0.5, cerca: 7, eco: 0.25, vaiven: 0.05 },
  limpiavidrios: { gan: 0.32, cerca: 6, eco: 0.08, vaiven: 0.12, pausa: 0.2 }, ofrecer: { gan: 0.4, bus: 'ui', eco: 0.08 }, venta: { gan: 0.32, cerca: 7, eco: 0.06, vaiven: 0.06 },
  ropa: { gan: 0.42, eco: 0.06, vaiven: 0.08 }, pregon: { gan: 0.5, bus: 'voces', cerca: 8, eco: 0.26, vaiven: 0.07, agacha: [0.8, 5], pausa: 0.6 },
  rayon: { gan: 0.3, cerca: 6, eco: 0.1, vaiven: 0.1, pausa: 0.2 }, vidrio: { gan: 0.7, cerca: 7, eco: 0.2, vaiven: 0.08 }, estallido: { gan: 0.9, cerca: 8, eco: 0.3, vaiven: 0.05, agacha: [0.7, 5] },
  desinfla: { gan: 0.42, cerca: 6, eco: 0.06, vaiven: 0.1 }, desplome: { gan: 0.85, cerca: 7, eco: 0.18, vaiven: 0.1 }, pis: { gan: 0.26, cerca: 5, eco: 0.1, vaiven: 0.06, pausa: 0.3 },
  reclamo: { gan: 0.46, bus: 'voces', cerca: 7, eco: 0.16, vaiven: 0.05, agacha: [0.8, 5] }, ternura: { gan: 0.36, bus: 'voces', cerca: 6, eco: 0.1, vaiven: 0.05, agacha: [0.8, 5] },
  apagon: { gan: 0.6, eco: 0.3, agacha: [1, 8] },
  cosa: { gan: 0.42, cerca: 6, eco: 0.07, vaiven: 0.06 },
  cebar: { gan: 0.3, cerca: 5, eco: 0.05, vaiven: 0.06 }, mate: { gan: 0.32, cerca: 5, eco: 0.05, vaiven: 0.03, nivel: true }, silba: { gan: 0.28, cerca: 9, eco: 0.42, vaiven: 0.03, agacha: [0.7, 6], nivel: true },
  trapazo: { gan: 0.8, cerca: 6, eco: 0.3, vaiven: 0.08, nivel: true }, chamuyo: { gan: 0.5, bus: 'voces', cerca: 7, eco: 0.14, vaiven: 0.05, pausa: 0.8, nivel: true },
  pasoCharco: { gan: 0.3, vaiven: 0.14, eco: 0.08, pausa: 0.09, fuerza: true }, chillaSuela: { gan: 0.14, vaiven: 0.12, eco: 0.1, pausa: 0.4 },
  cono: { gan: 0.42, cerca: 6, eco: 0.12, vaiven: 0.08 }, parlante: { gan: 0.42, cerca: 6, eco: 0.1 }, fuego: { gan: 0.42, cerca: 6, eco: 0.08, vaiven: 0.06 }, vueltaChori: { gan: 0.36, cerca: 5, eco: 0.06, vaiven: 0.1 }, silla: { gan: 0.36, cerca: 6, eco: 0.08, vaiven: 0.08 },
  obturador: { gan: 0.6, cerca: 6, eco: 0.08, vaiven: 0.06, pausa: 0.06 }, caja: { gan: 0.42, bus: 'ui', eco: 0.08 }, objetivo: { gan: 0.5, bus: 'ui', eco: 0.12, agacha: [1, 5] }, conquista: { gan: 0.6, bus: 'ui', eco: 0.3, agacha: [2.4, 9] },
  corneta: { gan: 0.4, cerca: 9, eco: 0.35, vaiven: 0.06 }, bocinaLimo: { gan: 0.42, cerca: 9, eco: 0.35, vaiven: 0.02 }, handy: { gan: 0.42, cerca: 8, eco: 0.08, vaiven: 0.03 },
  aplauso: { gan: 0.42, cerca: 9, eco: 0.2, vaiven: 0.05 }, copas: { gan: 0.3, cerca: 6, eco: 0.14, vaiven: 0.1 }, martillo: { gan: 0.4, cerca: 9, eco: 0.35, vaiven: 0.06 }, maullido: { gan: 0.34, cerca: 6, eco: 0.14, vaiven: 0.12, pausa: 1 }, mueble: { gan: 0.42, cerca: 7, eco: 0.16, vaiven: 0.12 },
  fafafa: { gan: 0.6, cerca: 6, eco: 0.06, vaiven: 0.04, agacha: [1.2, 5] }, mareo: { gan: 0.5, bus: 'ui', eco: 0.4, agacha: [2.5, 8] },
  noArranca: { gan: 0.4, cerca: 8, eco: 0.2, vaiven: 0.06 }, aviso: { gan: 0.34, bus: 'ui', eco: 0.2 }, aire: { gan: 0.44, cerca: 8, eco: 0.2, vaiven: 0.06 },
  cantito: { gan: 0.5, bus: 'voces', cerca: 10, eco: 0.3, vaiven: 0.03, pausa: 1 }, risas: { gan: 0.4, bus: 'voces', cerca: 8, eco: 0.2, vaiven: 0.06, pausa: 1 }, esfuerzo: { gan: 0.4, bus: 'voces', cerca: 7, eco: 0.12, vaiven: 0.1, pausa: 0.4 },
} as const satisfies Record<string, Def>
export type SfxName = Exclude<keyof typeof DEFS, 'cosa'> | `cosa/${VentaId}`
const YA_SUENAN: Readonly<Record<string, string>> = { 'cosa/cafe': 'cafe', 'cosa/vidrios': 'rociador' }
const defDe = (n: SfxName): Def => DEFS[n.startsWith('cosa/') ? 'cosa' : n as keyof typeof DEFS]

class Nucleo {
  readonly mezcla: Mezcla
  readonly musica: Musica
  readonly motores: Motores
  readonly focos: Focos
  private readonly ambiente: Ambiente
  private readonly piletas: Record<'efectos' | 'voces' | 'ui', Pileta>
  private readonly oyente: Oyente = { x: 0, z: 0, yaw: 0, altura: 0 }
  private readonly l: Lugar = { dist: 0, pan: 0, gan: 1, corte: 18000, eco: 0 }
  private readonly r = azar(7)
  private readonly ultimo = new Map<SfxName, { cual: number; t: number }>()
  private volumenes = VOLUMEN
  constructor(ctx: BaseAudioContext, private readonly banco: Banco) {
    const m = this.mezcla = crearMezcla(ctx, banco)
    this.piletas = { efectos: new Pileta(m, 'efectos', 14), voces: new Pileta(m, 'voces', 5), ui: new Pileta(m, 'ui', 5) }
    const lejanos = new Pileta(m, 'ambiente', 8)
    this.musica = new Musica(m, banco)
    this.focos = new Focos(m, banco, this.musica)
    this.motores = new Motores(m, banco, this.piletas.efectos)
    this.ambiente = new Ambiente(m, banco, lejanos)
  }
  update(dt: number, l: Listener, trafico: readonly Emitter[], s: Parameters<Sound['update']>[3]) {
    Object.assign(this.oyente, { x: l.x, z: l.z, yaw: l.yaw, altura: s.altitude })
    this.mezcla.pulso()
    this.motores.update(dt, this.oyente, trafico)
    this.focos.update(dt, this.oyente)
    this.musica.update(s.tension, !!s.menu)
    this.ambiente.update(dt, this.oyente, s, this.musica.barrio)
  }
  volumen(g: Grupo, v: number) {
    const sano = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1
    this.volumenes = { ...this.volumenes, [g]: sano }
    this.mezcla.volumen(g, sano)
  }
  play(nombre: SfxName, at?: { x: number; z: number }, cuanto?: number, espera = 0) {
    const d = defDe(nombre), t = this.mezcla.ctx.currentTime, bus = d.bus === 'ui' || d.bus === 'voces' ? d.bus : 'efectos', previo = this.ultimo.get(nombre)
    if (previo && t - previo.t < (d.pausa ?? 0.03)) return
    if (!this.volumenes[GRUPO[bus]]) return // or a sound that nobody hears lowers the music
    const l = at && ubicar(this.oyente, at.x, at.z, this.l, d.cerca)
    const km = nombre === 'trueno' ? (l ? l.dist / 1000 : cuanto ?? 0.4) : 0
    const grupo = nombre === 'dale' && (cuanto ?? 0) >= 3 ? 'daleTriple' : km > 1.2 ? 'truenoLejos' : d.nivel ? `${nombre}/${cuanto ?? 1}` : YA_SUENAN[nombre] ?? nombre
    const ids = this.banco.get(grupo) ? [grupo] : this.banco.variantes(d.nivel ? `${grupo}/` : grupo)
    if (!ids.length) return
    let cual = Math.floor(this.r() * ids.length)
    if (cual === previo?.cual) cual = (cual + 1) % ids.length
    this.ultimo.set(nombre, { cual, t })
    const fuerza = d.fuerza ? Math.max(0.12, Math.min(1.25, cuanto ?? 1)) : 1
    let tono = 1 + (this.r() - 0.5) * (d.vaiven ?? 0)
    if (d.canta) tono = 2 ** (Math.min(8, Math.max(0, cuanto ?? 0)) / 12)
    if (nombre === 'sensor') tono = 0.95 + 0.6 * Math.max(0, Math.min(1, cuanto ?? 0))
    const demora = espera + Math.min(9, km * 1000 / 343), cerca = km ? 1 / (1 + km * 0.7) : l?.gan ?? 1
    this.piletas[bus].tirar(this.banco.get(ids[cual]), {
      gan: d.gan * cerca * fuerza ** 1.2, pan: l?.pan, tono, demora, eco: Math.max(d.eco ?? 0, l && d.eco ? l.eco * 0.8 : 0) * (d.bus === 'ui' ? 0.5 : 1),
      corte: Math.min(km ? 9000 / (1 + km * 2.2) : l?.corte ?? 18000, d.fuerza ? 3500 + 15000 * fuerza : 18000),
    })
    if (d.agacha && cerca > 0.25) this.mezcla.agachar(d.agacha[0], d.agacha[1], t + demora)
  }
}

/** 15 ms cushion, about 50 in total: with 'interactive' it was 3 and any load cut the sound; with 40 the delay is noticeable. Convolution needs the echo and the context to have the same rate, and some sound cards run at 88 or 96 kHz. */
const abrirContexto = () => new AudioContext({ latencyHint: 0.015, sampleRate: SR })

export function createSound(offline?: { ctx: BaseAudioContext; banco: Banco }): Sound & { readonly nucleo: Nucleo; readonly listo: Promise<void> } {
  const banco = offline?.banco ?? crearBanco(), vivo = offline ? null : abrirContexto()
  const nucleo = new Nucleo(offline?.ctx ?? vivo!, banco)
  let abierto = false, mudo = false
  if (vivo) document.addEventListener('visibilitychange', () => { if (abierto) void (document.hidden ? vivo.suspend() : vivo.resume()) })
  return {
    nucleo, listo: banco.listo,
    unlock() { abierto = true; if (vivo && vivo.state !== 'running') void vivo.resume() },
    setMuted(m) { mudo = m; nucleo.mezcla.silenciar(m) },
    setVolume(g, v) { nucleo.volumen(g, v) },
    update(dt, l, trafico, s) { if (!vivo || vivo.state === 'running') nucleo.update(dt, l, trafico, s) },
    play(nombre, at, cuanto, espera) { if (!mudo && (!vivo || vivo.state === 'running')) nucleo.play(nombre, at, cuanto, espera) },
    loop: (nombre, at, nivel) => nucleo.focos.poner(nombre, at, nivel),
    music(m) { nucleo.musica.poner(m) },
    place(id) { nucleo.musica.mudar(id) },
    engine(on) { nucleo.motores.conductor(on) },
  }
}
