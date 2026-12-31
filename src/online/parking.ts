import * as THREE from 'three'
import type { Car, GuideState, TrapoCommand } from '../cars/types'
import type { City, Edge } from '../city/city'
import { type Slot, slotsOf } from '../city/slots'
import type { Input } from '../core/inputTypes'
import type { Frame } from '../core/types'
import { createParkingHud } from '../hud/parking'
import type { Marker } from '../hud/types'
import { damp } from '../people/solid'
import type { Gesture, PlayerMode } from '../people/types'
import type { View } from '../people/view'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import { type CarPlan, planCar, seeded } from '../rules'
import type { Emitter } from '../sound/sound'
import { BotDriver } from './botDriver'
import { createDust, throwPapers } from './dust'
import type { Room } from './match'
import type { CarMessage, ParkingState } from './socket'

const GOLD = '#ffc944'
/** No trucks. While they wait in the road, they cover the players. */
const CAR_TIER = 0
const REPORT_SECONDS = 1 / 10
const CALL_MS = 500
/** The driver cannot end the car before this. */
const LEAST_SECONDS = 2.2
const PAPER_SECONDS = 0.06
/** A slow car gives time to shout and to think. */
const SLOW = 0.55
/** The camera of the row stands on the other side of the road, where a truck would cover it. In meters. */
const VIEW_SIDE = 1.4
const VIEW_ROOM = 6
const EYE_HEIGHT = 1.45
const CHEERS: readonly Gesture[] = ['festejo', 'baile']
const COMPLAINTS: readonly Gesture[] = ['bronca', 'hombros']
const CALL_GESTURES: readonly Gesture[] = ['dale', 'ahi', 'derecha', 'izquierda']
const CALL_SOUNDS = ['dale', 'ahi', 'quebra', 'quebra'] as const
const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
const round2 = (n: number) => Math.round(n * 100) / 100

const slotNear = (city: City, edge: Edge, x: number): Slot => {
  const far = (s: Slot) => Math.abs(s.t - edge.length / 2 - x)
  return slotsOf(city, edge).filter(s => s.side === 1).reduce((a, b) => far(b) < far(a) ? b : a)
}

