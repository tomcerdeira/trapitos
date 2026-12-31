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
import { DUST, type Dust, SMOKE } from './dust'
import { makeHorse } from './horse'
import type { Pass, PassKind } from './socket'

/** The same numbers as PASS_START, PASS_LENGTH_BOUND and PASS_SWAY_LENGTH in the room server. */
const START = 62
const DANGER = 36
const SWAY_LENGTH = 6
const SEEN_BEFORE_MS = 700
const PATH_STEP = 2
const LIFT = 0.04
const BALL_RADIUS = 1.2
const BOUNCE = 0.85
const BOUNCE_SECONDS = 0.72
const PUFF_SECONDS = 0.035
/** How much the ground shakes near them. */
const HEAVY: Partial<Record<PassKind, number>> = { caballos: 2.6, colectivo: 2.4, pelota: 2, hinchada: 2 }
const SHAKES_WITHIN = 14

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
export function createPassers({ city, crowd, traffic, puesto, sound, rig, player }: World, dust: Dust) {
  const root = new THREE.Group()
  const paint = new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })
  const path = new THREE.Mesh(new THREE.BufferGeometry(), paint)
  path.frustumCulled = false
  path.visible = false
  root.add(path)
  const leather = makeBotin('pelota'), ball = new THREE.Group().add(leather)
  leather.scale.setScalar(BALL_RADIUS / new THREE.Box3().setFromObject(leather).getBoundingSphere(new THREE.Sphere()).radius)
  ball.visible = false
  root.add(ball)
  let horses: ReturnType<typeof makeHorse>[] = []
  let fans: Npc[] = []
  let edge: Edge
  let now: { pass: Pass; startsAt: number } | null = null
  let middle: Pose | null = null
  let bounces = 0, sincePuff = 0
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
      const horse = makeHorse(puesto.make(`caballo ${i}`, o => caballo(o.solido, pintura(coat, 0.95), pintura(mane, 0.95), false, 0)))
      root.add(horse.root)
      return horse
    })
  }

  function clear() {
    for (const fan of fans) crowd.remove(fan)
    fans = []
    for (const horse of horses) horse.root.visible = false
    ball.visible = path.visible = false
    now = middle = null
  }

  function drawHorses(poses: readonly Pose[], t: number) {
    horses.forEach((horse, i) => {
      const { x, z, heading } = poses[i], y = city.groundAt(x, z)
      for (const foot of horse.gallop({ x, y, z, heading }, t + i * 0.17)) for (let k = 0; k < 3; k++) {
        dust.puff({ ...foot, y: y + 0.06, vx: (Math.random() - 0.5) * 1.6, vy: 0.4 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 1.6, size: [0.2, 1], color: DUST, alpha: 0.62, seconds: 0.7 })
      }
    })
  }

  function drawFans(poses: readonly Pose[]) {
    if (!fans.length) fans = poses.map(({ x, z }, i) => crowd.spawn('peaton', x, z, FAN_LOOKS[i % FAN_LOOKS.length]))
    fans.forEach((fan, i) => { Object.assign(fan, { x: poses[i].x, z: poses[i].z, heading: poses[i].heading }) })
  }

  /** It bounces like a real ball: fast near the road, slow at the top, and flat for a moment when it lands. */
  function drawBall({ x, z, heading, speed }: Pose, seconds: number) {
    const beat = seconds / BOUNCE_SECONDS, k = beat - Math.floor(beat), high = 4 * BOUNCE * k * (1 - k)
    const flat = 0.2 * Math.max(0, 1 - high / 0.22), y = city.groundAt(x, z)
    ball.visible = true
    ball.position.set(x, y + high + BALL_RADIUS * (1 - flat), z)
    ball.scale.set(1 + flat * 0.45, 1 - flat, 1 + flat * 0.45)
    ball.rotation.y = heading
    ball.children[0].rotation.x = seconds * speed / BALL_RADIUS
    if (Math.floor(beat) === bounces) return
    bounces = Math.floor(beat)
    dust.ring({ x, y, z }, 16, 3.4)
    sound.play('golpe', { x, z }, 0.7)
  }

  /** Little white papers, as in the stadium. */
  function throwPapers(poses: readonly Pose[]) {
    const { x, z, speed, heading } = poses[Math.floor(Math.random() * poses.length)]
    dust.puff({ x, y: city.groundAt(x, z) + 2, z, vx: Math.sin(heading) * speed * 0.8 + (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 2, vz: Math.cos(heading) * speed * 0.8 + (Math.random() - 0.5) * 3, size: [0.13, 0.1], color: Math.random() < 0.7 ? [1, 1, 1] : [0.85, 0.12, 0.14], seconds: 1.8, falls: 4.5 })
  }

  function smoke({ x, z, heading, speed }: Pose, { half_length, half_width }: Pass) {
    const [s, c] = [Math.sin(heading), Math.cos(heading)], side = (Math.random() < 0.5 ? -1 : 1) * half_width * 0.7
    const at = { x: x - s * half_length * 0.8 + c * side, z: z - c * half_length * 0.8 - s * side }
    dust.puff({ ...at, y: city.groundAt(at.x, at.z) + 0.12, vx: s * speed * 0.15, vy: 0.5, vz: c * speed * 0.15, size: [0.2, 1.1], color: SMOKE, alpha: 0.03 * speed - 0.13, seconds: 0.8 })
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
        const far = Math.hypot(middle.x - player.pos.x, middle.z - player.pos.z)
        if (far < SHAKES_WITHIN) rig.shake((HEAVY[now!.pass.kind] ?? 0) * (1 - far / SHAKES_WITHIN) * f.dt)
        for (sincePuff += Math.min(f.dt, 0.1); sincePuff > PUFF_SECONDS; sincePuff -= PUFF_SECONDS) {
          if (now!.pass.kind === 'hinchada') for (let i = 0; i < 3; i++) throwPapers(poses(FANS))
          else if (vehicle && vehicle.key !== 'bici') smoke(middle, now!.pass)
        }
      }
      traffic.parade(seen && vehicle ? poses(vehicle.spots).map((pose, i) => ({ ...pose, id: `${vehicle.key} ${i}`, key: keyOf(vehicle.key) })) : [], f)
      crowd.update(f)
    },
  }
}
