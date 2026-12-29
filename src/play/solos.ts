import type { Car } from '../cars/types'
import type { CarPlan } from '../rules'
import type { Slot } from '../city/slots'
import type { World } from './world'

const GIVE_UP = 45
interface Solo { car: Car; slot: Slot; t: number; drift: number }

/** Cars that park with no help from the player. */
export class Solos {
  list: readonly Solo[] = []
  constructor(private w: World) {}

  park(slot: Slot, plan: CarPlan): void {
    const car = this.w.traffic.spawnSeeker(plan, slot)
    this.w.traffic.call(car, slot)
    this.list = [...this.list, { car, slot, t: 0, drift: 0 }]
  }
  update(dt: number): void {
    const { traffic } = this.w
    this.list = this.list.filter((a) => {
      a.t += dt
      if (a.car.state === 'listo') traffic.startGuide(a.car)
      if (a.car.state === 'guiado') {
        const g = traffic.guide(a.car, { back: 1, turn: Math.max(-1, Math.min(1, -a.drift * 2)) }, dt)
        a.drift = g.drift
        if (g.progress > 0.97) { traffic.park(a.car); return false }
      }
      if (a.t < GIVE_UP) return true
      traffic.dismiss(a.car)
      return false
    })
  }
  clear(): void {
    for (const a of this.list) this.w.traffic.dismiss(a.car)
    this.list = []
  }
}
