import * as THREE from 'three'

/** What the surface does in the vehicle shader. */
export const KIND = { none: 0, lamp: 1, cabin: 2, sign: 3, head: 4, tail: 5, turn: 6, reverse: 7, red: 8, blue: 9 } as const
export type Kind = (typeof KIND)[keyof typeof KIND]
export interface Look { color?: THREE.ColorRepresentation; paint?: number; rough?: number; metal?: number; kind?: Kind }
/** Atlas cell: u, v, width, height. */
export type Cell = readonly [number, number, number, number]

const WHITE: Cell = [0.9985, 0.9985, 0, 0]
const m3 = new THREE.Matrix3()
const v = new THREE.Vector3()

/** Merges loose parts into a single geometry with the material written into the vertices. */
export class Soup {
  private pos: number[] = []
  private nor: number[] = []
  private uv: number[] = []
  private col: number[] = []
  private mat: number[] = []
  private index: number[] = []

  get triangles() { return this.index.length / 3 }

  add(g: THREE.BufferGeometry, look: Look = {}, m: THREE.Matrix4 = new THREE.Matrix4(), cell: Cell = WHITE): this {
    const base = this.pos.length / 3
    const [p, n, t] = [g.attributes.position, g.attributes.normal, g.attributes.uv]
    const c = new THREE.Color(look.color ?? '#fff')
    const mat = [look.paint ?? 0, look.rough ?? 0.7, look.metal ?? 0, (look.kind ?? 0) / 10].map((x) => Math.round(x * 255))
    m3.getNormalMatrix(m)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m)
      this.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyMatrix3(m3).normalize()
      this.nor.push(v.x, v.y, v.z)
      this.uv.push(cell[0] + (t ? t.getX(i) : 0) * cell[2], cell[1] + (t ? t.getY(i) : 0) * cell[3])
      this.col.push(c.r * 255, c.g * 255, c.b * 255)
      this.mat.push(...mat)
    }
    const flip = m.determinant() < 0
    const count = g.index ? g.index.count : p.count
    for (let i = 0; i < count; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => base + (g.index ? g.index.getX(i + k) : i + k))
      this.index.push(a, flip ? d : b, flip ? b : d)
    }
    return this
  }

  append(o: Soup): this {
    const base = this.pos.length / 3
    for (const k of ['pos', 'nor', 'uv', 'col', 'mat'] as const) for (const x of o[k]) this[k].push(x)
    for (const i of o.index) this.index.push(i + base)
    return this
  }

  /** Shrinks the mesh by snapping vertices to a grid. `seams` respects the texture seams. */
  coarse(cell: number, seams: boolean): Soup {
    const out = new Soup()
    const spots = new Map<number, number>()
    const [kinds, verts] = [new Map<number, number>(), new Map<number, number>()]
    const at: number[] = [] // vertex that sets the position of each spot
    const id = (m: Map<number, number>, k: number) => { const old = m.get(k); if (old !== undefined) return old; m.set(k, m.size); return m.size - 1 }
    const to: number[] = []
    for (let i = 0; i < this.pos.length / 3; i++) {
      const grid = (q: number) => Math.round(q / cell) + 4096
      const tilt = (q: number) => Math.round(q * 1.4) + 1
      const spot = id(spots, (grid(this.pos[i * 3]) * 8192 + grid(this.pos[i * 3 + 1])) * 8192 + grid(this.pos[i * 3 + 2]))
      if (spot === at.length) at.push(i)
      const normal = (tilt(this.nor[i * 3]) * 3 + tilt(this.nor[i * 3 + 1])) * 3 + tilt(this.nor[i * 3 + 2])
      let key = id(kinds, (((spot * 27 + normal) * 256 + this.mat[i * 4]) * 256 + this.mat[i * 4 + 3]) * 8 + (this.col[i * 3] >> 5))
      if (seams) key = (key * 4096 + Math.round(this.uv[i * 2] * 24) + 2048) * 4096 + Math.round(this.uv[i * 2 + 1] * 24) + 2048
      let k = verts.get(key)
      if (k === undefined) {
        k = out.pos.length / 3
        verts.set(key, k)
        out.pos.push(...this.pos.slice(at[spot] * 3, at[spot] * 3 + 3))
        out.nor.push(...this.nor.slice(i * 3, i * 3 + 3))
        out.uv.push(...this.uv.slice(i * 2, i * 2 + 2))
        out.col.push(...this.col.slice(i * 3, i * 3 + 3))
        out.mat.push(...this.mat.slice(i * 4, i * 4 + 4))
      }
      to.push(k)
    }
    const seen = new Set<number>()
    const same = (a: number, b: number) => [0, 1, 2].every((k) => out.pos[a * 3 + k] === out.pos[b * 3 + k])
    for (let i = 0; i < this.index.length; i += 3) {
      const [a, b, c] = [to[this.index[i]], to[this.index[i + 1]], to[this.index[i + 2]]]
      if (same(a, b) || same(b, c) || same(a, c)) continue
      const [low, high] = [Math.min(a, b, c), Math.max(a, b, c)]
      const face = (low * 131072 + (a + b + c - low - high)) * 131072 + high
      if (seen.has(face)) continue
      seen.add(face)
      out.index.push(a, b, c)
    }
    return out
  }

  /** Moves the texture color to the vertices: the far version has no map. */
  bake(sample: (u: number, v: number) => [number, number, number]): Soup {
    for (let i = 0; i < this.uv.length / 2; i++) {
      const s = sample(this.uv[i * 2], this.uv[i * 2 + 1])
      for (let k = 0; k < 3; k++) this.col[i * 3 + k] *= s[k]
    }
    return this
  }

  move(fn: (x: number, y: number, z: number) => [number, number, number]): Soup {
    for (let i = 0; i < this.pos.length; i += 3) [this.pos[i], this.pos[i + 1], this.pos[i + 2]] = fn(this.pos[i], this.pos[i + 1], this.pos[i + 2])
    return this
  }
  each(fn: (x: number, y: number, z: number, kind: number, i: number) => void) {
    for (let i = 0; i < this.pos.length / 3; i++) fn(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2], Math.round((this.mat[i * 4 + 3] / 255) * 10), i)
  }
  uvAt(i: number): [number, number] { return [this.uv[i * 2], this.uv[i * 2 + 1]] }
  colorAt(i: number): [number, number, number] { return [this.col[i * 3] / 255, this.col[i * 3 + 1] / 255, this.col[i * 3 + 2] / 255] }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('aCol', new THREE.Uint8BufferAttribute(this.col.map((x) => Math.min(255, Math.round(x))), 3, true))
    g.setAttribute('aMat', new THREE.Uint8BufferAttribute(this.mat, 4, true))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}
