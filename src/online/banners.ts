import * as THREE from 'three'
import type { Vec2 } from '../core/types'
import { TEAM_COLORS } from '../hud/match'
import type { Marker } from '../hud/types'
import { temporary } from '../people/solid'
import type { World } from '../play/world'
import { pointIn } from './arenas'
import { type Dust, throwPapers } from './dust'
import { drawThing } from './face'
import type { Goals, Room } from './match'
import { LIFT, roadPaint } from './paint'
import type { Field } from './places'
import type { Banner, ParkedCar, Team } from './socket'

/** The same numbers as TRAPO_SPEED, TRAPO_HOME_REACH, TRAPO_AIR_MS and PARKED in the room server. */
const CARRIER_SPEED = 0.88
const HOME_REACH = 2.6
const AIR_SECONDS = 0.7
const PARKED = { car: { halfLen: 2.2, halfWidth: 0.95 }, colectivo: { halfLen: 5.2, halfWidth: 1.35 } }

const POLE = 4.4
const CLOTH = { width: 2.4, height: 1.5, columns: 14, rows: 6 }
const CARRIED = 0.62
const THROW_HEIGHT = 5
const RAY_HEIGHT = 16
const PAPERS = 26

/** A kitchen rag in the color of the team, with the grid of the weave. */
function weave(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 240
  const g = canvas.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, 384, 240)
  g.fillStyle = 'rgba(255, 255, 255, 0.92)'
  for (const y of [26, 196]) g.fillRect(0, y, 384, 18)
  for (const x of [26, 340]) g.fillRect(x, 0, 18, 240)
  g.fillStyle = 'rgba(20, 24, 40, 0.16)'
  for (let x = 0; x < 384; x += 16) g.fillRect(x, 0, 5, 240)
  for (let y = 0; y < 240; y += 16) g.fillRect(0, y, 384, 5)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function makeFlag(color: string) {
  const map = weave(color)
  const shape = new THREE.PlaneGeometry(CLOTH.width, CLOTH.height, CLOTH.columns, CLOTH.rows).translate(CLOTH.width / 2, 0, 0)
  const cloth = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 }))
  cloth.position.y = POLE - CLOTH.height / 2 - 0.1
  cloth.castShadow = true
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, POLE, 8).translate(0, POLE / 2, 0), new THREE.MeshStandardMaterial({ color: '#b98a55', roughness: 0.8 }))
  pole.castShadow = true
  const at = shape.getAttribute('position')
  return {
    root: new THREE.Group().add(pole, cloth),
    wave(t: number, wind: number) {
      for (let i = 0; i < at.count; i++) {
        const far = at.getX(i) / CLOTH.width
        at.setZ(i, far * wind * (0.24 * Math.sin(far * 7 - t * 6) + 0.08 * Math.sin(far * 13 - t * 9 + at.getY(i) * 2)))
      }
      at.needsUpdate = true
      shape.computeVertexNormals()
    },
  }
}

function makeRay(color: string) {
  const shape = new THREE.CylinderGeometry(0.9, 0.9, RAY_HEIGHT, 20, 1, true).translate(0, RAY_HEIGHT / 2, 0)
  const at = shape.getAttribute('position')
  const fade = Float32Array.from({ length: at.count * 4 }, (_, i) => i % 4 < 3 ? 1 : 1 - at.getY((i - 3) / 4) / RAY_HEIGHT)
  shape.setAttribute('color', new THREE.BufferAttribute(fade, 4))
  const ray = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }))
  ray.visible = false
  return ray
}

function makeBase(color: string) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(HOME_REACH - 0.18, HOME_REACH, 48).rotateX(-Math.PI / 2), roadPaint(0.95))
  const floor = new THREE.Mesh(new THREE.CircleGeometry(HOME_REACH - 0.18, 48).rotateX(-Math.PI / 2), roadPaint(0.3))
  for (const { material } of [ring, floor]) material.color.set(color)
  ring.position.y = floor.position.y = LIFT
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.42, 16).translate(0, 0.21, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }))
  bucket.castShadow = true
  return new THREE.Group().add(ring, floor, bucket)
}

const boxOf = (place: Field, { x, z, heading, key }: ParkedCar) =>
  ({ ...pointIn(place.frame, x, z), heading: Math.PI / 2 + place.frame.turn - heading, ...(key === 'colectivo' ? PARKED.colectivo : PARKED.car) })

