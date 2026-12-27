import * as THREE from 'three'
import { type ModelName, model } from '../assets'
import { cabin, gut, seat, unwheel } from './cabina'
import { type Outline, outlines, skinAt } from './contornos'
import { Atlas } from './atlas'
import type { Livery } from './material'
import type { Dims } from './parking'
import { KIND, type Look, Soup } from './soup'
import { atOnce } from '../core/spread'

export type VehicleKey = ModelName | 'taxi' | 'patrulla' | 'colectivo' | 'moto' | 'bici'
type P3 = [number, number, number]
export interface WheelSpot { x: number; y: number; z: number; r: number; steer: boolean }
/** Everything needed to draw and move a vehicle type. Front toward +z, resting on y = 0. */
export interface VehicleModel {
  key: VehicleKey
  dims: Dims
  height: number
  livery: Livery
  map: THREE.Texture | null
  body: THREE.BufferGeometry
  glass: THREE.BufferGeometry | null
  glassTint: string
  glassAlpha: number
  wheel: THREE.BufferGeometry | null
  wheels: WheelSpot[]
  mid: THREE.BufferGeometry
  far: THREE.BufferGeometry
  heads: P3[]
  tails: P3[]
  plates: P3[]
  seat: P3 | null
}

interface Recipe { file: ModelName; len: number; livery?: Livery; cell?: number; yaw?: number; panes?: RegExp; tint?: string; alpha?: number; extra?: (s: Soup, atlas: Atlas) => void; shell?: (s: Soup) => void }

const LOOKS: [RegExp, Look][] = [
  [/^paint$/, { paint: 1, rough: 0.38, metal: 0.25 }],
  [/light|optics|lights_147/i, { kind: KIND.lamp, rough: 0.12 }],
  [/chrome|_metal|aluminium|mirror|^bord$/i, { rough: 0.2, metal: 0.92 }],
  [/wheelmetal|wheel_truck/i, { rough: 0.36, metal: 0.7 }],
  [/wheel|ruedas|tier|whee/i, { rough: 0.62, metal: 0.12 }],
  [/plastic|black|bottom|details/i, { rough: 0.72 }],
  [/general/i, { rough: 0.3 }],
]
const lookOf = (name: string): Look => LOOKS.find(([re]) => re.test(name))?.[1] ?? { rough: 0.55 }
const TURN = new THREE.Matrix4().makeRotationY(Math.PI / 2)

function skewOf(scene: THREE.Object3D): number {
  const at = (i: number) => scene.getObjectByName(`wheel${i}`)?.position
  const pairs = [[1, 0], [3, 2]].flatMap(([l, r]) => { const [a, b] = [at(l), at(r)]; return a && b ? [Math.atan2(a.x - b.x, a.z - b.z)] : [] })
  return pairs.length ? pairs.reduce((a, b) => a + b, 0) / pairs.length : 0
}

function readWheel(name: ModelName, atlas: Atlas): { soup: Soup; r: number } {
  const w = model(name).getObjectByName('wheel1')!
  const soup = new Soup()
  const inv = new THREE.Matrix4().makeTranslation(w.position).invert()
  const m = new THREE.Matrix4().makeRotationY(-skewOf(model(name))).multiply(TURN)
  w.traverse((o) => { if (o instanceof THREE.Mesh) addMesh(soup, o, m.clone().multiply(inv), atlas) })
  return { soup, r: w.position.y }
}
function addMesh(soup: Soup, o: THREE.Mesh, m: THREE.Matrix4, atlas: Atlas, g: THREE.BufferGeometry = o.geometry) {
  const mat = o.material as THREE.MeshStandardMaterial
  const image = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined
  soup.add(g, { color: mat.color, ...lookOf(mat.name) }, m.multiply(o.matrixWorld), image ? atlas.cell(image, /^material/.test(mat.name)) : undefined)
}