/** "A ver quién clava": one drives with a foggy window, the others shout what to do, and one of them lies. */
export function createParking(world: World, host: HTMLElement, input: Input, room: Room) {
  const { city, rig, player, sound, traffic, look, camera } = world
  const hud = createParkingHud(host, input, {
    accuse: seat => room.send({ type: 'accuse', seat }),
    call(id) {
      if (performance.now() - calledAt < CALL_MS) return
      calledAt = performance.now()
      room.send({ type: 'call', id })
    },
  })
  const root = new THREE.Group()
  const dust = createDust()
  root.add(...dust.points)
  let edge: Edge
  let state: ParkingState | null = null
  let endsAt = 0
  let calledAt = 0
  let cars: { plan: CarPlan & { seed: number }; slot: Slot }[] = []
  let car: Car | null = null
  /** Only on the screen that moves the car. */
  let bot = new BotDriver()
  let driven = 0
  let sinceReport = 0
  let isStopping = false
  let isSent = false
  /** On the other screens. */
  let pose: readonly number[] | null = null
  let sincePaper = 0
  /** After the match, the camera shows the row until the player walks. */
  let isPosing = false

  traffic.setRush(0)

  /** The server puts the players in a row in front of the car. */
  const inRow = () => state !== null && state.phase !== 'drive' && state.phase !== 'over'
  const isDriving = () => state?.phase === 'drive' && state.driver === room.me()
  const isMoving = () => state?.phase === 'drive' && state.mover === room.me()

  function setMode(mode: PlayerMode) {
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible // the look may still be loading
  }

  function bring(round: number) {
    if (car) traffic.leave(car)
    const { plan, slot } = cars[round]
    const old = traffic.carAt(slot.id)
    if (old) traffic.leave(old)
    car = traffic.stage(plan, slot)
    pose = null
  }

  function drive() {
    traffic.startGuide(car!)
    bot = new BotDriver()
    driven = sinceReport = 0
    isStopping = isSent = false
    sound.play('silba', player.pos, 2)
    if (isDriving()) {
      setMode('quieto')
      player.root.visible = false
      return rig.film(rearWindow)
    }
    setMode('libre')
    player.teleport(player.pos.x, player.pos.z, Math.atan2(edge.dx, edge.dz)) // to the car
    rig.film(() => {}) // a cut: follow() alone keeps the old camera direction
    rig.follow(player)
  }

  /** The driver looks back, over the back of the car. */
  function rearWindow(view: View) {
    const { x, z, heading } = car!, back = traffic.shape(car!).dims.len / 2 + 0.1
    const [dx, dz] = [-Math.sin(heading), -Math.cos(heading)]
    const y = city.groundAt(x, z)
    view.pos.set(x + dx * back, y + EYE_HEIGHT, z + dz * back)
    view.look.set(x + dx * (back + 6), y + 0.7, z + dz * (back + 6))
    view.fov = 70
    view.roll = 0
  }

  /** From the other side of the road, with the players and the car behind them. */
  function filmRow({ cars, round }: ParkingState) {
    const middle = edge.length / 2 + cars[round].x
    const from = city.pointOn(edge, middle + VIEW_SIDE, -edge.road / 2 + 0.9), to = city.pointOn(edge, middle, 1)
    rig.film((view: View) => {
      view.pos.set(from.x, city.groundAt(from.x, from.z) + 2.3, from.z)
      view.look.set(to.x, city.groundAt(to.x, to.z) + 1, to.z)
      view.fov = 62
      view.roll = 0
    })
  }

  /** The stick to the side of the screen where the kerb is takes the back of the car there. */
  function wheel(): TrapoCommand {
    const { x, y } = input.move, e = camera.matrixWorld.elements
    const isFacing = -Math.cos(car!.heading) * e[0] + Math.sin(car!.heading) * e[2] >= 0
    return { back: Math.abs(y) > 0.25 ? -y : 0, turn: isFacing ? x : -x }
  }

  function moveCar(dt: number) {
    if (isSent) return
    driven += dt
    const mine = isDriving()
    const order = mine ? { ...wheel(), done: input.pressed('ahi') } : bot.drive(dt)
    if ((order.done && driven > LEAST_SECONDS) || performance.now() >= endsAt) isStopping = true
    const g = traffic.guide(car!, isStopping ? { back: 0, turn: 0 } : { back: order.back * SLOW, turn: order.turn * SLOW }, dt)
    if (mine) sound.engine({ rpm: 850 + Math.abs(car!.speed) * 700, load: Math.abs(order.back) })
    const isOver = g.bumps > 0 || (isStopping && Math.abs(car!.speed) < 0.02)
    if ((sinceReport += dt) >= REPORT_SECONDS || isOver) report(g)
    if (!isOver) return
    isSent = true
    sound.engine(null)
    room.send({ type: 'park', round: state!.round, cm: g.bumps || g.progress < 1 ? null : Math.max(1, Math.round(g.kerb * 100)) })
  }

  function report({ progress, rear, drift }: GuideState) {
    sinceReport = 0
    const { x, z, heading, speed } = car!
    const seen = { progress: round2(progress), rear: round2(rear), drift: round2(drift) }
    hud.see(seen)
    room.send({ type: 'car', round: state!.round, pose: [x, z, heading, speed, traffic.steerOf(car!)].map(n => Math.round(n * 1000) / 1000), ...seen })
  }

  function followCar(dt: number) {
    if (!pose) return
    const [x, z, heading, speed, steer] = pose
    const turn = Math.atan2(Math.sin(heading - car!.heading), Math.cos(heading - car!.heading))
    traffic.pose(car!, { x: damp(car!.x, x, 14, dt), z: damp(car!.z, z, 14, dt), heading: car!.heading + damp(0, turn, 14, dt), speed, steer })
  }

  /** The screen that moved the car went away. */
  function takeOver(before: ParkingState | null) {
    const seen = state!.car
    if (!seen || !isMoving() || before?.mover === state!.mover) return
    const [x, z, heading] = seen.pose
    traffic.pose(car!, { x, z, heading, speed: 0, steer: 0 })
    traffic.resume(car!, seen.progress, seen.drift)
  }

  /** The car stays where it stopped, the same on all the screens. */
  function stopCar({ outcome }: ParkingState) {
    sound.engine(null)
    if (pose) { const [x, z, heading] = pose; traffic.pose(car!, { x, z, heading, speed: 0, steer: 0 }) }
    traffic.park(car!)
    if (!outcome || outcome.good) return void sound.play('clavado', car!)
    sound.play(outcome.cm === null ? 'choque' : 'mal', car!)
    if (outcome.cm === null) rig.shake(0.5)
  }

  function receive(message: ParkingState | CarMessage | { type: 'call'; seat: number; id: number }) {
    if (message.type === 'car') {
      if (message.round !== state?.round || state.phase !== 'drive') return
      pose = message.pose
      return hud.see(message)
    }
    if (message.type === 'call') return hear(message)
    const before = state, next = message
    state = next
    endsAt = performance.now() + next.ends_in_ms
    if (!before) {
      cars = next.cars.map(({ seed, x }) => ({ plan: { ...planCar(seeded(seed), CAR_TIER), seed }, slot: slotNear(city, edge, x) }))
      const views = next.cars.map(({ x }) => edge.length / 2 + x + VIEW_SIDE)
      traffic.prepare(edge, cars, slotsOf(city, edge).filter(s => s.side === -1 && views.some(at => Math.abs(s.t - at) < VIEW_ROOM)))
    }
    look.dim(next.phase === 'over')
    hud.show(next, room.me(), next.players.map(p => ({ ...p, person: room.person(p.seat) })))
    hud.earn(next.players.find(p => p.seat === room.me())?.xp ?? 0)
    if (next.phase === before?.phase && next.round === before.round) return takeOver(before)
    if (next.round !== before?.round) bring(next.round)
    if (next.car) pose = next.car.pose
    if (next.phase === 'drive') { drive(); return takeOver(before) }
    if (before?.phase === 'drive') {
      player.root.visible = true
      rig.film(() => {}) // the row needs its own cut
      rig.follow(player)
    }
    if (before?.phase === 'drive' || (!before && next.phase !== 'roles')) stopCar(next)
    setMode(next.phase === 'over' ? 'libre' : 'quieto')
    if (!before) return
    if (next.phase === 'over') {
      isPosing = true
      sound.play('silba', player.pos, 2)
    }
    if (next.phase === 'over' || next.phase === 'reveal') sound.play(luck(room.me()) > 0 ? 'conquista' : 'mal')
  }

  function hear({ seat, id }: { seat: number; id: number }) {
    bot.hear(id)
    hud.hear(seat, id)
    const who = room.actor(seat)
    if (!who?.root.visible) return
    who.gesture(CALL_GESTURES[id])
    sound.play(CALL_SOUNDS[id], who.pos)
  }

  /** 1 for who gets points with this car or wins the match, and -1 for the others. */
  function luck(seat: number) {
    if (state!.phase === 'over') return state!.winners.includes(seat) ? 1 : -1
    if (state!.phase !== 'reveal') return 0
    return state!.players.find(p => p.seat === seat)?.gained ? 1 : -1
  }

  /** The car is behind the player, so the camera goes to the side of the road. */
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
    for (const { seat } of state.players) {
      const actor = room.actor(seat), feels = luck(seat)
      if (!feels || !actor?.root.visible) continue
      if (!actor.currentGesture && actor.speed < 0.1) actor.gesture(anyOf(feels > 0 ? CHEERS : COMPLAINTS))
      if (rains && feels > 0) throwPapers(dust, actor.pos, GOLD)
    }
  }

  function lost() {
    if (isDriving()) player.root.visible = true
    if (rig.filming && state?.phase === 'drive') { rig.film(() => {}); rig.follow(player) } // the car goes away
    sound.engine(null)
    if (car) traffic.leave(car)
    car = null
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
    hit: hud.wipe,
    pin: (): Marker[] => [],
    pick: hud.pick,
    get engines(): Emitter[] {
      return traffic.cars.filter(c => c.state === 'guiado' || c.state === 'sale').map(c => ({ id: c.id, x: c.x, z: c.z, speed: c.speed, kind: 'auto' }))
    },
    /** The driver sits in the car. */
    hides: (seat: number) => state?.phase === 'drive' && state.driver === seat,
    carries: inRow,
    move(to: Edge) {
      lost()
      edge = to
    },
    update(f: Frame) {
      if (isDriving()) player.root.visible = false
      if (isMoving()) moveCar(f.dt)
      else if (state?.phase === 'drive') followCar(f.dt)
      traffic.update(f)
      dust.update(Math.min(f.dt, 0.1))
      react(f.dt)
      if (isPosing && Math.hypot(input.move.x, input.move.y) > 0.2) walk()
      if (state && (inRow() || isPosing) && room.ready() && !rig.filming) filmRow(state)
    },
  }
}
