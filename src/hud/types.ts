import type { Barrio, BarrioId, CarPlan, Price, Save, SelfUp, SpotUp, Stats } from '../rules'
import type { RopaId } from '../ropa'
import type { CosaId } from '../ventas'
import type { Vec2 } from '../core/types'
import type { Input } from '../core/inputTypes'
import type { GuideState } from '../cars/types'

export interface Blip { x: number; z: number; kind: 'lugar' | 'busca' | 'cliente' | 'chorro' | 'policia' | 'grua' | 'mision' | 'jefe' | 'kiosco' }
export interface HudState {
  money: number
  today: number
  hours: number
  heat: 0 | 1 | 2 | 3
  street: string
  barrio: string
  combo: number
  /** Acción que se puede hacer ahora, por ejemplo { action: 'silbar', label: 'Silbar' }. */
  prompts: { action: import('../core/inputTypes').Action; label: string }[]
  objective: string | null
  /** Hay algo nuevo que se puede comprar o copar. */
  news?: { telefono: boolean; mapa: boolean }
  guide: (GuideState & { perfect: number; side?: 1 | -1; view?: 1 | -1 }) | null
  /** Mandado al volante: segundos que quedan y totales, metros hasta el destino, daño de 0 a 1. */
  trip?: { left: number; total: number; meters: number; damage: number } | null
}
/** Marcador ya proyectado a píxeles por quien llama, aunque caiga fuera de la pantalla. */
export interface Marker {
  id: string
  x: number
  y: number
  kind: Blip['kind']
  label?: string
  dist?: number
  /** false: fuera de cuadro. Los importantes pasan al borde con una flecha, el resto no se dibuja. */
  visible?: boolean
  /** Detrás de la cámara (z proyectada > 1): x, y salen espejados y el HUD los corrige. */
  behind?: boolean
}
export type Controls = 'teclado' | 'tactil'
/** `mute` cambia el sonido y devuelve si quedó mudo. `muted` es el estado al abrir. */
export interface PauseActions { resume(): void; mute(): boolean; title(): void; credits(): void; muted?: boolean }
export type LessonId = 'mover' | 'silbar' | 'guiar' | 'frenar' | 'precio' | 'celu' | 'ofrecer'
export interface PriceAsk { plan: CarPlan; amounts: Record<Price, number>; seconds: number }
export interface OfferAsk { options: { name: string; price: number }[]; seconds: number }
export type Compra = 'self' | 'spot' | 'ropa' | 'cosa'
export interface Hud {
  mount(input: Input): void
  set(s: HudState): void
  /** `route`: camino a seguir en metros, en orden. Con camino el mapita se aleja. */
  minimap(center: Vec2, yaw: number, blips: readonly Blip[], route?: readonly Vec2[]): void
  markers(list: readonly Marker[]): void
  /** Muestra u oculta con un fundido todo lo de jugar: mapita, plata, avisos, marcadores, subtítulos y botones táctiles. */
  visible(on: boolean): void
  /** Panel de pausa. null lo cierra. Sin `controls` usa lo último que tocó el jugador. */
  pause(a: PauseActions | null, controls?: Controls): void
  /** Una pista corta al lado de la acción. null la saca. Se puede llamar en cada cuadro. */
  lesson(id: LessonId | null): void
  loading(f: number, text: string): void
  loadFailed(e: unknown): void
  title(on: boolean, save: Save, reto: number | null, a: { play(): void; daily(): void; credits(): void; mute(): void }): void
  cityMap(save: Save, a: { select(id: BarrioId): void; travel(id: BarrioId): void; close(): void } | null): void
  placeBarrios(at: (id: BarrioId) => { x: number; y: number; visible: boolean }): void
  askPrice(q: PriceAsk): Promise<Price>
  /** Índice elegido, o null si no ofreció nada. */
  offer(q: OfferAsk): Promise<number | null>
  say(who: string, text: string, seconds?: number): void
  /** Texto grande y breve: "¡Clavado!", "+$4.500". */
  shout(text: string, tone: 'bien' | 'mal' | 'plata' | 'neutro', sub?: string): void
  choice(title: string, text: string, options: string[]): Promise<number>
  phone(save: Save, barrio: Barrio, a: { buy(group: Compra, id: SelfUp | SpotUp | RopaId | CosaId): void; wear(id: RopaId): void; close(): void }): void
  dayEnd(r: { stats: Stats; day: number; money: number; rank: string; card: HTMLCanvasElement }, a: { share(): Promise<string>; tweet(): void; next(): void }): void
  daily(r: { n: number; cms: (number | null)[] | null; card: HTMLCanvasElement | null }, a: { start(): void; share(): Promise<string>; tweet(): void; close(): void }): void
  credits(): void
  photo(on: boolean, a: { shoot(): void; close(): void }): void
  close(): void
  readonly open: boolean
}
