import type * as THREE from 'three'
import type { Frame, Glow, Quality } from '../core/types'

export type Weather = 'claro' | 'nublado' | 'lluvia'
export interface Env {
  /** 0 to 24. */
  hours: number
  weather: Weather
  /** 0 to 1, follows the weather with a delay. */
  readonly wet: number
  readonly night: number
  /** Lightning. */
  flash(): void
  setPower(on: boolean): void
}
export interface Look {
  readonly renderer: THREE.WebGLRenderer
  readonly env: Env
  quality: Quality
  setGlows(list: readonly Glow[]): void
  /** Updates sky, sun, shadows, rain and draws the frame with all passes. */
  render(f: Frame): void
  resize(w: number, h: number): void
  /** Photo of the current frame, without UI. */
  capture(): Promise<Blob>
  /** Background blur for photo and menus. null = off. */
  setFocus(meters: number | null): void
}
