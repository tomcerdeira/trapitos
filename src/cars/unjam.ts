import type { Auto } from './auto'
import type { Lane } from './lanes'

/** Seconds still before pushing through: the passing car yields first, then the called one. */
const PATIENCE = 2
const CALLED = 3.4
const ROLL = 2.5
/** In a queue the front one moves first; the others wait this much longer. */
const CHAIN = 5
const QUEUE = 16

/** Stopped because of the player, not because of traffic. */
export const waits = (o: Auto) => o.state === 'listo' || o.state === 'guiado' || o.state === 'manejado'

/** Nobody stays stuck: one still for a few seconds for no reason pushes through slowly. */
export class Unjam {
  constructor(private on: (l: Lane) => readonly Auto[]) {}

  watch(movers: readonly Auto[], dt: number) {
    const stops = movers.filter(waits)
    for (const a of movers) {
      a.nudge = Math.max(0, a.nudge - dt)
      const [dx, dz] = [a.x - a.mark.x, a.z - a.mark.z]
      if (dx * dx + dz * dz > 1 || a.hold || this.excused(a, stops)) { a.mark = { x: a.x, z: a.z }; a.still = 0; continue }
      a.still += dt
      if (a.still > (a.state === 'llega' ? CALLED : PATIENCE + (a.id % 3) * 0.4) + (this.queued(a) ? CHAIN : 0)) a.nudge = ROLL
    }
  }
  private ahead(a: Auto): Auto | undefined {
    if (!a.lane) return undefined
    const row = this.on(a.lane)
    const next = row[row.indexOf(a) + 1] ?? (a.wish && this.on(a.wish.to)[0])
    return next && (next.lane === a.lane ? next.s - a.s : next.s) < QUEUE ? next : undefined
  }
  private queued(a: Auto): boolean { const o = this.ahead(a); return !!o && o.speed < 1.5 }
  /** Traffic light, the player, or the queue of one waiting for that. */
  private excused(a: Auto, stops: Auto[], depth = 0): boolean {
    if (a.red || waits(a)) return true
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    if (stops.some((o) => { const [dx, dz] = [o.x - a.x, o.z - a.z]; const d = dx * fx + dz * fz; return d > 0 && d < QUEUE && Math.abs(dx * fz - dz * fx) < 5 })) return true
    const next = depth > 9 ? undefined : this.ahead(a)
    return !!next && this.excused(next, stops, depth + 1)
  }
}
