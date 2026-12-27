import * as THREE from 'three'
import { release } from '../core/device'
import type { Frame, Glow, Quality, System } from '../core/types'
import { U } from '../core/uniforms'
import { layerOf } from '../look/lens'
import { farIndex } from './buildings/far'
import { KIT_REACH, Kit, type KitBlock } from './buildings/kit'
import { type KitType, STRIDE, type ShopLight } from './buildings/kitplan'
import { type Lod, type Ring, farMaterial, hours, nearMaterial, ringDepth, wallDepth } from './buildings/material'
import { ROLL_HOURS, SHOP_HOURS } from './buildings/styles'
import type { MeshData } from './buildings/mesher'
import { Pool } from './buildings/pool'
import type { Answer, BlockAnswer, CellAnswer, FarAnswer } from './buildings/protocol'
import { artImages, blankSurfaces, packedSurfaces, surfaceImages } from './buildings/surfaces'
import type { Block, City } from './city'
import { atStart } from './streets/starts'
import { HUNDIDO } from './terrain/tapa'

interface Shop extends Glow { open: number; close: number; nx: number; nz: number }

export interface Buildings extends System {
  detail(type: 'ac' | 'card'): THREE.InstancedMesh
  readonly shops: readonly Shop[]
  glows(): Glow[]
  readonly ready: Promise<void>
  busy(): boolean
}

const REACH: Record<Quality, { near: number; mid: number; kit: number; texture: number }> = {
  alta: { near: 260, mid: 1350, kit: 1, texture: 1024 },
  media: { near: 210, mid: 1000, kit: 0.75, texture: 512 },
  baja: { near: 140, mid: 620, kit: 0.5, texture: 512 },
  minima: { near: 105, mid: 420, kit: 0.35, texture: 512 },
}
const BAND = 36
const MID_CELL = 420
const FAR_CELL = 1300
const COARSE = 1900
const FINE_AHEAD = 500
const ULTRA = 3800
const LIGHTS = 26
const AHEAD = 650
const DOORSTEP: readonly KitType[] = ['pots', 'seat']
const TONES = ['#ffb067', '#ffd9a8', '#cfe2ff', '#ffc98c']

interface Near extends KitBlock { mesh: THREE.Mesh; lights: ShopLight[] }
interface Cell { key: string; x: number; z: number; radius: number; ids: number[]; mesh: THREE.Mesh | null; asked: boolean; /** Of the two simple shapes: all, and the first one. */ boxes: [number, number]; fine: THREE.Mesh | null; fineBoxes: number }

const geometryOf = (d: MeshData): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry()
  const set = (name: string, a: THREE.TypedArray, n: number, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, n, norm))
  set('position', d.pos, 3); set('normal', d.nrm, 4, true); set('aFuv', d.fuv, 2); set('aDim', d.dim, 4)
  set('aSty', d.a, 4); set('aCol', d.b, 4); set('aTrim', d.c, 4); set('aExt', d.d, 4)
  g.setIndex(new THREE.BufferAttribute(d.index, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, d.y / 2, 0), Math.hypot(d.radius, d.y / 2))
  return g
}

function cellsOf(blocks: readonly Block[], size: number): Cell[] {
  const map = new Map<string, Cell>()
  for (const b of blocks) {
    const [i, j] = [Math.floor(b.cx / size), Math.floor(b.cz / size)]
    const key = `${size}:${i}:${j}`
    let c = map.get(key)
    if (!c) map.set(key, (c = { key, x: Math.round((i + 0.5) * size), z: Math.round((j + 0.5) * size), radius: 0, ids: [], mesh: null, asked: false, boxes: [0, 0], fine: null, fineBoxes: 0 }))
    c.ids.push(b.id)
    c.radius = Math.max(c.radius, Math.hypot(b.cx - c.x, b.cz - c.z) + b.radius)
  }
  return [...map.values()]
}

