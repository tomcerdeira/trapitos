import * as THREE from 'three'
import type { Edge } from '../city/city'
import { U } from '../core/uniforms'
import type { Frame, Vec2 } from '../core/types'
import type { Person } from '../hud/lobby'
import { type MatchHud, TEAM_COLORS } from '../hud/match'
import type { Marker } from '../hud/types'
import { Pelea } from '../people/pelea'
import type { Gesture, Player } from '../people/types'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import type { Action, MatchState, Struck, Team } from './socket'

const CLOTHES: readonly [Puesta, Puesta] = [{ torso: 'camisa' }, { torso: 'chaleco' }]
const SWINGS: readonly Gesture[] = ['latigazo', 'reves', 'giro']
const SWING_MS = 620
const LUNGE_FROM = 3
const PUSHED_MS = 450
const THUD_SECONDS = 0.38
const LINE = 0.18
const NEUTRAL = '#f6eedd'
const LIFT = 0.03
const ROOM_LIMIT = 12

type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }
interface Room { me(): number; actor(seat: number): Player | undefined; person(seat: number): Person; dress(seat: number): void; send(action: Action): void }

const roadPaint = (opacity: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

/** A painted piece of road. The inner part grows while a team takes the corner. */
function paintCorner(length: number, width: number) {
  const frame = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * width / 2, y * length / 2)))
  frame.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x * (width / 2 - LINE), y * (length / 2 - LINE)))))
  const flat = new THREE.PlaneGeometry(width - LINE * 2, length - LINE * 2)
  const line = new THREE.Mesh(new THREE.ShapeGeometry(frame), roadPaint(0.85))
  const floor = new THREE.Mesh(flat, roadPaint(0.3)), taken = new THREE.Mesh(flat, roadPaint(0.55))
  taken.position.z = 0.005
  const root = new THREE.Group()
  root.add(new THREE.Group().add(line, floor, taken).rotateX(-Math.PI / 2))
  return {
    root,
    show(owner: Team | null, taker: Team | null, progress: number) {
      const color = owner === null ? NEUTRAL : TEAM_COLORS[owner]
      line.material.color.set(color)
      floor.material.color.set(color)
      floor.visible = owner !== null
      taken.visible = taker !== null && progress > 0
      if (taker !== null) taken.material.color.set(TEAM_COLORS[taker])
      taken.scale.set(progress || 1, progress || 1, 1)
    },
  }
}

