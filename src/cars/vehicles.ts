import * as THREE from 'three'
import { type ModelName, model } from '../assets'
import { Atlas } from './atlas'
import type { Livery } from './material'
import type { Dims } from './parking'
import { KIND, type Look, Soup } from './soup'

export type VehicleKey = Exclude<ModelName, 'bus'> | 'taxi' | 'patrulla' | 'colectivo' | 'moto' | 'bici'
type P3 = [number, number, number]
export interface WheelSpot { x: number; y: number; z: number; r: number; steer: boolean }
/** Todo lo que hace falta para dibujar y mover un tipo de vehículo. Frente a +z, apoyado en y = 0. */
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
  /** Versiones livianas: a media distancia y de fondo. */
  mid: THREE.BufferGeometry
  far: THREE.BufferGeometry
  heads: P3[]
  tails: P3[]
  /** Chapa patente: paragolpes de adelante y de atrás. */
  plates: P3[]
  /** Cabeza del conductor. */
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

/** Las ruedas delatan cuántos grados quedó girado el modelo original. */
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
function addMesh(soup: Soup, o: THREE.Mesh, m: THREE.Matrix4, atlas: Atlas) {
  const mat = o.material as THREE.MeshStandardMaterial
  const image = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined
  soup.add(o.geometry, { color: mat.color, ...lookOf(mat.name) }, m.multiply(o.matrixWorld), image ? atlas.cell(image, /^material/.test(mat.name)) : undefined)
}

export function buildVehicle(key: VehicleKey, r: Recipe): VehicleModel {
  const scene = model(r.file)
  scene.updateMatrixWorld(true)
  const atlas = new Atlas()
  const turn = new THREE.Matrix4().makeRotationY(-(r.yaw ?? skewOf(scene))).multiply(TURN)
  const [body, glass] = [new Soup(), new Soup()]
  const meshes: THREE.Mesh[] = []
  scene.getObjectByName('body')!.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o) })
  const area = (o: THREE.Mesh) => { const n = (o.material as THREE.Material).name; return n === 'paint' ? 9 : lookOf(n).kind ? 8 : (o.geometry.index?.count ?? 0) / 1e6 }
  for (const o of meshes.sort((a, b) => area(b) - area(a))) {
    const name = (o.material as THREE.Material).name
    if (r.panes?.test(name)) splitPanes(o, turn.clone().multiply(o.matrixWorld), body, glass)
    else addMesh(name === 'glass' ? glass : body, o, turn.clone(), atlas)
  }
  const box = bounds(body)
  const k = r.len / (box.max.z - box.min.z)
  const mid = (box.max.z + box.min.z) / 2
  const cx = (box.max.x + box.min.x) / 2
  const fit = (s: Soup) => s.move((x, y, z) => [(x - cx) * k, y * k, (z - mid) * k])
  fit(body)
  fit(glass)
  const height = box.max.y * k
  const wheels = readSpots(scene, turn, (p) => p.set((p.x - cx) * k, p.y * k, (p.z - mid) * k))
  const wheel = wheels.length ? readWheel(r.file, atlas) : null
  r.extra?.(body, atlas)
  return finish(key, { body: r.cell ? body.coarse(r.cell, true) : body, glass, atlas, height, len: r.len, wheels, wheel, livery: r.livery ?? '', tint: r.tint ?? '#0a0d0e', alpha: r.alpha ?? 0.72, shell: r.shell })
}

/** Modelos con las ventanillas pegadas a los plásticos: los triángulos grandes y altos son vidrio. */
function splitPanes(o: THREE.Mesh, m: THREE.Matrix4, body: Soup, glass: Soup) {
  const g = o.geometry.toNonIndexed()
  const [p, n] = [g.attributes.position, g.attributes.normal]
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const lists: { pos: number[]; nor: number[] }[] = [{ pos: [], nor: [] }, { pos: [], nor: [] }]
  for (let i = 0; i < p.count; i += 3) {
    const tri = [a, b, c].map((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m))
    const low = Math.min(a.y, b.y, c.y)
    const size = tri[1].clone().sub(a).cross(tri[2].clone().sub(a)).length() / 2
    const l = lists[low > 0.8 && size > 0.006 ? 1 : 0]
    for (let k = 0; k < 3; k++) { l.pos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); l.nor.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k)) }
  }
  for (const [k, l] of lists.entries()) {
    const q = new THREE.BufferGeometry()
    q.setAttribute('position', new THREE.Float32BufferAttribute(l.pos, 3))
    q.setAttribute('normal', new THREE.Float32BufferAttribute(l.nor, 3))
    ;(k ? glass : body).add(q, k ? {} : { color: '#0b0b0c', rough: 0.7 }, m)
  }
}
/** Tapizado, tablero y volante para los modelos que vienen huecos. */
export function upholstery(s: Soup, len: number, width: number, rows: number[]) {
  const seat = { color: '#25272b', rough: 0.9 }
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, look: Look = seat) => s.add(g, look, new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z))
  put(new THREE.BoxGeometry(width * 0.86, 0.05, len * 0.62), 0, 0.3, -0.05)
  put(new THREE.CapsuleGeometry(0.13, width * 0.62, 4, 10).rotateZ(Math.PI / 2), 0, 0.82, rows[0] + 0.78, 0, { color: '#131416', rough: 0.8 })
  put(new THREE.TorusGeometry(0.17, 0.014, 7, 22), width * 0.21, 0.88, rows[0] + 0.55, -0.45, { color: '#0c0c0d', rough: 0.6 })
  for (const [i, z] of rows.entries()) for (const x of i ? [0] : [-0.21, 0.21]) {
    const w = i ? width * 0.62 : 0.3
    put(new THREE.CapsuleGeometry(0.08, w, 4, 8).rotateZ(Math.PI / 2).scale(1, 1, 3), x * width, 0.5, z + 0.16)
    put(new THREE.CapsuleGeometry(0.07, w, 4, 8).rotateZ(Math.PI / 2).scale(1, 4, 1), x * width, 0.78, z - 0.12, -0.2)
    put(new THREE.CapsuleGeometry(0.05, 0.1, 4, 8).rotateZ(Math.PI / 2).scale(1, 1.5, 1), x * width, 1.13, z - 0.19, -0.2)
  }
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

