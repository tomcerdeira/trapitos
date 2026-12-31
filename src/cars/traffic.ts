import type { BotinId } from '../ventas'
import * as THREE from 'three'
import { LATE, type LateModel, loadLate } from '../assets'
import type { City, Edge } from '../city/city'
import { type Slot, slotsOf } from '../city/slots'
import type { Frame, Glow, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { type CarKind, type CarPlan, planCar, seeded } from '../rules'
import { Auto, type Hail, openings } from './auto'
import { buildCatalog, buildLate, isIn } from './catalog'
import { keyAt } from './flota'
import { Caller, FAINT } from './caller'
import { Movers } from './crowdfill'
import { driveStep } from './drive'
import { Flow, roomAt } from './flow'
import { Fleet } from './fleet'
import type { Baked } from '../people/bake'
import type { FolkName } from '../people/clips'
import type { NearBoxes } from '../people/solid'
import { CarFx } from './fx'
import { Kerb, kerbOf } from './kerb'
import { bend, type Lane, Roads, type Track } from './lanes'
import { nearestLane, rejoin, startMove } from './merge'
import { nearBox, overlap } from './obb'
import { Parking } from './parking'
import { bravo, styleOf } from './personality'
import { routeTo, upstream } from './route'
import type { Box, Car, DriveInput, GuideState, Reaction, Traffic, TrapoCommand } from './types'
import type { VehicleKey } from './vehicles'

const NEAR = { alta: 38, media: 26, baja: 17, minima: 13 }
const HAIL: Record<Hail, { key: VehicleKey; name: string; color?: string }> = { patrulla: { key: 'patrulla', name: 'Patrullero' }, grua: { key: 'tow', name: 'Grúa' }, bondi: { key: 'colectivo', name: 'Colectivo' }, transa: { key: 'coupe', name: 'Cupé', color: '#0d0e11' } }
const reactionSeconds = { ask: 35, pay: 1.8, angry: 1.5, refuse: 1.28 }
const JOIN = 12
const BESIDE = [6, 0, 12, -6, 18, -12, 24]
const RETRY = 0.35
const SETTLE = 1.6
const SHORT = 8.5
const LIMIT = 12
const TOO_LONG = 40
const BUILD_MS = 2.2
const still: GuideState = { progress: 0, kerb: 0, rear: 0, front: 0, angle: 0, bumps: 0, bumped: false, blind: false, sliding: false, drift: 0 }

interface TrafficSounds { things: NearBoxes; onHonk: ((c: Car) => void) | null; onBump: ((c: Car, force: number) => void) | null; dressWith(folk: (name: FolkName) => Baked | null): void }

class CityTraffic implements Traffic, TrafficSounds {
  readonly root = new THREE.Group()
  onHonk: ((c: Car) => void) | null = null
  onBump: ((c: Car, force: number) => void) | null = null
  private readonly catalog = buildCatalog()
  private readonly rng = seeded(20261)
  readonly roads: Roads
  private readonly flow: Flow
  private readonly movers: Movers
  private readonly kerb: Kerb
  private readonly caller: Caller
  private clock = 0
  private targets: { lane: Lane; s: number }[] = []
  private rescan = 0
  private readonly fleet: Fleet
  private readonly fx: CarFx
  private all: Auto[] = []
  private focus = { x: Infinity, z: Infinity }
  private lights: Glow[] = []
  private frustum = new THREE.Frustum()
  private view = new THREE.Matrix4()
  private ball = new THREE.Sphere()
  private boxOwner = new WeakMap<Box, Auto>()
  private demand: { x: number; z: number; n: number } | null = null
  private jobs: Generator<void, void>[] = []
  private troupe: Auto[] = []

  constructor(private city: City) {
    this.roads = new Roads(city)
    this.flow = new Flow(this.roads, this.rng)
    this.flow.onImpatient = (a) => { if (this.rng() < 0.6) this.honk(a) }
    this.movers = new Movers(city, this.roads, this.catalog, this.flow, this.rng)
    this.kerb = new Kerb(city, this.catalog)
    this.caller = new Caller(city, this.roads, this.flow, this.movers, this.rng, (x, z, r) => this.seen(x, z, r))
    this.fleet = new Fleet(this.catalog)
    this.fx = new CarFx(this.catalog, (x, z) => city.groundAt(x, z))
    this.root.add(this.fleet.root, this.fx.root)
  }

  things: NearBoxes = () => []
  dressWith(folk: (name: FolkName) => Baked | null) { this.fx.folk = folk }
  get cars(): readonly Auto[] {
    if (this.kerb.changed || this.movers.changed) {
      this.all = [...this.movers.list, ...this.kerb.parked]
      this.kerb.changed = this.movers.changed = false
    }
    return this.all
  }
  carAt(slotId: string): Auto | null { return this.kerb.get(slotId) }
  driven(slotId: string, at: Vec2 & { heading: number }): Auto | null {
    const a = this.kerb.near(at.x, at.z, 1).find((c) => !c.slot && Math.hypot(c.x - at.x, c.z - at.z) < 1) ?? this.kerb.fetch(slotId)
    if (!a) return null
    this.takeWheel(a)
    a.place(at.x, at.z, at.heading)
    return a
  }
  isFree(slot: Slot): boolean {
    if (this.kerb.get(slot.id) || this.movers.list.some((a) => a.slot?.id === slot.id && a.state !== 'sale')) return false
    const area: Box = { x: slot.x, z: slot.z, heading: slot.heading, halfLen: 1.9, halfWidth: 0.8 }
    return !this.boxesNear(slot.x, slot.z, 6).some((b) => overlap(area, b))
  }
  blocks(car: Car): boolean { return car.state === 'estacionado' && (car as Auto).blocks }
  boxesNear(x: number, z: number, r: number): Box[] {
    const out = this.kerb.boxes(x, z, r)
    for (const a of this.movers.list) if (Math.hypot(a.x - x, a.z - z) < r + a.dims.len / 2) out.push(a.box())
    return out
  }
  setPedestrians(list: readonly Vec2[]) { this.flow.people = list }
  setDemand(x: number, z: number, n: number) {
    if (this.demand?.x !== x || this.demand.z !== z) this.rescan = 0
    this.demand = { x, z, n }
  }
  keepFree(slots: readonly Slot[]) {
    for (const s of slots) {
      const a = this.kerb.get(s.id)
      if (!a) this.kerb.free(s)
      else if (!Number.isFinite(this.focus.x) || !this.seen(a.x, a.z, 4)) this.kerb.remove(a)
      else this.leave(a)
    }
  }

  fill(slots: readonly Slot[]) { for (const s of slots) if (this.caller.hidden(s, 5) && this.isFree(s)) this.kerb.take(s) }
  setRush(k: number) { this.movers.rush = k }

  async loadLate(names: readonly LateModel[] = LATE) {
    for (const name of names) { await loadLate(name); this.jobs.push(this.addLate(name)) }
  }
  private *addLate(name: LateModel): Generator<void, void> {
    const v = yield* buildLate(name)
    this.fleet.stock(v)
    this.catalog.set(name, v)
  }
  private work() {
    const end = performance.now() + BUILD_MS
    while (this.jobs.length && performance.now() < end) if (this.jobs[0].next().done) this.jobs.shift()
  }
  has(what: CarKind | 'grua') { return what === 'grua' ? this.catalog.has(HAIL.grua.key) : isIn(this.catalog, what) }

  spawnSeeker(plan: CarPlan, slot: Slot): Car {
    const rng = plan.seed === undefined ? this.rng : seeded(plan.seed)
    const a = this.movers.make(plan, keyAt(plan, rng, slot), slot, rng)
    a.state = 'busca'
    const to = this.targetLane(slot)
    if (!this.caller.send(a, to, this.clock, undefined, FAINT)) this.enterFrom(a, to.lane, to.s, 48)
    this.movers.add(a)
    if (a.dims.len > 6) this.clearRoom(slot, a.dims.len)
    return a
  }
  stage(plan: CarPlan, slot: Slot): Car {
    const rng = plan.seed === undefined ? this.rng : seeded(plan.seed)
    const a = this.movers.make(plan, keyAt(plan, rng, slot), slot, rng)
    a.slot = slot
    this.movers.add(a)
    this.ready(a, this.plan(a, slot)!)
    return a
  }
  pose(car: Car, at: Vec2 & { heading: number; speed: number; steer: number }) { Object.assign(car, at) }
  resume(car: Car, progress: number, drift: number) { (car as Auto).parking?.resume(car, progress, drift) }
  steerOf(car: Car) { return (car as Auto).steer }
  prepare(edge: Edge, cars: readonly { plan: CarPlan; slot: Slot }[], empty: readonly Slot[] = []) {
    this.kerb.reset(edge)
    const clear = (slot: Slot) => { const a = this.kerb.get(slot.id); if (a) this.kerb.remove(a); else this.kerb.free(slot) }
    for (const slot of [...cars.map(c => c.slot), ...empty]) clear(slot)
    for (const { plan, slot } of cars) {
      const key = keyAt(plan, seeded(plan.seed!), slot)
      const a = new Auto(plan, key, this.catalog.get(key)!.dims)
      if (a.dims.len > 5 && !this.plan(a, slot, false)) for (const b of this.beside(slot, a.dims.len)) this.kerb.remove(b)
    }
  }
  private beside(slot: Slot, len: number) { return this.kerb.near(slot.x, slot.z, len / 2 + 3.6).filter((b) => Math.abs(Math.cos(b.heading - slot.heading)) > 0.9) }
  private clearRoom(slot: Slot, len: number) {
    for (const b of this.beside(slot, len)) { if (this.caller.hidden(b, b.dims.len)) this.kerb.remove(b); else this.leave(b) }
  }

  call(car: Car, slot: Slot) {
    const a = car as Auto
    a.slot = slot
    a.state = 'llega'
    a.parking = null
    const { lane, s } = this.targetLane(slot)
    a.goal = { lane, s, stop: false, go: () => this.approach(a, slot) }
    a.dest = { lane, s }
    a.blinker = kerbOf(slot, this.city.edges[slot.edge]).kerb > 0 ? -1 : 1
    a.scoot = a.coming = a.retry = a.still = a.nudge = 0
    a.rushing = false
    if (!this.caller.ready(a, { lane, s }) && !this.caller.send(a, { lane, s }, this.clock)) this.steerTo(a, lane, s)
    if (a.dims.len > 5 && !this.plan(a, slot, false)) this.clearRoom(slot, a.dims.len)
  }
  private targetLane(slot: Slot): { lane: Lane; s: number } {
    const e = this.city.edges[slot.edge]
    const w = this.roads.way(e, slot.side < 0 && !e.oneWay ? -1 : 1)
    const lane = this.roads.lane(w, slot.side < 0 && e.oneWay ? w.lanes.length - 1 : 0)
    return { lane, s: Math.min(lane.len - 0.5, Math.max(1.5, this.roads.along(w, slot) + 6 - JOIN)) }
  }
  private steerTo(a: Auto, lane: Lane, s: number) {
    a.wish = a.next ? a.wish : null
    const from = a.next?.to ?? a.lane ?? a.turn?.to
    a.route = (from && routeTo(this.roads, from, a.lane && !a.next ? a.s + (a.speed * a.speed) / 5 + 2 : 0, lane, s, 420)?.turns) || []
  }
  private enterFrom(a: Auto, lane: Lane, s: number, dist: number) {
    for (let i = 0; i < 14; i++) {
      const u = upstream(this.roads, this.rng, lane, s, dist + i * 7)
      if (!u || !this.movers.spot(u.lane, u.s)) continue
      const p = u.lane.at(u.s)
      if (i < 9 && !this.caller.hidden(p, a.dims.len)) continue
      this.movers.put(a, u.lane, u.s, u.turns)
      return
    }
    this.enterNear(a, lane, s, dist)
  }
  private enterNear(a: Auto, to: Lane, s: number, dist: number) {
    const goal = to.at(s)
    const spots = this.city.edgesNear(goal.x, goal.z, 190).flatMap((e) => ([1, -1] as const).filter((d) => this.roads.alive(e, d)).map((d) => this.roads.lane(this.roads.way(e, d), 0)))
      .filter((l) => l.len > 16 && this.movers.spot(l, l.len / 2))
      .map((lane) => { const p = lane.at(lane.len / 2); return { lane, rank: Math.abs(Math.hypot(p.x - goal.x, p.z - goal.z) - dist) + (this.caller.hidden(p, a.dims.len) ? 0 : 400) } })
      .sort((p, q) => p.rank - q.rank)
    for (const { lane } of spots.slice(0, 8)) {
      const r = routeTo(this.roads, lane, lane.len / 2, to, s, 420)
      if (r) { this.movers.put(a, lane, lane.len / 2, r.turns); return }
    }
    if (spots.length) this.movers.put(a, spots[0].lane, spots[0].lane.len / 2)
    else this.movers.put(a, to, Math.max(2, s - 25))
  }
  private seen(x: number, z: number, r: number): boolean { this.ball.center.set(x, 1, z); this.ball.radius = r; return this.frustum.intersectsSphere(this.ball) }

  private plan(a: Auto, slot: Slot, keep = true): Parking | null {
    const { seed, driver, place, bravo: hard } = a.plan
    const waiting = seed !== undefined ? [] : this.movers.list.filter((o) => o.hold && Math.hypot(o.x - slot.x, o.z - slot.z) < 15)
    const boxes = [...this.kerb.near(slot.x, slot.z, 15), ...waiting].map((o) => { const b = o.box(); this.boxOwner.set(b, o); return b })
    const style = styleOf(driver, place)
    const p = new Parking(kerbOf(slot, this.city.edges[slot.edge]), a.dims, boxes, hard ? bravo(style) : style, seeded((seed ?? a.id) * 97 + 5))
    return keep || p.room > 0.12 ? p : null
  }
  private approach(a: Auto, slot: Slot): boolean {
    const p = this.plan(a, slot)!
    const end = p.start()
    const track = bend(a, end, 0.42, 20)
    const force = a.stuck > 4 || (a.coming > SHORT && a.stuck > 1)
    if (!force && this.flow.sweeps(roomAt(slot), a)) return false
    if (!force) for (const o of this.inTheWay(a, slot, track)) {
      if ((o.state !== 'transito' && o.state !== 'busca') || !this.caller.hidden(o, o.dims.len)) return false
      this.movers.drop(o)
    }
    startMove(a, track, () => this.ready(a, p))
    return true
  }
  private inTheWay(a: Auto, slot: Slot, track: Track): Auto[] {
    const beside = (o: Auto) => o.lane === a.goal?.lane && o.speed < 4 && a.stuck < 3 && o.s > a.s + 2 && o.s < a.s + 9 + a.dims.len
    const near = (o: Auto, ...at: Vec2[]) => at.some((p) => Math.hypot(o.x - p.x, o.z - p.z) < 5 + (a.dims.len + o.dims.len) / 2)
    return this.movers.list.filter((o) => o !== a && !o.hold && (beside(o) || (o.state === 'sale' && near(o, slot, track.at(track.len))) || [0.4, 0.75, 1].some((k) => { const q = track.at(track.len * k); return nearBox(o.box(), q.x, q.z, a.dims.width / 2 + 0.4) })))
  }
  startGuide(car: Car) {
    const a = car as Auto
    if (a.parking) a.state = 'guiado'
  }
  guide(car: Car, cmd: TrapoCommand, dt: number): GuideState {
    const a = car as Auto
    if (!a.parking) return still
    const g = a.parking.step(cmd, dt)
    const b = a.parking.box()
    a.x = b.x
    a.z = b.z
    a.heading = b.heading
    a.speed = a.parking.speed
    a.steer = a.parking.wheel
    if (g.bumped) this.knock(a, a.parking.hit)
    return g
  }
  private knock(a: Auto, hit: Parking['hit']) {
    a.shove(-1.1)
    const obstacle = hit?.box ?? a.slot
    if (obstacle) a.impact(obstacle.x - a.x, obstacle.z - a.z, 0.35)
    this.onBump?.(a, hit?.force ?? 0.5)
    const other = hit && this.boxOwner.get(hit.box)
    if (other) this.alarm(other, a, hit.force)
    a.parking!.hit = null
  }
  private alarm(o: Auto, by: Auto, force: number) {
    const ahead = (o.x - by.x) * Math.sin(o.heading) + (o.z - by.z) * Math.cos(o.heading)
    o.shove(Math.sign(ahead) * Math.min(1.4, 0.5 + force * 0.6), 0.35)
    if (!o.moving) o.alarm = 6
    o.impact(by.x - o.x, by.z - o.z, force * 0.25)
  }

  park(car: Car) {
    const a = car as Auto
    this.movers.drop(a)
    a.state = 'estacionado'
    a.speed = a.blinker = a.steer = a.slide = 0
    a.parking = a.lane = a.turn = a.next = a.move = a.goal = null
    this.kerb.add(a, true)
    a.blocks = this.roads.inTheRoad(a.box())
    a.blockingSeconds = 0
    if (a.blocks) this.flow.parked = [...this.flow.parked, a]
  }
  react(car: Car, mood: Reaction) {
    const a = car as Auto
    a.reaction = mood
    a.reactedAt = this.clock
  }
  loot(car: Car, items: readonly BotinId[]) { (car as Auto).loot = items }
  leave(car: Car) {
    const a = car as Auto
    if (a.state === 'sale') return
    if (a.state !== 'estacionado') { this.dismiss(a); return }
    this.kerb.remove(a)
    this.movers.add(a)
    this.goOff(a)
  }
  dismiss(car: Car) {
    const a = car as Auto
    if (a.state === 'estacionado') { this.leave(a); return }
    a.goal = null
    a.route = []
    if (a.loose) this.goOff(a)
    else { a.state = 'transito'; a.slot = null; a.blinker = 0 }
  }
  bring(car: Car, to: Vec2) {
    const a = car as Auto
    const near = nearestLane(this.roads, to)
    if (!near) return
    const heading = near.lane.way.heading
    const p = BESIDE.map((d) => near.lane.at(Math.min(near.lane.len - 1, Math.max(1, near.s + d))))
      .find((q) => !this.movers.list.some((o) => o !== a && overlap({ ...a.box(0.4), x: q.x, z: q.z, heading }, o.box())))
    if (!p) return
    a.goal = a.lane = a.turn = a.next = a.move = null
    a.route = []
    a.speed = 0
    a.place(p.x, p.z, heading)
    a.state = 'listo'
  }
  private goOff(a: Auto) {
    a.state = 'sale'
    a.parking = null
    a.goal = null
    a.blocks = this.roads.inTheRoad(a.box())
    a.blockingSeconds = 0
    const done = () => { a.state = 'transito'; a.slot = null; a.blinker = 0; a.blocks = false }
    const boxes = [...this.kerb.near(a.x, a.z, 14), ...this.movers.list.filter((o) => o.hold && Math.hypot(o.x - a.x, o.z - a.z) < 16)].filter((o) => o !== a).map((o) => o.box())
    if (!rejoin(a, this.roads, this.flow, boxes, done)) { a.slot = null; this.park(a) }
  }

  drive(car: Car, input: DriveInput, dt: number): { hit: number } {
    const a = car as Auto
    if (a.state !== 'manejado') this.takeWheel(a)
    const near = [...this.kerb.near(a.x, a.z, 9), ...this.movers.list.filter((o) => o !== a && Math.hypot(o.x - a.x, o.z - a.z) < 14)]
    const hit = driveStep(a, input, dt, this.city, this.things(a.x, a.z, a.dims.len / 2 + 2), near, (o, force) => this.alarm(o, a, force))
    if (hit > 0.4) this.onBump?.(a, hit)
    if (input.throttle > 0.5 && a.speed < 8 && this.rng() < dt * 14) this.fx.puff(a)
    return { hit }
  }
  private takeWheel(a: Auto) {
    if (a.state === 'estacionado') { this.kerb.remove(a); this.movers.add(a) }
    a.state = 'manejado'
    a.slot = null
    a.blocks = false
    a.lane = a.turn = a.next = a.clearing = a.wish = a.move = a.parking = a.goal = a.arrive = a.hold = null
    a.blinker = a.backing = a.slide = a.spinRate = 0
  }
  headlights(car: Car) { (car as Auto).flash = 0.75 }
  wait(car: Car, over: () => boolean) { (car as Auto).hold = over }
  shape(car: Car) { return this.catalog.get((car as Auto).key)! }
  skin(car: Car) { return this.fleet.skins.get((car as Auto).key)! }
  place(car: Car, out: THREE.Matrix4) { const a = car as Auto; return out.makeRotationFromEuler(new THREE.Euler(a.pitch, a.heading, a.roll, 'YXZ')).setPosition(a.x, a.y, a.z) }
  pane(car: Car) { const a = car as Auto; const door = openings[a.key]; return { x: a.dims.width * 0.42, y: door ? (door[2] + door[3]) / 2 : this.fx.paneOf(a), z: a.paneZ } }
  chips(at: Vec2 & { y: number }, out: Vec2) { this.fx.debris.chips(at, out, 2) }
  wash(car: Car) { const a = car as Auto; a.dirt = Math.abs(a.dirt) > 1 ? -Math.abs(a.dirt) : 0 }
  damage(car: Car, what: 'vidrio' | 'gomas' | null, from: Vec2, part = 1) {
    const a = car as Auto
    a.side = (from.x - a.x) * Math.cos(a.heading) - (from.z - a.z) * Math.sin(a.heading) < 0 ? -1 : 1
    const [s, c] = [Math.sin(a.heading), Math.cos(a.heading)]
    const out = { x: c * a.side, z: -s * a.side }
    const at = (along: number, y: number, wide = 0.5) => ({ x: a.x + s * along + out.x * a.dims.width * wide, y, z: a.z + c * along + out.z * a.dims.width * wide })
    if (what === 'vidrio') {
      a.cracks = Math.round(part * 3)
      a.shove(0, -a.side * 0.3)
      const pane = at(a.paneZ, this.pane(a).y, 0.42)
      if (part < 1) this.fx.debris.chips(pane, out, 7)
      else { a.alarm = 6; this.fx.debris.shatter(pane, out, this.city.groundAt(pane.x + out.x * 0.5, pane.z + out.z * 0.5)) }
    } else if (what === 'gomas') { a.flat = part; a.shove(0, -a.side * 0.12); this.fx.debris.hiss({ x: from.x - out.x * 0.4, y: 0.32, z: from.z - out.z * 0.4 }, out) }
    else a.flat = 0
  }
  honk(car: Car) { (car as Auto).flash = 0.25; this.onHonk?.(car) }

  hail(kind: Hail, to: Vec2): Car {
    const known = this.movers.list.find((a) => a.hail === kind && a.state !== 'transito')
    const a = known ?? this.special(kind)
    const near = nearestLane(this.roads, to)
    if (!near || (a.state === 'listo' && Math.hypot(a.x - to.x, a.z - to.z) < 9)) return a
    near.s = Math.max(near.s, Math.min(18, near.lane.len / 2))
    a.goal = null
    if (known && a.loose) this.replace(a)
    if (known && this.caller.ready(a, near)) { this.sendTo(a, near.lane, near.s); return a }
    if (!this.caller.send(a, near, this.clock)) this.enterFrom(a, near.lane, near.s, 60)
    if (!this.movers.list.includes(a)) this.movers.add(a)
    this.sendTo(a, near.lane, near.s)
    return a
  }
  private replace(a: Auto) {
    const { x, z, heading } = a
    this.goOff(this.movers.twin(a))
    a.place(x, z, heading)
    this.movers.drop(a)
  }
  private special(kind: Hail): Auto {
    const plan = planCar(this.rng, 0, 'sedan')
    const h = HAIL[kind]
    const a = this.movers.make({ ...plan, spec: { ...plan.spec, name: h.name }, color: h.color ?? '#ffffff' }, h.key, this.focus)
    a.hail = kind
    return a
  }
  private sendTo(a: Auto, lane: Lane, s: number) {
    a.scoot = 0
    a.state = 'llega'
    a.blinker = 0
    a.dest = { lane, s }
    a.goal = { lane, s, stop: true, go: () => { if (a.speed > 0.4) return false; a.state = 'listo'; a.past = []; a.lane = null; a.move = null; return true } }
    const r = routeTo(this.roads, a.next?.to ?? a.lane ?? a.turn!.to, a.lane && !a.next ? a.s + 3 : 0, lane, s, 700)
    a.wish = a.next ? a.wish : null
    a.route = r?.turns ?? []
  }

  private aim(f: Frame) {
    this.view.multiplyMatrices(f.camera.projectionMatrix, this.view.copy(f.camera.matrixWorld).invert())
    this.frustum.setFromProjectionMatrix(this.view)
  }
  parade(key: VehicleKey | null, poses: readonly (Vec2 & { heading: number; speed: number })[], f: Frame) {
    this.work()
    this.aim(f)
    this.focus = { x: f.focus.x, z: f.focus.z }
    if (this.troupe[0]?.key !== key) this.troupe = []
    if (key && this.catalog.has(key)) while (this.troupe.length < poses.length) {
      const [first] = poses
      const a = this.movers.make(planCar(this.rng, 0), key, first)
      a.place(first.x, first.z, first.heading)
      this.troupe.push(a)
    }
    const cars = this.troupe.slice(0, poses.length)
    cars.forEach((a, i) => Object.assign(a, poses[i]))
    this.draw(f, Math.min(f.dt, 0.1), cars)
  }
  update(f: Frame) {
    const dt = Math.min(f.dt, 0.1)
    this.work()
    this.aim(f)
    const fresh = Math.hypot(f.focus.x - this.focus.x, f.focus.z - this.focus.z) > 150 || !Number.isFinite(this.focus.x)
    this.focus = { x: f.focus.x, z: f.focus.z }
    this.kerb.stream(f.focus.x, f.focus.z, fresh)
    this.movers.stream(this.focus, f.quality, (x, z, r) => this.seen(x, z, r), fresh, dt)
    this.clock = f.t
    this.caller.eye = { x: f.camera.position.x, y: f.camera.position.y, z: f.camera.position.z }
    this.flow.sort(this.movers.list)
    if (this.demand) this.look(this.demand, dt)
    this.clearRoad(dt)
    this.hurry(dt)
    this.flow.sort(this.movers.list)
    this.flow.watch(dt)
    for (const a of [...this.movers.list]) this.think(a, f.t, dt)
    this.draw(f, dt)
  }
  /** The game sends each driver away. This catches the cars that it forgot, and the ones that find no gap to pull out. */
  private clearRoad(dt: number) {
    this.flow.parked = this.flow.parked.filter((a) => this.blocks(a))
    for (const a of this.flow.parked) if ((a.blockingSeconds += dt) > TOO_LONG) this.leave(a)
    for (const a of [...this.movers.list]) if (a.blocks && (a.blockingSeconds += dt) > TOO_LONG) this.movers.drop(a)
  }
  private think(a: Auto, t: number, dt: number) {
    if (a.state === 'listo' && a.scoot > 0) this.shift(a, dt)
    else if (a.state === 'listo' || (a.state === 'llega' && a.loose && !a.move)) a.speed = 0
    else if (a.state !== 'guiado' && a.state !== 'manejado') {
      const before = a.speed
      this.flow.step(a, t, dt)
      if (a.speed > before + dt * 0.7 && a.speed < 7 && this.rng() < dt * (a.dims.len > 5 ? 9 : 4)) this.fx.puff(a)
    }
    if (a.state === 'llega' && a.goal && a.lane && a.lane !== a.goal.lane && !a.wish && !a.next && !a.route.length) this.reroute(a)
    if (a.lane || a.turn) this.signal(a)
  }
  private makeRoom(a: Auto) {
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    for (const o of this.movers.list) {
      const [dx, dz] = [o.x - a.x, o.z - a.z]
      const d = dx * fx + dz * fz
      if (o.hail && o.state === 'listo' && o.scoot <= 0 && d > 0 && d < 16 && Math.abs(dx * fz - dz * fx) < 2.5) o.scoot = 13
    }
  }
  private shift(a: Auto, dt: number) {
    a.speed = Math.min(6, a.speed + 5 * dt, Math.sqrt(5 * a.scoot) + 0.2)
    const d = Math.min(a.scoot, a.speed * dt)
    const x = a.x + Math.sin(a.heading) * d
    const z = a.z + Math.cos(a.heading) * d
    const box = { ...a.box(0.3), x, z }
    if (this.movers.list.some((o) => o !== a && (o.x - x) * Math.sin(a.heading) + (o.z - z) * Math.cos(a.heading) > 0 && overlap(box, o.box()))) { a.speed = 0; return }
    a.x = x
    a.z = z
    a.scoot -= d
    if (a.scoot <= 0.01) a.scoot = a.speed = 0
  }
  private hurry(dt: number) {
    for (const a of [...this.movers.list]) {
      this.recycle(a)
      if (a.state !== 'llega') { a.coming = 0; continue }
      a.coming += dt
      if (a.stuck > 0.1) this.makeRoom(a)
      if (a.coming > LIMIT) { this.deliver(a); continue }
      if (!a.goal || a.loose) continue
      a.retry -= dt
      if (a.hail && a.coming > 6 && a.coming % 3 < dt && a.lane === a.goal.lane && Math.abs(a.goal.s - a.s) < 32) a.goal.s = a.s + (a.speed * a.speed) / 7 + 0.5
      if (a.coming > SHORT && a.retry <= 0 && this.caller.path(a, a.goal) > 32) { this.caller.close(a, a.goal, this.clock); a.retry = SETTLE; continue }
      const fine = this.caller.onTrack(a, a.goal)
      a.rushing ||= fine
      if (a.retry > 0 || (fine && !this.caller.farAndUnseen(a, a.goal))) continue
      a.retry = RETRY
      if (this.caller.send(a, a.goal, this.clock, a.coming > 4 ? 14 : undefined, a.coming > 1 && (a.stuck < 1 || a.stuck > 3) ? (a.coming > 3 ? 8 : FAINT) : Infinity)) a.retry = SETTLE
    }
  }
  private turnBack(a: Auto) {
    const from = a.lane!.way
    if (a.dims.len > 6 || from.edge.oneWay) { if (a.still > 5) this.movers.drop(a); return }
    const lane = this.roads.lane(this.roads.way(from.edge, from.dir > 0 ? -1 : 1), 0)
    const s = Math.min(lane.len - 1, Math.max(1, this.roads.along(lane.way, a)) + 5)
    startMove(a, bend(a, lane.at(s), 0.46, 22), () => { a.move = null; a.lane = lane; a.s = s; a.state = 'transito' })
    a.state = 'sale'
    a.aside = false
  }
  private recycle(a: Auto) {
    if (a.still > 1.5 && a.lane && !a.goal && !a.wish && !a.next && !this.flow.on(a.lane).some((o) => o.s > a.s) && !this.roads.options(a.lane).length) { this.turnBack(a); return }
    if ((a.state !== 'transito' && a.state !== 'busca' && a.state !== 'sale') || (a.still < 3 && a.held < 5) || !this.caller.hidden(a, a.dims.len)) return
    a.state = 'transito'
    a.hold = null
    this.movers.drop(a)
  }
  private deliver(a: Auto) {
    if (a.hail) { if (!a.goal) return; if (a.lane !== a.goal.lane || Math.abs(a.s - a.goal.s) > 45) this.movers.put(a, a.goal.lane, Math.max(3, a.goal.s - 6)); a.goal.s = a.s; a.speed = 0; return }
    const p = a.slot && this.plan(a, a.slot)
    if (!p) return
    a.lane = a.turn = a.next = a.clearing = a.wish = a.move = a.goal = a.arrive = null
    this.ready(a, p)
  }
  private ready(a: Auto, p: Parking) {
    const end = p.start()
    a.move = null
    a.parking = p
    a.state = 'listo'
    a.speed = 0
    a.place(end.x, end.z, end.heading)
  }
  private look(at: { x: number; z: number; n: number }, dt: number) {
    if ((this.rescan -= dt) <= 0) {
      this.rescan = 0.4
      const e = this.city.nearestEdge(at.x, at.z)
      this.flow.home = e?.id ?? -1
      this.targets = e && at.n ? slotsOf(this.city, e).filter((s) => this.isFree(s)).map((s) => this.targetLane(s)) : []
    }
    this.caller.demand(at.n, this.targets, this.clock, dt)
  }
  private reroute(a: Auto) {
    const g = a.goal!
    const r = routeTo(this.roads, a.lane!, a.s, g.lane, g.s, 700)
    if (r) a.route = r.turns
    else if (!this.seen(a.x, a.z, 4)) this.enterFrom(a, g.lane, g.s, 60)
  }
  private signal(a: Auto) {
    if (a.state === 'llega' && !a.hail) return
    const turn = a.turn ?? a.next ?? a.wish
    const close = a.turn || (a.lane && a.lane.len - a.s < 32)
    const bearing = turn && close ? Math.sin(turn.to.way.heading - turn.from.way.heading) : 0
    a.blinker = Math.abs(bearing) > 0.5 ? Math.sign(bearing) : a.state === 'busca' ? -1 : 0
  }

  private draw(f: Frame, dt: number, cars: readonly Auto[] = this.cars) {
    const night = U.uNight.value
    const cam = f.camera.position
    const lod = NEAR[f.quality]
    this.fleet.begin()
    this.fx.begin()
    // Near to far: so each pass cuts the list where it stops seeing (look/trim).
    const away = (a: Auto) => Math.hypot(a.x - cam.x, a.z - cam.z, cam.y)
    for (const { a, dist } of cars.map((a) => ({ a, dist: away(a) })).sort((p, q) => p.dist - q.dist)) {
      if (a.moving || a.alarm > 0 || a.sinking || Math.abs(a.pitch) + Math.abs(a.roll) > 0.0005) a.settle(dt)
      if (a.reaction) {
        const elapsed = f.t - a.reactedAt
        if ((a.moving && !a.hold) || elapsed > reactionSeconds[a.reaction]) a.reaction = null
        a.door = a.reaction === 'refuse' && openings[a.key] ? THREE.MathUtils.smoothstep(elapsed, 0.15, 0.48) * (1 - THREE.MathUtils.smoothstep(elapsed, 0.9, 1.28)) : 0
      }
      if (a.reaction || a.windowDown) {
        const down = a.reaction && a.reaction !== 'angry'
        a.windowDown = THREE.MathUtils.clamp(a.windowDown + dt * (down ? 1.8 : -1.6), 0, 1)
      }
      const visible = this.seen(a.x, a.z, a.dims.len * 0.75)
      if (!visible && dist > 34) continue
      a.wasNear = dist < lod + (a.wasNear ? 3 : 0)
      this.fleet.add(a, a.wasNear, dist > 85, night, f.t)
      if (visible) this.fx.add(a, a.wasNear, dist, cam, night, f.t, f.focus)
    }
    this.fleet.end()
    this.fx.end(dt, night)
    this.collectGlows(night, f.t)
  }
  private collectGlows(night: number, t: number) {
    this.lights = []
    const list = this.movers.list.filter((a) => a.moving).map((a) => [Math.hypot(a.x - this.focus.x, a.z - this.focus.z), a] as const).filter(([d]) => d < 120).sort((p, q) => p[0] - q[0]).slice(0, 14)
    for (const [, a] of list) {
      const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
      const at = (d: number, radius: number, color: string, power: number) => this.lights.push({ x: a.x + fx * d, z: a.z + fz * d, radius, color, power })
      if (night > 0.1) {
        at(a.dims.len / 2 + 6, 9, '#ffdca4', night * 0.7)
        if (a.brake > 0.4) at(-a.dims.len / 2 - 1.2, 3.4, '#ff2410', night * 0.5)
        if (a.key === 'colectivo') at(0, 6, '#ffcf8a', night * 0.45)
      }
      if (a.hail === 'patrulla' || a.hail === 'grua') { const red = (t * 2.3) % 1 < 0.5; at(0, 13, a.hail === 'grua' ? '#ffa020' : red ? '#ff1a10' : '#1c46ff', 0.25 + night * 0.9) }
    }
  }
  glows(): Glow[] { return this.lights }
}

export const createTraffic = (city: City): Traffic & TrafficSounds => new CityTraffic(city)
