export type Action = 'silbar' | 'usar' | 'ahi' | 'correr' | 'latigazo' | 'mapa' | 'telefono' | 'pausa' | 'foto' | 'precio1' | 'precio2' | 'precio3' | 'precio4' | 'mirar'
export interface Input {
  /** x right, y forward, max length 1. Keyboard, touch stick or gamepad. */
  readonly move: { x: number; y: number }
  /** Camera movement since the previous frame, in radians. zoom: wheel or pinch. */
  readonly look: { dx: number; dy: number; zoom: number }
  readonly touch: boolean
  held(a: Action): boolean
  /** true only on the frame it was pressed. */
  pressed(a: Action): boolean
  /** A UI button triggers an action. */
  bind(el: HTMLElement, a: Action): void
  /** Closes the frame: clears `pressed` and `look`. */
  end(): void
  /** With a panel open the game receives nothing. */
  enabled: boolean
  viewing: boolean
}