class CityBuildings implements Buildings {
  readonly root = new THREE.Group()
  readonly ready: Promise<void>
  private readonly kit = new Kit()
  private readonly pool: Pool
  private readonly built: Block[]
  private readonly wanted: ReadonlySet<number>
  private readonly near = new Map<number, Near>()
  private readonly asked = new Set<number>()
  private readonly mid: Cell[]
  private readonly far: Cell[]
  private readonly cells = new Map<string, Cell>()
  private readonly inbox: Answer[] = []
  private readonly lod: Lod = { uLod: { value: new THREE.Vector4(0, 0, BAND, 0) }, uSurf: { value: blankSurfaces() } }
  private readonly rings: Record<'near' | 'mid' | 'far', Ring> = { near: { value: new THREE.Vector2(-1, 0) }, mid: { value: new THREE.Vector2(-1, 0) }, far: { value: new THREE.Vector2(-1, 1e6) } }
  private readonly mats = { near: nearMaterial(this.lod, this.rings.near), mid: nearMaterial(this.lod, this.rings.mid), far: farMaterial(this.lod, this.rings.far) }
  private readonly depth = { near: ringDepth(this.lod, this.rings.near), mid: ringDepth(this.lod, this.rings.mid), far: ringDepth(this.lod, this.rings.far) }
  private readonly first = { near: wallDepth(this.lod, this.rings.near), mid: wallDepth(this.lod, this.rings.mid) }
  private readonly farIndex = new THREE.BufferAttribute(farIndex(), 1)
  private readonly center = new THREE.Vector2(1e9, 0)
  private readonly kitAt = new THREE.Vector2(1e9, 0)
  private readonly shown = { near: 0, mid: 0 }
  private goal = { near: 1, mid: 1 }
  private farLeft: number
  private settle: () => void = () => {}
  shops: Shop[] = []

  constructor(private readonly city: City, skip: ReadonlySet<number>, quality: Quality) {
    this.built = city.blocks.filter((b) => b.kind !== 1 && !skip.has(b.id))
    this.wanted = new Set(this.built.map((b) => b.id))
    this.mid = cellsOf(this.built, MID_CELL)
    this.far = cellsOf(this.built, FAR_CELL)
    this.farLeft = this.far.length + 1
    for (const c of [...this.mid, ...this.far]) this.cells.set(c.key, c)
    this.ready = new Promise((r) => { this.settle = r })
    this.pool = new Pool(city, this.built, (a) => { if (a.type === 'block') this.inbox.unshift(a); else this.inbox.push(a) })
    const size = REACH[quality].texture
    void Promise.all([surfaceImages(), artImages(size)]).then(([images, art]) => this.pool.ask({ type: 'surfaces', size, images, art }, [...images, ...art]))
    for (const c of [...this.far].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) this.pool.ask({ type: 'far', key: c.key, x: c.x, z: c.z, ids: c.ids })
    this.root.add(this.kit.root)
  }

