import * as THREE from 'three'
import type { VehicleKey } from '../cars/vehicles'
import { caballo } from '../city/hitos/animales'
import { pintura } from '../city/hitos/kit'
import type { Edge } from '../city/city'
import type { Frame, Vec2 } from '../core/types'
import { makeBotin } from '../people/botin'
import type { Npc } from '../people/types'
import type { World } from '../play/world'
import type { Emitter, SfxName } from '../sound/sound'
import type { Pass, PassKind } from './socket'

/** The same numbers as PASS_START, PASS_LENGTH_BOUND and PASS_SWAY_LENGTH in the room server. */
const START = 62
const DANGER = 36
const SWAY_LENGTH = 6
const SEEN_BEFORE_MS = 700
const PATH_STEP = 2
const LIFT = 0.04
const GALLOP = 2.4

/** Meters ahead of the middle of the group, and to its side. */
type Spot = readonly [ahead: number, side: number]
interface Pose extends Vec2 { heading: number; speed: number }

const VEHICLES: Partial<Record<PassKind, { key: VehicleKey; spots: readonly Spot[] }>> = {
  colectivo: { key: 'colectivo', spots: [[0, 0]] },
  taxi: { key: 'taxi', spots: [[0, 0]] },
  limusina: { key: 'limo', spots: [[0, 0]] },
  deportivo: { key: 'sport', spots: [[0, 0]] },
  bicis: { key: 'bici', spots: [[4, 0.4], [2.3, -0.6], [0.2, 0.6], [-1.9, -0.4], [-4, 0.5]] },
}
const HORSES: readonly Spot[] = [[1.9, 0.7], [0.4, -0.75], [-1.9, 0.6]]
const FANS: readonly Spot[] = [[3.7, 0], [2.9, 1.3], [2.6, -1.2], [1.4, 0.4], [0.7, -1.4], [0.2, 1.5], [-0.8, -0.3], [-1.6, 1.1], [-2, -1.3], [-3.1, 0.3], [-3.7, -0.9]]
const FAN_LOOKS = (['m01', 'f01', 'm08', 'm14', 'f12', 'm16'] as const).flatMap(model => [{ model, shirt: '#e9e6de', pants: '#17181b' }, { model, shirt: '#b3121d', pants: '#1c2433' }])
const COATS = [['#2a2320', '#120f0e'], ['#8a5a3a', '#20140d'], ['#cfc6b8', '#8d857a']] as const
const HORNS: Record<PassKind, SfxName> = {
  colectivo: 'bocinaBondi', limusina: 'bocinaLimo', taxi: 'bocina', deportivo: 'bocina', bicis: 'silba', hinchada: 'corneta', caballos: 'silba', pelota: 'silba',
}

