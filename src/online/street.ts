import * as THREE from 'three'
import type { Passing } from '../cars/types'
import type { VehicleKey } from '../cars/vehicles'
import type { Edge } from '../city/city'
import type { Input } from '../core/inputTypes'
import type { Frame } from '../core/types'
import { createStreetHud } from '../hud/street'
import type { Marker } from '../hud/types'
import type { Gesture } from '../people/types'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import type { Emitter } from '../sound/sound'
import { createDust, SMOKE, throwPapers } from './dust'
import { createFight } from './fight'
import type { Room } from './match'
import type { Crash, StreetState, Struck, Wave } from './socket'

/** The same numbers as ARENA_LENGTH_BOUND, LANES, LANE_HALF_WIDTH, WAVE_START and CARS in the room server. */
const HALF_LENGTH = 13
const LANES = [-2.6, 0, 2.6] as const
const LANE_HALF_WIDTH = 1.3
const START = 38
const CARS = { auto: { half_length: 2.2, gap: 9 }, colectivo: { half_length: 5, gap: 14 } } as const

const MODELS: readonly VehicleKey[] = ['taxi', 'sedan', 'hatch', 'sport', 'pickup']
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
  const root = new THREE.Group(), arena = new THREE.Group()
  const dust = createDust()
  const fight = createFight(world, room, seat => (state?.players ?? []).filter(p => p.seat !== seat && p.lives && !p.down).map(p => p.seat))
  root.add(arena, fight.root, ...dust.points)
  const red = LANES.map(paintRed)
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
  let sincePaper = 0, sincePuff = 0
  crowd.setDensity(0)
  crowd.root.visible = traffic.root.visible = true

  const at = (x: number, z: number) => city.pointOn(edge, edge.length / 2 + x, z)
  const walker = (seat: number) => state?.players.find(p => p.seat === seat)
  const isOut = (seat: number) => state?.phase === 'play' && walker(seat)?.lives === 0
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
      arena.add(new THREE.Mesh(ribbon(z), red[i]))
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
    const alive = (players: StreetState['players']) => players.filter(p => p.lives).length
    if (before?.phase === 'play' && next.phase === 'play' && alive(next.players) === 2 && alive(before.players) > 2) sound.play('objetivo')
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

  /** A player who is out sees the whole arena from above. */
  function watch() {
    const from = at(-HALF_LENGTH - 7, 0), to = at(-1, 0)
    rig.film(view => {
      view.pos.set(from.x, city.groundAt(from.x, from.z) + 7.5, from.z)
      view.look.set(to.x, city.groundAt(to.x, to.z), to.z)
    }, true)
  }

  function strike({ seat, by }: Struck) {
    const from = by !== null && room.actor(by)?.pos, push = from && fight.blow(seat, from, false)
    if (!push) return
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
    hud.crash(seat === me, who(by), who(sender))
  }

  const who = (seat: number | null) => seat === null ? null : { me: seat === room.me(), name: room.person(seat).name }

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
    room.send({ type: 'lane', lane })
    return true
  }

  function lost() {
    if (isOut(room.me()) && rig.filming) rig.follow(player)
    state = null
    runs = []
    world.look.dim(false)
    hold()
    hud.hide()
  }

  return {
    root,
    hud,
    pick,
    colorOf: (seat: number): string | undefined => seat === room.me() ? MINE : COLORS[seat],
    receive(message: StreetState | Struck | Crash | { type: 'swing'; seat: number }) {
      if (message.type === 'street') return update(message)
      if (message.type === 'struck') return strike(message)
      if (message.type === 'crash') return crash(message)
      if (message.seat !== room.me()) fight.swing(message.seat)
    },
    get engines(): Emitter[] { return cars.map(({ id, x, z, speed, key }) => ({ id: Number(id), x, z, speed, kind: key === 'colectivo' ? 'bondi' : 'auto' })) },
    /** The server moves this player now. */
    carries: (seat: number) => fight.pushed(seat) || isOut(seat) || (seat === room.me() ? held() : !!walker(seat)?.down),
    clothes: (seat: number) => CLOTHES[seat],
    hit() {
      if (state?.phase === 'play' && walker(room.me()) && !held()) fight.hit()
    },
    pin: (): Marker[] => [],
    update(f: Frame) {
      fight.update(f.dt, f.t)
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
