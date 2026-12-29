import { U } from '../core/uniforms'
import type { Slot } from '../city/slots'
import type { Vec2 } from '../core/types'
import type { HudState } from '../hud/types'
import { clearSpot } from '../people/solid'
import type { Npc } from '../people/types'
import { type Rng, type SpotUp, pick, plata } from '../rules'
import { Apartar } from './manos/apartar'
import { Asar } from './manos/asar'
import { Cebar } from './manos/cebar'
import { alVecino } from './manos/clientes'
import { Faena, type Juego } from './manos/faena'
import { Rascar } from './manos/rascar'
import { Sintonizar } from './manos/sintonizar'
import { Despedida, vereda } from './vereda'
import { type Cuadra, type World, near } from './world'

type Oficio = 'chori' | 'parlante' | 'perro' | 'conos' | 'mate'
const AGAIN_SECONDS: Record<Oficio, number> = { chori: 75, parlante: 150, perro: Infinity, conos: 90, mate: 110 }
const LEFT_SECONDS = 12
const GUEST_COMES = 15
const REACH = 2.2
const DOG_REACH = 1.7
const CONE_REACH = 2.8
const CONE_TO_SLOT = 9
const CONES_A_DAY = 2
const CHORI_PAY = 500
const LIGHTS_ON = 0.5
const GUEST_NEAREST = 3.2
const GUEST_STEP = 0.4
const GUEST_STEPS = 30
const GUEST_ROOM = 0.45
const GUEST_ASKS = 9
const ASKS = ['¿No sale un matecito, maestro?', 'Traje las facturas. ¿Vos ponés el mate?', '¿Está caliente el agua, vecino?']

interface Deals { spot(): Record<SpotUp, number>; paid(money: number): void; fed(worth: number): void; tuned(): void; petted(): void; saved(): void }
interface Spot { what: Oficio; at: Vec2; label: string; reach: number; start(): { juego: Juego; won(): void } }

export class Oficios {
  private faena: Faena | null = null
  private wait: Record<Oficio, number> = { chori: 0, parlante: 0, perro: 0, conos: 0, mate: GUEST_COMES }
  private cones = 0
  private guest: { npc: Npc; to: Vec2; here: boolean; asked: boolean } | null = null
  private leaving: Despedida
  private reached: Spot | null = null

  constructor(private w: World, private rng: Rng, private home: Cuadra, private deals: Deals) { this.leaving = new Despedida(w, rng, home) }

  get busy(): boolean { return !!this.faena }
  get prompts(): HudState['prompts'] {
    if (this.faena) return this.faena.prompts
    return this.reached ? [{ action: 'usar', label: this.reached.label }] : []
  }

  update(dt: number, free: boolean, pressed: boolean): void {
    this.leaving.update(dt)
    for (const k of Object.keys(this.wait) as Oficio[]) this.wait[k] -= dt
    if (this.faena) return this.faena.update(dt)
    this.host()
    this.reached = free && this.w.player.mode === 'libre' ? this.nearest() : null
    if (pressed && this.reached) this.begin(this.reached)
  }

