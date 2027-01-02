import { Group, type Vector3 } from 'three'
import { turn } from '../core/spread'
import type { Frame, Vec2 } from '../core/types'
import { VENUES } from '../futbol/venues'
import { clamp } from '../hud/dom'
import { roomHud } from '../hud/room'
import { SHOUT_KEYS, SHOUTS } from '../hud/shouts'
import { levelOf } from '../levels'
import { createPlayer } from '../people/player'
import { damp } from '../people/solid'
import type { Player } from '../people/types'
import type { World } from '../play/world'
import { type Persona, randomPersona, START, unpackLook } from '../persona'
import { seeded } from '../rules'
import { placeIn, pointIn } from './arenas'
import { drawFace } from './face'
import { createMatch } from './match'
import { type Place, placeOf } from './places'
import { type Progress, saveResult } from './progress'
import { createStreet } from './street'
import { connectRoom, type GameId, type Looks, type Position } from './socket'

const MOVE_MS = 50
const FOLLOW_SPEED = 10
const JUMP = 5
const THROW = 12
const ARRIVE_SECONDS = 5.5
const START_SECONDS = 3
const GUEST_TEXTURE_SIZE = 256
const OVER_HEAD = 2.2
const NEIGHBOR = -1
type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }

const readLook = (look: string): Persona => unpackLook(Uint8Array.from(atob(look.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))) ?? START

