import * as THREE from 'three'
import type { Input } from '../core/inputTypes'
import type { Frame } from '../core/types'
import type { Person } from '../hud/lobby'
import { createMatchHud, DASH_RECHARGE_MS } from '../hud/match'
import { TEAM_COLORS } from '../hud/teams'
import type { Marker } from '../hud/types'
import type { Seat } from '../people/camera'
import type { Player } from '../people/types'
import type { World } from '../play/world'
import type { Puesta } from '../ropa'
import { pointIn } from './arenas'
import { createBanners } from './banners'
import { createCorners } from './corners'
import { createDrops, dropModels, pop } from './drops'
import { createDust, DUST } from './dust'
import { drawThing } from './face'
import { createFight } from './fight'
import { LIFT, roadPaint } from './paint'
import { createParty } from './party'
import { createPassers } from './passers'
import type { Place } from './places'
import type { Radar } from '../hud/radar'
import type { Action, Dash, DropKind, GameId, Jump, MatchState, News, Position, Struck, Team, Took } from './socket'

const CLOTHES: readonly [Puesta, Puesta] = [{ torso: 'camisa' }, { torso: 'chaleco' }]
const MATE_SPEED = 1.3
const OVER_HEAD = 2.35
const ROOM_LIMIT = 12
const HELD = 0.6
const HELD_AFTER = 0.25
const STEP_SECONDS = 0.09
/** The same numbers as DASH_MS and DASH_SPEED in the room server. */
const DASH = { ms: 320, speed: 2.1 }
const DASH_TRACTION = 4
const JUMP_HIGH = 2.7
const HOP = { high: 0.28, seconds: 0.34 }
const PARTY_AFTER_MS = 1_400

export type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }
/** What the teams fight for: the corners of the block, or the two big rags. */
export interface Goals {
  root: THREE.Group
  /** How fast a player runs with what they carry. */
  pace(seat: number): number
  holds(seat: number): boolean
  pins(project: Project, mine: Team | undefined): Marker[]
  show(next: MatchState, before: MatchState | null, mine: Team | undefined): void
  news?(news: News, team: Team): void
  jumped?(seat: number): void
  /** The place for the end of the match: where the players stand, and the camera. */
  party?(winner: Team): { players: Position[]; shot: Seat['view'] } | null
  /** True if a teammate gets the rag when the player throws it. */
  mate?(): boolean
  /** What the player needs to know while they carry the rag. */
  carry?(): { left: number; whole: number; hits: number } | null
  radar?(mine: Team | undefined): Radar | null
  update(t: number, dt: number): void
  clear(): void
  move(place: Place): void
}
export interface Room { me(): number; actor(seat: number): Player | undefined; person(seat: number): Person; dress(seat: number): void; send(action: Action): void; pictured(kind: DropKind, image: string): void
  stage(players: readonly Position[] | null): void
  heckle(name: string, line: string, at: THREE.Vector3): void }

