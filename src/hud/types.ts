import type { Barrio, BarrioId, CarPlan, Leccion, Price, Save, SelfUp, SpotUp, Stats } from '../rules'
import type { Meta, RopaId } from '../ropa'
import type { BotinId, CosaId } from '../ventas'
import type { Vec2 } from '../core/types'
import type { Input } from '../core/inputTypes'
import type { GuideState } from '../cars/types'

export interface Blip { x: number; z: number; kind: 'lugar' | 'busca' | 'cliente' | 'chorro' | 'policia' | 'grua' | 'mision' | 'jefe' | 'kiosco' | 'novia' }
export interface HudState {
  money: number
  today: number
  hours: number
  heat: 0 | 1 | 2 | 3
  street: string
  barrio: string
  combo: number
  /** Action available right now, for example { action: 'silbar', label: 'Silbar' }. */
  prompts: { action: import('../core/inputTypes').Action; label: string }[]
  objective: string | null
  /** The next barrio and how far it is. */
  meta?: Meta | null
  /** There is something new to buy or take over. */
  news?: { telefono: boolean; mapa: boolean }
  guide: (GuideState & { perfect: number; side?: 1 | -1; view?: 1 | -1 }) | null
  /** Driving errand: seconds left and total, metres to the destination, damage from 0 to 1. */
  trip?: { left: number; total: number; meters: number; damage: number } | null
  /** Bladder from 0 to 1. `watched`: someone is close enough to see. */
  pee?: { full: number; peeing: boolean; watched: boolean } | null
  /** How angry the girlfriend is, from 0 to 1. */
  enojo?: number | null
}
/** Marker already projected to pixels by the caller, even if it falls outside the screen. */
export interface Marker {
  id: string
  x: number
  y: number
  kind: Blip['kind']
  label?: string
  dist?: number
  /** false: out of frame. The important ones move to the edge with an arrow, the rest are not drawn. */
  visible?: boolean
  /** Behind the camera (projected z > 1): x and y come out mirrored and the HUD corrects them. */
  behind?: boolean
}
export type SelfiePose = 'selfieTrapo' | 'selfiePulgar' | 'selfieDedos'
export type Controls = 'teclado' | 'tactil'
/** `mute` changes the sound and returns whether it ended up muted. `muted` is the state on opening. */
export interface PauseActions { resume(): void; mute(): boolean; title(): void; credits(): void; muted?: boolean; tutorial?: { active: boolean; toggle(): void } }
export type LessonId = 'mover' | 'silbar' | 'guiar' | 'frenar' | 'precio' | Leccion
export interface PriceAsk { plan: CarPlan; amounts: Record<Exclude<Price, 'partido'>, number> & { partido?: number }; seconds: number }
export interface OfferAsk { title?: string; options: { name: string; /** Without prices they are things to say. */ price?: number; pic?: BotinId }[]; seconds: number; valid?: () => boolean }
export type Compra = 'self' | 'spot' | 'ropa' | 'cosa'
export interface Hud {
  mount(input: Input): void
  set(s: HudState): void
  /** `route`: path to follow in metres, in order. With a route the minimap zooms out. */
  minimap(center: Vec2, yaw: number, blips: readonly Blip[], route?: readonly Vec2[]): void
  markers(list: readonly Marker[]): void
  /** Shows or hides with a fade everything used to play: minimap, money, notices, markers, subtitles and touch buttons. */
  visible(on: boolean): void
  /** Pause panel. null closes it. Without `controls` it uses whatever the player touched last. */
  pause(a: PauseActions | null, controls?: Controls): void
  /** A short hint next to the action. null removes it. It can be called every frame. */
  lesson(id: LessonId | null): void
  loading(f: number, text: string): void
  loadFailed(e: unknown): void
  title(on: boolean, save: Save, reto: number | null, a: { play(): void; daily(): void; credits(): void; updates(): void; mute(): void }): void
  /** `shop` opens the clothes on the phone; `at` is the barrio selected when it opens. */
  cityMap(save: Save, a: { select(id: BarrioId): void; travel(id: BarrioId): void; shop(id: BarrioId): void; hire(id: BarrioId): void; close(): void; at?: BarrioId } | null): void
  placeBarrios(at: (id: BarrioId) => { x: number; y: number; visible: boolean }): void
  askPrice(q: PriceAsk): Promise<Price>
  /** Chosen index, or null if nothing was offered. */
  offer(q: OfferAsk): Promise<number | null>
  say(who: string, text: string, seconds?: number): void
  /** Large, short text: "¡Clavado!", "+$4.500". */
  shout(text: string, tone: 'bien' | 'mal' | 'plata' | 'neutro', sub?: string): void
  choice(title: string, text: string, options: string[]): Promise<number>
  phone(save: Save, barrio: Barrio, a: { buy(group: Compra, id: SelfUp | SpotUp | RopaId | CosaId): void; wear(id: RopaId): void; map(): void; photo(): void; close(): void }, open?: Compra): void
  dayEnd(r: { stats: Stats; day: number; money: number; helpers: number; meta: Meta | null; known: boolean; rank: string; card: HTMLCanvasElement }, a: { share(): Promise<string>; tweet(): void; next(): void }): void
  daily(r: { n: number; cms: (number | null)[] | null; card: HTMLCanvasElement | null }, a: { start(): void; share(): Promise<string>; tweet(): void; close(): void }): void
  credits(): void
  updates(): void
  news(a: { play(): void; close(): void }): void
  welcome(a: { start(): void; skip(): void }): void
  tele(s: { score: string; inside: string; goal: string | null } | null, leave?: () => void): void
  /** Without `selfie` there is no front camera. null goes back to the normal one. */
  photo(on: boolean, a: { shoot(): void; close(): void; selfie?(pose: SelfiePose | null): void }): void
  /** The picture just taken. `tweet` returns whether the picture was copied. */
  shot(card: HTMLCanvasElement, a: { share(): Promise<string>; tweet(): Promise<boolean>; save(): void; again(): void }): void
  close(): void
  readonly open: boolean
}
