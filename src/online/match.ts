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
import { createDrops, dropModels, moveFence, pop } from './drops'
import { createDust, DUST } from './dust'
import { drawThing } from './face'
import { createPassers } from './passers'
import type { Action, DropKind, MatchState, Struck, Team, Took } from './socket'

const CLOTHES: readonly [Puesta, Puesta] = [{ torso: 'camisa' }, { torso: 'chaleco' }]
const SWINGS: readonly Gesture[] = ['latigazo', 'reves', 'giro']
const SWING_MS = 620
const LUNGE_FROM = 3
const PUSHED_MS = 450
const THUD_SECONDS = 0.38
const LINE = 0.18
const NEUTRAL = '#f6eedd'
const LIFT = 0.03
const MATE_SPEED = 1.3
const OVER_HEAD = 2.35
const GOLD = '#ffc944'
const ROOM_LIMIT = 12
const HELD = 0.6
/** The object needs this long to fly to the player. */
const HELD_AFTER = 0.25
const STEP_SECONDS = 0.09
const PAPER_SECONDS = 0.04
const CHEERS: readonly Gesture[] = ['festejo', 'baile']
const COMPLAINTS: readonly Gesture[] = ['bronca', 'hombros']

type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }
interface Room { me(): number; actor(seat: number): Player | undefined; person(seat: number): Person; dress(seat: number): void; send(action: Action): void; pictured(kind: DropKind, image: string): void }

const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

const roadPaint = (opacity: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

/** Painted flat in the middle corner when it gives two points. */
function paintDouble() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  g.font = '900 170px Archivo, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = GOLD
  g.fillText('x2', 128, 138)
  const material = roadPaint(1)
  material.map = new THREE.CanvasTexture(canvas)
  material.map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), material)
  sign.position.y = 0.02
  sign.visible = false
  return sign
}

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
    show(owner: Team | null, taker: Team | null, progress: number, isDouble: boolean) {
      const color = owner === null ? NEUTRAL : TEAM_COLORS[owner]
      line.material.color.set(isDouble ? GOLD : color)
      floor.material.color.set(color)
      floor.visible = owner !== null
      taken.visible = taker !== null && progress > 0
      if (taker !== null) taken.material.color.set(TEAM_COLORS[taker])
      taken.scale.set(progress || 1, progress || 1, 1)
    },
  }
}

