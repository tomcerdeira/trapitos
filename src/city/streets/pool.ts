import * as THREE from 'three'
import { LENSES, type Lens, herds, layerOf } from '../../look/lens'

export interface Lod { geometry: number; until: number }
/** Cosa sembrada: `kind` indexa la tabla de niveles del Pool. */
export interface Item { kind: number; x: number; y: number; z: number; turn: number; sx: number; sy: number; tint: number }
interface Live extends Item { id: number; level: number }

const REBASE = 1500
const SLICE = 900
/** Lo que el viento mueve una copa fuera de su esfera. */
const SWAY = 0.5
/** En el agua no se distingue nada más chico que esto. */
const MIRROR_MIN = 0.9
const m = new THREE.Matrix4()
const q = new THREE.Quaternion()
const at = new THREE.Vector3()
const size = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

/** Las copias de una geometría que ve una cámara. */
class Copies {
  readonly mesh: THREE.InstancedMesh
  private room = 32
  private n = 0
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, depth: THREE.Material | undefined, lens: Lens) {
    this.mesh = new THREE.InstancedMesh(geometry, material, this.room)
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.room * 3), 3)
    if (depth) this.mesh.customDepthMaterial = depth
    this.mesh.layers.set(layerOf(lens))
    this.mesh.frustumCulled = this.mesh.visible = false
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.count = 0
  }
  push(matrices: Float32Array, id: number, tint: number) {
    if (this.n === this.room) this.grow()
    const to = this.mesh.instanceMatrix.array
    for (let k = 0, a = this.n * 16, b = id * 16; k < 16; k++) to[a + k] = matrices[b + k]
    this.mesh.instanceColor!.array.fill(tint, this.n * 3, this.n * 3 + 3)
    this.n++
  }
  private grow() {
    this.room *= 2
    const wider = (a: THREE.InstancedBufferAttribute) => { const b = new Float32Array(this.room * a.itemSize); b.set(a.array); return new THREE.InstancedBufferAttribute(b, a.itemSize) }
    this.mesh.instanceMatrix = wider(this.mesh.instanceMatrix)
    this.mesh.instanceColor = wider(this.mesh.instanceColor!)
  }
  flush() {
    this.mesh.count = this.n
    this.mesh.visible = this.n > 0
    if (this.n) for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true }
    this.n = 0
  }
}

/** Miles de cosas repetidas: cada una con su nivel de detalle y su recorte por cámara. `far`: también dan sombra lejos. */
export class Pool {
  readonly root = new THREE.Group()
  private sets = new Map<Lens, Copies[]>()
  private kinds: { levels: Lod[]; center: THREE.Vector3; radius: number }[] = []
  private live: Live[] = []
  private free: number[]
  private cursor = 0
  private drawScale = 1
  private matrices: Float32Array
  /** Centro y radio de cada una, en metros desde `root`. */
  private balls: Float32Array
  private tints: Float32Array
  /** Geometría a la vista, o -1. */
  private shown: Int16Array

  constructor(capacity: number, private geometries: THREE.BufferGeometry[], material: THREE.Material, far: boolean, depth?: THREE.Material) {
    this.free = Array.from({ length: capacity }, (_, i) => capacity - 1 - i)
    this.matrices = new Float32Array(capacity * 16)
    this.balls = new Float32Array(capacity * 4)
    this.tints = new Float32Array(capacity)
    this.shown = new Int16Array(capacity).fill(-1)
    for (const g of geometries) g.computeBoundingSphere()
    for (const lens of LENSES) {
      if (lens === 'shadow2' && !far) continue
      const set = geometries.map((g) => new Copies(g, material, depth, lens))
      this.sets.set(lens, set)
      this.root.add(...set.map((c) => c.mesh))
    }
    herds.add(this)
  }
  define(levels: Lod[]): number {
    const spheres = levels.map((l) => this.geometries[l.geometry].boundingSphere!)
    const { center } = spheres[0]
    return this.kinds.push({ levels, center, radius: Math.max(...spheres.map((s) => s.center.distanceTo(center) + s.radius)) }) - 1
  }
  get size(): number { return this.live.length }
  scale(v: number) { this.drawScale = v }

  add(items: readonly Item[]): Live[] {
    return items.flatMap((it) => {
      const id = this.free.pop()
      if (id === undefined) return []
      const l: Live = { ...it, id, level: -1 }
      this.place(l)
      this.tints[id] = it.tint
      this.live.push(l)
      return [l]
    })
  }
  remove(items: readonly Live[]) {
    if (!items.length) return
    const gone = new Set(items)
    for (const l of items) { this.shown[l.id] = -1; this.free.push(l.id) }
    this.live = this.live.filter((l) => !gone.has(l))
  }
  private place(l: Live) {
    const o = this.root.position
    const { center, radius } = this.kinds[l.kind]
    m.compose(at.set(l.x - o.x, l.y, l.z - o.z), q.setFromAxisAngle(UP, l.turn), size.set(l.sx, l.sy, l.sx)).toArray(this.matrices, l.id * 16)
    at.copy(center).applyMatrix4(m).toArray(this.balls, l.id * 4)
    this.balls[l.id * 4 + 3] = radius * Math.max(l.sx, l.sy)
  }
  gather(lens: Lens, { planes }: THREE.Frustum) {
    const set = this.sets.get(lens)
    if (!set) return
    const { balls, shown } = this
    const o = this.root.position
    const p = planes.flatMap(({ normal: n, constant }) => [n.x, n.y, n.z, constant + n.dot(o) + SWAY])
    const min = lens === 'mirror' ? MIRROR_MIN : 0
    each: for (const { id } of this.live) {
      const g = shown[id]
      const i = id * 4
      if (g < 0 || balls[i + 3] < min) continue
      for (let k = 0; k < 24; k += 4) if (p[k] * balls[i] + p[k + 1] * balls[i + 1] + p[k + 2] * balls[i + 2] + p[k + 3] < -balls[i + 3]) continue each
      set[g].push(this.matrices, id, this.tints[id])
    }
    for (const c of set) c.flush()
  }
  update(x: number, z: number, all: boolean) {
    const o = this.root.position
    if (Math.hypot(x - o.x, z - o.z) > REBASE) {
      o.set(Math.round(x), 0, Math.round(z))
      for (const l of this.live) this.place(l)
    }
    const n = all ? this.live.length : Math.min(SLICE, this.live.length)
    for (let i = 0; i < n; i++) {
      this.cursor = (this.cursor + 1) % this.live.length
      this.refresh(this.live[this.cursor], x, z)
    }
  }
  private refresh(l: Live, x: number, z: number) {
    const d = Math.hypot(l.x - x, l.z - z) / this.drawScale
    const { levels } = this.kinds[l.kind]
    let next = levels.findIndex((v, i) => d < v.until * (i === l.level ? 1.06 : 1))
    if (next < 0) next = levels.length
    if (next === l.level) return
    l.level = next
    this.shown[l.id] = levels[next]?.geometry ?? -1
  }
}
export type Placed = ReturnType<Pool['add']>
