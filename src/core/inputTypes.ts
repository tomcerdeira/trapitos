export type Action = 'silbar' | 'usar' | 'ahi' | 'correr' | 'latigazo' | 'mapa' | 'telefono' | 'pausa' | 'foto' | 'precio1' | 'precio2' | 'precio3' | 'precio4' | 'mirar'
export interface Input {
  readonly move: { x: number; y: number }
  readonly look: { dx: number; dy: number; zoom: number }
  readonly touch: boolean
  held(a: Action): boolean
  pressed(a: Action): boolean
  bind(el: HTMLElement, a: Action): void
  end(): void
  enabled: boolean
  viewing: boolean
}