/** In steps, so that a car can also be built while the game runs. */
export function* buildVehicle(key: VehicleKey, r: Recipe): Generator<void, VehicleModel> {
  const scene = model(r.file)
  scene.updateMatrixWorld(true)
  const atlas = new Atlas()
  const turn = new THREE.Matrix4().makeRotationY(-(r.yaw ?? skewOf(scene))).multiply(TURN)
  const [body, glass] = [new Soup(), new Soup()]
  const meshes: THREE.Mesh[] = []
  scene.getObjectByName('body')!.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o) })
  const area = (o: THREE.Mesh) => { const n = (o.material as THREE.Material).name; return n === 'paint' ? 9 : lookOf(n).kind ? 8 : (o.geometry.index?.count ?? 0) / 1e6 }
  const clean = gutted.includes(r.file) || r.panes || key === 'truck' ? clearing(meshes, turn, r.len, outlines[key]!) : null
  for (const o of meshes.sort((a, b) => area(b) - area(a))) {
    const name = (o.material as THREE.Material).name
    if (r.panes?.test(name)) yield* splitPanes(o, turn.clone().multiply(o.matrixWorld), body, glass, clean!.outside)
    else addMesh(name === 'glass' ? glass : body, o, turn.clone(), atlas, clean?.part(o, name))
    yield
  }
  const box = bounds(body)
  yield
  const k = r.len / (box.max.z - box.min.z)
  const mid = (box.max.z + box.min.z) / 2
  const cx = (box.max.x + box.min.x) / 2
  const fit = (s: Soup) => s.move((x, y, z) => [(x - cx) * k, y * k, (z - mid) * k])
  fit(body)
  fit(glass)
  yield
  const height = box.max.y * k
  const wheels = readSpots(scene, turn, (p) => p.set((p.x - cx) * k, p.y * k, (p.z - mid) * k))
  const wheel = wheels.length ? readWheel(r.file, atlas) : null
  yield
  r.extra?.(body, atlas)
  yield
  return yield* assemble(key, { body: r.cell ? yield* body.coarsen(r.cell, true) : body, glass, atlas, height, len: r.len, wheels, wheel, livery: r.livery ?? '', tint: r.tint ?? '#0a0d0e', alpha: r.alpha ?? 0.72, shell: r.shell })
}

const TRUCK_SEAT: P3 = [0.505, 1.708, 1.49]
const BUS_SEAT: P3 = [0.46, 1.62, 3.42]
const SEAT_Z: Partial<Record<VehicleKey, number>> = { offroad: -0.06, minivan: 0.5, pickup: 0.45 }
const gutted: readonly ModelName[] = ['sedan', 'hatch', 'coupe', 'minivan', 'offroad', 'pickup', 'sport']
function clearing(meshes: THREE.Mesh[], turn: THREE.Matrix4, len: number, outline: Outline) {
  const placed = (o: THREE.Mesh) => turn.clone().multiply(o.matrixWorld)
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  for (const o of meshes) if ((o.material as THREE.Material).name !== 'glass') {
    const [m, p] = [placed(o), o.geometry.attributes.position]
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m))
  }
  const k = len / (box.max.z - box.min.z)
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-(box.max.x + box.min.x) / 2, 0, -(box.max.z + box.min.z) / 2))
  const part = (o: THREE.Mesh, material: string) => {
    if (/INTERIOR/.test(material)) return unwheel(o.geometry, fit.clone().multiply(placed(o)), TRUCK_SEAT)
    return material === 'paint' && gutted.some((k) => outlines[k as VehicleKey] === outline) ? gut(o.geometry, fit.clone().multiply(placed(o)), outline, box.max.y * k) : undefined
  }
  const outside = (p: THREE.Vector3) => { v.copy(p).applyMatrix4(fit); return v.z > outline.ends[1] - 0.65 && Math.abs(v.x) > skinAt(outline, v.y) + 0.06 }
  return { part, outside }
}

