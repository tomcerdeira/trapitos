import * as THREE from 'three'
import type { Passing } from '../cars/types'
import type { VehicleKey } from '../cars/vehicles'
import type { Edge } from '../city/city'
import type { Input } from '../core/inputTypes'
import type { Frame, Vec2 } from '../core/types'
import { createStreetHud } from '../hud/street'
import type { Marker } from '../hud/types'
import type { Gesture } from '../people/types'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import type { Emitter } from '../sound/sound'
import { createDust, SMOKE, throwPapers } from './dust'
import { createFight } from './fight'
import type { Room } from './match'
import { createNeighbors } from './neighbors'
import type { Crash, Fooled, Grab, Position, StreetMessage, StreetState, Struck, Wave } from './socket'
import { type Clip, createTape, isCrowded, paceOf, redOf, spotOf } from './tape'
import { createVisitors } from './visitors'

/** The same numbers as ARENA_LENGTH_BOUND, LANES, LANE_HALF_WIDTH, WAVE_START and CARS in the room server. */
const HALF_LENGTH = 13
const LANES = [-2.6, 0, 2.6] as const
const LANE_HALF_WIDTH = 1.3
const START = 38
const CARS = { auto: { half_length: 2.2, gap: 9 }, colectivo: { half_length: 5, gap: 14 }, moto: { half_length: 1.1, gap: 5 }, sodero: { half_length: 2.8, gap: 14 }, amague: { half_length: 2.2, gap: 9 } } as const
const GRAB_SPEED = 0.55

const MODELS: readonly VehicleKey[] = ['taxi', 'sedan', 'hatch', 'sport', 'pickup']
const SPECIAL: Partial<Record<Wave['kind'], VehicleKey>> = { colectivo: 'colectivo', moto: 'moto', sodero: 'truck' }
/** A key that is down this long is a grab. The server lands a hit after 300 ms. */
const HOLD_MS = 190
const WET_GRIP = 0.2
const WATER = [0.75, 0.88, 1] as const
const CHEERS: readonly Gesture[] = ['festejo', 'baile']
const COMPLAINTS: readonly Gesture[] = ['bronca', 'hombros']
const LIFT = 0.03
const PAPER_SECONDS = 0.04
const PUFF_SECONDS = 0.05
const SHAKES_WITHIN = 10
const MINE = '#ffc944'
/** One for each seat. None looks like the red of the lanes or the gold of the local player. */
const COLORS = ['#6db9f2', '#ff9a4d', '#8fe07a', '#ff9fd0', '#b79bff', '#4fe0d0', '#f6eedd', '#c98a5a'] as const
/** One for each seat, so nobody looks the same. */
const CLOTHES: readonly Puesta[] = [{ torso: 'camisa' }, { torso: 'chaleco' }, { torso: 'camiseta' }, { torso: 'luces' }, {}, { torso: 'saco' }, { torso: 'camisa', cabeza: 'gorra' }, { cabeza: 'navidad' }]
const ARROWS_EVERY = 2.6
const ARROWS_SPEED = 9

interface Run { wave: Wave; startsAt: number }

const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
const paint = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