export function createMatch(world: World, hud: MatchHud, room: Room) {
  const { city, rig, player, sound } = world
  const root = new THREE.Group()
  const dust = createDust()
  const passers = createPassers(world, dust)
  const models = dropModels(world.puesto)
  const drops = createDrops(models, dust)
  const blows = new Pelea()
  root.add(blows.root, passers.root, drops.root, ...dust.points)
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
  let fences: { root: THREE.Group; isOn: boolean; since: number }[] = []
  let double: ReturnType<typeof paintDouble> | null = null
  let doubleSince = 0
  let dropId: number | undefined
  let takenBy: number | null = null
  let sinceStep = 0
  let sincePaper = 0
  const pictures = new Map<DropKind, string>()
  const powers = new Map<number, { kind: DropKind; root: THREE.Group; since: number }>()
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
      const fence = models.fence(next.corner_half_length * 2, edge.road)
      fence.visible = false
      fences = [...fences, { root: fence, isOn: false, since: 0 }]
      corner.root.add(fence)
      if (x === 0) corner.root.add(double = paintDouble())
      root.add(corner.root)
      return corner
    })
    next.corners.forEach(({ x, owner, taker, progress, closed_by }, i) => {
      corners[i].root.visible = true
      corners[i].show(owner, taker, progress, next.is_double && x === 0)
      const isOn = closed_by !== null
      if (fences[i].isOn !== isOn) fences[i] = { ...fences[i], isOn, since: performance.now() }
    })
    if (next.is_double && !double!.visible) doubleSince = performance.now()
    double!.visible = next.is_double
  }

  function putDrop(next: MatchState['drop']) {
    if (next?.id === dropId) return
    const seat = takenBy
    drops.drop(seat === null ? null : () => overHead(seat))
    takenBy = null
    dropId = next?.id
    if (!next) return
    const { x, z } = city.pointOn(edge, edge.length / 2 + next.x, next.z)
    drops.put(next.kind, new THREE.Vector3(x, city.groundAt(x, z), z))
    sound.play('whoosh', { x, z })
  }

  async function drawPictures() {
    try {
      for (const kind of ['trapo', 'mate', 'conos'] as const) {
        const image = await drawThing(world.look.renderer, models.make(kind))
        pictures.set(kind, image)
        room.pictured(kind, image)
      }
    } catch (e) { console.error('An object has no picture', e) }
  }

  function givePowers(players: MatchState['players']) {
    for (const { seat, wet_rag, mate } of players) {
      const kind = wet_rag ? 'trapo' : mate ? 'mate' : null
      const old = powers.get(seat)
      if (old?.kind === kind || (!old && !kind)) continue
      old?.root.removeFromParent()
      powers.delete(seat)
      if (!kind) continue
      const model = models.make(kind)
      root.add(model)
      powers.set(seat, { kind, root: model, since: performance.now() })
    }
    player.boost = players.find(p => p.seat === room.me())?.mate ? MATE_SPEED : 1
  }

  function drawThings(t: number) {
    const now = performance.now()
    drops.update(t)
    for (const { root: fence, isOn, since } of fences) if (isOn || fence.visible) fence.visible = moveFence(fence, isOn, (now - since) / 1000)
    if (double?.visible) double.scale.setScalar(pop((now - doubleSince) / 1000, 0.5) * (1 + 0.04 * Math.sin(t * 4)))
    for (const [seat, { root: model, since }] of powers) {
      const seconds = (now - since) / 1000 - HELD_AFTER, at = overHead(seat)
      model.visible = !!at && seconds > 0
      if (!at || seconds <= 0) continue
      model.position.copy(at)
      model.position.y += 0.05 * Math.sin(t * 3)
      model.scale.setScalar(HELD * pop(seconds))
      model.rotation.y = t * 1.6
    }
  }

  /** Dust behind the players who run with a mate. */
  function kickDust(dt: number) {
    if ((sinceStep += dt) < STEP_SECONDS) return
    sinceStep = 0
    for (const [seat, { kind }] of powers) {
      const actor = room.actor(seat)
      if (kind !== 'mate' || !actor?.root.visible || actor.speed < 2) continue
      const { x, y, z } = actor.pos
      dust.puff({ x: x + (Math.random() - 0.5) * 0.3, y: y + 0.06, z: z + (Math.random() - 0.5) * 0.3, vy: 0.5, size: [0.12, 0.5], color: DUST, alpha: 0.4, seconds: 0.5 })
    }
  }

  function overHead(seat: number) {
    const actor = room.actor(seat)
    return actor?.root.visible ? actor.pos.clone().setY(actor.pos.y + OVER_HEAD) : null
  }

  function took({ seat, kind }: Took) {
    takenBy = seat
    const actor = room.actor(seat)
    if (!actor) return
    sound.play(kind === 'mate' ? 'mate' : kind === 'conos' ? 'cono' : 'ropa', actor.pos)
    if (seat !== room.me()) return
    sound.play('bien')
    hud.took(kind)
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
    double!.rotation.y = mine === 0 ? Math.PI : 0 // it reads well from the base of this team
    hud.show(next, mine, next.players.map(({ seat, team, prize }) => ({ ...room.person(seat), team, prize })))
    hud.earn(next.players.find(p => p.seat === room.me())?.xp ?? 0)
    putDrop(next.drop)
    givePowers(next.players)
    if (next.pass && !before?.pass) {
      passers.start(next.pass)
      if (next.pass.starts_in_ms > 0) hud.warn(next.pass.kind)
    }
    if (before && next.is_double && !before.is_double) sound.play('objetivo')
    world.look.dim(next.phase === 'over')
    hold()
    for (const { seat, team } of next.players) if (before?.players.find(p => p.seat === seat)?.team !== team) room.dress(seat)
    if (before && mine !== undefined) next.corners.forEach(({ owner }, i) => { if (owner !== null && owner !== before.corners[i].owner) sound.play(owner === mine ? 'bien' : 'mal') })
    if (next.phase === before?.phase) return
    if (next.phase !== 'over' || before) sound.play('silba', player.pos, next.phase === 'countdown' ? 1 : 2)
    if (next.phase === 'over' && before) sound.play(next.winner === mine ? 'conquista' : 'mal')
  }

  /** After the match the winners dance and the losers complain, while they stand still. */
  function react() {
    if (state?.phase !== 'over' || state.winner === null) return
    for (const { seat, team } of state.players) {
      const actor = room.actor(seat)
      if (actor?.root.visible && !actor.currentGesture && actor.speed < 0.1) actor.gesture(anyOf(team === state.winner ? CHEERS : COMPLAINTS))
    }
  }

  /** Papers in the color of the team fall on the winners. */
  function throwPapers(dt: number) {
    if (state?.phase !== 'over' || state.winner === null || (sincePaper += dt) < PAPER_SECONDS) return
    sincePaper = 0
    const { r, g, b } = new THREE.Color(TEAM_COLORS[state.winner]).offsetHSL(0, 1, -0.1) // the dark picture takes color away
    for (const { seat, team } of state.players) {
      const at = team === state.winner && overHead(seat)
      if (!at) continue
      const spread = () => (Math.random() - 0.5) * 1.8
      dust.puff({ x: at.x + spread(), y: at.y + Math.random(), z: at.z + spread(), vx: spread() / 2, vz: spread() / 2, size: [0.09, 0.07], color: Math.random() < 0.7 ? [r * 3, g * 3, b * 3] : [2, 2, 2], seconds: 1.8, falls: 4.5 })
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
    const actor = room.actor(seat), from = by === null ? passers.at : room.actor(by)?.pos
    if (!actor || !from) return
    pushedUntil.set(seat, performance.now() + PUSHED_MS)
    actor.hurt(from, fell)
    const { x, y, z } = actor.pos
    const far = Math.hypot(x - from.x, z - from.z) || 1
    const push = { x: (x - from.x) / far, z: (z - from.z) / far }
    blows.burst({ x, y: y + 1.25, z }, push)
    sound.play('golpe', actor.pos)
    if (fell) sound.play('desplome', actor.pos, undefined, THUD_SECONDS)
    if (seat === room.me()) { rig.shake(0.3); rig.punch(push, 1) } else if (by === room.me()) rig.punch(push, 0.6)
    hud.strike(seat === room.me(), by === room.me(), fell, by === null)
  }

  function lost() {
    state = null
    world.look.dim(false)
    for (const { root } of corners) root.visible = false
    drops.clear()
    dropId = undefined
    takenBy = null
    for (const { root } of powers.values()) root.removeFromParent()
    powers.clear()
    player.boost = 1
    passers.clear()
    hold()
    hud.hide()
  }

  return {
    root,
    teamOf,
    receive(message: MatchState | Struck | Took | { type: 'swing'; seat: number }) {
      if (message.type === 'match') return update(message)
      if (message.type === 'struck') return strike(message)
      if (message.type === 'took') return took(message)
      if (message.seat !== room.me()) swing(message.seat)
    },
    get engines() { return passers.engines },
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
    pin(project: Project): Marker[] {
      const { kind, at: thing } = drops
      if (!kind || !thing || state?.phase === 'over') return []
      const { x, y, z } = thing, image = pictures.get(kind)
      const at = project(x, y + 0.9, z)
      // The camera looks down, so a thing behind it comes out above. The HUD mirrors this 0, and the arrow points down.
      return [{ ...at, y: at.behind ? 0 : at.y, id: image ? kind : '', kind: 'objeto', image }]
    },
    update(f: Frame) {
      blows.update(f.dt, f.t, null, 0, U.uWind.value)
      drawRings()
      drawThings(f.t)
      kickDust(f.dt)
      passers.update(f)
      dust.update(Math.min(f.dt, 0.1))
      react()
      throwPapers(f.dt)
    },
    lost,
    move(to: Edge) {
      if (!pictures.size) void drawPictures()
      lost()
      for (const corner of corners) root.remove(corner.root)
      corners = []
      fences = []
      passers.move(to)
      edge = to
    },
  }
}
