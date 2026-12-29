import * as THREE from 'three'
import type { Car } from '../cars/types'
import type { Edge } from '../city/city'
import { Guia, route } from '../city/route'
import type { Vec2 } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { makeGoods } from '../people/props'
import { clearSpot } from '../people/solid'
import type { Npc } from '../people/types'
import { type ChangaId, type Rng, pick, shuffled } from '../rules'
import { lleva, precio, venta } from '../ventas'
import type { Colega } from './colega'
import { pause } from './job'
import { alVecino } from './manos/clientes'
import { Elegir } from './manos/elegir'
import { Faena } from './manos/faena'
import { prop, stuff } from './propTools'
import { type Cuadra, type World, near } from './world'

const REACH = 2.4
const CAR_REACH = 3.4
const CAR_SEES = 70
const ROUTE_FROM = 45
const LEAVE_SECONDS = 16
const GONE = 30
const WATCH_SECONDS = 8
const LOOK_EVERY = 0.5
const LOLLIPOP = 1.25
const BOTTLE = 1000
const TRIES = 12
const NOT_THESE = ['ufo', 'bus']
const YAMILA = 'Yamila'

const WANTS = ['¡Eh! ¿Tenés chupetines?', 'Dame uno, que dejé de fumar.', 'Uno para la nena. Bueno, para mí.', '¿De qué gusto hay?']
const TAKES = ['Gracias, maestro.', 'Es de frutilla. Me hiciste el día.', 'Tomá, quedate con el vuelto.']
const HELLOS = ['¡Colega! Acá está tranquilo. No lo digas fuerte.', 'Aguante, hermano. Hoy pagan todos.', 'Si ves al de la grúa, chiflá.', 'Linda franela. ¿Es nueva?']
const LOVES = ['¿Flores? ¿Para mí? ¿Qué hiciste?', 'Ay, te acordaste. ¿Es mi cumpleaños?', 'Son hermosas. Se las voy a mostrar a mi vieja.']

interface Deals { wants(id: ChangaId): boolean; open(id: ChangaId): boolean; clean(car: Car): void; did(what: 'chupetines' | 'regalos' | 'botellas' | 'saludos' | 'cancha', paid?: number): void }
interface Spot { at: Vec2; label?: string; kind?: Blip['kind']; reach?: number; act(): void }
interface Thing extends Vec2 { root: THREE.Object3D }

const bottle = (parent: THREE.Object3D) => prop(parent, 'botella', (p) => {
  p.lathe(stuff('#1f5a35', 0.15), [[0, 0], [0.045, 0], [0.047, 0.02], [0.047, 0.19], [0.03, 0.235], [0.016, 0.265], [0.016, 0.33], [0.019, 0.332], [0.019, 0.345], [0, 0.345]])
  p.lathe(stuff('#e6dcc3', 0.8), [[0.048, 0.07], [0.048, 0.15]])
}, { shadow: true })

export class Changas {
  busy = false
  private over = false
  private faena: Faena | null = null
  private washed = new WeakSet<Car>()
  private car: Car | null = null
  private look = 0
  private buyer: Npc | null = null
  private bottles: Thing[] | null = null
  private flowers: Thing | null = null
  private carries = false
  private her: Npc | null = null
  private greeted = false
  private watched = 0
  private leaving: { npc: Npc; to: Vec2; left: number }[] = []
  private guia: Guia | null = null
  private spots: Spot[] = []

  constructor(private w: World, private rng: Rng, private home: Cuadra, private colegas: readonly Colega[], private deals: Deals) {}

  get dating(): boolean { return !!this.her || this.carries }

  private sidewalk(from: number, to: number): Vec2 {
    const { city } = this.w
    const { home, rng } = this
    const edges = city.edgesNear(home.x, home.z, to).filter((e) => e.length > 30 && e.road > 5 && near(city.pointOn(e, e.length / 2), home) >= from)
    const on = (e: Edge) => clearSpot(city, city.pointOn(e, e.length * (0.2 + rng() * 0.6), (rng() < 0.5 ? -1 : 1) * (e.road / 2 + 1.1)), 0.4)
    for (const e of shuffled(rng, edges).slice(0, TRIES)) { const at = on(e); if (route(city, home, at).length) return at }
    return on(home.edge)
  }
  private put(at: Vec2, build: (root: THREE.Object3D) => void): Thing {
    const root = new THREE.Group()
    build(root)
    root.position.set(at.x, this.w.city.groundAt(at.x, at.z), at.z)
    root.rotation.y = this.rng() * Math.PI * 2
    this.w.crowd.root.add(root)
    return { ...at, root }
  }
  private face(npc: Npc) { const { pos } = this.w.player; if (near(npc, pos) < 12) npc.heading = Math.atan2(pos.x - npc.x, pos.z - npc.z) }
  private send(npc: Npc) { this.leaving = [...this.leaving, { npc, to: this.sidewalk(60, 200), left: LEAVE_SECONDS }] }