/** The two big rags of Captura el trapo. Each one belongs to the team with its number. */
export function createBanners({ city, player, sound, look }: World, room: Room, dust: Dust): Goals {
  const root = new THREE.Group()
  const sides = TEAM_COLORS.map(color => {
    const side = { flag: makeFlag(color), base: makeBase(color), ray: makeRay(color), goal: makeRay(color), from: new THREE.Vector3(), since: 0 }
    root.add(side.flag.root, side.base, side.ray, side.goal)
    return side
  })
  root.visible = false
  let place: Field | null = null
  let trapos: readonly Banner[] = []
  let boxes: ReturnType<typeof boxOf>[] = []
  const pictures: string[] = []
  let isDrawing = false

  const ground = ({ x, z }: Vec2, up = 0) => new THREE.Vector3(x, city.groundAt(x, z) + up, z)
  const inPlace = ({ x, z }: Vec2) => ground(pointIn(place!.frame, x, z))
  const holds = (seat: number) => trapos.findIndex(({ seat: holder, state }) => state === 'held' && holder === seat)

  async function drawPictures() {
    if (isDrawing) return
    isDrawing = true
    try { for (const [team, color] of TEAM_COLORS.entries()) pictures[team] ??= (await drawThing(look.renderer, new THREE.Group().add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), new THREE.MeshStandardMaterial({ map: weave(color) }))))) } catch (e) { console.error('A rag has no picture', e) }
    isDrawing = false
  }

  function carry(seat: number, flag: THREE.Group) {
    const actor = room.actor(seat)
    flag.visible = !!actor?.root.visible
    if (!actor) return
    const { x, y, z } = actor.pos, back = { x: Math.sin(actor.heading), z: Math.cos(actor.heading) }
    flag.position.set(x - back.x * 0.22, y + 0.55, z - back.z * 0.22)
    flag.rotation.set(0, 0, 0)
    flag.rotateY(actor.heading + Math.PI / 2)
    flag.rotateZ(0.3 + Math.min(actor.speed, 6) * 0.03)
    flag.scale.setScalar(CARRIED)
  }

  function draw(team: number, t: number) {
    const { flag, ray, from, since } = sides[team], { state, seat, x, z } = trapos[team]
    const seconds = (performance.now() - since) / 1000
    ray.visible = state === 'ground'
    flag.wave(t + team, state === 'home' ? 1 : 1.5)
    if (state === 'held') return carry(seat!, flag.root)
    const to = inPlace({ x, z })
    flag.root.visible = true
    flag.root.rotation.set(0, 0, 0)
    if (state === 'air') {
      const k = Math.min(1, seconds / AIR_SECONDS)
      flag.root.position.lerpVectors(from, to, k)
      flag.root.position.y += THROW_HEIGHT * 4 * k * (1 - k) * Math.min(1, from.distanceTo(to) / 14)
      flag.root.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z), 0)
      flag.root.rotateX(k * Math.PI * 2)
      return
    }
    flag.root.position.copy(to)
    if (state === 'ground') {
      flag.root.scale.setScalar(CARRIED)
      flag.root.rotation.z = 0.24 + 0.05 * Math.sin(t * 5)
      ray.position.copy(to)
      return
    }
    flag.root.scale.setScalar(1)
  }

  return {
    root,
    pace: seat => holds(seat) < 0 ? 1 : CARRIER_SPEED,
    holds: seat => holds(seat) >= 0,
    show(next) {
      if (!('trapos' in next) || !place) return
      next.trapos.forEach(({ state }, team) => {
        if (state === trapos[team]?.state) return
        const side = sides[team]
        side.since = performance.now()
        side.from.copy(side.flag.root.position)
        if (state === 'air') sound.play('whoosh', side.from)
      })
      trapos = next.trapos
      root.visible = true
    },
    news({ kind, seat }, team) {
      if (kind !== 'score' || !place) return
      const at = inPlace(place.poles[team])
      for (let i = 0; i < PAPERS; i++) throwPapers(dust, { x: at.x + (Math.random() - 0.5) * 3, y: at.y, z: at.z + (Math.random() - 0.5) * 3 }, TEAM_COLORS[team])
      room.actor(seat)?.gesture('festejo')
    },
    update(t) {
      if (!root.visible) return
      trapos.forEach((_, team) => draw(team, t))
      const mine = holds(room.me())
      sides.forEach(({ goal, base }, team) => {
        goal.visible = mine === 1 - team
        goal.position.copy(base.position)
      })
    },
    pins(project, mine) {
      if (!root.visible || mine === undefined) return []
      const pin = (team: Team, at: THREE.Vector3, label?: string): Marker => {
        const seen = project(at.x, at.y, at.z), image = pictures[team]
        return { ...seen, y: seen.behind ? 0 : seen.y, id: `${label ?? 'trapo'} ${team} ${!!image}`, kind: 'objeto', image, label, dist: Math.hypot(at.x - player.pos.x, at.z - player.pos.z) }
      }
      const rival: Team = mine ? 0 : 1
      const over = (team: Team) => sides[team].flag.root.position.clone().setY(sides[team].flag.root.position.y + (trapos[team].state === 'home' ? POLE : POLE * CARRIED) + 0.2)
      const target = holds(room.me()) < 0 ? pin(rival, over(rival)) : pin(mine, sides[mine].base.position.clone().setY(sides[mine].base.position.y + 3), 'Tu palo')
      return [target, ...(trapos[mine].state === 'home' ? [] : [pin(mine, over(mine), 'Tu trapo')])]
    },
    clear() {
      trapos = []
      for (const { ray, goal } of sides) ray.visible = goal.visible = false
      root.visible = false
    },
    move(to) {
      for (const box of boxes) temporary.delete(box)
      if (to.kind !== 'cancha') return
      void drawPictures()
      place = to
      boxes = to.cars.map(car => boxOf(to, car))
      for (const box of boxes) temporary.add(box)
      sides.forEach(({ base, flag }, team) => {
        base.position.copy(inPlace(to.poles[team]))
        flag.root.position.copy(base.position)
      })
    },
  }
}