/** What crosses the street during a match. The server decides when, and who it pushes. */
export function createPassers({ city, crowd, traffic, puesto, sound }: World) {
  const root = new THREE.Group()
  const paint = new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })
  const path = new THREE.Mesh(new THREE.BufferGeometry(), paint)
  path.frustumCulled = false
  path.visible = false
  root.add(path)
  const ball = makeBotin('pelota')
  ball.scale.setScalar(1.2 / new THREE.Box3().setFromObject(ball).getBoundingSphere(new THREE.Sphere()).radius)
  ball.visible = false
  root.add(ball)
  let horses: THREE.Group[] = []
  let fans: Npc[] = []
  let edge: Edge
  let now: { pass: Pass; startsAt: number } | null = null
  let middle: Pose | null = null
  crowd.setDensity(0)
  crowd.root.visible = traffic.root.visible = true

  /** The limousine arrives after the other models. */
  const keyOf = (key: VehicleKey) => key === 'limo' && !traffic.has('limo') ? 'taxi' : key

  const across = ({ z, sway }: Pass, x: number) => z + sway * Math.sin(x / SWAY_LENGTH)
  const world = (x: number, z: number) => city.pointOn(edge, edge.length / 2 + x, z)

  function poseOf(pass: Pass, seconds: number, [ahead, side]: Spot): Pose {
    const { direction, speed } = pass
    const x = direction * (speed * seconds - START + ahead)
    const at = world(x, across(pass, x) + side), next = world(x + direction, across(pass, x + direction) + side)
    return { ...at, heading: Math.atan2(next.x - at.x, next.z - at.z), speed }
  }

  /** The red band on the road shows where not to stand. */
  function drawPath(pass: Pass) {
    const points: number[] = [], faces: number[] = []
    for (let x = -DANGER; x <= DANGER; x += PATH_STEP) {
      const i = points.length / 3
      for (const side of [-1, 1]) {
        const at = world(x, across(pass, x) + side * pass.half_width)
        points.push(at.x, city.groundAt(at.x, at.z) + LIFT, at.z)
      }
      if (x < DANGER) faces.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
    path.geometry.dispose()
    path.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setIndex(faces)
  }

  /** The band goes away behind the thing. */
  function erasePath({ direction, speed, half_length }: Pass, seconds: number) {
    const all = path.geometry.index!.count
    const gone = THREE.MathUtils.clamp(Math.floor((speed * seconds - START - half_length + DANGER) / PATH_STEP) * 6, 0, all)
    path.geometry.setDrawRange(direction > 0 ? gone : 0, all - gone)
  }

  function makeHorses() {
    return COATS.map(([coat, mane], i) => {
      const steps = [0.9, -0.9].map(step => puesto.make(`caballo ${i} ${step}`, o => caballo(o.solido, pintura(coat, 0.95), pintura(mane, 0.95), false, step)))
      const horse = new THREE.Group().add(...steps)
      root.add(horse)
      return horse
    })
  }

  function clear() {
    for (const fan of fans) crowd.remove(fan)
    fans = []
    for (const horse of horses) horse.visible = false
    ball.visible = path.visible = false
    now = middle = null
  }

  function drawHorses(poses: readonly Pose[], t: number) {
    horses.forEach((horse, i) => {
      const { x, z, heading } = poses[i]
      const beat = t * GALLOP + i * 0.37
      horse.visible = true
      horse.position.set(x, city.groundAt(x, z) + 0.16 * Math.abs(Math.sin(beat * Math.PI)), z)
      horse.rotation.set(0.07 * Math.sin(beat * Math.PI * 2), heading, 0, 'YXZ')
      horse.children.forEach((step, k) => { step.visible = Math.floor(beat) % 2 === k })
    })
  }

  function drawFans(poses: readonly Pose[]) {
    if (!fans.length) fans = poses.map(({ x, z }, i) => crowd.spawn('peaton', x, z, FAN_LOOKS[i % FAN_LOOKS.length]))
    fans.forEach((fan, i) => { Object.assign(fan, { x: poses[i].x, z: poses[i].z, heading: poses[i].heading }) })
  }

  function drawBall({ x, z, heading, speed }: Pose, seconds: number) {
    const hop = Math.abs(Math.sin(seconds * 3.4))
    ball.visible = true
    ball.position.set(x, city.groundAt(x, z) + 1.2 + hop * 0.5, z)
    ball.rotation.set(seconds * speed / 1.2, heading, 0, 'YXZ')
  }

  return {
    root,
    clear,
    move(to: Edge) { clear(); edge = to },
    get at() { return middle },
    /** For the noise of the engine. */
    get engines(): Emitter[] {
      const key = now && VEHICLES[now.pass.kind]?.key
      return middle && key && key !== 'bici' ? [{ id: 1, x: middle.x, z: middle.z, speed: middle.speed, kind: key === 'colectivo' ? 'bondi' : 'auto' }] : []
    },
    start(pass: Pass) {
      clear()
      now = { pass, startsAt: performance.now() + pass.starts_in_ms }
      drawPath(pass)
      if (pass.kind === 'caballos' && !horses.length) horses = makeHorses()
      if (pass.starts_in_ms > 0) sound.play(HORNS[pass.kind], poseOf(pass, START / pass.speed, [0, 0]))
    },
    update(f: Frame) {
      const vehicle = now && VEHICLES[now.pass.kind]
      const left = now ? now.startsAt - performance.now() : 0
      const seconds = -left / 1000
      if (now && seconds * now.pass.speed > START * 2) clear()
      if (now) {
        path.visible = true
        erasePath(now.pass, seconds)
        paint.opacity = left > 0 ? 0.24 + 0.12 * Math.sin(f.t * 9) : 0.16
      }
      const poses = (spots: readonly Spot[]) => spots.map(spot => poseOf(now!.pass, seconds, spot))
      const seen = now && left < SEEN_BEFORE_MS
      if (seen) {
        middle = poseOf(now!.pass, seconds, [0, 0])
        if (now!.pass.kind === 'pelota') drawBall(middle, seconds)
        if (now!.pass.kind === 'caballos') drawHorses(poses(HORSES), f.t)
        if (now!.pass.kind === 'hinchada') drawFans(poses(FANS))
      }
      traffic.parade(vehicle ? keyOf(vehicle.key) : null, seen && vehicle ? poses(vehicle.spots) : [], f)
      crowd.update(f)
    },
  }
}
