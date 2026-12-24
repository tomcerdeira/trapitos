import * as THREE from 'three'

// Shape of the player's torso as it is worn now, in the units of the body mesh: x to his left, y backward, z up.
// Collars, lapels, pockets, the chain and the pouch use it to lie on the cloth and to move with it.

export const METER = 1 / 0.7862
const LOOSE = 0.0125
const REACH = 0.235
const NEAR = 5

const loose = new WeakMap<THREE.BufferAttribute | THREE.InterleavedBufferAttribute, ReadonlySet<number>>()
/** Small separate bits of the model, like the ribbon that ties the vest. The uv attribute names the model, whatever its shape. */
export function ribbon(g: THREE.BufferGeometry): ReadonlySet<number> {
  const known = loose.get(g.attributes.uv)
  if (known) return known
  const p = g.attributes.position, index = g.index!
  const parent = Array.from({ length: p.count }, (_, i) => i)
  const root = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const places = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const place = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join()
    parent[root(i)] = root(places.get(place) ?? i)
    places.set(place, i)
  }
  for (let i = 0; i < index.count; i += 3) for (const k of [1, 2]) parent[root(index.getX(i))] = root(index.getX(i + k))
  const size = new Map<number, number>()
  for (let i = 0; i < p.count; i++) size.set(root(i), (size.get(root(i)) ?? 0) + 1)
  const found = new Set(parent.flatMap((_, i) => size.get(root(i))! < p.count / 20 ? [i] : []))
  loose.set(g.attributes.uv, found)
  return found
}

/** Depth of the torso seen along one axis, smoothed so that nothing laid on it falls into a fold. */
class Relief {
  private cells: Float32Array
  private nu: number
  private nv: number
  constructor(private u0: number, u1: number, private v0: number, v1: number) {
    this.nu = Math.round((u1 - u0) / LOOSE) + 1
    this.nv = Math.round((v1 - v0) / LOOSE) + 1
    this.cells = new Float32Array(this.nu * this.nv).fill(-Infinity)
  }
  /** Points come as [u, v, depth], with more depth closer to the eye. */
  triangle(a: readonly number[], b: readonly number[], c: readonly number[]) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if (Math.abs(area) < 1e-9) return
    const range = (k: 0 | 1, from: number, n: number) => [Math.max(0, Math.ceil((Math.min(a[k], b[k], c[k]) - from) / LOOSE)), Math.min(n - 1, Math.floor((Math.max(a[k], b[k], c[k]) - from) / LOOSE))]
    const [i0, i1] = range(0, this.u0, this.nu), [j0, j1] = range(1, this.v0, this.nv)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [u, v] = [this.u0 + i * LOOSE, this.v0 + j * LOOSE]
      const p = ((b[0] - u) * (c[1] - v) - (c[0] - u) * (b[1] - v)) / area
      const q = ((c[0] - u) * (a[1] - v) - (a[0] - u) * (c[1] - v)) / area
      if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue
      const o = j * this.nu + i
      this.cells[o] = Math.max(this.cells[o], p * a[2] + q * b[2] + (1 - p - q) * c[2])
    }
  }
  private pass(rule: (around: number[], own: number) => number) {
    const from = this.cells.slice()
    for (let j = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++) {
      const around: number[] = []
      for (let y = Math.max(0, j - 1); y <= Math.min(this.nv - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(this.nu - 1, i + 1); x++) { const d = from[y * this.nu + x]; if (d > -Infinity) around.push(d) }
      const own = from[j * this.nu + i]
      if (around.length) this.cells[j * this.nu + i] = rule(around, own)
    }
  }
  settle(low: number, fill: number) {
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    this.cells.forEach((d, i) => { if (d < low) this.cells[i] = -Infinity })
    for (let i = 0; i < fill; i++) this.pass((l, own) => own > -Infinity ? own : mean(l))
    this.pass((l, own) => own > -Infinity ? Math.max(...l) * 0.5 + own * 0.5 : own)
    for (let i = 0; i < 2; i++) this.pass((l, own) => own > -Infinity ? mean(l) : own)
  }
  at(u: number, v: number): number {
    const [x, y] = [(u - this.u0) / LOOSE, (v - this.v0) / LOOSE]
    if (x < 0 || y < 0 || x > this.nu - 1 || y > this.nv - 1) return -Infinity
    const [i, j] = [Math.min(this.nu - 2, Math.floor(x)), Math.min(this.nv - 2, Math.floor(y))]
    const [fx, fy] = [x - i, y - j]
    const o = j * this.nu + i
    const [a, b, c, d] = [this.cells[o], this.cells[o + 1], this.cells[o + this.nu], this.cells[o + this.nu + 1]]
    if (Math.min(a, b, c, d) === -Infinity) return Math.max(a, b, c, d)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
  }
}

export class Surface {
  private front = new Relief(-REACH, REACH, 0.05, 1.01)
  private back = new Relief(-REACH, REACH, 0.05, 1.01)
  private top = new Relief(-REACH, REACH, -0.25, 0.25)
  private torso: number[] = []
  private layers: (THREE.BufferAttribute | THREE.InterleavedBufferAttribute)[] = []

  constructor(private body: THREE.SkinnedMesh, layers: readonly THREE.BufferGeometry[] = []) {
    const g = body.geometry, bits = ribbon(g)
    const p = g.attributes.position, index = g.index!
    const inside = (i: number) => Math.abs(p.getX(i)) < 0.26 && p.getZ(i) > 0.02 && !bits.has(i)
    for (let i = 0; i < p.count; i++) if (inside(i)) this.torso.push(i)
    this.scan(p, index, inside)
    for (const { attributes, index } of layers) { this.scan(attributes.position, index!, () => true); this.layers.push(attributes.position) }
    this.front.settle(0.062, 7)
    this.back.settle(0.05, 2)
    this.top.settle(0.8, 0)
  }

