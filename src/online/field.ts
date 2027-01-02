import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec2 } from '../core/types'
import { TEAM_COLORS } from '../hud/teams'
import type { Npc } from '../people/types'
import { temporary } from '../people/solid'
import type { World } from '../play/world'
import { cajon, cubierta } from '../puesto/muebles'
import { seeded } from '../rules'
import { pointIn } from './arenas'
import { pop } from './drops'
import type { Dust } from './dust'
import { clothOf } from './flag'
import type { Grid } from './grid'
import { chevron, LIFT, roadPaint } from './paint'
import type { Field } from './places'
import type { Obstacle, Team } from './socket'

/** The same numbers as PARKED in the room server. `top` is for the camera. */
const SIZES = {
  car: { halfLen: 2.2, halfWidth: 0.95 }, colectivo: { halfLen: 5.2, halfWidth: 1.35 },
  cubiertas: { halfLen: 1.5, halfWidth: 0.35, top: 0.9 }, cajones: { halfLen: 0.9, halfWidth: 0.55, top: 1.1 },
}
const sizeOf = (key: Obstacle['key']) => key in SIZES ? SIZES[key as keyof typeof SIZES] : SIZES.car
export const isProp = (key: string): key is 'cubiertas' | 'cajones' => key === 'cubiertas' || key === 'cajones'

const SECTION = 2
const LANE_GAP = 3
const MAST = 3.6
const MAST_EVERY = 5
const PENNANT = 0.5
const LINE = { behind: 3.5, half: 2.9, high: 3.1, rags: 4 }
const FANS = 12
const PARTY_SECONDS = 4.5
const GOLD = '#ffc944'
const PAD = { radius: 0.95, high: 0.3, arrows: 5 }
const BOUNCE_SECONDS = 0.5
const CRATES = [[3, 3], [3, 3], [3, 2], [2, 1]] as const

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const fence = () => mergeGeometries([
  box(SECTION - 0.06, 0.05, 0.05, 0, 1.1, 0), box(SECTION - 0.06, 0.05, 0.05, 0, 0.22, 0),
  ...[-1, 1].flatMap(side => [box(0.05, 1.1, 0.05, side * (SECTION / 2 - 0.05), 0.55, 0), box(0.06, 0.04, 0.6, side * (SECTION / 2 - 0.3), 0.03, 0)]),
])!
const pennant = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.19, 0, 0, 0.19, 0, 0, 0, -0.42, 0], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3))

interface Edge { at: Vec2; heading: number; team: Team }
interface Trampoline { net: THREE.Mesh; from: THREE.Vector3; bouncedAt: number }