  detail(type: 'ac' | 'card') { return this.kit.meshes.get(type)! }
  private mesh(g: THREE.BufferGeometry, level: 'near' | 'mid' | 'far', x: number, z: number): THREE.Mesh {
    const m = new THREE.Mesh(release(g), this.mats[level])
    m.customDepthMaterial = this.depth[level]
    m.position.set(x, 0, z)
    m.castShadow = m.receiveShadow = true
    m.visible = false
    if (level !== 'far') {
      const first = new THREE.Mesh(m.geometry, this.first[level])
      first.layers.set(layerOf('view'))
      const before = new THREE.Group().add(first) // three sorts by group first: this goes before the sunken groups too
      before.renderOrder = HUNDIDO - 1
      m.add(before)
    }
    this.root.add(m)
    return m
  }
  private addNear(a: BlockAnswer) {
    const b = this.city.blocks[a.id]
    this.asked.delete(a.id)
    this.near.set(a.id, { x: b.cx, z: b.cz, radius: b.radius, lists: new Map(a.kit.map(([type, l]) => [type, DOORSTEP.includes(type) ? this.clearStart(b, l) : l])), lights: a.lights, mesh: this.mesh(geometryOf(a.mesh), 'near', b.cx, b.cz) })
    this.kitAt.x = 1e9
  }
  private clearStart(b: Block, list: Float32Array): Float32Array {
    const out = list.slice()
    for (let i = 0; i < out.length; i += STRIDE) if (out[i + 13] < 1 && atStart(this.city, { x: b.cx + out[i + 12], z: b.cz + out[i + 14] })) out.fill(0, i, i + 12)
    return out
  }
  private addMid(a: CellAnswer) { const c = this.cells.get(a.key)!; c.asked = false; c.mesh = this.mesh(geometryOf(a.mesh), 'mid', a.x, a.z) }
  private addFar({ type, data, key, x, z }: FarAnswer) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.pos, 4))
    g.setAttribute('aWall', new THREE.BufferAttribute(data.wall, 4))
    g.setAttribute('aRoof', new THREE.BufferAttribute(data.roof, 4))
    g.setIndex(this.farIndex)
    g.setDrawRange(0, data.boxes * 30)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, data.y * 5, 0), Math.hypot(data.radius, data.y / 2) * 10)
    const m = this.mesh(g, 'far', x, z)
    m.scale.setScalar(0.1)
    const c = this.cells.get(key)!
    if (type === 'fine') { c.asked = false; c.fine = m; c.fineBoxes = data.boxes; return }
    c.mesh = m
    c.boxes = [data.boxes, data.coarse]
    this.done()
  }
  private done() { if (--this.farLeft === 0) this.settle() }
  private receive(a: Answer) {
    if (a.type === 'block') this.addNear(a)
    else if (a.type === 'cell') this.addMid(a)
    else if (a.type === 'far' || a.type === 'fine') this.addFar(a)
    else { this.lod.uSurf.value.dispose(); this.lod.uSurf.value = packedSurfaces(a.data, a.size); this.done() }
  }
  private unpack() {
    let cost = 0
    while (this.inbox.length && cost < 1) {
      const [a] = this.inbox.splice(Math.max(0, this.inbox.findIndex((x) => x.type === 'fine')), 1) // small, and seen from far in a flight
      cost += a.type === 'block' ? 0.5 : a.type === 'far' || a.type === 'fine' ? 0.25 : 1
      this.receive(a)
    }
  }

  private aim(f: Frame) {
    const eye = f.camera.position
    const k = Math.min(1, AHEAD / Math.max(1, Math.hypot(f.focus.x - eye.x, f.focus.z - eye.z)))
    this.center.set(eye.x + (f.focus.x - eye.x) * k, eye.z + (f.focus.z - eye.z) * k)
    this.lod.uLod.value.set(this.center.x, this.center.y, THREE.MathUtils.lerp(BAND, 2, THREE.MathUtils.smoothstep(f.altitude, 60, 250)), 0)
  }
  private dist(o: { x: number; z: number }) { return Math.hypot(o.x - this.center.x, o.z - this.center.y) }

  private streamNear(reach: number, load: number): number {
    let ready = reach
    if (load > 0) for (const b of this.city.blocksNear(this.center.x, this.center.y, load + 70)) {
      if (!this.wanted.has(b.id) || this.near.has(b.id)) continue
      ready = Math.min(ready, Math.max(0, Math.hypot(b.cx - this.center.x, b.cz - this.center.y) - b.radius))
      if (this.asked.size < 10 && !this.asked.has(b.id)) { this.asked.add(b.id); this.pool.ask({ type: 'block', id: b.id }) }
    }
    for (const [id, n] of this.near) if (this.dist(n) - n.radius > load + 160) { this.root.remove(n.mesh); n.mesh.geometry.dispose(); this.near.delete(id) }
    return ready
  }
  private streamMid(reach: number): number {
    let ready = reach
    let next: Cell | null = null
    let waiting = 0
    for (const c of this.mid) {
      const d = this.dist(c) - c.radius
      if (c.asked) waiting++
      if (c.mesh) { if (d > reach + 500) { this.root.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null } continue }
      if (d >= reach + 60) continue
      ready = Math.min(ready, Math.max(0, d))
      if (!c.asked && (!next || d < this.dist(next) - next.radius)) next = c
    }
    if (next && waiting < 4) { next.asked = true; this.pool.ask({ type: 'cell', key: next.key, x: next.x, z: next.z, ids: next.ids }) }
    return ready
  }

  private away(c: Cell, eye: THREE.Vector3, altitude: number) { return Math.hypot(c.x - eye.x, c.z - eye.z, altitude) }
  /** Above COARSE no fine shape shows, but they stay: the map often closes over the same place. */
  private streamFine(eye: THREE.Vector3, altitude: number) {
    for (const c of this.far) {
      if (c.fine && altitude < COARSE && this.away(c, eye, 0) > COARSE + FINE_AHEAD * 2) {
        this.root.remove(c.fine)
        c.fine.geometry.setIndex(null).dispose() // dispose() would also delete the index, which all the cells share
        c.fine = null
      } else if (!c.fine && !c.asked && this.away(c, eye, altitude) < COARSE + FINE_AHEAD) {
        c.asked = true
        this.pool.ask({ type: 'fine', key: c.key, x: c.x, z: c.z, ids: c.ids })
      }
    }
  }

  update(f: Frame) {
    // A frame with the camera at NaN would leave the rings at NaN forever
    if (!Number.isFinite(f.altitude + f.camera.position.x + f.camera.position.z + f.focus.x + f.focus.z)) return
    this.unpack()
    this.aim(f)
    const r = REACH[f.quality]
    const { smoothstep } = THREE.MathUtils
    const near = Math.sqrt(Math.max(0, r.near ** 2 - (f.altitude * 1.4) ** 2))
    const mid = r.mid * (1 - 0.35 * smoothstep(f.altitude, 60, 250)) * (1 - smoothstep(f.altitude, 1200, 1800))
    this.goal = { near: this.streamNear(near, f.altitude < 700 ? Math.max(near, 130) : 0), mid: this.streamMid(mid) }
    this.streamFine(f.camera.position, f.altitude)
    // The ring opens gradually and closes instantly: it never leaves a hole
    for (const k of ['near', 'mid'] as const) this.shown[k] = Math.min(this.goal[k], this.shown[k] + f.dt * (k === 'near' ? 260 : 1200))
    this.show(f.altitude, f.camera.position)
    this.dress(f, r.kit)
  }
  private show(altitude: number, eye: THREE.Vector3) {
    const mid = this.shown.mid > BAND ? this.shown.mid : -1
    const near = this.shown.near > BAND ? this.shown.near : -1
    const outer = Math.max(mid, near)
    const horizon = 2700 + altitude * 24
    this.rings.near.value.set(-1, near)
    this.rings.mid.value.set(near, mid)
    this.rings.far.value.set(outer, 1e6)
    for (const n of this.near.values()) n.mesh.visible = this.dist(n) - n.radius < near
    for (const c of this.mid) if (c.mesh) { const d = this.dist(c); c.mesh.visible = d - c.radius < mid && d + c.radius > near - BAND }
    for (const c of this.far) {
      const d = this.dist(c)
      const seen = d + c.radius > outer - BAND && d - c.radius < horizon
      const shadow = altitude > 120 && d < Math.max(1600, altitude * 2.2)
      const away = this.away(c, eye, altitude)
      const [boxes, coarse] = c.boxes
      const fine = !!c.fine && this.sent(c.fine) && away <= COARSE
      if (c.fine && this.sent(c.fine)) this.put(c.fine, seen && fine, shadow, 0, c.fineBoxes)
      if (!c.mesh || !this.sent(c.mesh)) continue
      if (away > ULTRA) this.put(c.mesh, seen, shadow, coarse, boxes - coarse)
      else this.put(c.mesh, seen && !fine, shadow, 0, coarse)
    }
  }
  /** With an empty range the GPU takes the data and draws nothing: then release() empties the copy here. */
  private sent(m: THREE.Mesh): boolean {
    const waits = m.geometry.getAttribute('position').array.length > 0
    m.frustumCulled = !waits
    if (waits) { m.visible = true; m.geometry.setDrawRange(0, 0) }
    return !waits
  }
  private put(m: THREE.Mesh, visible: boolean, shadow: boolean, from: number, boxes: number) {
    m.visible = visible
    m.castShadow = shadow
    m.geometry.setDrawRange(from * 30, boxes * 30)
  }
  private dress(f: Frame, reach: number) {
    if (f.altitude > KIT_REACH * 0.6) { this.kit.hide(); this.kitAt.x = 1e9; return }
    const { x, y } = this.center
    if (Math.hypot(this.kitAt.x - x, this.kitAt.y - y) > 9) {
      this.kitAt.set(x, y)
      this.kit.refill()
      this.shops = this.pickLights()
    }
    this.kit.update([...this.near.values()], this.kitAt.x, this.kitAt.y, reach)
    this.kit.fade(x, f.altitude, y, this.shown.near, f.dt)
  }
  private pickLights() {
    const list: { d: number; g: Shop }[] = []
    for (const n of this.near.values()) if (this.dist(n) - n.radius < 130) for (const [lx, lz, tone, seed, nx, nz] of n.lights) {
      const [x, z] = [n.x + lx, n.z + lz]
      const [open, close] = SHOP_HOURS[seed % SHOP_HOURS.length]
      list.push({ d: Math.hypot(x - this.center.x, z - this.center.y), g: { x, z, open, close, nx, nz, radius: 7.5, color: TONES[tone], power: 1 } })
    }
    return list.sort((a, b) => a.d - b.d).slice(0, LIGHTS).map((l) => l.g)
  }
  busy(): boolean { return this.inbox.length > 0 || this.asked.size > 0 || this.mid.some((c) => c.asked) || this.shown.near < this.goal.near || this.shown.mid < this.goal.mid }
  glows(): Glow[] {
    const k = U.uPower.value * THREE.MathUtils.smoothstep(U.uNight.value, 0.04, 0.2)
    if (k <= .01) return []
    const lights: Glow[] = []
    for (const g of this.shops) {
      const margin = Math.min(hours.value - g.open, g.close - hours.value)
      if (margin > 0) lights.push({ ...g, power: k * THREE.MathUtils.smoothstep(margin, 0, ROLL_HOURS) })
    }
    return lights
  }
}

export const createBuildings = (city: City, skip: ReadonlySet<number>, quality: Quality = 'alta'): Buildings => new CityBuildings(city, skip, quality)
