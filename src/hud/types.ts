import type { GameId } from '../online/socket'
import type { Autor } from '../autores'
import type { Barrio, BarrioId, CarPlan, DailyResult, Grupo, Leccion, Price, Save, SelfUp, SpotUp, Stats, Volumen } from '../rules'
import type { Lugar, Orden } from '../imperio'
import type { Llamado } from '../sabor'
import type { Meta, RopaId } from '../ropa'
import type { ProductoId } from '../kiosco'
import type { BotinId, CosaId } from '../ventas'
import type { Vec2 } from '../core/types'
import type { Carta, Jugada, Mano, Quien } from '../truco'
import type { Input } from '../core/inputTypes'
import type { PhotoPartner } from '../people/types'
import type { GuideState } from '../cars/types'

export interface Blip { x: number; z: number; kind: 'lugar' | 'busca' | 'cliente' | 'chorro' | 'policia' | 'grua' | 'mision' | 'jefe' | 'kiosco' | 'novia' | 'objeto' }
export interface HudState {
  money: number
  hours: number
  heat: 0 | 1 | 2 | 3
  street: string
  barrio: string
  combo: number
  prompts: { action: import('../core/inputTypes').Action; label: string; thumb?: true }[]
  objective: string | null
  meta?: Meta | null
  news?: { telefono: boolean; mapa: boolean }
  phoneless?: boolean
  guide: (GuideState & { perfect: number; side?: 1 | -1; view?: 1 | -1 }) | null
  /** Without damage you are still on foot, on the way to the car. */
  trip?: { left: number; total: number; meters: number; damage?: number; turn?: { side: 1 | -1 | 0; meters: number; street: string } } | null
  pee?: { full: number; peeing: boolean; watched: boolean } | null
  enojo?: number | null
  energy?: number | null
  /** What the phone shows right now: a call to answer, or a message when it says something. note: how the caller feels about you. */
  call?: { who: string; says?: string; note?: string } | null
}
export interface Marker {
  id: string
  x: number
  y: number
  kind: Blip['kind']
  label?: string
  /** A small picture instead of a colored shape. */
  image?: string
  dist?: number
  visible?: boolean
  /** Behind the camera (projected z > 1): x and y come out mirrored and the HUD corrects them. */
  behind?: boolean
}
export type SelfiePose = 'selfieBeso' | 'selfieFuerza' | 'selfieSaludo' | 'selfieTrapo' | 'selfiePulgar' | 'selfieDedos'
export type Controls = 'teclado' | 'tactil'
export interface PauseActions { resume(): void; mute(): boolean; title(): void; credits(): void; volume: Volumen; tune(g: Grupo, v: number, done: boolean): void; muted?: boolean; tutorial?: { active: boolean; toggle(): void }; online?: GameId }
export type LessonId = 'mover' | 'silbar' | 'guiar' | 'frenar' | 'precio' | Leccion
export interface PriceAsk { plan: CarPlan; amounts: Record<Exclude<Price, 'partido'>, number> & { partido?: number }; seconds: number }
export interface Medida { at: number; from: number; to: number }
export interface Tarea { text: string; part: number; left: number; gauge?: Medida }
export interface OfferAsk { title?: string; options: { name: string; price?: number; pic?: BotinId }[]; seconds: number; valid?: () => boolean }
export type Compra = 'self' | 'spot' | 'ropa' | 'cosa' | 'gente'
export interface Mesa {
  puntos: readonly [number, number]
  mano: string
  ronda: number
  reparte: Quien
  vale: number
  dadas: readonly Carta[]
  mias: readonly Carta[]
  mesa: Mano['mesa']
  vueltas: readonly (Quien | null)[]
  dice: { de: Quien; line: string; fuerte: boolean } | null
  aviso: string | null
  tiro: boolean
  cantos: readonly { label: string; note?: string; jugada: Jugada }[]
}
/** 'charla' is small talk: it never waits and never covers another line. 'ya' shows at once and drops the rest. */
export type Turn = 'charla' | 'ya'
export interface Hud {
  mount(input: Input): void
  set(s: HudState): void
  minimap(center: Vec2, yaw: number, blips: readonly Blip[], route?: readonly Vec2[]): void
  markers(list: readonly Marker[]): void
  visible(on: boolean): void
  /** `online` is the menu of a mini game: it does not stop, and `title` leaves it. */
  pause(a: PauseActions | null, controls?: Controls): void
  lesson(id: LessonId | null): void
  loading(f: number, text: string): void
  loadFailed(e: unknown): void
  title(on: boolean, save: Save, reto: number | null, a: { play(): void; daily(): void; credits(): void; updates(): void; mute(): void }): void
  cityMap(save: Save, a: { select(id: BarrioId): void; travel(id: BarrioId): void; shop(id: BarrioId): void; crew(id: BarrioId): void; close(): void; here: BarrioId; at?: BarrioId } | null): void
  placeBarrios(at: (id: BarrioId) => { x: number; y: number; visible: boolean }): void
  askPrice(q: PriceAsk): Promise<Price>
  offer(q: OfferAsk): Promise<number | null>
  tarea(t: Tarea | null): void
  say(who: string, text: string, seconds?: number, turn?: Turn): boolean
  shout(text: string, tone: 'bien' | 'mal' | 'plata' | 'neutro' | 'meta', sub?: string, turn?: 'ya'): void
  choice(title: string, text: string, options: string[], by?: readonly Autor[]): Promise<number>
  phone(save: Save, barrio: Barrio, a: { buy(group: Compra, id: SelfUp | SpotUp | RopaId | CosaId): void; wear(id: RopaId): void; order(o: Orden): void; fight(l: Lugar): void; call(c: Llamado): void; map(): void; photo(): void; close(): void }, open?: Compra): void
  kiosco(s: { money: number; energy: number; barrio: Barrio }, a: { buy(id: ProductoId): void; close(): void }): void
  dayEnd(r: { stats: Stats; day: number; night: number; news: readonly string[]; card: HTMLCanvasElement }, a: { share(): Promise<string>; tweet(): void; next(): void; daily?(): void }): void
  daily(r: { n: number; cms: (number | null)[] | null; card: HTMLCanvasElement | null; prize: number; past: readonly DailyResult[] }, a: { start(): void; share(): Promise<string>; tweet(): void; close(): void }): void
  credits(): void
  updates(): void
  news(a: { play(): void; close(): void }): void
  thanks(): void
  welcome(a: { start(): void; skip(): void }): void
  cine: { open(on: boolean): void; film(on: boolean): void; dark(k: number): void; flash(): void; title(big: string | null, small?: string): void; say(who: string, line: string | null): void }
  mesa(m: Mesa | null, pick?: (j: Jugada) => void): void
  tele(s: { score: string; inside: string; goal: string | null } | null, leave?: () => void): void
  photo(on: boolean, a: { shoot(): void; close(): void; selfie?(pose: SelfiePose | null, partner?: PhotoPartner | null): void }): void
  shot(card: HTMLCanvasElement, a: { share(): Promise<string>; tweet(): Promise<boolean>; save(): void; again(): void }): void
  close(): void
  readonly open: boolean
}