  private scan(p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, index: THREE.BufferAttribute, inside: (i: number) => boolean) {
    for (let i = 0; i < index.count; i += 3) {
      const v = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      if (!v.every(inside)) continue
      const [a, b, c] = v.map((k) => [p.getX(k), p.getY(k), p.getZ(k)])
      this.front.triangle([a[0], a[2], -a[1]], [b[0], b[2], -b[1]], [c[0], c[2], -c[1]])
      this.back.triangle([a[0], a[2], a[1]], [b[0], b[2], b[1]], [c[0], c[2], c[1]])
      this.top.triangle(a, b, c)
    }
  }

  /** The chest at a given place, seen from the front. */
  chest(x: number, z: number, lift = 0): THREE.Vector3 { return new THREE.Vector3(x, -this.front.at(x, z) - lift, z) }

  /** Moves a point out of the body by the shortest way, until it is `lift` above the cloth. */
  clear(p: THREE.Vector3, lift: number): THREE.Vector3 {
    const ways: [number, 'y' | 'z', number][] = [
      [this.front.at(p.x, p.z) + p.y + lift, 'y', -1],
      [this.back.at(p.x, p.z) - p.y + lift, 'y', 1],
      [this.top.at(p.x, p.y) - p.z + lift, 'z', 1],
    ]
    if (ways.some(([deep]) => deep <= 0)) return p
    const [deep, axis, sign] = ways.reduce((a, b) => a[0] < b[0] ? a : b)
    p[axis] += deep * sign
    return p
  }

  /** Distance from the spine to the cloth at one height, for things that go around the waist. */
  girth(angle: number, z: number): number {
    const p = this.body.geometry.attributes.position
    const [s, c] = [Math.sin(angle), -Math.cos(angle)]
    let out = 0
    const reach = (x: number, y: number, h: number) => {
      const along = x * s + y * c
      if (Math.abs(h - z) < 0.1 && along > 0 && Math.abs(x * c - y * s) < 0.06) out = Math.max(out, along)
    }
    for (const i of this.torso) reach(p.getX(i), p.getY(i), p.getZ(i))
    for (const l of this.layers) for (let i = 0; i < l.count; i++) reach(l.getX(i), l.getY(i), l.getZ(i))
    return out
  }

  /** Copies bones and sleeve folds of the nearest cloth to every vertex. Vertices of one `part` move as one. */
  dress(g: THREE.BufferGeometry, part?: (i: number) => THREE.Vector3): THREE.BufferGeometry {
    const src = this.body.geometry
    const { skinIndex, skinWeight } = src.attributes
    const morphs = src.morphAttributes.position ?? []
    const p = g.attributes.position
    const joints = new Uint16Array(p.count * 4), weights = new Float32Array(p.count * 4)
    const folds = morphs.map(() => new Float32Array(p.count * 3))
    const v = new THREE.Vector3()
    let last: THREE.Vector3 | null = null
    for (let i = 0; i < p.count; i++) {
      const anchor = part?.(i)
      if (anchor && anchor === last) {
        joints.copyWithin(i * 4, i * 4 - 4, i * 4)
        weights.copyWithin(i * 4, i * 4 - 4, i * 4)
        for (const f of folds) f.copyWithin(i * 3, i * 3 - 3, i * 3)
        continue
      }
      last = anchor ?? null
      const near = this.nearest(anchor ?? v.fromBufferAttribute(p, i))
      const bones = new Map<number, number>()
      for (const [k, w] of near) {
        for (let j = 0; j < 4; j++) { const b = skinIndex.getComponent(k, j); bones.set(b, (bones.get(b) ?? 0) + skinWeight.getComponent(k, j) * w) }
        morphs.forEach((m, n) => { folds[n][i * 3] += m.getX(k) * w; folds[n][i * 3 + 1] += m.getY(k) * w; folds[n][i * 3 + 2] += m.getZ(k) * w })
      }
      const top = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4)
      const sum = top.reduce((a, [, w]) => a + w, 0)
      top.forEach(([b, w], j) => { joints[i * 4 + j] = b; weights[i * 4 + j] = w / sum })
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
    g.morphTargetsRelative = true
    g.morphAttributes.position = folds.map((f) => new THREE.BufferAttribute(f, 3))
    return g
  }
  private nearest(v: THREE.Vector3): [number, number][] {
    const p = this.body.geometry.attributes.position
    const best: [number, number][] = []
    for (const i of this.torso) {
      const d = (p.getX(i) - v.x) ** 2 + (p.getY(i) - v.y) ** 2 + (p.getZ(i) - v.z) ** 2
      if (best.length === NEAR && d >= best[NEAR - 1][1]) continue
      best.push([i, d])
      best.sort((a, b) => a[1] - b[1])
      best.length = Math.min(best.length, NEAR)
    }
    const total = best.reduce((a, [, d]) => a + 1 / (d + 1e-5), 0)
    return best.map(([i, d]) => [i, 1 / (d + 1e-5) / total])
  }

  /** A hidden and empty mesh that bends with the body, ready for a dressed geometry. */
  hang(material: THREE.Material): THREE.SkinnedMesh {
    const g = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['skinIndex', 4], ['skinWeight', 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute([], size))
    const o = new THREE.SkinnedMesh(g, material)
    o.visible = false
    o.bindMode = this.body.bindMode
    o.bind(this.body.skeleton, this.body.bindMatrix)
    o.frustumCulled = false
    o.receiveShadow = true
    return o
  }
}
