import * as THREE from 'three'
import type { Passing } from '../cars/types'
import type { VehicleKey } from '../cars/vehicles'
import type { Edge } from '../city/city'
import { U } from '../core/uniforms'
import type { Input } from '../core/inputTypes'
import type { Frame } from '../core/types'
import { createStreetHud } from '../hud/street'
import type { Marker } from '../hud/types'
import { Pelea } from '../people/pelea'
import type { Gesture } from '../people/types'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import type { Emitter } from '../sound/sound'
import { createDust, SMOKE, throwPapers } from './dust'
import type { Room } from './match'
import type { Crash, StreetState, Struck, Team, Wave } from './socket'

/** The same numbers as ARENA_LENGTH_BOUND, LANES, LANE_HALF_WIDTH, WAVE_START and CARS in the room server. */
const HALF_LENGTH = 13
const LANES = [-2.6, 0, 2.6] as const
const LANE_HALF_WIDTH = 1.3
const START = 38
const CARS = { auto: { half_length: 2.2, gap: 9 }, colectivo: { half_length: 5, gap: 14 } } as const

const MODELS: readonly VehicleKey[] = ['taxi', 'sedan', 'hatch', 'sport', 'pickup']
const SWINGS: readonly Gesture[] = ['latigazo', 'reves', 'giro']
const CHEERS: readonly Gesture[] = ['festejo', 'baile']
const COMPLAINTS: readonly Gesture[] = ['bronca', 'hombros']
const SWING_MS = 620
const LUNGE_FROM = 3
const PUSHED_MS = 450
const THUD_SECONDS = 0.38
const LIFT = 0.03
const PAPER_SECONDS = 0.04
const PUFF_SECONDS = 0.05
const SHAKES_WITHIN = 10
const MINE = '#ffc944'
const RIVAL = '#f6eedd'

interface Run { wave: Wave; startsAt: number }

const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
const paint = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

function paintNumber(n: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  g.font = '900 110px Archivo, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  g.fillText(String(n), 64, 70)
  const material = paint('#ffffff', 0.8)
  material.map = new THREE.CanvasTexture(canvas)
  return new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), material)
}

