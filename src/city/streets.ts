import * as THREE from 'three'
import { U } from '../core/uniforms'
import { release } from '../core/device'
import type { Frame, Glow, Quality, System, Vec2 } from '../core/types'
import type { Box } from '../cars/types'
import { overlaps } from '../people/solid'
import type { Block, City, Edge } from './city'
import { bajoRampa } from './hitos/traza'
import { furnitureMaterial } from './streets/furnitureMaterial'
import { type FurniturePool, type TreePool, createFurniturePool, createTreePool } from './streets/catalog'
import { LOOSE, Solids, boxesOf, trunkBox } from './streets/footprint'
import { createNames } from './streets/names'
import { type Lamp, type Planting, lampGlow, parkTiles, plantBlockSide, plantPoles, plantTile, sidesNear } from './streets/placement'
import type { Item, Placed, Pool } from './streets/pool'
import { edgeGeometry, floorGeometry, nodeGeometry } from './streets/roadMesh'
import { roadMaterial } from './streets/roadShader'
import { cornerSigns, edgeCables } from './streets/signs'
import { atStart } from './streets/starts'
import { type FeetOf, feetOf, plantDumpsters, tidySide } from './streets/tidy'
import { walkGeometry } from './streets/walkMesh'
import { walkMaterial } from './streets/walkShader'

const REACH: Record<Quality, number> = { alta: 400, media: 300, baja: 200, minima: 150 }
const DETAIL: Record<Quality, number> = { alta: 1, media: 0.72, baja: 0.45, minima: 0.36 }
const NEAR = 130
const TUFTS = 34
const BUDGET_MS = 1.2
const RESCAN = 24
const FLOOR = 1100
const HIGH = 700
/** From here up src/city/terrain/calles.ts paints the streets that are still to be built. */
const AIR = 120
const GLOW_REACH = 190
const TREES_MAX = 9000
const THINGS_MAX = 7000
const SPREAD = 0.9
const PERSON = 2
const AWAY = 60

interface Unit { meshes: THREE.Mesh[]; trees: Placed; things: Placed; lamps: Lamp[]; boxes: Box[] }
interface Job { key: string; build(): Unit }
const unit = (u: Partial<Unit>): Unit => ({ meshes: [], trees: [], things: [], lamps: [], boxes: [], ...u })

export interface Streets extends System {
  readonly kiosks: ReadonlySet<Placed[number]>
  readonly shelters: ReadonlySet<Vec2 & { turn: number }>
  readonly bins: ReadonlySet<Placed[number]>
  glows(): Glow[]
  streetName(edge: Edge): string
  makeRoom(stage: Box | null): void
  solids(x: number, z: number, r: number): Box[]
}

