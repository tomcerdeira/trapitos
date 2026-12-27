import type { Edge } from '../city/city'
import type { Frame, Vec2 } from '../core/types'
import { clamp } from '../hud/dom'
import { roomHud } from '../hud/room'
import { createPlayer } from '../people/player'
import { damp } from '../people/solid'
import type { Player } from '../people/types'
import type { World } from '../play/world'
import { connectRoom, type Position } from './socket'

const MOVE_MS = 50
const FOLLOW_SPEED = 7.5
const SHOW_PIN_AT = 12
type Project = (x: number, y: number, z: number) => { x: number; y: number; visible: boolean; behind: boolean }

export function createRoom(world: World, edge: Edge, root: HTMLElement, invite: string | null, project: Project) {
  const { city, rig, input, player, sound } = world
  const page = window.frameElement ? parent : window
  page.document.documentElement.classList.add('no-online')
  const other = createPlayer(city, input, () => 0)
  other.root.visible = false
  const yaw = Math.atan2(edge.dx, edge.dz)
  const center = edge.length / 2
  const point = (p: Position) => city.pointOn(edge, center + p.x, p.z)
  const dress = (p: Player, seat: number) => p.setGear(0, 0, seat ? { torso: 'camiseta', cabeza: 'gorra' } : { torso: 'chaleco' })
  let seat = 0
  let link = ''
  let halfLength = 0, halfWidth = 0
  let target: Vec2 | null = null
  let moving = false, lastSent = 0
  let pinUntil = 0
  let connected: boolean | undefined

  const leave = () => {
    connection.leave()
    page.history.replaceState(null, '', '/play/')
    page.location.reload()
  }
  const whistle = () => { if (target) connection.send({ type: 'whistle' }) }
  const hud = roomHud(root, leave, whistle)

  function state(players: Position[]) {
    const me = players.find(p => p.seat === seat)!
    const guest = players.find(p => p.seat !== seat)
    const first = !target
    target = point(me)
    if (first) {
      player.teleport(target.x, target.z, yaw - me.heading)
      rig.follow(player)
    }
    if (first || guest?.connected !== connected) {
      connected = guest?.connected
      const status = guest?.connected ? 'Están los dos' : guest ? 'Tu amigo perdió la conexión' : first ? 'Esperando a tu amigo' : 'Tu amigo se fue'
      hud.status(status, guest ? '' : link, true)
    }
    if (!guest?.connected) { other.root.visible = false; return }
    const at = point(guest)
    const heading = yaw - guest.heading
    if (!other.root.visible) other.teleport(at.x, at.z, heading)
    other.root.visible = true
    other.stand(at, { x: at.x + Math.sin(heading), z: at.z + Math.cos(heading) }, FOLLOW_SPEED)
  }

  const connection = connectRoom(invite, message => {
    switch (message.type) {
      case 'joined':
        seat = message.seat
        halfLength = message.half_length
        halfWidth = message.half_width
        link = new URL('/play/#sala=' + message.room_id, location.origin).href
        page.history.replaceState(null, '', link)
        void dress(player, seat)
        void dress(other, 1 - seat)
        break
      case 'state': state(message.players); break
      case 'whistle': {
        const who = message.seat === seat ? player : other
        who.gesture('silbar')
        sound.play('silbido', who.pos)
        if (who === other) pinUntil = performance.now() + 1500
      }
    }
  }, label => {
    target = null
    other.root.visible = false
    hud.status(label)
  })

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
    root: other.root,
    get ready() { return !!target },
    update(f: Frame) {
      const now = performance.now()
      if (target) move(f, target, now)
      if (input.pressed('silbar')) whistle()
      if (!other.root.visible || !rig.still) return hud.markers.set([])
      other.update(f)
      const pos = other.pos
      const screen = project(pos.x, pos.y + 2.2, pos.z)
      const dist = pos.distanceTo(player.pos)
      hud.markers.set(dist > SHOW_PIN_AT || !screen.visible || now < pinUntil ? [{ ...screen, id: 'amigo', kind: 'cliente', dist }] : [])
    },
  }
}
