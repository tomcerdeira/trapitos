import * as THREE from 'three'
import type { Edge } from '../city/city'
import type { Frame, Vec2 } from '../core/types'
import type { Npc } from '../people/types'
import type { World } from '../play/world'
import { SMOKE, type Dust } from './dust'
import type { VisitorKind } from './socket'

/** The same numbers as VISITOR_START and VISITORS in the room server. */
const START = 30
const SPEED: Record<VisitorKind, number> = { paseador: 5, marcha: 4 }

/** Meters ahead of the middle of the group, and to its side. */
type Spot = readonly [ahead: number, side: number]
const WALKER: Spot = [-1.7, 0]
const DOGS: readonly Spot[] = [[2.3, 0.1], [1.9, -0.65], [1.8, 0.75], [1.3, -0.2], [1.1, 0.4], [0.8, -0.85], [0.6, 0.95], [0.3, 0.05], [0, -0.55], [-0.2, 0.6]]
const STRIDE = 0.62
const MARCH: readonly Spot[] = [[3.4, -2.1], [3.4, 2.1], [2.2, -0.9], [2, 1], [0.8, -2.2], [0.7, 0], [0.8, 2.1], [-0.8, -1.1], [-0.9, 1.2], [-2.2, -2], [-2.4, 0.1], [-2.2, 2], [-3.6, -0.9], [-3.7, 1.1]]
/** The people of MARCH who have a drum. */
const DRUMMERS = [2, 3] as const
const LOOKS = (['m08', 'f12', 'm01', 'm16', 'f01', 'm14'] as const).map((model, i) => ({ model, shirt: ['#2f6db3', '#d8d2c4', '#b3121d', '#3b7d4f', '#e0a52c', '#49454f'][i], pants: '#1c2433' }))
const BANNER = { width: 4.2, height: 0.95, ahead: 3.8, y: 1.05 }
const BEAT_SECONDS = 0.42
const BARK_SECONDS = 0.7

function makeBanner() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 232
  const g = canvas.getContext('2d')!
  g.fillStyle = '#f4efe2'
  g.fillRect(0, 0, 1024, 232)
  g.font = '900 104px Archivo, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#b3121d'
  g.fillText('¡QUEREMOS SEMÁFORO!', 512, 122, 960)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(BANNER.width, BANNER.height), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }))
  const back = new THREE.Mesh(cloth.geometry.clone().rotateY(Math.PI), cloth.material)
  cloth.castShadow = true
  return new THREE.Group().add(cloth, back)
}

function makeDrum() {
  const skin = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.7 }), side = new THREE.MeshStandardMaterial({ color: '#74acdf', roughness: 0.5 })
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.34, 28).rotateZ(Math.PI / 2), [side, skin, skin])
  drum.castShadow = true
  return drum
}

/** The dogs and the protest. They only walk along the street: the server decides who they push. */
export function createVisitors({ city, crowd, sound }: World, dust: Dust) {
  const root = new THREE.Group(), banner = makeBanner(), drums = DRUMMERS.map(makeDrum)
  root.add(banner, ...drums)
  root.visible = false
  let edge: Edge
  let people: Npc[] = []
  let now: { kind: VisitorKind; side: number; direction: 1 | -1; startsAt: number } | null = null
  let middle: Vec2 | null = null
  let sinceSound = 0

  function clear() {
    for (const one of people) crowd.remove(one)
    people = []
    root.visible = false
    now = middle = null
  }

  return {
    root,
    clear,
    move(to: Edge) { clear(); edge = to },
    get kind() { return now?.kind ?? null },
    get at() { return middle },
    start(kind: VisitorKind, side: number, direction: 1 | -1, startsAt: number) {
      clear()
      now = { kind, side, direction, startsAt }
      sinceSound = 0
    },
    update(f: Frame, clock: number) {
      if (!now) return
      const { kind, side, direction, startsAt } = now, speed = SPEED[kind]
      const gone = speed * (clock - startsAt) / 1000 - START
      const heading = Math.atan2(edge.dx * direction, edge.dz * direction)
      const at = ([ahead, across]: Spot) => city.pointOn(edge, edge.length / 2 + direction * (gone + ahead), side + across)
      middle = at([0, 0])
      const spots = kind === 'marcha' ? MARCH : [WALKER]
      if (!people.length) people = spots.map((spot, i) => crowd.spawn('peaton', at(spot).x, at(spot).z, LOOKS[i % LOOKS.length]))
      people.forEach((one, i) => Object.assign(one, at(spots[i]), { heading }))
      const isBeat = (sinceSound += f.dt) > (kind === 'marcha' ? BEAT_SECONDS : BARK_SECONDS)
      if (isBeat) sinceSound = 0
      if (kind === 'paseador') {
        people[0].dogs = DOGS.map(([ahead, across], i) => {
          const sway = 0.22 * Math.sin(f.t * 2.3 + i * 1.7)
          return { ...at([ahead + 0.15 * Math.sin(f.t * 3 + i), across + sway]), heading: heading + 0.25 * Math.cos(f.t * 2.3 + i * 1.7), at: (gone / STRIDE + i * 0.37 + 100) % 1 }
        })
        if (isBeat) sound.play('ladrido', middle)
        return
      }
      root.visible = true
      const front = at([BANNER.ahead, 0]), hop = 0.03 * Math.sin(f.t * 9)
      banner.position.set(front.x, city.groundAt(front.x, front.z) + BANNER.y + hop, front.z)
      banner.rotation.y = heading
      drums.forEach((drum, i) => {
        const [ahead, across] = MARCH[DRUMMERS[i]], p = at([ahead + 0.42, across])
        drum.position.set(p.x, city.groundAt(p.x, p.z) + 1.02 + hop, p.z)
        drum.rotation.y = heading
      })
      if (!isBeat) return
      sound.play('bombo', middle)
      const { x, z } = at(MARCH[Math.floor(Math.random() * MARCH.length)])
      dust.puff({ x, y: city.groundAt(x, z) + 0.1, z, vy: 0.4, size: [0.2, 0.9], color: SMOKE, alpha: 0.25, seconds: 0.7 })
    },
  }
}