class Streamer {
  readonly root = new THREE.Group()
  private units = new Map<string, Unit>()
  private queue: Job[] = []
  private x = Infinity
  private z = Infinity
  private reach = 0
  private road = roadMaterial()
  private walk = walkMaterial()
  /** Separate from the props' one: sharing it between a loose and an instanced mesh forces three to rebuild it on every pass. */
  private sheet = furnitureMaterial()
  private forest: TreePool = createTreePool(TREES_MAX)
  private furniture: FurniturePool = createFurniturePool(THINGS_MAX)
  private floor = new THREE.Mesh(floorGeometry(FLOOR), roadMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }))
  private lit: Glow[] = []
  private feet: FeetOf = feetOf(this.furniture)
  readonly kiosks = new Set<Placed[number]>()
  readonly shelters = new Set<Placed[number]>()
  readonly bins = new Set<Placed[number]>()
  readonly solids = new Solids()
  private loose = new Set(LOOSE.map((n) => this.furniture.kind[n]))
  private stage: Box | null = null
  private hidden = new Map<Placed[number], { pool: Pool; boxes: Box[] }>()
  private frustum = new THREE.Frustum()
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1.6)

  constructor(private city: City, private nameOf: (e: Edge) => string, private skip: ReadonlySet<number>) {
    this.floor.receiveShadow = true
    this.floor.frustumCulled = false
    this.root.add(this.floor, this.forest.pool.root, this.furniture.pool.root)
  }

  update(f: Frame) {
    const { x, z } = f.focus
    if (this.hidden.size) this.putBack(f)
    this.floor.position.set(Math.round(x / 8) * 8, -0.03, Math.round(z / 8) * 8)
    this.floor.visible = f.altitude < AIR
    if (f.altitude > HIGH) return
    if (REACH[f.quality] !== this.reach) {
      this.reach = REACH[f.quality]
      this.x = Infinity
      for (const p of [this.forest.pool, this.furniture.pool]) p.scale(DETAIL[f.quality])
    }
    const far = Math.hypot(x - this.x, z - this.z)
    if (far > RESCAN) this.rescan(x, z)
    else this.work()
    this.forest.pool.update(x, z, far > RESCAN * 4)
    this.furniture.pool.update(x, z, far > RESCAN * 4)
  }
  makeRoom(stage: Box | null) {
    this.stage = stage
    if (stage) for (const u of this.units.values()) this.clearStage(u)
  }
  private onStage(t: Vec2) { return !!this.stage && overlaps(this.stage, t.x, t.z, SPREAD) }
  private clearStage(u: Unit) {
    const hide = (pool: Pool, t: Placed[number]) => {
      if (t.hidden || !this.onStage(t)) return
      const boxes = u.boxes.filter((b) => b.loose && Math.hypot(b.x - t.x, b.z - t.z) < 0.3)
      pool.hide(t, true)
      this.solids.remove(boxes)
      this.hidden.set(t, { pool, boxes })
    }
    for (const t of u.things) if (this.loose.has(t.kind)) hide(this.furniture.pool, t)
    for (const t of u.trees) if (t.kind === this.forest.potted) hide(this.forest.pool, t)
  }
  private putBack({ camera, focus }: Frame) {
    this.frustum.setFromProjectionMatrix(VIEW.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const [t, { pool, boxes }] of this.hidden) {
      const near = Math.hypot(t.x - focus.x, t.z - focus.z)
      this.sphere.center.set(t.x, 1.2, t.z)
      if (this.onStage(t) || near < PERSON || (near < AWAY && this.frustum.intersectsSphere(this.sphere))) continue
      pool.hide(t, false)
      this.solids.add(boxes)
      this.hidden.delete(t)
    }
  }
  glows(): Glow[] { return U.uPower.value > 0.5 ? this.lit : [] }

  private mesh(geometry: THREE.BufferGeometry | null, material: THREE.Material, x: number, z: number): THREE.Mesh[] {
    if (!geometry) return []
    const m = new THREE.Mesh(release(geometry), material)
    m.position.set(x, 0, z)
    m.receiveShadow = true
    m.matrixAutoUpdate = false
    m.updateMatrix()
    this.root.add(m)
    return [m]
  }
  /** Nothing taller than the space under the bridge ramps: no trees at all, and lamps only where they fit. */
  private underRamp(p: Planting): Planting {
    const { kind } = this.furniture
    const tall = new Map([[kind.led, 9.5], [kind.sodio, 9.5], [kind.poste, 9.5], [kind.semaforoA, 6], [kind.semaforoB, 4]])
    const fits = (t: Vec2, h: number) => (bajoRampa(t.x, t.z, 1) ?? Infinity) > h
    const things = p.things.filter((t) => fits(t, t.kind === kind.cazuela ? 99 : tall.get(t.kind) ?? 0))
    const gone = p.things.filter((t) => tall.has(t.kind) && !things.includes(t))
    return { trees: p.trees.filter((t) => fits(t, 99)), tufts: p.tufts.filter((t) => fits(t, 99)), things, lamps: p.lamps.filter((l) => !gone.some((t) => Math.hypot(t.x - l.x, t.z - l.z) < 3)) }
  }
  private seed(key: string, plant: () => Planting): Job {
    return { key, build: () => {
      const p = clearStart(this.city, this.underRamp(plant()), (t) => boxesOf(t, this.feet(t.kind)), (t) => { const r = this.forest.trunk(t.kind); return r ? [trunkBox(t, r)] : [] })
      const boxes = [...p.things.flatMap((t) => boxesOf(t, this.feet(t.kind)).map((b) => ({ ...b, loose: this.loose.has(t.kind) }))), ...p.trees.flatMap((t) => { const r = this.forest.trunk(t.kind); return r ? [trunkBox(t, r)] : [] })]
      const potted = p.things.filter((t) => t.kind === this.furniture.kind.maceton).map((t) => ({ ...t, kind: this.forest.potted }))
      this.solids.add(boxes)
      const things = this.furniture.pool.add(p.things)
      for (const item of things) {
        if (item.kind === this.furniture.kind.kiosco) this.kiosks.add(item)
        if (item.kind === this.furniture.kind.refugio) this.shelters.add(item)
        if (item.kind === this.furniture.kind.contenedor) this.bins.add(item)
      }
      return unit({ trees: this.forest.pool.add([...p.trees, ...p.tufts, ...potted]), things, lamps: p.lamps, boxes })
    } }
  }
  private blockJobs(b: Block, x: number, z: number): Job[] {
    const { city, furniture, forest } = this
    return [
      { key: `b${b.id}`, build: () => unit({ meshes: this.mesh(walkGeometry(city, b, this.skip.has(b.id)), this.walk, b.cx, b.cz) }) },
      ...sidesNear(city, b, x, z, this.reach).map((i) => this.seed(`p${b.id}:${i}`, () => tidySide(city, b, plantBlockSide(city, b, i, furniture, forest), furniture, forest, this.feet, this.skip.has(b.id)))),
      ...(b.kind === 1 && !this.skip.has(b.id) ? parkTiles(city, b, x, z, this.reach).map((t) => this.seed(`q${b.id}:${t.i}:${t.j}`, () => plantTile(city, t, furniture, forest, false))) : []),
    ]
  }
  private tuftJobs(b: Block, x: number, z: number): Job[] {
    if (b.kind !== 1 || this.skip.has(b.id)) return []
    return parkTiles(this.city, b, x, z, TUFTS).map((t) => this.seed(`t${b.id}:${t.i}:${t.j}`, () => plantTile(this.city, t, this.furniture, this.forest, true)))
  }
  private edgeJobs(e: Edge): Job[] {
    return [
      { key: `e${e.id}`, build: () => { const g = edgeGeometry(this.city, e); return unit({ meshes: this.mesh(g.geometry, this.road, g.x, g.z) }) } },
      this.seed(`d${e.id}`, () => ({ trees: [], tufts: [], lamps: [], things: [...plantDumpsters(this.city, e, this.furniture), ...plantPoles(this.city, e, this.furniture)] })),
    ]
  }
  private nodeJob(id: number): Job {
    return { key: `n${id}`, build: () => { const g = nodeGeometry(this.city, this.city.nodes[id]); return unit({ meshes: g ? this.mesh(g.geometry, this.road, g.x, g.z) : [] }) } }
  }
  private signJob(b: Block): Job {
    return { key: `s${b.id}`, build: () => unit({ meshes: this.mesh(cornerSigns(this.city, b, this.nameOf), this.sheet, b.cx, b.cz) }) }
  }
  private cableJob(e: Edge): Job {
    const p = this.city.nodes[e.a]
    const [x, z] = [Math.round(p.x), Math.round(p.z)]
    return { key: `c${e.id}`, build: () => unit({ meshes: this.mesh(edgeCables(this.city, e)?.translate(-x, 0, -z) ?? null, this.sheet, x, z) }) }
  }

  private rescan(x: number, z: number) {
    this.x = x
    this.z = z
    const { city } = this
    const edges = city.edgesNear(x, z, this.reach).map((e) => ({ e, d: city.onEdge(e, x, z).dist })).sort((a, b) => a.d - b.d)
    const blocks = city.blocksNear(x, z, this.reach)
    const nodes = [...new Set(edges.flatMap(({ e }) => [e.a, e.b]))]
    const close = edges.filter((q) => q.d < NEAR).map((q) => q.e)
    const jobs = interleave([
      blocks.flatMap((b) => this.blockJobs(b, x, z)), edges.flatMap(({ e }) => this.edgeJobs(e)), nodes.map((id) => this.nodeJob(id)),
      city.blocksNear(x, z, NEAR).map((b) => this.signJob(b)), close.map((e) => this.cableJob(e)), city.blocksNear(x, z, TUFTS).flatMap((b) => this.tuftJobs(b, x, z)),
    ])
    const keep = new Set(jobs.map((j) => j.key))
    for (const [k, u] of this.units) if (!keep.has(k)) this.drop(k, u)
    this.queue = jobs.filter((j) => !this.units.has(j.key))
    this.relight()
  }
  private drop(key: string, u: Unit) {
    for (const m of u.meshes) { this.root.remove(m); m.geometry.dispose() }
    this.forest.pool.remove(u.trees)
    for (const t of u.things) { this.kiosks.delete(t); this.shelters.delete(t); this.bins.delete(t) }
    this.furniture.pool.remove(u.things)
    for (const t of [...u.things, ...u.trees]) this.hidden.delete(t)
    this.solids.remove(u.boxes)
    this.units.delete(key)
  }
  private work() {
    if (!this.queue.length) return
    const t0 = performance.now()
    let n = 0
    while (n < this.queue.length && performance.now() - t0 < BUDGET_MS) {
      const j = this.queue[n++]
      const u = j.build()
      this.units.set(j.key, u)
      if (this.stage) this.clearStage(u)
    }
    this.queue = this.queue.slice(n)
    if (!this.queue.length) this.relight()
  }
  private relight() {
    this.lit = [...this.units.values()].flatMap((u) => u.lamps).filter((l) => Math.hypot(l.x - this.x, l.z - this.z) < GLOW_REACH).map(lampGlow)
  }
}

