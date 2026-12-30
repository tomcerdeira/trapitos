import * as THREE from 'three'
import type { Car } from '../cars/types'
import type { City, Edge } from '../city/city'
import { type Slot, slotsOf } from '../city/slots'
import type { Input } from '../core/inputTypes'
import type { Frame } from '../core/types'
import { createParkingHud } from '../hud/parking'
import type { Marker } from '../hud/types'
import type { Gesture, PlayerMode } from '../people/types'
import type { View } from '../people/view'
import { Job, perfectKerb } from '../play/job'
import { Mareo } from '../play/mareo'
import { near, type World } from '../play/world'
import type { Puesta } from '../ropa'
import { type CarPlan, planCar, seeded } from '../rules'
import type { Emitter } from '../sound/sound'
import { createDust, throwPapers } from './dust'
import type { Room } from './match'
import type { ParkingState } from './socket'

const GOLD = '#ffc944'
const CAR_TIER = 2
/** The player waits this far ahead of the place, and looks at the car that comes. A kiosk can be there. */
const WAITS_AHEAD = [5, 1, -3]
const KIOSK_ROOM = 5
const PAPER_SECONDS = 0.06
const CHEERS: readonly Gesture[] = ['festejo', 'baile']
const COMPLAINTS: readonly Gesture[] = ['bronca', 'hombros']
const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

const slotNear = (city: City, edge: Edge, x: number): Slot => {
  const far = (s: Slot) => Math.abs(s.t - edge.length / 2 - x)
  return slotsOf(city, edge).filter(s => s.side === 1).reduce((a, b) => far(b) < far(a) ? b : a)
}

