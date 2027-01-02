import * as THREE from 'three'
import type { Vec2 } from '../core/types'
import { TEAM_COLORS } from '../hud/teams'
import type { Marker } from '../hud/types'
import { angleTo, damp } from '../people/solid'
import type { Player } from '../people/types'
import type { World } from '../play/world'
import { placeIn, pointIn } from './arenas'
import { DUST, type Dust, throwPapers } from './dust'
import { drawThing } from './face'
import { createField } from './field'
import { clothOf, Flag } from './flag'
import { Grid } from './grid'
import type { Goals, Room } from './match'
import { chevron, LIFT, roadPaint } from './paint'
import type { Field } from './places'
import type { Banner, BannersState, Team } from './socket'

/** The same numbers as in the room server, where each name starts with TRAPO_. */
const CARRIER_SPEED = 0.84
const HOME_REACH = 2.6
const AIR_SECONDS = 0.7
const PASS = { reach: 20, angle: 1 }

const CARRIED = 0.74
const GRIP = 0.75
const THROW_HEIGHT = 5
const RAY_HEIGHT = 16
const PAPERS = 40
const BREEZE = new THREE.Vector3(3.4, 0, 1.4)
const WIDE = 1.5
const WAY = { gap: 1.9, arrows: 16, every: 0.25 }
const AURA_SECONDS = 1.1
const TRAIL_SECONDS = 0.045
const UP = THREE.Object3D.DEFAULT_UP

function makeRay(color: string, width: number, opacity: number) {
  const shape = new THREE.CylinderGeometry(width, width, RAY_HEIGHT, 20, 1, true).translate(0, RAY_HEIGHT / 2, 0)
  const at = shape.getAttribute('position')
  const fade = Float32Array.from({ length: at.count * 4 }, (_, i) => i % 4 < 3 ? 1 : 1 - at.getY((i - 3) / 4) / RAY_HEIGHT)
  shape.setAttribute('color', new THREE.BufferAttribute(fade, 4))
  const ray = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }))
  ray.visible = false
  return ray
}

const flat = (shape: THREE.BufferGeometry, color: string, opacity: number) => {
  const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), roadPaint(opacity))
  mesh.material.color.set(color)
  return mesh
}

function makeBase(color: string) {
  const ring = flat(new THREE.RingGeometry(HOME_REACH - 0.18, HOME_REACH, 48), color, 0.95)
  const floor = flat(new THREE.CircleGeometry(HOME_REACH - 0.18, 48), color, 0.3)
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.14, 16).translate(0, 0.07, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }))
  ring.position.y = floor.position.y = LIFT
  return new THREE.Group().add(ring, floor, socket)
}

