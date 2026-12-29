export type Action = 'silbar' | 'usar' | 'ahi' | 'correr' | 'latigazo' | 'mapa' | 'telefono' | 'pausa' | 'precio1' | 'precio2' | 'precio3' | 'precio4' | 'mirar'
export interface Pointer { readonly x: number; readonly y: number; readonly down: boolean; readonly hit: boolean }
export interface Input {
  readonly move: { x: number; y: number }
  readonly look: { dx: number; dy: number; zoom: number }
  readonly touch: boolean
  /** Only while `pointing`: a hand that the mouse, a finger, the stick or the keys move. From -1 to 1, up is 1. The mouse stays locked. */
  readonly pointer: Pointer
  pointing: boolean
  held(a: Action): boolean
  pressed(a: Action): boolean
  bind(el: HTMLElement, a: Action): void
  end(): void
  enabled: boolean
  viewing: boolean
}