const VIEW = new THREE.Matrix4()
function clearStart(city: City, p: Planting, thing: (t: Item) => Box[], tree: (t: Item) => Box[]): Planting {
  const gone = p.trees.filter((t) => atStart(city, t, tree(t)))
  const at = (t: Vec2, q: Vec2) => Math.hypot(t.x - q.x, t.z - q.z) < 0.5
  return { ...p, things: p.things.filter((t) => !atStart(city, t, thing(t))), trees: p.trees.filter((t) => !gone.includes(t)), tufts: p.tufts.filter((t) => !gone.some((q) => at(t, q))) }
}
const interleave = <T,>(lists: T[][]): T[] => {
  const out: T[] = []
  const n = Math.max(...lists.map((l) => l.length))
  for (let i = 0; i < n; i++) for (const l of lists) if (i < l.length) out.push(l[i])
  return out
}

export function createStreets(city: City, skip: ReadonlySet<number> = new Set(), fixed: readonly Box[] = []): Streets {
  const streetName = createNames(city)
  const s = new Streamer(city, streetName, skip)
  s.solids.add(fixed)
  return { root: s.root, kiosks: s.kiosks, shelters: s.shelters, bins: s.bins, update: (f) => s.update(f), glows: () => s.glows(), streetName, makeRoom: (stage) => s.makeRoom(stage), solids: (x, z, r) => s.solids.near(x, z, r) }
}