function* splitPanes(o: THREE.Mesh, m: THREE.Matrix4, body: Soup, glass: Soup, outside: (p: THREE.Vector3) => boolean): Generator<void, void> {
  const g = o.geometry.toNonIndexed()
  const p = g.attributes.position
  const tris = Array.from({ length: p.count / 3 }, (_, i) => {
    const at = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i * 3 + k).applyMatrix4(m))
    const face = at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0]))
    return { at, size: face.length() / 2, face: face.normalize(), high: at.every((q) => q.y > 0.8 && !outside(q)) }
  })
  yield
  const key = (q: THREE.Vector3) => q.toArray().map((c) => Math.round(c * 1000)).join()
  const meets = new Map<string, number[]>()
  tris.forEach((t, i) => { for (const q of t.at) { const k = key(q); const l = meets.get(k); if (l) l.push(i); else meets.set(k, [i]) } })
  yield
  const queue = tris.flatMap((t, i) => (t.high && t.size > 0.006 ? [i] : []))
  const clear = new Set(queue)
  for (const i of queue) for (const q of tris[i].at) for (const j of meets.get(key(q))!) {
    if (clear.has(j) || !tris[j].high || Math.abs(tris[j].face.dot(tris[i].face)) < SMOOTH) continue
    clear.add(j)
    queue.push(j)
  }
  yield
  const part = (look: (i: number) => boolean) => g.clone().setIndex(tris.flatMap((_, i) => (look(i) ? [i * 3, i * 3 + 1, i * 3 + 2] : [])))
  glass.add(part((i) => clear.has(i)), {}, m)
  yield
  body.add(part((i) => !clear.has(i)), { color: '#0b0b0c', rough: 0.7 }, m)
}
const SMOOTH = Math.cos(0.1)
export function upholstery(s: Soup, len: number, width: number, rows: number[]) {
  s.add(new THREE.BoxGeometry(width * 0.86, 0.05, len * 0.62), { color: '#26272a', rough: 1 }, new THREE.Matrix4().setPosition(0, 0.3, -0.05))
  for (const [i, z] of rows.entries()) for (const x of i ? [0] : [-0.21, 0.21]) seat(s, x * width, 1.18, z + 0.03, i ? width * 0.7 : undefined)
}

function readSpots(scene: THREE.Object3D, turn: THREE.Matrix4, fit: (p: THREE.Vector3) => THREE.Vector3): WheelSpot[] {
  const pts = [0, 1, 2, 3].flatMap((i) => { const o = scene.getObjectByName(`wheel${i}`); return o ? [fit(o.position.clone().applyMatrix4(turn))] : [] })
  if (pts.length < 4) return []
  const half = pts.reduce((a, p) => a + Math.abs(p.x), 0) / 4
  const axle = (front: boolean) => { const l = pts.filter((p) => p.z > 0 === front); return l.reduce((a, p) => a + p.z, 0) / l.length }
  const r = pts.reduce((a, p) => a + p.y, 0) / 4
  return spotsOf({ half, front: axle(true), rear: axle(false), r })
}
const spotsOf = (s: { half: number; front: number; rear: number; r: number }): WheelSpot[] =>
  [true, false].flatMap((steer) => [s.half, -s.half].map((x) => ({ x, y: s.r, z: steer ? s.front : s.rear, r: s.r, steer })))

function bounds(s: Soup): THREE.Box3 {
  const b = new THREE.Box3()
  const p = new THREE.Vector3()
  s.each((x, y, z) => { b.expandByPoint(p.set(x, y, z)) })
  return b
}
function girth(s: Soup, height: number): number {
  let w = 0
  s.each((x, y) => { if (y > height * 0.25 && y < height * 0.46) w = Math.max(w, Math.abs(x)) })
  return w * 2
}

interface Parts { body: Soup; glass: Soup; atlas: Atlas | null; map?: THREE.Texture | null; sample?: (u: number, v: number) => [number, number, number]; height: number; len: number; wheels: WheelSpot[]; wheel: { soup: Soup; r: number } | null; livery: Livery; tint: string; alpha: number; seat?: P3 | null; width?: number; farCell?: number; shell?: (s: Soup) => void }