export function createRoom(world: World, ui: HTMLElement, project: Project, game: GameId, teamSize: number, pause: () => void) {
  const { look, city, rig, input, player, sound, traffic } = world
  const page = window.frameElement ? parent : window
  const root = new Group()
  player.root.visible = false
  const guests = new Map<number, Player>()
  const looks = new Map<number, string>()
  const worn = new Map<number, string>()
  const names = new Map<number, string>()
  const levels = new Map<number, number>()
  const saved = new Set<string>()
  const faces = new Map<number, string | undefined>()
  let present: readonly Position[] = []
  let live: readonly Position[] = []
  let staged = false
  let heckler: Vector3 | null = null
  let dressing = Promise.resolve()
  let place: Place | null = null
  let yaw = 0
  const point = (p: Position) => pointIn(place!.frame, p.x, p.z)
  let flight: 'sube' | 'baja' | null = null
  let flights = 0
  let seat = 0
  let halfLength = 0, halfWidth = 0
  let target: Vec2 | null = null
  let landing: Vec2 = { x: 0, z: 0 }
  let moving = false, lastSent = 0
  let capacity = 0
  let occupancy = ''
  let roomId = ''
  let waiting = true
  let arriving = false

  const leave = () => {
    connection.leave()
    page.location.replace('/online')
  }
  const whistle = () => { if (target) connection.send({ type: 'whistle' }) }
  const shout = (id: number) => connection.send({ type: 'shout', id })
  const hud = roomHud(ui, game, teamSize, leave, pause, whistle, shout, () => connection.send({ type: 'play', game, team_size: teamSize }))
  const actorOf = (id: number) => id === seat ? player : guests.get(id)
  const match = (game === 'el-ultimo-en-la-calle' ? createStreet : createMatch)(world, hud.el, input, {
    me: () => seat,
    actor: actorOf,
    person,
    dress(id) { const look = looks.get(id); if (look !== undefined) dressing = dressing.then(() => dress(id, look)) },
    send: action => connection.send(action),
    pictured: (kind, image) => hud.lobby.picture(kind, image),
    stage,
    heckle(name, line, at) { heckler = at; hud.shouts.add(NEIGHBOR, line, name) },
  }, game)
  hud.act(match.hud.buttons)
  root.add(match.root)

  const lookOf = (id: number, look: string) => look ? readLook(look) : randomPersona(seeded(parseInt(roomId, 16) + id))

  function person(id: number) {
    return { name: names.get(id) ?? '…', face: faces.get(id), me: id === seat, level: levels.get(id) }
  }

  async function keep(id: string) {
    if (saved.has(id)) return
    saved.add(id)
    let progress: Progress | null = null
    try { progress = await saveResult(id) } catch (e) { console.error('The match was not saved', e) }
    match.hud.progress(progress)
  }

  async function picture(id: number, actor: Player) {
    const room = roomId, worn = looks.get(id)
    faces.set(id, undefined)
    try {
      const face = await drawFace(look.renderer, actor)
      if (room !== roomId || worn !== looks.get(id) || !faces.has(id)) return
      faces.set(id, face)
      showLobby()
    } catch (e) { console.error('A trapito has no picture', e) }
  }

  function showLobby() {
    if (!waiting) return hud.lobby.hide()
    hud.lobby.show(present.filter(p => p.connected).map(p => person(p.seat)), capacity)
  }

  async function dress(id: number, look: string) {
    await turn()
    if (looks.get(id) !== look) return
    let actor = actorOf(id)
    if (!actor) {
      actor = createPlayer(city, input, () => 0, GUEST_TEXTURE_SIZE)
      actor.root.visible = false
      root.add(actor.root)
      guests.set(id, actor)
      await turn()
    }
    try { await actor.wear(lookOf(id, look), match.clothes(id)) } catch (e) { console.error('A trapito has no look', e) }
    worn.set(id, look)
    if (id === seat) player.root.visible = true
    else positionGuest(id)
  }

  function dressAll(list: Looks) {
    for (const [id, look, name, xp] of [...list].sort(([a], [b]) => Number(b === seat) - Number(a === seat))) {
      names.set(id, name)
      levels.set(id, levelOf(xp).level)
      if (looks.get(id) === look) continue
      looks.set(id, look)
      faces.delete(id)
      const old = guests.get(id)
      if (old) old.root.visible = false
      dressing = dressing.then(() => dress(id, look))
    }
  }

  function enter(id: string, to: () => Place) {
    waiting = true
    if (id === roomId) return
    roomId = id
    place = to()
    yaw = Math.PI / 2 + place.frame.turn
    sound.place(place.id)
    target = null
    present = []
    staged = false
    looks.clear()
    worn.clear()
    names.clear()
    levels.clear()
    hud.shouts.clear()
    faces.clear()
    city.floor = place.kind === 'cancha' ? place.floor : null
    traffic.root.position.y = city.floor?.y ?? 0
    match.move(place)
    const venue = place.kind === 'cancha' && VENUES[place.id]
    if (venue) world.stadium.gates(venue, look.quality)
    else world.stadium.close()
    for (const actor of guests.values()) actor.root.visible = false
    arriving = true
  }

  function positionGuest(id: number) {
    const actor = actorOf(id), p = present.find(p => p.seat === id)
    if (!actor || !p?.connected || worn.get(id) !== looks.get(id)) return
    const at = point(p)
    const heading = yaw - p.heading
    if (!actor.root.visible || Math.hypot(actor.pos.x - at.x, actor.pos.z - at.z) > reach(id)) {
      actor.teleport(at.x, at.z, heading)
      actor.root.visible = true
    }
    actor.stand(at, { x: at.x + Math.sin(heading), z: at.z + Math.cos(heading) }, FOLLOW_SPEED)
  }

  function stage(players: readonly Position[] | null) {
    const isCut = staged !== !!players
    staged = !!players
    present = players ?? live
    for (const id of [...guests.keys(), seat]) {
      if (isCut) actorOf(id)!.root.visible = false
      positionGuest(id)
    }
    if (staged) return
    const me = present.find(p => p.seat === seat)!
    player.stand(null)
    target = point(me)
    put(me)
  }

  const reach = (id: number) => match.carries(id) ? THROW : JUMP

  function put(me: Position) {
    landing = point(me)
    player.teleport(landing.x, landing.z, yaw - me.heading)
  }

  async function fly(ride: () => Promise<void>) {
    const mine = ++flights
    hud.fly(place!.name)
    await ride()
    if (mine !== flights) return
    flight = null
    rig.follow(player)
    hud.fly(null)
  }

  function arrive(me: Position) {
    arriving = false
    sound.play('vuelo')
    if (rig.high) {
      flight = 'baja'
      put(me)
      return void fly(() => rig.dive(player, ARRIVE_SECONDS, place!.via))
    }
    flight = 'sube'
    void fly(() => rig.travel(player, { ...point(me), heading: yaw - me.heading }, () => { flight = 'baja'; put(me) }))
  }

  function moveTo(me: Position) {
    put(me)
    if (flight) return void fly(() => rig.dive(player, START_SECONDS))
    rig.film(() => {}) // a cut: follow() alone keeps the old camera direction
    rig.follow(player)
  }

  function state(players: readonly Position[]) {
    live = players
    if (staged) return
    present = players
    const me = players.find(p => p.seat === seat)!
    const first = !target
    target = point(me)
    if (arriving) arrive(me)
    else if (first && flight !== 'sube') moveTo(me)
    const online = players.filter(p => p.connected)
    const offline = players.length - online.length
    const label = offline ? `${online.length}/${capacity} · ${offline} sin conexión` : `${online.length}/${capacity} jugadores`
    if (first || label !== occupancy) {
      occupancy = label
      hud.status(label, true)
    }
    for (const [id, actor] of guests) {
      if (!online.some(p => p.seat === id)) actor.root.visible = false
    }
    for (const p of online) if (p.seat !== seat) positionGuest(p.seat)
    showLobby()
  }

  const connection = connectRoom(message => {
    switch (message.type) {
      case 'joined':
        enter(message.room_id, () => placeOf(city, message.place, game, message))
        seat = message.seat
        capacity = message.capacity
        halfLength = message.half_length
        halfWidth = message.half_width
        hud.lobby.wait(message.fill_in_ms)
        hud.lobby.warn(message.danger)
        break
      case 'looks': dressAll(message.looks); showLobby(); break
      case 'state': match.record(message.players); state(message.players); break
      case 'whistle': {
        const who = actorOf(message.seat)
        if (!who?.root.visible) break
        who.gesture('silbar')
        sound.play('silbido', who.pos)
        break
      }
      case 'shout': {
        const who = actorOf(message.seat)
        if (!who?.root.visible) break
        hud.shouts.add(message.seat, SHOUTS[game][message.id], person(message.seat).name, match.colorOf(message.seat))
        sound.play('ahi', who.pos)
        break
      }
      case 'result': void keep(message.id); break
      case 'match': case 'street': waiting = false; match.receive(message as never); showLobby(); break
      case 'swing': case 'struck': case 'took': case 'crash': case 'grab': case 'fooled': case 'news': case 'dash': case 'jump': match.receive(message as never)
    }
  }, label => {
    target = null
    staged = false
    present = []
    match.lost()
    hud.lobby.hide()
    for (const actor of guests.values()) actor.root.visible = false
    hud.status(label)
  }, () => page.location.replace('/online'), game, teamSize)

  /** From far away a landmark is one solid block, and it would push the players out until the camera gets there. */
  const isFarBlock = () => !!flight && place?.kind === 'cancha'

  function move(f: Frame, at: Vec2, now: number) {
    const pos = player.pos
    if (isFarBlock() && Math.hypot(landing.x - at.x, landing.z - at.z) < JUMP) {
      player.update(f)
      pos.x = at.x
      pos.z = at.z
      return
    }
    if (Math.hypot(pos.x - at.x, pos.z - at.z) > reach(seat)) {
      moveTo(present.find(p => p.seat === seat)!)
    }
    const carried = match.carries(seat)
    if (carried || player.speed < 0.1 || Math.hypot(pos.x - at.x, pos.z - at.z) > 1) {
      pos.x = damp(pos.x, at.x, 12, f.dt)
      pos.z = damp(pos.z, at.z, 12, f.dt)
    }
    const { x, z } = pos
    player.update(f)
    if (carried) { moving = false; return }
    const { frame } = place!
    const { along, across } = placeIn(frame, pos)
    if (Math.abs(along) > halfLength || Math.abs(across) > halfWidth) {
      const bounded = pointIn(frame, clamp(along, -halfLength, halfLength), clamp(across, -halfWidth, halfWidth))
      pos.x = bounded.x
      pos.z = bounded.z
    }
    if (!f.dt || now - lastSent < MOVE_MS) return
    const vx = (pos.x - x) / f.dt, vz = (pos.z - z) / f.dt
    const active = !document.hidden && Math.hypot(vx, vz) > 0.01
    if (!active && !moving) return
    moving = active
    if (active) hud.moved()
    lastSent = now
    const speed = placeIn({ ...frame, x: 0, z: 0 }, { x: vx, z: vz })
    connection.send({ type: 'move', x: active ? Math.round(speed.along * 100) / 100 : 0, z: active ? Math.round(speed.across * 100) / 100 : 0 })
  }

  return {
    root,
    leave,
    get engines() { return match.engines },
    get tension() { return match.tension },
    get ready() { return !!target && !flight },
    update(f: Frame) {
      const now = performance.now()
      if (flight === 'sube' && !waiting) rig.hurry()
      if (!staged) {
        if (target && flight !== 'sube') move(f, target, now)
        else player.update(f)
      }
      if (input.pressed('silbar')) whistle()
      if (input.pressed('latigazo')) match.hit()
      if (input.pressed('ahi')) match.dash()
      if (target && input.pressed('usar')) hud.shouts.toggle()
      SHOUT_KEYS.forEach((key, id) => { if (target && input.pressed(key) && (!hud.shouts.menu.hidden || !match.pick(id))) hud.shouts.pick(id) })
      const plain = present.find(({ seat: id }) => !faces.has(id) && worn.has(id) && worn.get(id) === looks.get(id) && actorOf(id)?.root.visible)
      if (plain) void picture(plain.seat, actorOf(plain.seat)!)
      match.update(f)
      hud.offer(match.hud.tick())
      hud.lobby.tick()
      const slow = { ...f, dt: f.dt * match.pace }
      for (const [id, actor] of staged ? [...guests, [seat, player] as const] : guests) {
        if (!actor.root.visible) continue
        const at = (isFarBlock() || match.carries(id)) && present.find(p => p.seat === id)
        const to = at && point(at)
        if (to && !isFarBlock()) {
          actor.pos.x = damp(actor.pos.x, to.x, 12, f.dt)
          actor.pos.z = damp(actor.pos.z, to.z, 12, f.dt)
        }
        actor.update(slow)
        if (to && isFarBlock()) Object.assign(actor.pos, to)
      }
      hud.markers.set(rig.still ? match.pin(project) : [])
      hud.shouts.place(id => {
        if (id === NEIGHBOR) {
          const window = heckler && project(heckler.x, heckler.y, heckler.z)
          return window && { ...window, x: Math.max(window.x, innerWidth * 0.3), y: Math.max(window.y, innerHeight * 0.45) }
        }
        const who = actorOf(id)
        return who?.root.visible && !flight ? project(who.pos.x, who.pos.y + OVER_HEAD, who.pos.z) : null
      })
    },
  }
}
