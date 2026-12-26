import type { Frame } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { type CarPlan, DAILY_CARS, planCar, seeded } from '../rules'
import { Job, perfectKerb } from './job'
import type { Slot } from '../city/slots'
import type { Cuadra, World } from './world'

export class Daily {
  readonly cms: (number | null)[] = []
  private job: Job | null = null
  private readonly cars: readonly { plan: CarPlan & { seed: number }; slot: Slot }[]
  private wait = 0.5
  private gone = false

  constructor(private w: World, readonly n: number, readonly home: Cuadra, private over: () => void) {
    this.cars = Array.from({ length: DAILY_CARS }, (_, i) => {
      const seed = n * 1337 + i
      return { plan: { ...planCar(seeded(seed * 31 + 7), 2), seed }, slot: home.slots[(i * 2 + 1) % home.slots.length] }
    })
    w.look.env.hours = 18.2
    w.look.env.weather = n % 3 === 0 ? 'lluvia' : 'claro'
    w.traffic.setDemand(home.x, home.z, 0)
    w.traffic.prepare(home.edge, this.cars)
  }

  update(f: Frame): void {
    this.job?.update(f.dt)
    if (this.job || this.cms.length >= DAILY_CARS || (this.wait -= f.dt) > 0) return
    const { plan, slot } = this.cars[this.cms.length]
    const old = this.w.traffic.carAt(slot.id)
    if (old) this.w.traffic.leave(old)
    const car = this.w.traffic.spawnSeeker(plan, slot)
    this.job = new Job(this.w, car, slot, { barrio: this.home.barrio, combo: 0, boost: () => 1, rng: seeded(plan.seed), free: true }, (r) => {
      this.job = null
      if (this.gone) return
      this.wait = 0.4
      this.cms.push(r && r.grade !== 'choque' ? Math.max(1, Math.round(r.kerb * 100)) : null)
      if (this.cms.length >= DAILY_CARS) this.over()
    })
  }
  get blips(): Blip[] { return this.job && this.job.phase !== 'guiar' && this.job.phase !== 'cobrar' ? [{ x: this.job.slot.x, z: this.job.slot.z, kind: 'lugar' }, { x: this.job.car.x, z: this.job.car.z, kind: 'cliente' }] : [] }
  hud(): HudState {
    const g = this.job?.phase === 'guiar' ? this.job.state : null
    return {
      money: this.w.save.money, today: 0, hours: this.w.look.env.hours, heat: 0, street: this.w.streetName(this.home.edge), barrio: `Desafío ${this.n}`, combo: 0,
      prompts: g && g.progress > 0.72 ? [{ action: 'ahi', label: '¡Ahí!' }] : [],
      objective: this.job?.phase === 'guiar' ? null : `Auto ${Math.min(DAILY_CARS, this.cms.length + 1)} de ${DAILY_CARS}. Andá al lugar marcado`,
      guide: g ? { ...g, perfect: perfectKerb(0) } : null,
    }
  }
  quit(): void { this.gone = true; this.job?.cancel() }
}
