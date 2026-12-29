import type { Car } from '../cars/types'
import { CAR_HALF, type Slot } from '../city/slots'
import type { Blip } from '../hud/types'
import { type Grade, pick } from '../rules'
import { driveCar, stepOut } from './encargo'
import { type Trouble, type World, near } from './world'

const SECONDS = 75
const KERB_GAP = 0.25
const KEYS = [
  'Tomá las llaves, estacionámelo vos. Y sin pasear, ¿eh?', 'Yo marcha atrás no sé. Tomá, hacelo vos.', 'Tomá la llave. La segunda entra con cariño.',
  'Llego tarde. Estacionalo y no me toques la radio.', 'Dale vos, que a mí me mira la gente y me pongo nervioso.',
]

export interface ValetResult { car: Car; slot: Slot; grade: Grade; kerb: number; damage: number; late: boolean; joyride: number }

export class Valet implements Trouble {
  over = false
  damage = 0
  private left = SECONDS
  private meters = 0
  private warned = false
  constructor(private w: World, readonly car: Car, readonly slot: Slot, private done: (r: ValetResult) => void, private noise: (k: number) => void) {
    w.player.mode = 'manejar'
    w.player.root.visible = false
    w.rig.drive(car)
    w.sound.play('puerta', car)
    w.hud.say(car.plan.driver.name, pick(Math.random, KEYS), 4)
  }

  update(dt: number): void {
    const { input } = this.w
    this.left -= dt
    const hurt = driveCar(this.w, this.car, dt)
    this.meters += Math.abs(this.car.speed) * dt
    if (hurt) { this.damage += hurt; this.noise(hurt * 0.85) }
    if (this.meters > 260 && !this.warned) { this.warned = true; this.noise(1); this.w.hud.shout('¡Te fuiste de paseo!', 'neutro', 'La yuta ya sabe') }
    if (this.parked() && input.pressed('usar')) this.finish(false)
    else if (this.left < 0) this.finish(true)
  }

  private place() {
    const { car, slot } = this
    const [dx, dz] = [car.x - slot.x, car.z - slot.z]
    const [s, c] = [Math.sin(slot.heading), Math.cos(slot.heading)]
    const e = this.w.city.edges[slot.edge]
    const out = slot.side * (-dx * e.dz + dz * e.dx)
    const turn = Math.abs(Math.sin(car.heading - slot.heading))
    const half = car.plan.spec.width / 2 + turn * car.plan.spec.len / 2
    return { along: Math.abs(dx * s + dz * c), kerb: Math.max(0, CAR_HALF + KERB_GAP - out - half), angle: (Math.asin(turn) * 180) / Math.PI }
  }
  private parked() { const p = this.place(); return p.along < 1.3 && p.kerb < 1.2 && p.angle < 16 && Math.abs(this.car.speed) < 0.6 }

  private finish(late: boolean) {
    const p = this.place()
    const grade: Grade = late || this.damage > 1.6 ? 'choque' : p.kerb < 0.3 && p.angle < 5 ? 'clavado' : p.kerb < 0.7 ? 'bien' : 'lejos'
    this.close()
    this.done({ car: this.car, slot: this.slot, grade, kerb: p.kerb, damage: this.damage, late, joyride: this.meters })
  }
  close(): void {
    if (this.over) return
    this.over = true
    stepOut(this.w, this.car)
  }
  get blips(): Blip[] { return [{ x: this.slot.x, z: this.slot.z, kind: 'lugar' }] }
  get objective() { return `Estacionalo en el lugar marcado: ${Math.max(0, Math.ceil(this.left))} s` }
  get prompts() { return this.parked() ? [{ action: 'usar' as const, label: 'Dejarlo acá' }] : near(this.car, this.slot) < 30 ? [{ action: 'ahi' as const, label: 'Freno de mano' }] : [] }
}