/** "A ver quién clava": each player parks the same car on their own screen, with the same rules as in the solo game. */
export function createParking(world: World, host: HTMLElement, input: Input, room: Room) {
  const { city, rig, player, sound, traffic, look } = world
  const hud = createParkingHud(host, input, seat => room.send({ type: 'dizzy', seat }))
  const root = new THREE.Group()
  const dust = createDust()
  const mareo = new Mareo()
  root.add(...dust.points)
  /** A parking of the solo game, but it writes on this screen and does not count as a solo one. */
  const stage: World = Object.create(world, {
    hud: { value: { ...world.hud, say: () => false, shout: hud.shout } },
    save: { get: () => ({ ...world.save, total: 1 }) },
  })
  let edge: Edge
  let state: ParkingState | null = null
  let cars: { plan: CarPlan & { seed: number }; slot: Slot }[] = []
  let job: Job | null = null
  let parked: Car | null = null
  let sincePaper = 0
  /** After the match, the camera shows the row until the player walks. */
  let isPosing = false

  traffic.setRush(0)

  const mine = () => state?.players.find(p => p.seat === room.me())
  /** The server puts the players in a row in front of the car. */
  const inRow = () => state?.phase === 'countdown' || state?.phase === 'reveal'

  function setMode(mode: PlayerMode) {
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible // the look may still be loading
  }

  function clean() {
    job?.cancel()
    job = null
    mareo.stop()
    if (parked) traffic.leave(parked)
    parked = null
  }

  function begin(round: number) {
    clean()
    const { plan, slot } = cars[round]
    const beside = (ahead: number) => city.pointOn(edge, slot.t + ahead, slot.side * (edge.road / 2 + 0.9))
    const isClear = (ahead: number) => [...world.kiosks].every(k => near(k, beside(ahead + 2)) > KIOSK_ROOM) // the camera is behind the player
    const at = beside(WAITS_AHEAD.find(isClear) ?? WAITS_AHEAD[0])
    player.teleport(at.x, at.z, slot.heading + Math.PI)
    rig.film(() => {}) // a cut: follow() alone keeps the old camera direction
    rig.follow(player)
    setMode('quieto')
    if (mine()!.dizzy) mareo.start()
    sound.play('silba', player.pos, 2)
    const old = traffic.carAt(slot.id)
    if (old) traffic.leave(old)
    job = new Job(stage, traffic.spawnSeeker(plan, slot), slot, { barrio: room.barrio(), combo: 0, boost: () => 1, rng: seeded(plan.seed), free: true }, result => {
      job = null
      setMode('quieto')
      if (!result) return
      parked = result.car
      room.send({ type: 'park', round, cm: result.grade === 'choque' ? null : Math.max(1, Math.round(result.kerb * 100)) })
    })
  }

  /** From the other side of the road, with the players and the car behind them. */
  function filmRow({ cars, round }: ParkingState) {
    const middle = edge.length / 2 + cars[round].x
    const from = city.pointOn(edge, middle + 1.4, -edge.road / 2 + 0.9), to = city.pointOn(edge, middle, 1)
    rig.film((view: View) => {
      view.pos.set(from.x, city.groundAt(from.x, from.z) + 2.3, from.z)
      view.look.set(to.x, city.groundAt(to.x, to.z) + 1, to.z)
      view.fov = 62
      view.roll = 0
    })
  }

  function receive(next: ParkingState) {
    const before = state
    state = next
    if (!before) {
      cars = next.cars.map(({ seed, x }) => ({ plan: { ...planCar(seeded(seed), CAR_TIER), seed }, slot: slotNear(city, edge, x) }))
      traffic.prepare(edge, cars)
    }
    look.dim(next.phase === 'over')
    hud.show(next, room.me(), next.players.map(p => ({ ...p, person: room.person(p.seat) })))
    const me = mine()
    hud.earn(me?.xp ?? 0)
    if (next.phase === before?.phase && next.round === before.round) return
    if (next.phase === 'park') return me && !me.done ? begin(next.round) : undefined
    if (next.phase === 'over') {
      setMode('libre')
      isPosing = !!before
      if (!before) return
      sound.play('silba', player.pos, 2)
      return sound.play(next.winners.includes(room.me()) ? 'conquista' : 'mal')
    }
    job?.cancel()
    mareo.stop()
    setMode('quieto')
    if (before && next.phase === 'reveal') sound.play(me?.cm != null && me.cm === best(next) ? 'conquista' : me?.gained ? 'bien' : 'mal')
  }

  const best = ({ players }: ParkingState) => Math.min(...players.map(p => p.cm ?? Infinity))

  /** 1 for a winner of this car or of the match, and -1 for the last ones. */
  function luck({ seat, cm }: ParkingState['players'][number]) {
    if (state!.phase === 'over') return state!.winners.includes(seat) ? 1 : -1
    if (state!.phase !== 'reveal') return 0
    if (cm !== null && cm === best(state!)) return 1
    return cm === null || cm === Math.max(...state!.players.map(p => p.cm ?? Infinity)) ? -1 : 0
  }

  /** The parked car is behind the player, so the camera goes to the side of the road. */
  function walk() {
    isPosing = false
    player.teleport(player.pos.x, player.pos.z, player.heading + Math.PI)
    rig.film(() => {})
    rig.follow(player)
  }

  function react(dt: number) {
    if (!state) return
    const rains = (sincePaper += dt) >= PAPER_SECONDS
    if (rains) sincePaper = 0
    for (const one of state.players) {
      const actor = room.actor(one.seat), feels = luck(one)
      if (!feels || !actor?.root.visible) continue
      if (!actor.currentGesture && actor.speed < 0.1) actor.gesture(anyOf(feels > 0 ? CHEERS : COMPLAINTS))
      if (rains && feels > 0) throwPapers(dust, actor.pos, GOLD)
    }
  }

  function lost() {
    clean()
    state = null
    isPosing = false
    look.dim(false)
    setMode('libre')
    hud.hide()
  }

  return {
    root,
    hud,
    receive,
    lost,
    teamOf: () => undefined,
    clothes: (): Puesta => ({}),
    hit() {},
    pin: (): Marker[] => [],
    pick: hud.pick,
    get engines(): Emitter[] {
      return traffic.cars.filter(c => c.state === 'busca' || c.state === 'llega' || c.state === 'sale').map(c => ({ id: c.id, x: c.x, z: c.z, speed: c.speed, kind: 'auto' }))
    },
    /** The player is busy with a car that only this screen has. */
    get isAway() { return state?.phase === 'park' },
    carries: inRow,
    move(to: Edge) {
      lost()
      edge = to
    },
    update(f: Frame) {
      if (job?.phase === 'espera') setMode('libre')
      job?.update(f.dt)
      if (mareo.on) mareo.update(f.dt)
      hud.guide(job?.phase === 'guiar' && job.state ? { ...job.state, perfect: perfectKerb(0) } : null)
      traffic.update(f)
      dust.update(Math.min(f.dt, 0.1))
      react(f.dt)
      if (isPosing && Math.hypot(input.move.x, input.move.y) > 0.2) walk()
      if (state && (inRow() || isPosing) && room.ready() && !rig.filming) filmRow(state)
    },
  }
}