  update(dt: number, free: boolean, pressed: boolean): void {
    const { w } = this
    const { pos } = w.player
    this.leaving = this.leaving.filter((l) => {
      l.npc.mood = 'camina'
      w.crowd.goTo(l.npc, l.to, 1.5)
      if ((l.left -= dt) > 0 && near(l.npc, pos) < GONE) return true
      w.crowd.remove(l.npc)
      return false
    })
    this.faena?.update(dt)
    if (this.busy) return
    if (this.deals.wants('vidrios') && (this.look -= dt) < 0) {
      this.look = LOOK_EVERY
      const d = (c: Car) => near(c, pos)
      this.car = w.traffic.cars.filter((c) => c.state === 'estacionado' && !this.washed.has(c) && !NOT_THESE.includes(c.plan.spec.kind) && d(c) < CAR_SEES).sort((a, b) => d(a) - d(b))[0] ?? null
    }
    if (this.deals.wants('cancha') && w.stadium.match && w.stadium.holds(pos) && (this.watched += dt) > WATCH_SECONDS) this.deals.did('cancha')
    if (this.buyer) this.face(this.buyer)
    if (this.her) this.face(this.her)
    const spots = this.spots = this.find()
    const far = spots.find((s) => s.kind && (s.kind !== 'cliente' || this.deals.open('chupetines')) && near(s.at, pos) > ROUTE_FROM)
    if (!far) this.guia = null
    else {
      if (!this.guia || near(this.guia.to, far.at) > 12) this.guia = new Guia(w.city, { x: far.at.x, z: far.at.z })
      if (free) this.guia.update(dt, pos)
    }
    if (!free || !pressed || w.player.mode !== 'libre') return
    this.reached(spots)?.act()
  }

  private reached(spots: readonly Spot[]): Spot | undefined {
    const d = (s: Spot) => near(s.at, this.w.player.pos)
    return spots.filter((s) => s.label && d(s) < (s.reach ?? REACH)).sort((a, b) => d(a) - d(b))[0]
  }

  private find(): Spot[] {
    const { w, deals } = this
    const list: Spot[] = []
    if (deals.wants('regalo')) list.push(this.gift())
    if (deals.wants('cancha')) {
      const at = !w.stadium.holds(w.player.pos) && w.stadium.gate(w.player.pos)
      if (at) list.push({ at, kind: 'mision', act() {} })
    }
    if (deals.wants('saludo')) {
      const other = [...this.colegas].sort((a, b) => near(a.spot, w.player.pos) - near(b.spot, w.player.pos))[0]
      if (other && !this.greeted) list.push({ at: other.spot, kind: 'mision', label: other.here ? 'Saludar' : undefined, act: () => void this.greet(other) })
    }
    if (deals.wants('chupetines')) {
      const npc = this.buyer ??= this.enter()
      list.push({ at: npc, kind: 'cliente', label: 'Venderle un chupetín', act: () => void this.sell(npc) })
    }
    if (deals.wants('botellas')) {
      this.bottles ??= Array.from({ length: 7 }, () => this.put(this.sidewalk(0, 110), bottle))
      for (const b of this.bottles) list.push({ at: b, label: 'Juntar la botella', act: () => void this.collect(b) })
      const [close] = [...this.bottles].sort((a, b) => near(a, w.player.pos) - near(b, w.player.pos))
      if (close && deals.open('botellas')) list.push({ at: close, kind: 'mision', act() {} })
    }
    const { car } = this
    if (deals.wants('vidrios') && car?.state === 'estacionado' && !this.washed.has(car)) list.push({ at: car, kind: deals.open('vidrios') ? 'mision' : undefined, label: 'Limpiar los vidrios', reach: CAR_REACH, act: () => { this.washed.add(car); this.look = 0; deals.clean(car) } })
    return list
  }