export function createMatch(world: World, host: HTMLElement, input: Input, room: Room, game: GameId) {
  const hud = createMatchHud(host, input, game)
  const { city, rig, player, sound } = world
  const root = new THREE.Group()
  const dust = createDust(), party = createParty(dust)
  const passers = createPassers(world, dust)
  const models = dropModels(world.puesto)
  const drops = createDrops(models, dust)
  const goals = game === 'captura-el-trapo' ? createBanners(world, room, dust) : createCorners(city, sound, models)
  root.add(goals.root, passers.root, drops.root, ...dust.points)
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
  let place: Place
  let state: MatchState | null = null
  let dropId: number | undefined
  let takenBy: number | null = null
  let sinceStep = 0
  let partyAt = Infinity, isParty = false
  const pictures = new Map<DropKind, string>()
  const dashes = new Map<number, number>()
  const jumps = new Map<number, number>()
  const powers = new Map<number, { kind: DropKind; root: THREE.Group; since: number }>()

  const fighter = (seat: number) => state?.players.find(p => p.seat === seat)
  const teamOf = (seat: number): Team | undefined => fighter(seat)?.team
  const fight = createFight(world, room, seat => (state?.players ?? []).filter(p => p.team !== teamOf(seat) && !p.down).map(p => p.seat))
  root.add(fight.root)
  const held = () => !!state && state.phase !== 'over' && !!fighter(room.me()) && (state.phase === 'countdown' || !!fighter(room.me())!.down)

  function hold() {
    const mode = held() ? 'quieto' : 'libre'
    if (player.mode === mode) return
    const { visible } = player.root
    player.mode = mode
    player.root.visible = visible
  }

  function putDrop(next: MatchState['drop']) {
    if (next?.id === dropId) return
    const seat = takenBy
    drops.drop(seat === null ? null : () => overHead(seat))
    takenBy = null
    dropId = next?.id
    if (!next) return
    const { x, z } = pointIn(place.frame, next.x, next.z)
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
  }

  function drawThings(t: number) {
    const now = performance.now()
    drops.update(t)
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

  const isDashing = (seat: number) => performance.now() - (dashes.get(seat) ?? -Infinity) < DASH.ms

  function runs() {
    const isMine = isDashing(room.me())
    player.boost = (fighter(room.me())?.mate ? MATE_SPEED : 1) * goals.pace(room.me()) * (isMine ? DASH.speed : 1)
    player.traction = isMine ? DASH_TRACTION : 1
  }

  function dashed(seat: number) {
    const actor = room.actor(seat)
    if (!actor?.root.visible) return
    dashes.set(seat, performance.now())
    if (!actor.currentGesture) actor.gesture('pique')
    dust.ring(actor.pos, 9, 2)
    sound.play('whoosh', actor.pos)
  }

  function jumped({ seat, ms }: Jump) {
    const actor = room.actor(seat)
    if (!actor) return
    goals.jumped?.(seat)
    jumps.set(seat, performance.now() + ms)
    actor.launch(JUMP_HIGH, ms / 1000, true)
    sound.play('bombo', actor.pos)
    sound.play('whoosh', actor.pos)
  }

  function land() {
    for (const [seat, until] of jumps) {
      if (performance.now() < until) continue
      jumps.delete(seat)
      const actor = room.actor(seat)
      if (!actor?.root.visible) continue
      dust.ring(actor.pos, 14, 2.8)
      sound.play('golpe', actor.pos, 0.6)
      if (seat === room.me()) rig.shake(0.15)
    }
  }

  function kickDust(dt: number) {
    if ((sinceStep += dt) < STEP_SECONDS) return
    sinceStep = 0
    const quick = [...[...powers].flatMap(([seat, { kind }]) => kind === 'mate' ? [seat] : []), ...[...dashes.keys()].filter(isDashing)]
    for (const seat of quick) {
      const actor = room.actor(seat)
      if (!actor?.root.visible || actor.speed < 2) continue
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
    goals.show(next, before, mine)
    hud.show(next, mine, room.me(), next.players.map(({ seat, team, prize }) => ({ ...room.person(seat), team, prize })))
    hud.earn(next.players.find(p => p.seat === room.me())?.xp ?? 0)
    putDrop(next.drop)
    givePowers(next.players)
    if (next.pass && !before?.pass) {
      passers.start(next.pass)
      if (next.pass.starts_in_ms > 0) hud.warn(next.pass.kind)
    }
    if (before && next.is_double && !before.is_double) sound.play('objetivo')
    world.look.dim(next.phase === 'over' && !isParty)
    hold()
    for (const { seat, team } of next.players) if (before?.players.find(p => p.seat === seat)?.team !== team) room.dress(seat)
    if (next.phase === before?.phase) return
    if (next.phase !== 'over' || before) sound.play('silba', player.pos, next.phase === 'countdown' ? 1 : 2)
    if (next.phase !== 'over' || !before) return
    sound.play(next.winner === mine ? 'conquista' : 'mal')
    partyAt = performance.now() + PARTY_AFTER_MS
  }

  function celebrate(dt: number) {
    if (!state || state.phase !== 'over' || state.winner === null) return
    const { players, winner } = state
    if (performance.now() >= partyAt) {
      partyAt = Infinity
      const end = goals.party?.(winner)
      if (end) {
        isParty = true
        world.look.dim(false)
        room.stage(end.players)
        rig.film(end.shot)
        for (const { seat, team } of players) if (team === winner) room.actor(seat)?.gesture('hinchada')
      }
    }
    party.update(dt, players.map(({ seat, team }) => ({ seat, actor: room.actor(seat), isWinner: team === winner, color: TEAM_COLORS[team] })))
  }

  function warmUp() {
    if (game !== 'captura-el-trapo' || state?.phase !== 'countdown') return
    for (const { seat } of state.players) room.actor(seat)?.gesture('calienta')
  }

  function strike({ seat, by, fell }: Struck) {
    const from = by === null ? passers.at : room.actor(by)?.pos, push = from && fight.blow(seat, from, fell)
    if (!push) return
    if (game === 'captura-el-trapo' && !fell) room.actor(seat)?.launch(HOP.high, HOP.seconds)
    if (seat === room.me()) { rig.shake(0.3); rig.punch(push, 1) } else if (by === room.me()) rig.punch(push, 0.6)
    hud.strike(seat === room.me(), by === room.me(), fell, by === null)
  }

  function tell(news: News) {
    const team = teamOf(news.seat), mine = teamOf(room.me())
    if (team === undefined) return
    goals.news?.(news, team)
    if (mine === undefined) return
    hud.tell(news.kind, news.seat === room.me(), team === mine, room.person(news.seat).name, team)
    if (news.kind !== 'throw') sound.play((news.kind === 'lose') === (team === mine) ? 'mal' : 'bien')
  }

  function lost() {
    state = null
    partyAt = Infinity
    party.clear()
    if (isParty) { rig.follow(player); player.stand(null) }
    isParty = false
    world.look.dim(false)
    goals.clear()
    drops.clear()
    dropId = undefined
    takenBy = null
    for (const { root } of powers.values()) root.removeFromParent()
    powers.clear()
    player.boost = player.traction = 1
    dashes.clear()
    jumps.clear()
    passers.clear()
    hold()
    hud.hide()
  }

  return {
    root,
    hud,
    pick: () => false,
    record() {},
    pace: 1,
    colorOf(seat: number): string | undefined {
      const team = teamOf(seat)
      return team === undefined ? undefined : TEAM_COLORS[team]
    },
    receive(message: MatchState | News | Dash | Jump | Struck | Took | { type: 'swing'; seat: number }) {
      if (message.type === 'match') return update(message)
      if (message.type === 'struck') return strike(message)
      if (message.type === 'took') return took(message)
      if (message.type === 'news') return tell(message)
      if (message.type === 'dash') { if (message.seat !== room.me()) dashed(message.seat); return }
      if (message.type === 'jump') return jumped(message)
      if (message.seat !== room.me()) fight.swing(message.seat)
    },
    get engines() { return passers.engines },
    get tension() { return state?.phase === 'play' && goals.holds(room.me()) ? 1 : 0 },
    carries: (seat: number) => fight.pushed(seat) || jumps.has(seat) || (seat === room.me() ? held() : !!fighter(seat)?.down),
    clothes(seat: number): Puesta {
      const team = teamOf(seat)
      return team === undefined ? {} : CLOTHES[team]
    },
    hit() {
      if (state?.phase !== 'play' || !fighter(room.me()) || held()) return
      fight.hit(goals.holds(room.me()))
    },
    dash() {
      const me = room.me(), { x, y } = input.move
      if (game !== 'captura-el-trapo' || state?.phase !== 'play' || !fighter(me) || held() || fight.pushed(me) || jumps.has(me) || !(x || y)) return
      if (performance.now() - (dashes.get(me) ?? -Infinity) < DASH_RECHARGE_MS) return
      dashed(me)
      hud.dashed()
      room.send({ type: 'dash' })
    },
    pin(project: Project): Marker[] {
      if (!state || state.phase === 'over') return []
      const pins = goals.pins(project, teamOf(room.me()))
      const { kind, at: thing } = drops
      if (!kind || !thing) return pins
      const { x, y, z } = thing, image = pictures.get(kind)
      const at = project(x, y + 0.9, z)
      // The camera looks down, so a thing behind it comes out above. The HUD mirrors this 0, and the arrow points down.
      return [...pins, { ...at, y: at.behind ? 0 : at.y, id: image ? kind : '', kind: 'objeto', image }]
    },
    update(f: Frame) {
      fight.update(f.dt, f.t)
      drawRings()
      drawThings(f.t)
      runs()
      land()
      goals.update(f.t, f.dt)
      const mine = teamOf(room.me())
      hud.carry(goals.carry?.() ?? null, mine, !!goals.mate?.())
      hud.radar(goals.radar?.(mine) ?? null, f.t)
      kickDust(f.dt)
      passers.update(f)
      dust.update(Math.min(f.dt, 0.1))
      warmUp()
      celebrate(f.dt)
    },
    lost,
    move(to: Place) {
      if (!pictures.size) void drawPictures()
      lost()
      goals.move(to)
      passers.move(to)
      place = to
    },
  }
}
