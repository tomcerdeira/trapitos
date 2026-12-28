import { Group } from 'three'
import type { Edge } from '../city/city'
import { turn } from '../core/spread'
import type { Frame, Vec2 } from '../core/types'
import { clamp } from '../hud/dom'
import { roomHud } from '../hud/room'
import type { Marker } from '../hud/types'
import { createPlayer } from '../people/player'
import { damp } from '../people/solid'
import type { Player } from '../people/types'
import type { World } from '../play/world'
import { type Persona, START, unpackLook } from '../persona'
import { connectRoom, type Looks, type Position } from './socket'

const MOVE_MS = 50
const FOLLOW_SPEED = 7.5
const SHOW_PIN_AT = 12
const GUEST_TEXTURE_SIZE = 256
type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }

const readLook = (look: string): Persona => unpackLook(Uint8Array.from(atob(look.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))) ?? START

export function createRoom(world: World, edge: Edge, ui: HTMLElement, invite: string | null, project: Project) {
  const { city, rig, input, player, sound } = world
  const page = window.frameElement ? parent : window
  const root = new Group()
  player.root.visible = false
  const guests = new Map<number, { actor: Player; pinUntil: number }>()
  const looks = new Map<number, string>()
  const worn = new Map<number, string>()
  let present: Position[] = []
  let dressing = Promise.resolve()
  const yaw = Math.atan2(edge.dx, edge.dz)
  const center = edge.length / 2
  const point = (p: Position) => city.pointOn(edge, center + p.x, p.z)
  let seat = 0
  let link = ''
  let halfLength = 0, halfWidth = 0
  let target: Vec2 | null = null
  let moving = false, lastSent = 0
  let capacity = 0
  let occupancy = ''

  const leave = () => {
    connection.leave()
    page.location.replace('/online')
  }
  const whistle = () => { if (target) connection.send({ type: 'whistle' }) }
  const hud = roomHud(ui, leave, whistle)

  async function dress(id: number, look: string) {
    await turn()
    if (looks.get(id) !== look) return
    let actor = id === seat ? player : guests.get(id)?.actor
    if (!actor) {
      actor = createPlayer(city, input, () => 0, GUEST_TEXTURE_SIZE)
      actor.root.visible = false
      root.add(actor.root)
      guests.set(id, { actor, pinUntil: 0 })
      await turn()
    }
    try { await actor.wear(readLook(look)) } catch (e) { console.error('A trapito has no look', e) }
    worn.set(id, look)
    if (id === seat) player.root.visible = true
    else positionGuest(id)
  }

  /** One trapito after the other, so that the game does not stop. */
  function dressAll(list: Looks) {
    for (const [id, look] of [...list].sort(([a], [b]) => Number(b === seat) - Number(a === seat))) {
      if (looks.get(id) === look) continue
      looks.set(id, look)
      const old = guests.get(id)
      if (old) old.actor.root.visible = false
      dressing = dressing.then(() => dress(id, look))
    }
  }

  function positionGuest(id: number) {
    const guest = guests.get(id), p = present.find(p => p.seat === id)
    if (!guest || !p?.connected || worn.get(id) !== looks.get(id)) return
    const { actor } = guest
    const at = point(p)
    const heading = yaw - p.heading
    if (!actor.root.visible) {
      actor.teleport(at.x, at.z, heading)
      actor.root.visible = true
      guest.pinUntil = 0
    }
    actor.stand(at, { x: at.x + Math.sin(heading), z: at.z + Math.cos(heading) }, FOLLOW_SPEED)
  }

  function state(players: Position[]) {
    present = players
    dressAll(players.filter(p => !looks.has(p.seat)).map(p => [p.seat, '']))
    const me = players.find(p => p.seat === seat)!
    const first = !target
    target = point(me)
    if (first) {
      player.teleport(target.x, target.z, yaw - me.heading)
      rig.follow(player)
    }
    const online = players.filter(p => p.connected)
    const offline = players.length - online.length
    const label = offline ? `${online.length}/${capacity} · ${offline} sin conexión` : `${online.length}/${capacity} en la sala`
    if (first || label !== occupancy) {
      occupancy = label
      hud.status(label, players.length < capacity ? link : '', true)
    }
    for (const [id, { actor }] of guests) {
      if (!online.some(p => p.seat === id)) actor.root.visible = false
    }
    for (const p of online) if (p.seat !== seat) positionGuest(p.seat)
  }

  const connection = connectRoom(invite, message => {
    switch (message.type) {
      case 'joined':
        seat = message.seat
        capacity = message.capacity
        halfLength = message.half_length
        halfWidth = message.half_width
        link = new URL('/play/#sala=' + message.room_id, location.origin).href
        page.history.replaceState(null, '', link)
        break
      case 'looks': dressAll(message.looks); break
      case 'state': state(message.players); break
      case 'whistle': {
        const guest = guests.get(message.seat)
        const who = message.seat === seat ? player : guest?.actor
        if (!who?.root.visible) break
        who.gesture('silbar')
        sound.play('silbido', who.pos)
        if (guest) guest.pinUntil = performance.now() + 1500
      }
    }
  }, label => {
    target = null
    present = []
    for (const { actor } of guests.values()) actor.root.visible = false
    hud.status(label)
  }, () => page.location.replace('/online?sala=' + encodeURIComponent(invite ?? '')))

  function move(f: Frame, at: Vec2, now: number) {
    const pos = player.pos
    if (player.speed < 0.1 || Math.hypot(pos.x - at.x, pos.z - at.z) > 1) {
      pos.x = damp(pos.x, at.x, 12, f.dt)
      pos.z = damp(pos.z, at.z, 12, f.dt)
    }
    const { x, z } = pos
    player.update(f)
    const on = city.onEdge(edge, pos.x, pos.z)
    if (Math.abs(on.t - center) > halfLength || Math.abs(on.side) > halfWidth) {
      const bounded = city.pointOn(edge, clamp(on.t, center - halfLength, center + halfLength), clamp(on.side, -halfWidth, halfWidth))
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
    const along = vx * edge.dx + vz * edge.dz
    const across = vz * edge.dx - vx * edge.dz
    connection.send({ type: 'move', x: active ? Math.round(along * 100) / 100 : 0, z: active ? Math.round(across * 100) / 100 : 0 })
  }

  return {
    root,
    get ready() { return !!target },
    update(f: Frame) {
      const now = performance.now()
      if (target) move(f, target, now)
      if (input.pressed('silbar')) whistle()
      const pins: Marker[] = []
      for (const [id, { actor, pinUntil }] of guests) {
        if (!actor.root.visible) continue
        actor.update(f)
        if (!rig.still) continue
        const pos = actor.pos
        const screen = project(pos.x, pos.y + 2.2, pos.z)
        const dist = pos.distanceTo(player.pos)
        if (dist > SHOW_PIN_AT || !screen.visible || now < pinUntil) pins.push({ ...screen, id: String(id), kind: 'cliente', dist })
      }
      hud.markers.set(pins)
    },
  }
}