export function bounds(s: Soup): THREE.Box3 {
  const b = new THREE.Box3()
  const p = new THREE.Vector3()
  s.each((x, y, z) => { b.expandByPoint(p.set(x, y, z)) })
  return b
}
/** Ancho sin espejos: a la altura de las puertas. */
function girth(s: Soup, height: number): number {
  let w = 0
  s.each((x, y) => { if (y > height * 0.25 && y < height * 0.46) w = Math.max(w, Math.abs(x)) })
  return w * 2
}

interface Parts { body: Soup; glass: Soup; atlas: Atlas | null; map?: THREE.Texture | null; sample?: (u: number, v: number) => [number, number, number]; height: number; len: number; wheels: WheelSpot[]; wheel: { soup: Soup; r: number } | null; livery: Livery; tint: string; alpha: number; seat?: P3 | null; width?: number; farCell?: number; shell?: (s: Soup) => void }

export function finish(key: VehicleKey, p: Parts): VehicleModel {
  const { body, height, len, wheels } = p
  const width = p.width ?? girth(body, height)
  const front = wheels.find((w) => w.steer)?.z ?? len * 0.3
  const rear = wheels.find((w) => !w.steer)?.z ?? -len * 0.3
  const cell = p.farCell ?? Math.max(0.12, len * 0.027)
  const all = new Soup().append(body)
  if (p.glass.triangles) all.append(new Soup().add(p.glass.build(), { color: '#0a0d10', rough: 0.08 }))
  if (p.wheel) for (const w of wheels) all.append(new Soup().append(p.wheel.soup).move((x, y, z) => { const k = (w.r / p.wheel!.r) * (w.x < 0 ? -1 : 1); return [x * k + w.x, y * Math.abs(k) + w.y, z * k + w.z] }))
  p.shell?.(all)
  const light = (k: number) => (p.livery === 'dibujo' ? all.coarse(k, true) : all.coarse(k, false).bake(p.sample ?? p.atlas!.sample)).build()
  const wheelGeo = p.wheel ? p.wheel.soup.coarse(p.wheel.r * 0.035, true).build() : null
  if (wheelGeo) wheelGeo.scale(1 / p.wheel!.r, 1 / p.wheel!.r, 1 / p.wheel!.r)
  return {
    key, height, livery: p.livery, map: p.map ?? p.atlas?.texture() ?? null, glassTint: p.tint, glassAlpha: p.alpha,
    dims: { len, width, wheelbase: front - rear, axle: -rear },
    body: body.build(), glass: p.glass.triangles ? p.glass.build() : null, wheel: wheelGeo, wheels, mid: light(cell), far: light(cell * 2),
    ...lamps(body, len, width, height), plates: [tip(body, 1, len), tip(body, -1, len)],
    seat: p.seat === undefined ? [Math.min(0.42, width * 0.21), key === 'truck' ? 1.72 : Math.min(height - 0.27, 2.1), len * (key === 'truck' ? 0.345 : key === 'tow' ? 0.3 : key === 'campeones' ? 0.4 : key === 'limo' ? 0.24 : 0.03)] : p.seat,
  }
}

/** Centro de cada faro según los vértices marcados como óptica. */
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
/** Punta del paragolpes en el eje del auto. */
function tip(s: Soup, dir: 1 | -1, len: number): P3 {
  let z = len * 0.4
  s.each((x, y, d) => { if (Math.abs(x) < 0.3 && y > 0.3 && y < 0.62) z = Math.max(z, d * dir) })
  return [0, dir > 0 ? 0.42 : 0.5, (z + 0.012) * dir]
}