export const finish = (key: VehicleKey, p: Parts): VehicleModel => atOnce(assemble(key, p))
function* assemble(key: VehicleKey, p: Parts): Generator<void, VehicleModel> {
  yield
  const { body, height, len, wheels } = p
  const width = p.width ?? girth(body, height)
  const front = wheels.find((w) => w.steer)?.z ?? len * 0.3
  const rear = wheels.find((w) => !w.steer)?.z ?? -len * 0.3
  const cell = p.farCell ?? Math.max(0.12, len * 0.027)
  yield
  const all = yield* new Soup().join(body)
  yield
  if (p.glass.triangles) all.append(new Soup().add(p.glass.build(), { color: '#0a0d10', rough: 0.08 }))
  if (p.wheel) for (const w of wheels) {
    yield
    all.append(new Soup().append(p.wheel.soup).move((x, y, z) => { const k = (w.r / p.wheel!.r) * (w.x < 0 ? -1 : 1); return [x * k + w.x, y * Math.abs(k) + w.y, z * k + w.z] }))
  }
  p.shell?.(all)
  yield
  const place: P3 | null = p.seat !== undefined ? p.seat : key === 'truck' ? TRUCK_SEAT : key === 'campeones' ? BUS_SEAT : [Math.min(0.42, width * 0.21), Math.min(height - 0.27, 2.1), SEAT_Z[key] ?? len * (key === 'tow' ? 0.3 : key === 'limo' ? 0.24 : 0.03)]
  if (place && key !== 'ufo' && key !== 'colectivo' && key !== 'campeones') cabin(body, key, place, key === 'limo' ? 1.73 : width)
  yield
  const light = function* (k: number) {
    const drawn = p.livery === 'dibujo'
    const soup = yield* all.coarsen(k, drawn)
    yield
    if (!drawn) soup.bake(p.sample ?? p.atlas!.sample)
    yield
    return soup.build()
  }
  const wheelGeo = p.wheel ? p.wheel.soup.coarse(p.wheel.r * 0.035, true).build() : null
  yield
  if (wheelGeo) wheelGeo.scale(1 / p.wheel!.r, 1 / p.wheel!.r, 1 / p.wheel!.r)
  yield
  const mid = yield* light(cell)
  yield
  const far = yield* light(cell * 2)
  yield
  const built = body.build()
  yield
  const marks = lamps(body, len, width, height)
  yield
  return {
    key, height, livery: p.livery, map: p.map ?? p.atlas?.texture() ?? null, glassTint: p.tint, glassAlpha: p.alpha,
    dims: { len, width, wheelbase: front - rear, axle: -rear },
    body: built, glass: p.glass.triangles ? p.glass.build() : null, wheel: wheelGeo, wheels, mid, far,
    ...marks, plates: [tip(body, 1, len), tip(body, -1, len)],
    seat: place,
  }
}

function lamps(s: Soup, len: number, width: number, height: number): { heads: P3[]; tails: P3[] } {
  const find = (dir: 1 | -1, side: 1 | -1): P3 => {
    const [sum, reach] = [[0, 0, 0], [0]]
    let n = 0
    s.each((x, y, z, kind) => {
      if ((kind !== KIND.lamp && kind !== (dir > 0 ? KIND.head : KIND.tail)) || z * dir < len * 0.33 || x * side < 0.05) return
      sum[0] += x; sum[1] += y; n++
      reach[0] = Math.max(reach[0], z * dir)
    })
    return n > 2 ? [sum[0] / n, sum[1] / n, reach[0] * dir] : [side * width * 0.36, height * 0.44, dir * len * 0.485]
  }
  return { heads: [find(1, 1), find(1, -1)], tails: [find(-1, 1), find(-1, -1)] }
}
function tip(s: Soup, dir: 1 | -1, len: number): P3 {
  let z = len * 0.4
  s.each((x, y, d) => { if (Math.abs(x) < 0.3 && y > 0.3 && y < 0.62) z = Math.max(z, d * dir) })
  return [0, dir > 0 ? 0.42 : 0.5, (z + 0.012) * dir]
}
