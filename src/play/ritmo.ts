const QUIET = 40
const FIRST = 35
const A_DAY = 5

/** The one clock of the day. Each event asks here before it starts, so there is quiet time between them. */
export class Ritmo {
  private quiet = FIRST
  private kept = 0
  constructor(private seen = 0) {}

  get count(): number { return this.seen }
  get calm(): boolean { return this.quiet <= 0 }
  get open(): boolean { return this.calm && this.seen + this.kept < A_DAY }
  update(dt: number, busy: boolean): void { this.quiet = busy ? QUIET : this.quiet - dt }
  start(): void { this.seen++; this.quiet = QUIET }
  /** A rare event that the day already chose. It keeps its place, so common events can not take it. */
  keep(): void { this.kept++ }
  startKept(): void { this.kept = Math.max(0, this.kept - 1); this.start() }
}