export function createMatch({ city, rig, player, sound }: World, hud: MatchHud, room: Room) {
  const root = new THREE.Group()
  const dust = new Pelea()
  root.add(dust.root)
  const circle = new THREE.RingGeometry(0.36, 0.46, 28).rotateX(-Math.PI / 2)
  const rings = TEAM_COLORS.map(color => {
    const ring = new THREE.InstancedMesh(circle, roadPaint(0.9), ROOM_LIMIT)
    ring.material.color.set(color)
    ring.frustumCulled = false
    ring.count = 0
    root.add(ring)
    return ring
  })
  const spot = new THREE.Matrix4()
  let edge: Edge
  let state: MatchState | null = null
  let corners: ReturnType<typeof paintCorner>[] = []
  let swungAt = 0
  const swings = new Map<number, number>()
  const pushedUntil = new Map<number, number>()

  const fighter = (seat: number) => state?.players.find(p => p.seat === seat)
  const teamOf = (seat: number): Team | undefined => fighter(seat)?.team
  const pushed = (seat: number) => performance.now() < (pushedUntil.get(seat) ?? 0)
  const held = () => !!state && state.phase !== 'over' && !!fighter(room.me()) && (state.phase === 'countdown' || !!fighter(room.me())!.down)

  function hold() {
    const mode = held() ? 'quieto' : 'libre'
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible // the look may still be loading
  }

  function paint(next: MatchState) {
    if (!corners.length) corners = next.corners.map(({ x }) => {
      const corner = paintCorner(next.corner_half_length * 2, edge.road)
      const at = city.pointOn(edge, edge.length / 2 + x)
      corner.root.position.set(at.x, city.groundAt(at.x, at.z) + LIFT, at.z)
      corner.root.rotation.y = Math.atan2(edge.dx, edge.dz)
      root.add(corner.root)
      return corner
    })
    next.corners.forEach(({ owner, taker, progress }, i) => {
      corners[i].root.visible = true
      corners[i].show(owner, taker, progress)
    })
  }

  function drawRings() {
    rings.forEach((ring, team) => {
      const actors = (state?.players ?? []).flatMap(p => p.team === team && !p.down && room.actor(p.seat)?.root.visible ? [room.actor(p.seat)!] : [])
      actors.forEach(({ pos }, i) => ring.setMatrixAt(i, spot.makeTranslation(pos.x, city.groundAt(pos.x, pos.z) + LIFT, pos.z)))
      ring.count = actors.length
      ring.instanceMatrix.needsUpdate = true
    })
  }

  function update(next: MatchState) {
    const before = state
    const mine = next.players.find(p => p.seat === room.me())?.team
    state = next
    paint(next)
    hud.show(next, mine, next.players.map(({ seat, team }) => ({ ...room.person(seat), team })))
    hold()
    for (const { seat, team } of next.players) if (before?.players.find(p => p.seat === seat)?.team !== team) room.dress(seat)
    if (before && mine !== undefined) next.corners.forEach(({ owner }, i) => { if (owner !== null && owner !== before.corners[i].owner) sound.play(owner === mine ? 'bien' : 'mal') })
    if (next.phase === before?.phase) return
    if (next.phase === 'over') { if (before) sound.play(next.winner === mine ? 'conquista' : 'mal') }
    else sound.play('silba', player.pos, next.phase === 'play' ? 2 : 1)
  }

  /** After the match the winners dance and the losers complain, while they stand still. */
  function react() {
    if (state?.phase !== 'over' || state.winner === null) return
    for (const { seat, team } of state.players) {
      const actor = room.actor(seat)
      if (actor?.root.visible && !actor.currentGesture && actor.speed < 0.1) actor.gesture(team === state.winner ? 'festejo' : 'bronca')
    }
  }

  function rivalNear(seat: number): Vec2 | null {
    const from = room.actor(seat)
    const team = teamOf(seat)
    if (!from || !state) return null
    const near = state.players.filter(p => p.team !== team && !p.down).flatMap(p => {
      const pos = room.actor(p.seat)?.pos
      const far = pos ? pos.distanceTo(from.pos) : Infinity
      return pos && far < LUNGE_FROM ? [{ pos, far }] : []
    }).sort((a, b) => a.far - b.far)
    return near[0]?.pos ?? null
  }

  function swing(seat: number) {
    const actor = room.actor(seat)
    if (!actor?.root.visible) return
    const n = swings.get(seat) ?? 0
    swings.set(seat, n + 1)
    actor.gesture(SWINGS[n % SWINGS.length])
    sound.play('latigo', actor.pos)
    const rival = rivalNear(seat)
    if (rival) actor.lunge({ x: rival.x, z: rival.z })
  }

  function strike({ seat, by, fell }: Struck) {
    const actor = room.actor(seat), from = room.actor(by)
    if (!actor || !from) return
    pushedUntil.set(seat, performance.now() + PUSHED_MS)
    actor.hurt(from.pos, fell)
    const { x, y, z } = actor.pos
    const far = Math.hypot(x - from.pos.x, z - from.pos.z) || 1
    const push = { x: (x - from.pos.x) / far, z: (z - from.pos.z) / far }
    dust.burst({ x, y: y + 1.25, z }, push)
    sound.play('golpe', actor.pos)
    if (fell) sound.play('desplome', actor.pos, undefined, THUD_SECONDS)
    if (seat === room.me()) { rig.shake(0.3); rig.punch(push, 1) } else if (by === room.me()) rig.punch(push, 0.6)
    hud.strike(seat === room.me(), by === room.me(), fell)
  }

  function lost() {
    state = null
    for (const { root } of corners) root.visible = false
    hold()
    hud.hide()
  }

  return {
    root,
    receive(message: MatchState | Struck | { type: 'swing'; seat: number }) {
      if (message.type === 'match') return update(message)
      if (message.type === 'struck') return strike(message)
      if (message.seat !== room.me()) swing(message.seat)
    },
    /** The server moves this player now. */
    carries: (seat: number) => pushed(seat) || (seat === room.me() ? held() : !!fighter(seat)?.down),
    clothes(seat: number): Puesta {
      const team = teamOf(seat)
      return team === undefined ? {} : CLOTHES[team]
    },
    hit() {
      const now = performance.now()
      const me = room.me()
      if (state?.phase !== 'play' || !fighter(me) || held() || pushed(me) || now - swungAt < SWING_MS) return
      swungAt = now
      swing(me)
      room.send({ type: 'hit' })
    },
    kind(seat: number): Marker['kind'] {
      const team = teamOf(seat)
      return team === undefined ? 'cliente' : team ? 'chaleco' : 'camisa'
    },
    pins(project: Project): Marker[] {
      if (!state || state.phase === 'over') return []
      return state.corners.map(({ owner }, i) => {
        const at = corners[i].root.position
        return { ...project(at.x, at.y + 2.6, at.z), id: `esquina${i}`, kind: owner === null ? 'esquina' : owner ? 'esquinaChaleco' : 'esquinaCamisa', dist: at.distanceTo(player.pos) }
      })
    },
    update(f: Frame) {
      dust.update(f.dt, f.t, null, 0, U.uWind.value)
      drawRings()
      react()
    },
    lost,
    move(to: Edge) {
      lost()
      for (const corner of corners) root.remove(corner.root)
      corners = []
      edge = to
    },
  }
}
