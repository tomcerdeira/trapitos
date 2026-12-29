import type { Rng } from '../rules'

const FIRST_QUIET = [15, 55] as const
const QUIET = [25, 90] as const
const EVENTS_A_DAY = [2, 5] as const

export const between = (rng: Rng, [least, most]: readonly [number, number]): number => least + rng() * (most - least)

export class Ritmo {
  private pause: number
  private quiet: number
  private kept = 0
  private readonly most: number
  /** `rng` starts from the day, so a page reload gives the same number of events. */
  constructor(private rng: Rng, private seen = 0) {
    this.most = Math.floor(between(rng, [EVENTS_A_DAY[0], EVENTS_A_DAY[1] + 1]))
    this.pause = this.quiet = between(rng, FIRST_QUIET)
  }

  get count(): number { return this.seen }
  get calm(): boolean { return this.quiet <= 0 }
  get open(): boolean { return this.calm && this.seen + this.kept < this.most }
  update(dt: number, busy: boolean): void { this.quiet = busy ? this.pause : this.quiet - dt }
  start(): void { this.seen++; this.quiet = this.pause = between(this.rng, QUIET) }
  keep(): void { this.kept++ }
  startKept(): void { this.kept = Math.max(0, this.kept - 1); this.start() }
}
