import type { TrapoCommand } from '../cars/types'
import { U } from '../core/uniforms'

const SECONDS = 60
const RISE = 4
const FALL = 9
const MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1
const limit = (v: number) => Math.max(-1, Math.min(1, v))

export class Mareo {
  private left = 0
  get on(): boolean { return this.left > 0 }
  start(): void { this.left = SECONDS }
  /** True in the frame when it wears off. */
  update(dt: number): boolean {
    if (!this.on) return false
    this.left -= dt
    if (!this.on) { this.stop(); return true }
    const k = Math.min(1, (SECONDS - this.left) / RISE, this.left / FALL)
    U.uMareo.value.set(k, k * MOTION)
    return false
  }
  stop(): void { this.left = 0; U.uMareo.value.set(0, 0) }
}

/** Seconds the driver needs to understand that you said stop. */
export const stopDelay = (): number => 0.8 * U.uMareo.value.x

export const drift = (speed: number): number => U.uMareo.value.x * Math.sin(U.uTime.value * speed)

/** What the driver understands of your signals: sometimes the other side, sometimes late, sometimes nothing you said. */
export function confuse({ back, turn }: TrapoCommand): TrapoCommand {
  const k = U.uMareo.value.x
  if (!k) return { back, turn }
  return { back: limit(back * (1 - 0.5 * k) + 1.2 * drift(1.3)), turn: limit(turn * (1 - k + 0.5 * k * Math.cos(U.uTime.value * 1.1)) + 1.3 * drift(0.8)), wobble: 0.8 * drift(1.7) }
}