  private enter(): Npc {
    const at = this.sidewalk(0, 80)
    const npc = this.w.crowd.spawn('peaton', at.x, at.z)
    npc.mood = 'quieto'
    return npc
  }
  private async scene(at: Vec2, play: () => Promise<void>) {
    const { player } = this.w
    this.busy = true
    player.mode = 'quieto'
    player.face(at)
    await play()
    if (this.over) return
    this.busy = false
    player.face(null)
    player.mode = 'libre'
  }
  private async sell(npc: Npc) {
    const { w, rng } = this
    await this.scene(npc, async () => {
      w.hud.say('Un vecino', pick(rng, WANTS), 2, 'ya')
      npc.mood = 'habla'
      await pause(700)
      if (this.over) return
      w.sound.play('cosa/chupetines', w.player.pos)
      const juego = new Elegir(w, rng, alVecino(w, npc))
      await new Promise<void>((ok) => { this.faena = new Faena(w, juego, null, () => ok()) })
      this.faena = null
      if (!juego.part) { npc.mood = 'quieto'; return }
      w.hud.say('Un vecino', pick(rng, TAKES), 2, 'ya')
      const paid = Math.round(precio(this.home.barrio, venta('chupetines'), LOLLIPOP * juego.worth) / 100) * 100
      w.player.gesture('recibir')
      w.sound.play('moneda', w.player.pos)
      this.buyer = null
      this.send(npc)
      this.deals.did('chupetines', paid)
    })
  }
  private async collect(b: Thing) {
    const { w } = this
    await this.scene(b, async () => {
      w.player.gesture('agacha')
      await pause(450)
      if (this.over) return
      b.root.removeFromParent()
      this.bottles = this.bottles!.filter((x) => x !== b)
      w.sound.play('copas', w.player.pos)
      this.deals.did('botellas', BOTTLE * this.home.barrio.mult)
    })
  }
  private async greet(other: Colega) {
    const { w } = this
    this.greeted = true
    await this.scene(other.spot, async () => {
      w.player.gesture('chocaCinco')
      w.hud.say(other.name, pick(this.rng, HELLOS), 3.5, 'ya')
      await pause(1100)
      if (!this.over) this.deals.did('saludos')
    })
  }

  private gift(): Spot {
    const { w } = this
    if (!this.carries && !lleva(w.save).includes('flores')) {
      const f = this.flowers ??= this.put(this.sidewalk(70, 170), (root) => {
        const bunch = makeGoods('flores')
        bunch.position.y = 0.12
        root.add(bunch)
      })
      return { at: f, kind: 'mision', label: 'Agarrar las flores', act: () => void this.take(f) }
    }
    if (!this.her) {
      const at = this.sidewalk(70, 170)
      this.her = w.crowd.spawn('novia', at.x, at.z)
      this.her.mood = 'brazos'
    }
    const { her } = this
    return { at: her, kind: 'novia', label: 'Darle las flores', act: () => void this.give(her) }
  }
  private async take(f: Thing) {
    const { w } = this
    await this.scene(f, async () => {
      w.player.gesture('agacha')
      await pause(450)
      if (this.over) return
      f.root.removeFromParent()
      this.flowers = null
      this.carries = true
      w.sound.play('cosa/flores', w.player.pos)
      w.hud.shout('Conseguiste flores', 'bien', 'Llevaselas a Yamila')
    })
  }
  private async give(her: Npc) {
    const { w } = this
    await this.scene(her, async () => {
      w.hud.say('Vos', 'Son para vos.', 2, 'ya')
      w.player.gesture('regala')
      await pause(1300)
      if (this.over) return
      her.mood = 'huele'
      w.sound.play('ternura', her)
      w.hud.say(YAMILA, pick(this.rng, LOVES), 3, 'ya')
      await pause(3000)
      if (this.over) return
      this.her = null
      this.carries = false
      this.send(her)
      w.update({ novia: 'bien' })
      this.deals.did('regalos')
    })
  }

  get route(): readonly Vec2[] | undefined { return this.guia?.path }
  get prompts(): HudState['prompts'] {
    if (this.faena) return this.faena.prompts
    const s = !this.busy && this.w.player.mode === 'libre' && this.reached(this.spots)
    return s && s.label ? [{ action: 'usar', label: s.label }] : []
  }
  get blips(): Blip[] { return this.spots.flatMap((s) => (s.kind ? [{ x: s.at.x, z: s.at.z, kind: s.kind }] : [])) }
  close(): void {
    const { w } = this
    this.over = true
    this.faena?.close()
    if (this.busy) { this.busy = false; w.player.face(null); w.player.mode = 'libre' }
    for (const n of [this.buyer, this.her, ...this.leaving.map((l) => l.npc)]) if (n) w.crowd.remove(n)
    for (const t of [...(this.bottles ?? []), this.flowers]) t?.root.removeFromParent()
    this.buyer = this.her = this.flowers = this.bottles = null
    this.leaving = []
  }
}