/** "El último en la calle". The room server decides the cars, the hits and the lives. */
export function createStreet(world: World, host: HTMLElement, input: Input, room: Room) {
  const { city, crowd, traffic, rig, player, sound } = world
  const hud = createStreetHud(host, input, lane => pick(lane))
  const root = new THREE.Group(), arena = new THREE.Group()
  const dust = createDust()
  const blows = new Pelea()
  root.add(arena, blows.root, ...dust.points)
  const red = LANES.map(() => paint('#ff4a3a', 0))
  const circle = new THREE.RingGeometry(0.36, 0.46, 28).rotateX(-Math.PI / 2)
  const rings = new THREE.InstancedMesh(circle, paint('#ffffff', 0.9), 8)
  rings.frustumCulled = false
  rings.count = 0
  root.add(rings)
  const spot = new THREE.Matrix4(), color = new THREE.Color()
  let edge: Edge
  let state: StreetState | null = null
  let runs: Run[] = []
  let cars: Passing[] = []
  let swungAt = 0, sincePaper = 0, sincePuff = 0
  const swings = new Map<number, number>()
  const pushedUntil = new Map<number, number>()
  crowd.setDensity(0)
  crowd.root.visible = traffic.root.visible = true

  const at = (x: number, z: number) => city.pointOn(edge, edge.length / 2 + x, z)
  const walker = (seat: number) => state?.players.find(p => p.seat === seat)
  const isOut = (seat: number) => state?.phase === 'play' && walker(seat)?.lives === 0
  const pushed = (seat: number) => performance.now() < (pushedUntil.get(seat) ?? 0)
  const held = () => {
    const me = walker(room.me())
    return !!me && state!.phase !== 'over' && (state!.phase === 'countdown' || me.down || !me.lives)
  }

  function hold() {
    const mode = held() ? 'quieto' : 'libre'
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible // the look may still be loading
  }

  function flat(length: number, width: number, material: THREE.Material, x: number, z: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), material)
    lay(mesh, x, z)
  }
  function lay(mesh: THREE.Object3D, x: number, z: number, turn = 0) {
    const p = at(x, z)
    mesh.position.set(p.x, city.groundAt(p.x, p.z) + LIFT, p.z)
    mesh.rotation.y = Math.atan2(edge.dx, edge.dz) + turn
    arena.add(mesh)
  }

  function paintArena() {
    arena.clear()
    const white = paint('#ffffff', 0.75), width = LANE_HALF_WIDTH * 2
    LANES.forEach((z, i) => {
      for (let x = -HALF_LENGTH; x < HALF_LENGTH; x += 2) flat(2, width, red[i], x + 1, z)
      for (const side of [-1, 1]) lay(paintNumber(i + 1), side * (HALF_LENGTH - 1.2), z, side > 0 ? 0 : Math.PI)
    })
    for (const side of [-1, 1]) {
      flat(0.2, width * 3, white, side * HALF_LENGTH, 0)
      for (let x = -HALF_LENGTH + 1; x < HALF_LENGTH; x += 3) flat(1.4, 0.1, white, x + 0.5, side * LANE_HALF_WIDTH)
    }
  }

  function update(next: StreetState) {
    const before = state, now = performance.now()
    state = next
    if (!arena.children.length) paintArena()
    const fresh = next.waves.filter(w => !runs.some(r => r.wave.id === w.id))
    runs = [...runs.filter(r => next.waves.some(w => w.id === r.wave.id)), ...fresh.map(wave => ({ wave, startsAt: now - wave.age_ms }))]
    for (const { kind, direction, lanes } of fresh) sound.play(kind === 'colectivo' ? 'bocinaBondi' : 'bocina', at(-direction * START / 2, LANES[lanes[0]]))
    hud.show(next, room.me(), next.players.map(p => ({ ...p, person: room.person(p.seat) })))
    world.look.dim(next.phase === 'over')
    hold()
    if (next.phase === before?.phase) return
    if (next.phase !== 'over' || before) sound.play('silba', player.pos, next.phase === 'countdown' ? 1 : 2)
    if (next.phase === 'over' && before) sound.play(walker(room.me())?.rank === 1 ? 'conquista' : 'mal')
  }

  function swing(seat: number) {
    const actor = room.actor(seat)
    if (!actor?.root.visible || !state) return
    const n = swings.get(seat) ?? 0
    swings.set(seat, n + 1)
    actor.gesture(SWINGS[n % SWINGS.length])
    sound.play('latigo', actor.pos)
    const [rival] = state.players.flatMap(p => {
      const pos = p.seat !== seat && p.lives && !p.down ? room.actor(p.seat)?.pos : undefined
      return pos && pos.distanceTo(actor.pos) < LUNGE_FROM ? [pos] : []
    }).sort((a, b) => a.distanceTo(actor.pos) - b.distanceTo(actor.pos))
    if (rival) actor.lunge({ x: rival.x, z: rival.z })
  }

  function blow(seat: number, from: { x: number; z: number }, fell: boolean) {
    const actor = room.actor(seat)
    if (!actor) return
    pushedUntil.set(seat, performance.now() + PUSHED_MS)
    actor.hurt(from, fell)
    const { x, y, z } = actor.pos
    const far = Math.hypot(x - from.x, z - from.z) || 1
    const push = { x: (x - from.x) / far, z: (z - from.z) / far }
    blows.burst({ x, y: y + 1.25, z }, push)
    sound.play('golpe', actor.pos)
    if (fell) sound.play('desplome', actor.pos, undefined, THUD_SECONDS)
    return push
  }

  function strike({ seat, by }: Struck) {
    const from = by !== null && room.actor(by)?.pos, push = from && blow(seat, from, false)
    if (!push) return
    if (seat === room.me()) { rig.shake(0.3); rig.punch(push, 1) } else if (by === room.me()) rig.punch(push, 0.6)
  }

  function crash({ seat, by, direction }: Crash) {
    const pos = room.actor(seat)?.pos
    if (!pos) return
    const push = blow(seat, { x: pos.x - edge.dx * direction, z: pos.z - edge.dz * direction }, true)!
    if (seat === room.me()) { rig.shake(0.6); rig.punch(push, 1.4) }
    hud.crash(seat === room.me(), by === null ? null : { me: by === room.me(), name: room.person(by).name })
  }

  function driveCars(f: Frame) {
    const now = performance.now()
    cars = runs.flatMap(({ wave, startsAt }) => {
      const { id, kind, lanes, count, direction, speed } = wave
      const gone = speed * (now - startsAt) / 1000
      return lanes.flatMap(lane => Array.from({ length: count }, (_, i) => {
        const p = at(direction * (gone - START - i * CARS[kind].gap), LANES[lane])
        const model = kind === 'colectivo' ? kind : MODELS[(id * 7 + lane * 3 + i) % MODELS.length]
        return { ...p, id: String(id * 9 + lane * 3 + i + 1), key: model, speed, heading: Math.atan2(edge.dx * direction, edge.dz * direction) }
      }))
    })
    traffic.parade(cars, f)
    const pulse = 0.42 + 0.14 * Math.sin(f.t * 12)
    red.forEach((material, lane) => {
      const isRed = runs.some(({ wave, startsAt }) => wave.lanes.includes(lane)
        && wave.speed * (now - startsAt) / 1000 < START + HALF_LENGTH + (wave.count - 1) * CARS[wave.kind].gap + CARS[wave.kind].half_length)
      material.opacity = isRed ? pulse : 0
    })
    const near = Math.min(...cars.map(c => Math.hypot(c.x - player.pos.x, c.z - player.pos.z)))
    if (near < SHAKES_WITHIN) rig.shake(1.6 * (1 - near / SHAKES_WITHIN) * f.dt)
    if (!cars.length || (sincePuff += f.dt) < PUFF_SECONDS) return
    sincePuff = 0
    const { x, z } = anyOf(cars)
    dust.puff({ x, y: city.groundAt(x, z) + 0.15, z, vy: 0.5, size: [0.3, 1.3], color: SMOKE, alpha: 0.3, seconds: 0.8 })
  }

  /** The ring blinks while no car can hit the player. */
  function drawRings(t: number) {
    const shown = (state?.players ?? []).flatMap(p => {
      const actor = room.actor(p.seat)
      return p.lives && !p.down && actor?.root.visible && !(p.safe && Math.sin(t * 22) < 0) ? [{ seat: p.seat, pos: actor.pos }] : []
    })
    shown.forEach(({ seat, pos }, i) => {
      rings.setMatrixAt(i, spot.makeScale(seat === room.me() ? 1.25 : 1, 1, seat === room.me() ? 1.25 : 1).setPosition(pos.x, city.groundAt(pos.x, pos.z) + LIFT * 1.5, pos.z))
      rings.setColorAt(i, color.set(seat === room.me() ? MINE : RIVAL))
    })
    rings.count = shown.length
    rings.instanceMatrix.needsUpdate = true
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true
  }

  function celebrate(dt: number) {
    if (state?.phase !== 'over') return
    const isTime = (sincePaper += dt) >= PAPER_SECONDS
    if (isTime) sincePaper = 0
    for (const { seat, rank } of state.players) {
      const actor = room.actor(seat)
      if (!actor?.root.visible) continue
      if (!actor.currentGesture && actor.speed < 0.1) actor.gesture(anyOf(rank === 1 ? CHEERS : COMPLAINTS))
      if (isTime && rank === 1) throwPapers(dust, actor.pos, MINE)
    }
  }

  /** Returns true when the key was for a lane. */
  function pick(lane: number) {
    if (!isOut(room.me()) || !(lane in LANES)) return false
    room.send({ type: 'lane', lane })
    return true
  }

  function lost() {
    state = null
    runs = []
    pushedUntil.clear()
    world.look.dim(false)
    hold()
    hud.hide()
  }

  return {
    root,
    hud,
    pick,
    teamOf: (): Team | undefined => undefined,
    receive(message: StreetState | Struck | Crash | { type: 'swing'; seat: number }) {
      if (message.type === 'street') return update(message)
      if (message.type === 'struck') return strike(message)
      if (message.type === 'crash') return crash(message)
      if (message.seat !== room.me()) swing(message.seat)
    },
    get engines(): Emitter[] { return cars.map(({ id, x, z, speed, key }) => ({ id: Number(id), x, z, speed, kind: key === 'colectivo' ? 'bondi' : 'auto' })) },
    /** The server moves this player now. */
    carries: (seat: number) => pushed(seat) || isOut(seat) || (seat === room.me() ? held() : !!walker(seat)?.down),
    clothes: (): Puesta => ({}),
    hit() {
      const now = performance.now(), me = room.me()
      if (state?.phase !== 'play' || !walker(me) || held() || pushed(me) || now - swungAt < SWING_MS) return
      swungAt = now
      swing(me)
      room.send({ type: 'hit' })
    },
    pin: (): Marker[] => [],
    update(f: Frame) {
      blows.update(f.dt, f.t, null, 0, U.uWind.value)
      driveCars(f)
      crowd.update(f)
      drawRings(f.t)
      dust.update(Math.min(f.dt, 0.1))
      celebrate(f.dt)
    },
    lost,
    move(to: Edge) {
      lost()
      arena.clear()
      edge = to
    },
  }
}
