import type { TrapoCommand } from '../cars/types'

const KEEPS_GOING = 3
const TURNS = 0.7
const THINKS = 1.6

/** Drives like a person who sees nothing: it does the last thing that it heard. */
export class BotDriver {
  private t = 0
  private still = 0
  /** When it heard each one: back, stop, to the kerb, to the road. The room server uses the same order. */
  private readonly heard: number[] = [-Infinity, -Infinity, -Infinity, -Infinity]

  hear(id: number) { this.heard[id] = this.t }

  drive(dt: number): TrapoCommand & { done: boolean } {
    this.t += dt
    const [back, stop, kerb, road] = this.heard.map(at => this.t - at)
    const isStopping = stop < back
    this.still = isStopping ? this.still + dt : 0
    const side = kerb < road ? 1 : -1
    return {
      back: !isStopping && back < KEEPS_GOING ? 1 : 0,
      turn: Math.min(kerb, road) < TURNS ? side : 0,
      done: this.still > THINKS,
    }
  }
}
