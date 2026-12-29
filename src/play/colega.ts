import { planAt } from '../cars/flota'
import type { Car } from '../cars/types'
import type { Edge } from '../city/city'
import type { Vec2 } from '../core/types'
import { type Slot, slotsOf } from '../city/slots'
import { U } from '../core/uniforms'
import { TRAPITOS } from '../imperio'
import { Pelea } from '../people/pelea'
import { Person } from '../people/person'
import type { Npc } from '../people/types'
import type { Look } from '../people/wardrobe'
import { type Rng, pick, seeded, shuffled } from '../rules'
import { Solos } from './solos'
import { type Cuadra, type World, near } from './world'

const [FROM, TO] = [45, 230]
const SEES = 170
const SPOTS = 4
/** Of the blocks around, the day picks from the closest ones: there the player sees him. */
const CLOSEST = 6
const EVERY = [9, 22] as const
const WALK = 2.4
const AHEAD = 5
const PATIENCE = 12
/** A car next to the player does not leave: the player can be busy with it. */
const ROOM = 14

/** Kept from day to day, so the cloths do not pile up in the graphics card. */
const rags: Pelea[] = []

/** A trapito who works another block. He is only part of the street: he does not talk, fight or take cars from the player. */
export class Colega {
  private npc: Npc | null = null
  private solos: Solos
  private parked: { car: Car; slot: Slot }[] = []
  private next = 2
  private t = 0
  private at: Slot
  /** Seconds left to walk there. If something is in the way, he stays where he is. */
  private going = 0

  private constructor(private w: World, private rng: Rng, private edge: Edge, private slots: readonly Slot[], private look: Look, private rag: Pelea, readonly name: string) {
    this.solos = new Solos(w)
    this.at = slots[0]
  }

  /** One or two each day, on blocks that change with the day. */
  static ofDay(w: World, home: Cuadra): Colega[] {
    const { city, traffic: { roads } } = w
    const rng = seeded(w.save.day * 5171 + home.edge.id)
    const mine = w.save.esquinas.map((e) => e.quien)
    const all = city.edgesNear(home.x, home.z, TO).flatMap((edge) => {
      if (edge.id === home.edge.id) return []
      const spots = slotsOf(city, edge).filter((s) => roads.legal(edge, s.side < 0 && !edge.oneWay ? -1 : 1) && near(s, home) > FROM).sort((a, b) => near(a, home) - near(b, home))
      const slots = spots.filter((s) => s.side === spots[0].side).slice(0, SPOTS)
      return slots.length < 2 ? [] : [{ edge, slots }]
    })
    const blocks = shuffled(rng, all.sort((a, b) => near(a.slots[0], home) - near(b.slots[0], home)).slice(0, CLOSEST))
    const people = shuffled(rng, TRAPITOS.filter((p) => !mine.includes(p.id)))
    return blocks.slice(0, rng() < 0.5 ? 1 : 2).map((b, i) => new Colega(w, rng, b.edge, b.slots, people[i].look, rags[i] ??= new Pelea(), people[i].name))
  }

  /** Where he is, also when he is too far to be drawn. */
  get spot(): Vec2 { return this.npc ?? this.beside(this.at) }
  get here(): boolean { return !!this.npc }

  /** On the sidewalk, ahead of the car that comes in. */
  private beside(s: Slot) { return this.w.city.pointOn(this.edge, s.t + (s.side < 0 && !this.edge.oneWay ? -AHEAD : AHEAD), s.side * (this.edge.road / 2 + 0.8)) }

  update(dt: number): void {
    const { w } = this
    if (near(w.player.pos, this.slots[0]) > SEES) { this.close(); return }
    const npc = this.npc ??= this.enter()
    this.t += dt
    const [work] = this.solos.list
    this.solos.update(dt)
    if (work?.car.state === 'estacionado') { this.parked = [...this.parked, work]; this.next = EVERY[0] + this.rng() * (EVERY[1] - EVERY[0]) }
    if (work && work.slot !== this.at) { this.at = work.slot; this.going = PATIENCE }
    if ((this.going -= dt) > 0) { npc.mood = 'camina'; if (w.crowd.goTo(npc, this.beside(this.at), WALK)) this.going = 0 }
    else {
      const at = work?.car ?? this.at
      npc.heading = Math.atan2(at.x - npc.x, at.z - npc.z)
      npc.mood = !work ? 'quieto' : this.t % 5 < 2.5 ? 'habla' : 'festeja'
    }
    if (npc instanceof Person && npc.playing.track?.hands.length) this.rag.update(dt, this.t, npc, 1, U.uWind.value)
    if (!work && (this.next -= dt) < 0) this.call()
  }
  private call() {
    const { w: { traffic, player }, rng } = this
    this.next = EVERY[0]
    const free = this.slots.filter((s) => traffic.isFree(s))
    if (free.length) { const slot = pick(rng, free); this.solos.park(slot, planAt(rng, slot, 0)) }
    if (free.length > 1) return
    const old = this.parked.find((p) => p.car.state === 'estacionado' && near(p.car, player.pos) > ROOM)
    this.parked = this.parked.filter((p) => p !== old && p.car.state === 'estacionado')
    if (old) traffic.leave(old.car)
  }
  private enter() {
    const { w } = this
    const post = this.beside(this.at)
    w.traffic.keepFree(this.slots.slice(1))
    w.crowd.root.add(this.rag.root)
    const npc = w.crowd.spawn('peaton', post.x, post.z, this.look)
    npc.talk = 'explica'
    return npc
  }
  close(): void {
    if (!this.npc) return
    this.solos.clear()
    this.w.crowd.remove(this.npc)
    this.rag.root.removeFromParent()
    this.npc = null
  }
}