/** What Captura el trapo puts in a spot of the city: the fences, the people, the things to hide behind and the trampolines. */
export function createField({ city, crowd, puesto, sound }: World, dust: Dust) {
  const root = new THREE.Group()
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb4ba', roughness: 0.45, metalness: 0.7 })
  const net = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.9 })
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.5 })
  const plain = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide })
  const rags = TEAM_COLORS.map(clothOf)
  const paint = (opacity: number, color: string) => { const one = roadPaint(opacity); one.color.set(color); return one }
  const paints = { middle: paint(0.7, '#ffffff'), land: paint(0.8, GOLD), arrows: Array.from({ length: PAD.arrows }, () => paint(0.3, GOLD)) }
  const shapes = {
    fence: fence(), cloth: box(SECTION - 0.16, 0.72, 0.02, 0, 0.66, 0), mast: new THREE.CylinderGeometry(0.035, 0.045, MAST, 8).translate(0, MAST / 2, 0), pennant: pennant(),
    dash: new THREE.PlaneGeometry(0.16, 1.2).rotateX(-Math.PI / 2), rag: new THREE.PlaneGeometry(1.25, 0.78, 6, 3).translate(0, -0.39, 0),
    rope: new THREE.CylinderGeometry(0.012, 0.012, 1, 5).rotateX(Math.PI / 2), arrow: chevron(0.75),
    frame: new THREE.TorusGeometry(PAD.radius, 0.07, 10, 36).rotateX(Math.PI / 2), net: new THREE.CircleGeometry(PAD.radius, 32).rotateX(-Math.PI / 2), leg: new THREE.CylinderGeometry(0.035, 0.035, PAD.high, 8), land: new THREE.RingGeometry(0.9, 1.08, 40).rotateX(-Math.PI / 2),
  }
  const colors = TEAM_COLORS.map(color => new THREE.Color(color)), white = new THREE.Color('#f6f1e4')
  let place: Field | null = null
  let boxes: Parameters<typeof temporary.add>[0][] = []
  let pads: Trampoline[] = []
  let hung: THREE.Mesh[][] = [[], []]
  const hungAt = new WeakMap<THREE.Mesh, number>()
  let fans: { npc: Npc; team: Team; rests: Npc['mood'] }[] = []
  let partyUntil = [0, 0]
  let rooms: THREE.InstancedMesh[] = []

  const ground = ({ x, z }: Vec2, up = 0) => new THREE.Vector3(x, city.groundAt(x, z) + up, z)
  const world = (x: number, z: number, up = 0) => ground(pointIn(place!.frame, x, z), up)
  /** The heading in the world of a direction in the arena. */
  const headingOf = (local: number) => Math.PI / 2 + place!.frame.turn - local

  function many(shape: THREE.BufferGeometry, material: THREE.Material, list: readonly { at: THREE.Vector3; heading: number; color?: THREE.Color; scale?: number }[]) {
    const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, list.length)), turn = new THREE.Quaternion(), up = THREE.Object3D.DEFAULT_UP
    list.forEach(({ at, heading, color, scale = 1 }, i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(at, turn.setFromAxisAngle(up, heading), new THREE.Vector3(1, 1, scale)))
      if (color) mesh.setColorAt(i, color)
    })
    mesh.count = list.length
    mesh.frustumCulled = false
    mesh.castShadow = material === steel || material === plain
    mesh.receiveShadow = true
    rooms.push(mesh)
    root.add(mesh)
  }

  /** The sides of the arena where a player could walk out. */
  function edgesOf({ halfLength, halfWidth, lanes }: Field, grid: Grid): Edge[][] {
    const isOpen = (x: number, z: number, dx: number, dz: number) => [-0.7, 0, 0.7].every(k => grid.isFree({ x: x + dx * k, z: z + dz * k }))
    const runs: Edge[][] = []
    const walk = (count: number, one: (i: number) => Edge | null) => {
      let run: Edge[] = []
      for (let i = 0; i <= count; i++) {
        const edge = i < count ? one(i) : null
        if (edge) run.push(edge)
        else if (run.length) { runs.push(run); run = [] }
      }
    }
    for (const side of [-1, 1]) {
      walk(halfLength, i => {
        const x = (i + 0.5) * SECTION - halfLength
        return isOpen(x, side * (halfWidth - 0.3), 1, 0) ? { at: { x, z: side * (halfWidth + 0.3) }, heading: 0, team: x < 0 ? 0 : 1 } : null
      })
      walk(halfWidth, i => {
        const z = (i + 0.5) * SECTION - halfWidth
        return isOpen(side * (halfLength - 0.3), z, 0, 1) && lanes.every(lane => Math.abs(lane - z) > LANE_GAP) ? { at: { x: side * (halfLength + 0.3), z }, heading: Math.PI / 2, team: side < 0 ? 0 : 1 } : null
      })
    }
    return runs
  }

  function putFences(to: Field, grid: Grid) {
    const runs = edgesOf(to, grid), all = runs.flat()
    const placed = all.map(({ at, heading, team }) => ({ at: world(at.x, at.z), heading: to.frame.turn + heading, color: colors[team] }))
    many(shapes.fence, steel, placed.map(({ color: _, ...one }) => one))
    many(shapes.cloth, plain, placed)
    const masts: Parameters<typeof many>[2][number][] = [], flags: typeof masts = []
    for (const run of runs) for (let i = 0; i + 1 < run.length; i += MAST_EVERY) {
      const [a, b] = [run[i], run[Math.min(i + MAST_EVERY, run.length - 1)]]
      const from = world(a.at.x, a.at.z, MAST), to = world(b.at.x, b.at.z, MAST)
      masts.push({ at: from.clone().setY(from.y - MAST), heading: 0 })
      if (i + MAST_EVERY >= run.length - 1) masts.push({ at: to.clone().setY(to.y - MAST), heading: 0 })
      const count = Math.round(from.distanceTo(to) / PENNANT)
      for (let k = 0; k < count; k++) {
        const at = from.clone().lerp(to, (k + 0.5) / count)
        at.y -= 0.1 + 0.55 * Math.sin((k + 0.5) / count * Math.PI)
        flags.push({ at, heading: place!.frame.turn + a.heading, color: k % 2 ? white : colors[a.team] })
      }
    }
    many(shapes.mast, steel, masts)
    many(shapes.pennant, plain, flags)
    const dashes: typeof masts = []
    for (let z = 1 - to.halfWidth; z < to.halfWidth; z += 2) if (grid.isFree({ x: 0, z })) dashes.push({ at: world(0, z, LIFT), heading: to.frame.turn })
    many(shapes.dash, paints.middle, dashes)
  }

  const models = {
    cubiertas: () => puesto.make('gomas de la sala', o => { for (let i = 0; i < 5; i++) for (let k = 0; k < (i % 2 ? 4 : 5); k++) cubierta(o, ((i + k) % 2 - 0.5) * 0.05, k * 0.17, (i - 2) * 0.6, i + k) }),
    cajones: () => puesto.make('cajones de la sala', o => {
      const r = seeded(5)
      CRATES.forEach(([long, wide], k) => { for (let i = 0; i < long; i++) for (let j = 0; j < wide; j++) cajon(o, (j - 1) * 0.36, k * 0.26, (i - 1) * 0.57, Math.PI / 2 + (r() - 0.5) * 0.1, r, k > 1 ? (['tomate', 'naranja', 'lechuga'] as const)[(i + j) % 3] : null) })
    }),
  }

  function putThings(to: Field) {
    boxes = to.cars.map(({ x, z, heading, key }) => ({ ...pointIn(to.frame, x, z), heading: headingOf(heading), ...sizeOf(key) }))
    for (const one of boxes) temporary.add(one)
    for (const { x, z, heading, key } of to.cars) {
      if (!isProp(key)) continue
      const model = models[key]()
      model.position.copy(world(x, z))
      model.rotation.y = headingOf(heading)
      root.add(model)
    }
  }

  function putPads(to: Field) {
    pads = to.pads.map(({ x, z, to: land }) => {
      const pad = new THREE.Group(), from = world(x, z), end = world(land.x, land.z), heading = Math.atan2(end.x - from.x, end.z - from.z)
      const frame = new THREE.Mesh(shapes.frame, gold), middle = new THREE.Mesh(shapes.net, net)
      frame.position.y = middle.position.y = PAD.high
      frame.castShadow = true
      const arrow = new THREE.Mesh(shapes.arrow, gold)
      arrow.position.y = 0.02
      arrow.rotation.y = heading
      middle.add(arrow)
      pad.add(frame, middle, ...[0, 1, 2, 3, 4, 5].map(i => {
        const leg = new THREE.Mesh(shapes.leg, steel)
        leg.position.set(Math.cos(i * Math.PI / 3) * PAD.radius, PAD.high / 2, Math.sin(i * Math.PI / 3) * PAD.radius)
        return leg
      }))
      pad.position.copy(from)
      const ring = new THREE.Mesh(shapes.land, paints.land)
      ring.position.copy(end).setY(end.y + LIFT)
      const arrows = paints.arrows.map((material, i) => {
        const one = new THREE.Mesh(shapes.arrow, material)
        one.position.copy(ground(from.clone().lerp(end, (i + 1) / (PAD.arrows + 1)), LIFT))
        one.rotation.y = heading
        return one
      })
      root.add(pad, ring, ...arrows)
      return { net: middle, from, bouncedAt: -Infinity }
    })
  }

  function putLines(to: Field) {
    hung = to.poles.map((pole, team) => {
      const side = team ? 1 : -1, x = side * Math.min(Math.abs(pole.x) + LINE.behind, to.halfLength + 0.3)
      const [a, b] = [-LINE.half, LINE.half].map(z => world(x, pole.z + z))
      for (const at of [a, b]) {
        const mast = new THREE.Mesh(shapes.mast, steel)
        mast.scale.y = LINE.high / MAST
        mast.position.copy(at)
        root.add(mast)
      }
      const from = a.clone().setY(a.y + LINE.high), end = b.clone().setY(b.y + LINE.high)
      const rope = new THREE.Mesh(shapes.rope, steel)
      rope.position.copy(from).lerp(end, 0.5)
      rope.scale.z = from.distanceTo(end)
      rope.lookAt(end)
      root.add(rope)
      return Array.from({ length: LINE.rags }, (_, i) => {
        const rag = new THREE.Mesh(shapes.rag, rags[1 - team])
        rag.position.copy(from).lerp(end, (i + 0.5) / LINE.rags)
        rag.rotation.y = to.frame.turn + Math.PI / 2
        rag.visible = false
        rag.castShadow = true
        root.add(rag)
        return rag
      })
    })
  }

  function putFans(to: Field) {
    fans = to.poles.flatMap((pole, team) => Array.from({ length: FANS }, (_, i) => {
      const side = team ? 1 : -1, back = i % 2
      const at = pointIn(to.frame, side * (to.halfLength + 1.1 + back * 0.9), pole.z + (i - (FANS - 1) / 2) * 0.75)
      const npc = crowd.spawn('peaton', at.x, at.z, i % 3 === 2 ? undefined : { model: (['m01', 'f01', 'm08', 'm14', 'f12', 'm16'] as const)[i % 6], shirt: TEAM_COLORS[team], pants: '#1c2433' })
      const rests: Npc['mood'] = i % 2 ? 'aplaude' : 'quieto'
      if (Math.hypot(npc.x - at.x, npc.z - at.z) > 1) { crowd.remove(npc); return [] }
      npc.heading = headingOf(team ? Math.PI : 0)
      npc.mood = rests
      return [{ npc, team: team as Team, rests }]
    }).flat())
  }

  function clear() {
    for (const one of boxes) temporary.delete(one)
    boxes = []
    for (const { npc } of fans) crowd.remove(npc)
    fans = []
    for (const mesh of rooms) mesh.dispose()
    rooms = []
    pads = []
    root.clear()
    place = null
  }

  return {
    root,
    clear,
    move(to: Field, grid: Grid) {
      clear()
      place = to
      partyUntil = [0, 0]
      putThings(to)
      putFences(to, grid)
      putPads(to)
      putLines(to)
      putFans(to)
    },
    score(points: readonly [number, number]) {
      hung.forEach((line, team) => line.forEach((rag, i) => {
        const isOn = i < points[team]
        if (isOn && !rag.visible) hungAt.set(rag, performance.now())
        rag.visible = isOn
      }))
    },
    party(team: Team, seconds = PARTY_SECONDS) {
      partyUntil[team] = performance.now() + seconds * 1000
      const at = place && world(place.poles[team].x, place.poles[team].z)
      if (at) sound.play('aplauso', at)
    },
    bounce(from: Vec2) {
      const pad = [...pads].sort((a, b) => Math.hypot(a.from.x - from.x, a.from.z - from.z) - Math.hypot(b.from.x - from.x, b.from.z - from.z))[0]
      if (!pad) return
      pad.bouncedAt = performance.now()
      dust.ring(pad.from, 12, 2.6)
    },
    update(t: number) {
      if (!place) return
      const now = performance.now()
      paints.arrows.forEach((one, i) => { one.opacity = 0.15 + 0.6 * Math.max(0, Math.sin(t * 5 - i * 0.9)) })
      for (const { net: middle, bouncedAt } of pads) {
        const k = (now - bouncedAt) / 1000 / BOUNCE_SECONDS
        middle.position.y = PAD.high + (k < 1 ? 0.22 * Math.sin(k * Math.PI * 5) * (1 - k) ** 2 : 0)
      }
      hung.forEach((line, team) => line.forEach((rag, i) => {
        rag.rotation.z = 0.07 * Math.sin(t * 2.2 + i + team)
        rag.scale.y = Math.max(0.01, pop((now - (hungAt.get(rag) ?? 0)) / 1000, 0.5))
      }))
      for (const { npc, team, rests } of fans) npc.mood = now < partyUntil[team] ? 'festeja' : rests
    },
  }
}
