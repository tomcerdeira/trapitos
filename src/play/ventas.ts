import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Barrio, Rng } from '../rules'
import { pick, plata } from '../rules'
import { SABOR } from '../sabor'
import { type VentaId, bandeja, lleva, necesita, precio, robado, sinUno, suerte, venta } from '../ventas'
import { pause } from './job'
import { type World, near } from './world'

const REACH = 4.6
/** What stays next to the car of someone who just parked. */
const LINGER = 26
const GONE = 11
const STROKES = 7
const WIPE_SECONDS = 4.5
const HAND_OVER = 1100

const SI = ['Justo lo que necesitaba.', 'Me salvaste.', '¿Cómo supiste?', 'Dame dos. Bueno, uno.']
const NO = ['No, gracias, jefe.', 'No es lo que necesito.', 'Paso, maestro.']
const BUENO = ['Y... bueno, dale.', 'Mirá que sos insistidor.', 'Está bien, me convenciste.']

/** Sell something to those who just parked and to those waiting in the street. */
export class Ventas {
  private fresh: { car: Car; left: number } | null = null
  private served = new WeakSet<Car>()
  private talking = false
  private wipe: { car: Car; left: number; n: number; due: number } | null = null
  private over = false

  constructor(private w: World, private rng: Rng, private barrio: Barrio, private boost: () => number, private sold: (paid: number) => void) {}

  get busy(): boolean { return this.talking || !!this.wipe }
  /** Whoever parked stays a while: the best customer. */
  arrive(car: Car) { this.fresh = { car, left: LINGER } }

  private target(): Car | null {
    const p = this.w.player.pos
    const f = this.fresh
    if (f && near(f.car, p) < REACH + 1) return f.car
    return this.w.traffic.cars.filter((c) => (c.state === 'transito' || c.state === 'busca') && Math.abs(c.speed) < 0.4 && !this.served.has(c) && near(c, p) < REACH).sort((a, b) => near(a, p) - near(b, p))[0] ?? null
  }
  private get open(): boolean { return !this.busy && lleva(this.w.save).length > 0 && this.w.player.mode === 'libre' }

  update(dt: number, free: boolean): void {
    if (this.fresh && ((this.fresh.left -= dt) < 0 || this.fresh.car.state !== 'estacionado')) this.fresh = null
    if (this.wipe) return this.scrub(dt)
    if (!free || !this.open || !this.w.input.pressed('usar')) return
    const car = this.target()
    if (car) void this.offer(car)
  }

  private async offer(car: Car) {
    const { w, rng } = this
    const { save } = w
    this.talking = true
    this.served.add(car)
    if (this.fresh?.car === car) this.fresh = null
    w.player.mode = 'quieto'
    w.player.face(car)
    w.player.gesture('charla')
    w.sound.play('ofrecer', w.player.pos)
    const need = necesita(rng, save, SABOR[this.barrio.id].quieren, w.look.env.weather === 'lluvia')
    const who = car.plan.driver.name
    w.hud.say(who, pick(rng, venta(need).pistas), 7)
    const list = bandeja(rng, save, need)
    const boost = this.boost()
    const got = await w.hud.offer({ options: list.map((id) => ({ name: venta(id).name, price: precio(this.barrio, venta(id), boost) })), seconds: 7, valid: () => !this.over })
    if (this.over) return
    const id = got === null ? null : list[got]
    if (near(car, w.player.pos) > GONE) { w.hud.shout('Arrancó', 'neutro', 'Al que está en la calle, rapidito'); return this.done() }
    if (id && rng() < suerte(need, id)) {
      w.hud.say(who, pick(rng, id === need ? SI : BUENO), 2.5)
      if (id === 'vidrios') { this.talking = false; this.wipe = { car, left: WIPE_SECONDS, n: 0, due: precio(this.barrio, venta(id), boost) * (id === need ? 1.4 : 1) }; w.sound.play('rociador', car); return }
      await this.sell(id, precio(this.barrio, venta(id), boost) * (id === need ? 1.4 : 0.8))
      return this.done()
    }
    w.player.gesture('bronca')
    // Asks for something you do not carry: that way you learn what is worth buying.
    w.hud.say(who, lleva(save).includes(need) ? pick(rng, NO) : `¿No tenés ${venta(need).name.toLowerCase()}?`, 3)
    this.done()
  }

  private async sell(id: VentaId, due: number) {
    const { w } = this
    if (robado(id)) {
      w.player.hold(id)
      w.player.gesture('botin')
      await pause(HAND_OVER)
      if (this.over) return
    }
    w.sound.play(id === 'cafe' ? 'cafe' : 'venta', w.player.pos)
    w.player.gesture('cobrar')
    await pause(450)
    if (this.over) return
    if (robado(id)) w.update({ botin: sinUno(w.save.botin, id) })
    this.pay(due)
  }
  private pay(due: number) {
    const paid = Math.round(due / 100) * 100
    this.sold(paid)
    if (paid) { this.w.hud.shout(`+${plata(paid)}`, 'plata'); this.w.sound.play('moneda', this.w.player.pos) }
  }

  /** Each tap is one squeegee pass. */
  private scrub(dt: number) {
    const { w } = this
    const j = this.wipe!
    j.left -= dt
    if (w.input.pressed('usar')) {
      j.n++
      w.player.gesture(j.n % 2 ? 'izquierda' : 'derecha')
      w.sound.play('limpiavidrios', j.car)
    }
    const gone = near(j.car, w.player.pos) > GONE
    if (j.n < STROKES && j.left > 0 && !gone) return
    this.wipe = null
    const clean = j.n >= STROKES
    if (clean) w.traffic.wash(j.car)
    w.hud.say(j.car.plan.driver.name, clean ? 'Un espejo. Tomá, te lo ganaste.' : gone ? 'Me voy, me voy. Tomá algo.' : 'Quedó más sucio que antes, maestro.', 2.5)
    this.pay(j.due * (clean ? 1 : (j.n / STROKES) * 0.5))
    this.done()
  }

  private done() {
    this.talking = false
    this.w.player.face(null)
    this.w.player.mode = 'libre'
  }

  get prompts(): HudState['prompts'] {
    if (this.wipe) return [{ action: 'usar', label: `Pasale el secador: ${STROKES - this.wipe.n}` }]
    return this.open && this.target() ? [{ action: 'usar', label: 'Ofrecer' }] : []
  }
  get blips(): Blip[] { return this.fresh && this.open ? [{ x: this.fresh.car.x, z: this.fresh.car.z, kind: 'cliente' }] : [] }
  close() { this.over = true; if (this.busy) this.done(); this.wipe = null }
}