  private nearest(): Spot | null {
    const d = (s: Spot) => near(s.at, this.w.player.pos)
    return this.spots().filter((s) => this.wait[s.what] <= 0 && d(s) < s.reach).sort((a, b) => d(a) - d(b))[0] ?? null
  }
  private spots(): Spot[] {
    const { w, rng, deals, guest } = this
    const { puesto, save } = w
    const { chori, parlante, conos } = deals.spot()
    const list: Spot[] = []
    if (puesto.grill && puesto.fire) list.push({ what: 'chori', at: puesto.grill, label: 'Hacer choris', reach: REACH, start: () => { const juego = new Asar(w, rng, chori); return { juego, won: () => this.sell(juego.worth, chori) } } })
    if (puesto.speaker && U.uPower.value > LIGHTS_ON) list.push({ what: 'parlante', at: puesto.speaker, label: 'Buscar la cumbia', reach: REACH, start: () => ({ juego: new Sintonizar(w, rng, parlante), won: () => { w.hud.shout('¡Suena la cumbia!', 'bien', 'Las propinas pagan 15% más por un rato'); deals.tuned() } }) })
    const dog = puesto.dogAt()
    if (dog) list.push({ what: 'perro', at: dog, label: 'Rascar al perro', reach: DOG_REACH, start: () => ({ juego: new Rascar(w, rng), won: () => { w.hud.shout('¡Perro feliz!', 'bien', 'Hoy espanta a un chorro más'); deals.petted() } }) })
    const slot = conos && this.cones < CONES_A_DAY ? this.slot() : null
    if (slot) list.push({ what: 'conos', at: slot.cone, label: 'Guardar un lugar', reach: CONE_REACH, start: () => ({ juego: new Apartar(w, slot.slot, conos), won: () => { this.cones++; w.hud.shout('¡Lugar guardado!', 'bien', 'Un lugar libre más, y el próximo auto paga 40% más'); deals.saved() } }) })
    if (guest?.here) list.push({ what: 'mate', at: guest.npc, label: 'Cebarle un mate', reach: REACH, start: () => { const juego = new Cebar(w, guest.npc, alVecino(w, guest.npc), save.self.mate); return { juego, won: () => { w.hud.shout('¡Qué buen mate!', 'bien', 'Tenés más energía y pagan 20% más por un rato'); deals.fed(juego.worth) } } } })
    return list
  }
  private slot(): { cone: Vec2; slot: Slot } | null {
    const { puesto, traffic, player: { pos } } = this.w
    const cone = [...puesto.cones].sort((a, b) => near(a, pos) - near(b, pos))[0]
    if (!cone || near(cone, pos) > CONE_REACH) return null
    const slot = this.home.slots.filter((s) => traffic.isFree(s) && near(s, cone) < CONE_TO_SLOT).sort((a, b) => near(a, cone) - near(b, cone))[0]
    return slot ? { cone, slot } : null
  }

  private begin({ what, at, start }: Spot) {
    const { w } = this
    this.reached = null
    w.player.face(at)
    const { juego, won } = start()
    this.faena = new Faena(w, juego, null, (how) => {
      this.faena = null
      w.player.face(null)
      this.wait[what] = how === 'hecho' ? AGAIN_SECONDS[what] : LEFT_SECONDS
      if (how === 'hecho') won()
      if (what === 'mate' && how === 'hecho') this.dismiss()
    })
  }
  private sell(worth: number, level: number) {
    const { w, home: { barrio } } = this
    const paid = Math.round((CHORI_PAY * (level + 1) * barrio.mult * 4 * worth) / 100) * 100
    if (!paid) return w.hud.shout('Se quemó todo', 'mal', 'No se vendió ninguno')
    w.hud.shout(`+${plata(paid)}`, 'plata', 'Vendiste los choris')
    w.sound.play('billete')
    this.deals.paid(paid)
  }

  private host() {
    const { w, guest } = this
    const { crowd, player: { pos }, save, hud } = w
    if (!guest) { if (this.wait.mate <= 0 && save.self.mate) this.invite(); return }
    const { npc } = guest
    if (!guest.here) { npc.mood = 'camina'; guest.here = crowd.goTo(npc, guest.to, 1.6); return }
    npc.mood = 'quieto'
    if (near(npc, pos) > GUEST_ASKS) return
    npc.heading = Math.atan2(pos.x - npc.x, pos.z - npc.z)
    if (!guest.asked) guest.asked = hud.say('Un vecino', pick(this.rng, ASKS), 3)
  }
  private invite() {
    const { w } = this
    const to = this.seat()
    if (!to) return
    const from = vereda(w, this.rng, this.home, 10, 40)
    this.guest = { npc: w.crowd.spawn('peaton', from.x, from.z), to, here: false, asked: false }
  }
  private seat(): Vec2 | null {
    const { city, puesto } = this.w
    const chair = puesto.chairAt()
    if (!chair) return null
    const { dx, dz } = this.home.edge
    const apart = Array.from({ length: GUEST_STEPS }, (_, i) => (GUEST_NEAREST + (i >> 1) * GUEST_STEP) * (i % 2 ? -1 : 1))
    return apart.map((k) => ({ x: chair.x + dx * k, z: chair.z + dz * k })).find((p) => !puesto.boxes(p.x, p.z, GUEST_ROOM).length && near(clearSpot(city, p, GUEST_ROOM), p) < 0.1) ?? null
  }
  private dismiss() {
    if (!this.guest) return
    this.leaving.send(this.guest.npc)
    this.guest = null
  }

  close(): void {
    this.faena?.close()
    this.faena = null
    if (this.guest) this.w.crowd.remove(this.guest.npc)
    this.guest = null
    this.leaving.close()
  }
}
