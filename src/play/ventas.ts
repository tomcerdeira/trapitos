import type { Car } from '../cars/types'
import type { Blip, HudState } from '../hud/types'
import type { Barrio, Rng } from '../rules'
import { pick, plata } from '../rules'
import { SABOR } from '../sabor'
import { type VentaId, bandeja, lleva, necesita, precio, robado, sinUno, suerte, venta } from '../ventas'
import { sweetTalk } from './detalles'
import { pause } from './job'
import { alConductor } from './manos/clientes'
import { Elegir } from './manos/elegir'
import { Faena, type Fin, type Juego } from './manos/faena'
import { Limpiar } from './manos/limpiar'
import { type World, near } from './world'

const REACH = 4.6
const LINGER = 26
const GONE = 11
const CLEAN = 0.85
const WIPED = {
  clean: ['Un espejo. Tomá, te lo ganaste.', '¡Mirá vos! Hay una calle ahí afuera.', 'Ni en el lavadero, maestro.', 'Ahora veo los pozos. Gracias, creo.'],
  gone: ['Me voy, me voy. Tomá algo.', 'Quedó a medias, pero me esperan.', 'Dejalo así, que se seca solo.'],
  dirty: ['Quedó más sucio que antes, maestro.', '¿Eso era agua o sopa?', 'Antes veía poco. Ahora no veo nada.', 'Me dibujaste una nube.'],
}
const HAND_OVER = 1100

const SI = ['Justo lo que necesitaba.', 'Me salvaste.', '¿Cómo supiste?', 'Dame dos. Bueno, uno.']
const NO = ['No, gracias, jefe.', 'No es lo que necesito.', 'Paso, maestro.']
const BUENO = ['Y... bueno, dale.', 'Mirá que sos insistidor.', 'Está bien, me convenciste.']

export class Ventas {
  private fresh: { car: Car; left: number } | null = null
  private served = new WeakSet<Car>()
  private talking = false
  private faena: Faena | null = null
  private over = false

  constructor(private w: World, private rng: Rng, private barrio: Barrio, private boost: () => number, private sold: (paid: number, what: VentaId, done: boolean) => void) {}

  get busy(): boolean { return this.talking || !!this.faena }
  clean(car: Car): void { this.wash(car, precio(this.barrio, venta('vidrios'), 1), true) }
  private wash(car: Car, due: number, alone = false) {
    const { w } = this
    w.sound.play('cosa/vidrios', car)
    this.start(car, new Limpiar(w, car), (how, part) => {
      const clean = part >= CLEAN
      if (clean) w.traffic.wash(car)
      if (!alone) w.hud.say(car.plan.driver.name, pick(this.rng, WIPED[clean ? 'clean' : how === 'arranco' ? 'gone' : 'dirty']), 2.5)
      this.pay(due * (clean ? 1 : alone ? 0 : part * 0.5), 'vidrios', clean)
      this.done()
    })
  }
  private treat(car: Car, who: string, due: number) {
    const { w, rng } = this
    w.sound.play('cosa/chupetines', w.player.pos)
    w.traffic.react(car, 'ask')
    const juego = new Elegir(w, rng, alConductor(w, car))
    this.start(car, juego, () => {
      if (juego.part) this.pay(due * juego.worth, 'chupetines', true, 'venta')
      else w.hud.say(who, pick(rng, NO), 2.5)
      this.done()
    })
  }
  private start(car: Car, juego: Juego, done: (how: Fin, part: number) => void) {
    this.faena = new Faena(this.w, juego, car, done)
    if (car.state !== 'estacionado') this.w.traffic.wait(car, () => !this.faena)
  }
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
    if (this.faena) return this.faena.update(dt)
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
    sweetTalk(w, 0.25)
    const need = necesita(rng, save, SABOR[this.barrio.id].quieren, w.look.env.weather === 'lluvia')
    const who = car.plan.driver.name
    w.hud.say(who, pick(rng, venta(need).pistas), 7, 'ya')
    const list = bandeja(rng, save, need)
    const boost = this.boost()
    const got = await w.hud.offer({ options: list.map((id) => ({ name: venta(id).name, price: precio(this.barrio, venta(id), boost) })), seconds: 7, valid: () => !this.over })
    if (this.over) return
    const id = got === null ? null : list[got]
    if (near(car, w.player.pos) > GONE) { w.hud.shout('Arrancó', 'neutro', 'Al que está en la calle, rapidito'); return this.done() }
    if (id && rng() < suerte(need, id)) {
      w.hud.say(who, pick(rng, id === need ? SI : BUENO), 2.5)
      if (id === 'chupetines' && w.traffic.shape(car).seat) return this.treat(car, who, precio(this.barrio, venta(id), boost) * (id === need ? 1.4 : 0.8))
      if (id === 'vidrios' && w.traffic.shape(car).glass) return this.wash(car, precio(this.barrio, venta(id), boost) * (id === need ? 1.4 : 1))
      await this.sell(id, precio(this.barrio, venta(id), boost) * (id === need ? 1.4 : 0.8))
      return this.done()
    }
    w.player.gesture('bronca')
    w.hud.say(who, lleva(save).includes(need) ? pick(rng, NO) : `¿No tenés ${venta(need).name.toLowerCase()}?`, 3)
    this.done()
  }

  private async sell(id: VentaId, due: number) {
    const { w } = this
    w.player.hold(id)
    w.sound.play(`cosa/${id}`, w.player.pos)
    if (robado(id)) {
      w.player.gesture('botin')
      await pause(HAND_OVER)
      if (this.over) return
    }
    w.player.gesture(robado(id) ? 'cobrar' : 'vender')
    await pause(450)
    if (this.over) return
    if (robado(id)) w.update({ botin: sinUno(w.save.botin, id) })
    this.pay(due, id, true, 'venta')
  }
  private pay(due: number, what: VentaId, done: boolean, coins: 'venta' | 'moneda' = 'moneda') {
    const paid = Math.round(due / 100) * 100
    this.sold(paid, what, done)
    if (paid) { this.w.player.gesture('recibir'); this.w.hud.shout(`+${plata(paid)}`, 'plata'); this.w.sound.play(coins, this.w.player.pos) }
  }

  private done() {
    this.talking = false
    this.faena = null
    this.w.player.face(null)
    this.w.player.mode = 'libre'
  }

  get prompts(): HudState['prompts'] {
    if (this.faena) return this.faena.prompts
    return this.open && this.target() ? [{ action: 'usar', label: 'Ofrecer' }] : []
  }
  get blips(): Blip[] { return this.fresh && this.open ? [{ x: this.fresh.car.x, z: this.fresh.car.z, kind: 'cliente' }] : [] }
  close() { this.over = true; this.faena?.close(); if (this.busy) this.done() }
}