/** The two big rags of Captura el trapo. Each one belongs to the team with its number. */
export function createBanners(world: World, room: Room, dust: Dust): Goals {
  const { city, player, rig, sound, look } = world
  const all = new THREE.Group(), root = new THREE.Group()
  const field = createField(world, dust)
  const sides = TEAM_COLORS.map((color, team) => {
    const side = {
      flag: new Flag(color), base: makeBase(color), ray: makeRay(color, 0.9, 0.3), goal: makeRay(color, HOME_REACH, 0.22),
      aura: [0, 1].map(() => flat(new THREE.RingGeometry(0.86, 1, 40), TEAM_COLORS[1 - team], 0.9)),
      from: new THREE.Vector3(), since: 0, sinceTrail: 0,
    }
    root.add(side.flag.root, side.base, side.ray, side.goal, ...side.aura)
    return side
  })
  const arrows = new THREE.InstancedMesh(chevron(0.95), roadPaint(0.85), WAY.arrows)
  arrows.frustumCulled = false
  arrows.count = 0
  const mateRing = flat(new THREE.RingGeometry(0.62, 0.76, 36), '#ffffff', 0.95)
  mateRing.visible = false
  root.add(arrows, mateRing)
  all.add(field.root, root)
  root.visible = false
  let place: Field | null = null
  let grid: Grid | null = null
  let now: BannersState | null = null
  let trapos: readonly Banner[] = []
  let way: Vec2[] = []
  let sinceWay = 0
  const pictures: string[] = []
  let isDrawing = false

  const ground = ({ x, z }: Vec2, up = 0) => new THREE.Vector3(x, city.groundAt(x, z) + up, z)
  const inPlace = ({ x, z }: Vec2) => ground(pointIn(place!.frame, x, z))
  const local = (at: Vec2) => { const { along, across } = placeIn(place!.frame, at); return { x: along, z: across } }
  const holds = (seat: number) => trapos.findIndex(({ seat: holder, state }) => state === 'held' && holder === seat)
  const colorsOf = (team: number) => { const { r, g, b } = new THREE.Color(TEAM_COLORS[team]); return [r, g, b] as const }

  async function drawPictures() {
    if (isDrawing) return
    isDrawing = true
    try { for (const [team, color] of TEAM_COLORS.entries()) pictures[team] ??= (await drawThing(look.renderer, new THREE.Group().add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), clothOf(color))))) } catch (e) { console.error('A rag has no picture', e) }
    isDrawing = false
  }

  /** The teammate who gets the rag if the player throws it now. */
  function mate(): Player | null {
    const me = room.me(), team = now?.players.find(p => p.seat === me)?.team
    if (!now || !grid || holds(me) < 0) return null
    const from = local(player.pos)
    const [best] = now.players.flatMap(p => {
      const actor = p.seat !== me && p.team === team && !p.down && room.actor(p.seat)
      if (!actor || !actor.root.visible || actor.air) return []
      const [dx, dz] = [actor.pos.x - player.pos.x, actor.pos.z - player.pos.z], angle = Math.abs(angleTo(player.heading, Math.atan2(dx, dz)))
      return Math.hypot(dx, dz) <= PASS.reach && angle <= PASS.angle && grid!.isClear(from, local(actor.pos)) ? [{ actor, angle }] : []
    }).sort((a, b) => a.angle - b.angle)
    return best?.actor ?? null
  }

  function carry(team: number, actor: Player, dt: number, t: number) {
    const { flag, aura, ray } = sides[team], side = sides[team]
    const [s, c] = [Math.sin(actor.heading), Math.cos(actor.heading)], speed = actor.speed
    const isMe = actor === player
    actor.carrying = true
    flag.size = damp(flag.size, CARRIED, 9, dt)
    const back = 0.1 + Math.min(speed, 8) * 0.035
    flag.up.set(-s * back - c * 0.16, 1, -c * back + s * 0.16).normalize()
    actor.handAt(flag.foot)
    flag.foot.addScaledVector(flag.up, -GRIP)
    const wind = new THREE.Vector3(-s * speed * 0.9 - c * (1.5 + speed * 0.5), 0.4, -c * speed * 0.9 + s * (1.5 + speed * 0.5)).addScaledVector(BREEZE, 0.35)
    flag.update(dt, t, wind, actor.pos.y)
    ray.visible = !isMe
    ray.position.copy(actor.pos)
    aura.forEach((ring, i) => {
      const k = (t / AURA_SECONDS + i / 2) % 1
      ring.visible = true
      ring.position.set(actor.pos.x, city.groundAt(actor.pos.x, actor.pos.z) + LIFT, actor.pos.z)
      ring.scale.setScalar(0.45 + k * 1.1)
      ring.material.opacity = 0.9 * (1 - k)
    })
    if (speed < 2 || (side.sinceTrail += dt) < TRAIL_SECONDS) return
    side.sinceTrail = 0
    const [r, g, b] = colorsOf(1 - team), spread = () => (Math.random() - 0.5) * 0.5
    dust.puff({ x: actor.pos.x - s * 0.3 + spread(), y: actor.pos.y + 0.1 + Math.random() * 0.9, z: actor.pos.z - c * 0.3 + spread(), vy: 0.3, size: [0.16, 0.03], color: [r * 1.5, g * 1.5, b * 1.5], seconds: 0.75 }, true)
    if (Math.random() < 0.35) dust.puff({ x: actor.pos.x + spread(), y: actor.pos.y + 0.06, z: actor.pos.z + spread(), vy: 0.5, size: [0.12, 0.5], color: DUST, alpha: 0.35, seconds: 0.5 })
  }

  function draw(team: number, t: number, dt: number) {
    const { flag, ray, from, since, aura } = sides[team], { state, seat, x, z } = trapos[team]
    const actor = state === 'held' ? room.actor(seat!) : undefined
    flag.root.visible = state !== 'held' || !!actor?.root.visible
    for (const ring of aura) ring.visible = false
    ray.visible = state === 'ground'
    if (state === 'held') { if (actor?.root.visible) carry(team, actor, dt, t); return }
    const to = inPlace({ x, z })
    flag.size = damp(flag.size, state === 'home' ? 1 : CARRIED, 9, dt)
    flag.up.copy(UP)
    flag.foot.copy(to)
    if (state === 'air') {
      const k = Math.min(1, (performance.now() - since) / 1000 / AIR_SECONDS), far = from.distanceTo(to)
      flag.foot.lerpVectors(from, to, k)
      flag.foot.y += THROW_HEIGHT * 4 * k * (1 - k) * Math.min(1, 0.3 + far / 14)
      const ahead = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize()
      flag.up.applyAxisAngle(new THREE.Vector3(ahead.z, 0, -ahead.x), Math.min(1, k * 1.15) * Math.PI * 2)
    } else if (state === 'ground') {
      ray.position.copy(to)
      flag.up.set(0.34, 1, 0.1 + 0.05 * Math.sin(t * 5)).normalize()
    }
    flag.update(dt, t, BREEZE, to.y)
  }

  function drawWay(t: number, dt: number) {
    const mine = holds(room.me())
    if (mine < 0 || !grid || !place) { arrows.count = 0; way = []; sinceWay = WAY.every; return }
    if ((sinceWay += dt) >= WAY.every) {
      sinceWay = 0
      way = grid.way(local(player.pos), place.poles[1 - mine], WAY.gap, WAY.arrows)
      arrows.material.color.set(TEAM_COLORS[1 - mine])
    }
    const points = way.map(inPlace), turn = new THREE.Quaternion(), one = new THREE.Matrix4(), goal = inPlace(place.poles[1 - mine])
    points.forEach((at, i) => {
      const next = points[i + 1] ?? goal
      turn.setFromAxisAngle(UP, Math.atan2(next.x - at.x, next.z - at.z))
      const k = 0.65 + 0.35 * Math.sin(t * 9 - i * 0.9), near = Math.min(1, at.distanceTo(player.pos) / 2.5)
      arrows.setMatrixAt(i, one.compose(at.setY(at.y + LIFT), turn, new THREE.Vector3().setScalar(k * near)))
    })
    arrows.count = points.length
    arrows.instanceMatrix.needsUpdate = true
  }

  function letGo() {
    for (const { seat } of trapos) { const actor = seat === null ? undefined : room.actor(seat); if (actor) actor.carrying = false }
  }

  function burst(at: THREE.Vector3, team: number, amount: number) {
    for (let i = 0; i < amount; i++) throwPapers(dust, { x: at.x + (Math.random() - 0.5) * 3, y: at.y, z: at.z + (Math.random() - 0.5) * 3 }, TEAM_COLORS[team])
  }

  return {
    root: all,
    pace: seat => holds(seat) < 0 ? 1 : CARRIER_SPEED,
    holds: seat => holds(seat) >= 0,
    show(next) {
      if (!('trapos' in next) || !place) return
      const before = trapos
      letGo()
      trapos = next.trapos
      now = next
      trapos.forEach(({ state, seat }, team) => {
        if (state === 'held') { const actor = room.actor(seat!); if (actor) actor.carrying = true }
        if (state === before[team]?.state) return
        const side = sides[team]
        side.since = performance.now()
        side.from.copy(side.flag.foot)
        if (state === 'air') sound.play('whoosh', side.from)
        if (state === 'ground' && before[team]) { const at = inPlace(trapos[team]); dust.ring(at, 14, 2.4); sound.play('golpe', at, 0.6) }
      })
      field.score(next.score)
      root.visible = true
    },
    news({ kind, seat }, team) {
      if (!place) return
      const actor = room.actor(seat)
      if (kind === 'steal' && actor) {
        dust.sparks({ x: actor.pos.x, y: actor.pos.y + 1.4, z: actor.pos.z }, 18)
        burst(actor.pos, team, 12)
        sound.play('ropa', actor.pos)
      }
      if (kind === 'return' && actor) dust.sparks({ x: actor.pos.x, y: actor.pos.y + 1, z: actor.pos.z }, 12)
      if (kind !== 'score') return
      const at = inPlace(place.poles[team])
      burst(at, team, PAPERS)
      for (const high of [1, 2.2, 3.4]) dust.sparks(at.clone().setY(at.y + high), 16)
      dust.ring(at, 20, 4)
      field.party(team)
      sound.play('gol', at)
      if (at.distanceTo(player.pos) < 14) rig.shake(0.35)
      actor?.gesture('festejo')
    },
    jumped(seat) {
      const actor = room.actor(seat)
      if (actor) field.bounce(actor.pos)
    },
    mate: () => !!mate(),
    carry() {
      const mine = holds(room.me())
      if (mine < 0 || !grid || !place) return null
      const [a, b] = place.poles, home = place.poles[1 - mine]
      return { left: grid.distance(local(player.pos), home), whole: grid.distance(a, b), hits: trapos[mine].hits }
    },
    radar(mine) {
      if (!place || !now || !root.visible) return null
      const rags = trapos.map(({ state, seat, x, z }, team) => {
        const actor = state === 'held' ? room.actor(seat!) : undefined
        return { ...(actor ? local(actor.pos) : { x, z }), team: team as Team, isLoose: state !== 'home' }
      })
      const people = now.players.flatMap(({ seat, team, down }) => {
        const actor = room.actor(seat)
        return actor?.root.visible && !down && (team === mine || holds(seat) >= 0) ? [{ ...local(actor.pos), team, heading: seat === room.me() ? Math.PI / 2 + place!.frame.turn - actor.heading : null }] : []
      })
      return { grid: grid!, halfLength: place.halfLength, halfWidth: place.halfWidth, poles: place.poles, rags, people }
    },
    update(t, dt) {
      field.update(t)
      if (!root.visible) return
      trapos.forEach((_, team) => draw(team, t, dt))
      const mine = holds(room.me())
      rig.wide = mine < 0 ? 1 : WIDE
      sides.forEach(({ goal, base }, team) => {
        goal.visible = mine === 1 - team
        goal.position.copy(base.position)
        goal.material.opacity = 0.2 + 0.1 * Math.sin(t * 5)
      })
      drawWay(t, dt)
      const target = mate()
      mateRing.visible = !!target
      if (target) { mateRing.position.copy(target.pos).setY(city.groundAt(target.pos.x, target.pos.z) + LIFT); mateRing.scale.setScalar(1 + 0.12 * Math.sin(t * 8)) }
    },
    pins(project, mine) {
      if (!root.visible || mine === undefined) return []
      const pin = (team: Team, at: THREE.Vector3, label?: string): Marker => {
        const seen = project(at.x, at.y, at.z), image = pictures[team]
        return { ...seen, y: seen.behind ? 0 : seen.y, id: `${label ?? 'trapo'} ${team} ${!!image}`, kind: 'objeto', image, label, dist: Math.hypot(at.x - player.pos.x, at.z - player.pos.z) }
      }
      const rival: Team = mine ? 0 : 1
      const over = (team: Team) => { const at = sides[team].flag.top; return at.setY(at.y + 0.25) }
      const target = holds(room.me()) < 0 ? pin(rival, over(rival)) : pin(mine, sides[mine].base.position.clone().setY(sides[mine].base.position.y + 3), 'Tu palo')
      return [target, ...(trapos[mine].state === 'home' ? [] : [pin(mine, over(mine), 'Tu trapo')])]
    },
    clear() {
      letGo()
      trapos = []
      now = null
      rig.wide = 1
      arrows.count = 0
      for (const { ray, goal, aura } of sides) for (const one of [ray, goal, ...aura]) one.visible = false
      mateRing.visible = false
      root.visible = false
    },
    move(to) {
      field.clear()
      if (to.kind !== 'cancha') return
      void drawPictures()
      place = to
      grid = new Grid(to)
      field.move(to, grid)
      field.score([0, 0])
      sides.forEach(({ base, flag }, team) => {
        base.position.copy(inPlace(to.poles[team]))
        flag.foot.copy(base.position)
      })
    },
  }
}
