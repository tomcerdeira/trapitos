import type * as THREE from 'three'
import type { Frame, Glow, Quality } from '../core/types'

export type Weather = 'claro' | 'nublado' | 'lluvia'
export interface Env {
  /** 0 a 24. */
  hours: number
  weather: Weather
  /** 0 a 1, sigue al clima con demora. */
  readonly wet: number
  readonly night: number
  /** Relámpago. */
  flash(): void
  setPower(on: boolean): void
}
export interface Look {
  readonly renderer: THREE.WebGLRenderer
  readonly env: Env
  quality: Quality
  setGlows(list: readonly Glow[]): void
  /** Actualiza cielo, sol, sombras, lluvia y dibuja el cuadro con todos los pases. */
  render(f: Frame): void
  resize(w: number, h: number): void
  /** Foto del cuadro actual, sin interfaz. */
  capture(): Promise<Blob>
  /** Desenfoque de fondo para foto y menús. null = apagado. */
  setFocus(meters: number | null): void
}
