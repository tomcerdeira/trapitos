export type Action = 'silbar' | 'usar' | 'ahi' | 'correr' | 'latigazo' | 'mapa' | 'telefono' | 'pausa' | 'foto' | 'precio1' | 'precio2' | 'precio3'
export interface Input {
  /** x derecha, y adelante, largo máximo 1. Teclado, stick táctil o gamepad. */
  readonly move: { x: number; y: number }
  /** Movimiento de cámara desde el cuadro anterior, en radianes. zoom: rueda o pellizco. */
  readonly look: { dx: number; dy: number; zoom: number }
  readonly touch: boolean
  held(a: Action): boolean
  /** true solo en el cuadro en que se apretó. */
  pressed(a: Action): boolean
  /** Un botón de la interfaz dispara una acción. */
  bind(el: HTMLElement, a: Action): void
  /** Cierra el cuadro: borra `pressed` y `look`. */
  end(): void
  /** Con un panel abierto el juego no recibe nada. */
  enabled: boolean
}
