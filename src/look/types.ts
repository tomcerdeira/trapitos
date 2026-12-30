import type * as THREE from 'three'
import type { Frame, Glow, Quality } from '../core/types'

export type Weather = 'claro' | 'nublado' | 'mojado' | 'lluvia'
export interface Env {
  hours: number
  weather: Weather
  readonly wet: number
  readonly night: number
  flash(): void
  setPower(on: boolean): void
}
export interface Look {
  readonly renderer: THREE.WebGLRenderer
  readonly env: Env
  quality: Quality
  setGlows(list: readonly Glow[]): void
  render(f: Frame): void
  resize(w: number, h: number): void
  capture(): Promise<Blob>
  record(active: boolean, playing: boolean): void
  replay(): void
  setFocus(meters: number | null): void
  /** The picture goes dark and almost grey. */
  dim(on: boolean): void
}