/** Arrows run along a red lane, to the side where the cars go. */
function paintRed() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = '#ff4a3a'
  g.fillRect(0, 0, 128, 128)
  g.strokeStyle = '#ffd2c8'
  g.lineWidth = 15
  g.stroke(new Path2D('M30 84 L64 50 L98 84'))
  const material = paint('#ffffff', 0)
  material.map = new THREE.CanvasTexture(canvas)
  material.map.colorSpace = THREE.SRGBColorSpace
  material.map.wrapT = THREE.RepeatWrapping
  material.map.anisotropy = 8
  return material
}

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
  const tape = createTape(), neighbors = createNeighbors()
  let replay: { clip: Clip; clock: number; next: number; from: number; final: StreetState } | null = null
  const clock = () => replay?.clock ?? performance.now()
  const root = new THREE.Group(), arena = new THREE.Group()
  const dust = createDust()
  const fight = createFight(world, room, seat => (state?.players ?? []).filter(p => p.seat !== seat && p.lives && !p.down).map(p => p.seat), clock)
  const visitors = createVisitors(world, dust)
  root.add(arena, visitors.root, fight.root, ...dust.points)
  const red = LANES.map(paintRed)
  const water = LANES.map(() => paint('#8fc9f2', 0))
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
  let sincePaper = 0, sincePuff = 0, pressedAt = 0
  crowd.setDensity(0)
  crowd.root.visible = traffic.root.visible = true

  const at = (x: number, z: number) => city.pointOn(edge, edge.length / 2 + x, z)
  const walker = (seat: number) => state?.players.find(p => p.seat === seat)
  const isOut = (seat: number) => state?.phase === 'play' && walker(seat)?.lives === 0
  const held = () => {
    const me = walker(room.me())
    return !!me && state!.phase !== 'over' && (state!.phase === 'countdown' || me.down || !me.lives || !!holderOf(room.me()))
  }
  const holderOf = (seat: number) => state?.players.find(p => p.holds === seat)

  function hold() {
    const mode = held() ? 'quieto' : 'libre'
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible // the look may still be loading
  }

  function flat(length: number, width: number, material: THREE.Material, x: number, z: number) {
    lay(new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), material), x, z)
  }
  function lay(mesh: THREE.Object3D, x: number, z: number, turn = 0) {
    const p = at(x, z)
    mesh.position.set(p.x, city.groundAt(p.x, p.z) + LIFT, p.z)
    mesh.rotation.y = Math.atan2(edge.dx, edge.dz) + turn
    arena.add(mesh)
  }

  /** Follows the ground along a lane. */
  function ribbon(z: number) {
    const points: number[] = [], uvs: number[] = [], faces: number[] = []
    for (let x = -HALF_LENGTH; x <= HALF_LENGTH; x++) {
      const i = points.length / 3
      for (const side of [-1, 1]) {
        const p = at(x, z + side * LANE_HALF_WIDTH)
        points.push(p.x, city.groundAt(p.x, p.z) + LIFT, p.z)
        uvs.push((side + 1) / 2, x / ARROWS_EVERY)
      }
      if (x < HALF_LENGTH) faces.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)).setIndex(faces)
  }

  function paintArena() {
    arena.clear()
    const white = paint('#ffffff', 0.75), width = LANE_HALF_WIDTH * 2
    LANES.forEach((z, i) => {
      const band = ribbon(z)
      arena.add(new THREE.Mesh(band, water[i]), new THREE.Mesh(band, red[i]))
      for (const side of [-1, 1]) lay(paintNumber(i + 1), side * (HALF_LENGTH - 1.2), z, side > 0 ? 0 : Math.PI)
    })
    for (const side of [-1, 1]) {
      flat(0.2, width * 3, white, side * HALF_LENGTH, 0)
      for (let x = -HALF_LENGTH + 1; x < HALF_LENGTH; x += 3) flat(1.4, 0.1, white, x + 0.5, side * LANE_HALF_WIDTH)
    }
  }

  function update(next: StreetState) {
    const before = state, now = clock()
    state = next
    if (!arena.children.length) paintArena()
    const fresh = next.waves.filter(w => !runs.some(r => r.wave.id === w.id))
    runs = [...runs.filter(r => next.waves.some(w => w.id === r.wave.id)), ...fresh.map(wave => ({ wave, startsAt: now - wave.age_ms }))]
    const { visitor } = next
    if (!visitor) visitors.clear()
    else if (visitor.kind !== visitors.kind) {
      const side = visitor.lanes.reduce((sum, lane) => sum + LANES[lane], 0) / visitor.lanes.length
      visitors.start(visitor.kind, side, visitor.direction, now - visitor.age_ms)
      warn(visitor.kind)
    }
    if (fresh.some(w => w.kind === 'sodero')) warn('sodero')
    for (const { kind, direction, lanes } of fresh) sound.play(kind === 'colectivo' ? 'bocinaBondi' : 'bocina', at(-direction * START / 2, LANES[lanes[0]]))
    const alive = (players: StreetState['players']) => players.filter(p => p.lives).length
    if (before?.phase === 'play' && next.phase === 'play' && alive(next.players) === 2 && alive(before.players) > 2) sound.play('objetivo')
    player.boost = walker(room.me())?.holds != null ? GRAB_SPEED : 1
    if (replay) return hold()
    hud.show(next, room.me(), next.players.map(p => ({ ...p, person: room.person(p.seat), color: p.seat === room.me() ? MINE : COLORS[p.seat] })))
    world.look.dim(next.phase === 'over')
    hold()
    const me = walker(room.me())
    if (isOut(room.me()) && !me!.down && !rig.filming) watch()
    if (next.phase === before?.phase) return
    if (next.phase !== 'over' || before) sound.play('silba', player.pos, next.phase === 'countdown' ? 1 : 2)
    if (next.phase !== 'over') return
    if (before) sound.play(me?.rank === 1 ? 'conquista' : 'mal')
    const winner = me?.rank === 1 ? me : next.players.find(p => p.rank === 1), actor = winner && room.actor(winner.seat)
    if (before) rig.follow(actor?.root.visible ? actor : player)
  }

  function warn(kind: 'paseador' | 'marcha' | 'sodero') {
    if (replay) return
    hud.warn(kind)
    heckle(kind)
  }

  /** From a window in front of the camera. */
  function heckle(topic: Parameters<typeof neighbors>[0]) {
    const said = !replay && neighbors(topic)
    if (!said) return
    const ahead = Math.sign(edge.dx * Math.sin(rig.yaw) + edge.dz * Math.cos(rig.yaw)) || 1
    const { x, z } = city.pointOn(edge, city.onEdge(edge, player.pos.x, player.pos.z).t + ahead * 9, (Math.random() < 0.5 ? -1 : 1) * edge.width / 2)
    room.heckle(said.name, said.line, new THREE.Vector3(x, city.groundAt(x, z) + 4.2, z))
    sound.play(topic === 'crash' || topic === 'amague' ? 'risas' : 'reclamo', { x, z })
  }

  /** A player who is out sees the whole arena from above. */
  function watch() {
    const from = at(-HALF_LENGTH - 7, 0), to = at(-1, 0)
    rig.film(view => {
      view.pos.set(from.x, city.groundAt(from.x, from.z) + 7.5, from.z)
      view.look.set(to.x, city.groundAt(to.x, to.z), to.z)
    }, true)
  }

  function strike({ seat, by }: Struck) {
    const from = by === null ? visitors.at : room.actor(by)?.pos, push = from && fight.blow(seat, from, false)
    if (!push) return
    if (by === null && seat === room.me() && !replay && visitors.kind) hud.swept(visitors.kind)
    if (seat === room.me()) { rig.shake(0.3); rig.punch(push, 1) } else if (by === room.me()) rig.punch(push, 0.6)
  }

  function crash({ seat, by, sender, direction }: Crash) {
    const actor = room.actor(seat)
    if (!actor) return
    const { x, y, z } = actor.pos, me = room.me()
    const push = fight.blow(seat, { x: x - edge.dx * direction, z: z - edge.dz * direction }, true)!
    actor.launch(1.5, 0.7)
    dust.ring({ x, y, z }, 14, 3)
    dust.sparks({ x, y: y + 0.9, z }, 14)
    sound.play('choque', actor.pos, seat === me ? 1 : 0.6)
    if (seat === me) { rig.shake(0.6); rig.punch(push, 1.4) } else if (by === me) rig.shake(0.25)
    if (replay) return
    hud.crash(seat === me, who(by), who(sender))
    heckle('crash')
  }

  function grab({ seat, by }: Grab) {
    const actor = room.actor(seat)
    if (!actor) return
    sound.play('esfuerzo', actor.pos)
    if (replay) return
    if (seat === room.me()) rig.shake(0.3)
    hud.grab(seat === room.me(), who(by)!)
    heckle('grab')
  }

  function tricked({ by, fooled }: Fooled) {
    if (replay) return
    hud.fooled(by === room.me(), fooled)
    if (fooled) heckle('amague')
  }

  /** One hugs, and the other puts the hands up. */
  function drawGrabs() {
    let holder: Vec2 | null = null
    for (const { seat, holds } of state?.players ?? []) {
      const [one, other] = holds === null ? [] : [room.actor(seat), room.actor(holds)]
      if (!one || !other) continue
      one.gesture('abrazo')
      other.gesture('manosArriba')
      if (holds === room.me()) holder = one.pos
    }
    player.face(holder)
  }

  /** The water makes the local player slide, and splashes under everybody. */
  function wade(dt: number) {
    const wet = state?.wet ?? null, isWet = ({ x, z }: Vec2) => wet !== null && Math.abs(city.onEdge(edge, x, z).side - LANES[wet]) < LANE_HALF_WIDTH
    water.forEach((material, lane) => { material.opacity = THREE.MathUtils.damp(material.opacity, lane === wet ? 0.5 : 0, 4, dt) })
    player.traction = state?.phase === 'play' && isWet(player.pos) ? WET_GRIP : 1
    if (wet === null) return
    for (const { seat } of state!.players) {
      const actor = room.actor(seat)
      if (!actor?.root.visible || actor.speed < 1.5 || !isWet(actor.pos) || Math.random() > dt * 14) continue
      const { x, y, z } = actor.pos
      dust.puff({ x, y: y + 0.05, z, vx: Math.random() * 2 - 1, vy: 1.4, vz: Math.random() * 2 - 1, size: [0.09, 0.2], color: WATER, alpha: 0.8, seconds: 0.4, falls: 6 })
      sound.play('pasoCharco', actor.pos, 0.6)
    }
  }

  function apply(message: StreetMessage) {
    switch (message.type) {
      case 'street': return update(message)
      case 'struck': return strike(message)
      case 'crash': return crash(message)
      case 'grab': return grab(message)
      case 'fooled': return tricked(message)
      case 'swing': if (replay || message.seat !== room.me()) fight.swing(message.seat)
    }
  }

  /** The best crash again, from the same messages, with a camera of its own. */
  function rewind(clip: Clip, final: StreetState) {
    const spot = spotOf(clip)
    if (!spot || !room.actor(clip.crash.seat)) return update(final) // the player left
    replay = { clip, final, from: performance.now(), next: 0, clock: clip.entries[0].at }
    runs = []
    visitors.clear()
    const { seat, by, direction } = clip.crash
    hud.replay(room.person(seat).name, by === null ? null : room.person(by).name)
    const red = redOf(clip).map(lane => LANES[lane]), far = spot.z > 0 ? -3.1 : 3.1
    const side = [far, -far].find(z => !red.some(lane => lane * z > 0)) ?? 0 // in a lane with no cars
    const eye = at(spot.x + direction * 8.5, side), fallen = room.actor(seat)!.pos
    const height = isCrowded(clip) ? 3.2 : 1.7 // over the heads, under the trees
    const look = new THREE.Vector3()
    rig.film(view => {
      const { x, z } = at(spot.x, spot.z)
      look.set(x, city.groundAt(x, z), z).lerp(fallen, 0.5)
      view.pos.set(eye.x, city.groundAt(eye.x, eye.z) + height, eye.z)
      view.look.copy(look).setY(look.y + 1)
      view.fov = 44
    })
    play()
  }

  function play() {
    const { clip: { entries } } = replay!
    while (replay!.next < entries.length && entries[replay!.next].at <= replay!.clock) {
      const { message, at } = entries[replay!.next++], { clock } = replay!
      replay!.clock = at // the cars start when the message came
      if (message.type === 'state') room.stage(message.players)
      else apply(message)
      replay!.clock = clock
    }
  }

  /** Returns the seconds of this frame in the street, which are fewer in slow motion. */
  function advance(dt: number) {
    if (!replay) return dt
    const { clip, from, final } = replay, slow = dt * paceOf(clip, replay.clock)
    replay.clock += slow * 1000
    if (replay.clock < clip.until) { play(); return slow }
    endReplay()
    update({ ...final, ends_in_ms: Math.max(0, final.ends_in_ms - (performance.now() - from)) })
    return dt
  }

  function endReplay() {
    if (!replay) return
    replay = null
    runs = []
    visitors.clear()
    hud.replay(null)
    room.stage(null)
  }

  const who = (seat: number | null) => seat === null ? null : { me: seat === room.me(), name: room.person(seat).name }

  function driveCars(f: Frame) {
    const now = clock()
    cars = runs.flatMap(({ wave, startsAt }) => {
      const { id, kind, lanes, count, direction, speed } = wave
      const gone = speed * (now - startsAt) / 1000
      if (kind === 'amague' || gone < 0) return []
      return lanes.flatMap(lane => Array.from({ length: count }, (_, i) => {
        const p = at(direction * (gone - START - i * CARS[kind].gap), LANES[lane])
        const model = SPECIAL[kind] ?? MODELS[(id * 7 + lane * 3 + i) % MODELS.length]
        return { ...p, id: String(id * 9 + lane * 3 + i + 1), key: model, speed, heading: Math.atan2(edge.dx * direction, edge.dz * direction) }
      }))
    })
    traffic.parade(cars, f)
    const pulse = 0.55 + 0.14 * Math.sin(f.t * 12)
    red.forEach((material, lane) => {
      const run = runs.find(({ wave, startsAt }) => wave.lanes.includes(lane)
        && wave.speed * (now - startsAt) / 1000 < START + HALF_LENGTH + (wave.count - 1) * CARS[wave.kind].gap + CARS[wave.kind].half_length)
      material.opacity = run ? pulse : 0
      if (!run) return
      material.map!.repeat.y = run.wave.direction
      material.map!.offset.y = -(f.t * ARROWS_SPEED / ARROWS_EVERY) % 1
    })
    const near = Math.min(...cars.map(c => Math.hypot(c.x - player.pos.x, c.z - player.pos.z)))
    if (near < SHAKES_WITHIN) rig.shake(1.6 * (1 - near / SHAKES_WITHIN) * f.dt)
    if (!cars.length || (sincePuff += f.dt) < PUFF_SECONDS) return
    sincePuff = 0
    const { x, z, key } = anyOf(cars)
    if (key === 'truck') for (let i = 0; i < 6; i++) dust.puff({ x, y: city.groundAt(x, z) + 1.2, z, vx: Math.random() * 5 - 2.5, vy: 1 + Math.random() * 2, vz: Math.random() * 5 - 2.5, size: [0.12, 0.3], color: WATER, alpha: 0.8, seconds: 0.7, falls: 6 })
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
      rings.setColorAt(i, color.set(seat === room.me() ? MINE : COLORS[seat]))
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
    room.send({ type: 'lane', lane, kind: hud.order })
    return true
  }

  function lost() {
    if (rig.filming) rig.follow(player)
    if (replay) hud.replay(null)
    replay = state = null
    runs = []
    tape.clear()
    visitors.clear()
    player.boost = player.traction = 1
    player.stand(null)
    player.face(null)
    world.look.dim(false)
    hold()
    hud.hide()
  }

  return {
    root,
    hud,
    pick,
    colorOf: (seat: number): string | undefined => seat === room.me() ? MINE : COLORS[seat],
    receive(message: StreetMessage) {
      const now = performance.now()
      if (replay) {
        if (message.type === 'street') Object.assign(replay, { final: message, from: now })
        return
      }
      const clip = message.type === 'street' && message.phase === 'over' && state?.phase === 'play' && tape.best(room.me())
      if (clip) return rewind(clip, message)
      tape.add(message, now)
      apply(message)
    },
    record(players: Position[]) { if (!replay && state?.phase === 'play') tape.add({ type: 'state', players }, performance.now()) },
    get pace() { return replay ? paceOf(replay.clip, replay.clock) : 1 },
    get engines(): Emitter[] { return cars.map(({ id, x, z, speed, key }) => ({ id: Number(id), x, z, speed, kind: key === 'colectivo' ? 'bondi' : key === 'moto' ? 'moto' : 'auto' })) },
    /** The server moves this player now. */
    carries: (seat: number) => fight.pushed(seat) || isOut(seat) || !!holderOf(seat) || (seat === room.me() ? held() : !!walker(seat)?.down),
    clothes: (seat: number) => CLOTHES[seat],
    hit() {
      if (isOut(room.me()) && !replay) return hud.nextOrder()
      if (state?.phase === 'play' && !replay && walker(room.me()) && !held() && fight.hit()) pressedAt = performance.now()
    },
    pin: (): Marker[] => [],
    update(real: Frame) {
      const f = { ...real, dt: advance(real.dt) }
      if (pressedAt && !input.held('latigazo')) pressedAt = 0
      if (pressedAt && performance.now() - pressedAt > HOLD_MS) {
        pressedAt = 0
        room.send({ type: 'grab' })
      }
      fight.update(f.dt, f.t)
      driveCars(f)
      visitors.update(f, clock())
      crowd.update(f)
      drawGrabs()
      wade(f.dt)
      drawRings(f.t)
      dust.update(Math.min(f.dt, 0.1))
      celebrate(f.dt)
    },
    lost,
    move(to: Edge) {
      lost()
      arena.clear()
      edge = to
      visitors.move(to)
    },
  }
}
