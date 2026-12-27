import * as THREE from 'three'
import { atOnce } from '../core/spread'

export const KIND = { none: 0, lamp: 1, cabin: 2, sign: 3, head: 4, tail: 5, turn: 6, reverse: 7, red: 8, blue: 9, steering: 10 } as const
export type Kind = (typeof KIND)[keyof typeof KIND]
export interface Look { color?: THREE.ColorRepresentation; paint?: number; rough?: number; metal?: number; kind?: Kind }
export type Cell = readonly [number, number, number, number]

const WHITE: Cell = [0.9985, 0.9985, 0, 0]
const m3 = new THREE.Matrix3()
const v = new THREE.Vector3()

const STEP = 1500

export class Soup {
  private pos: number[] = []
  private nor: number[] = []
  private uv: number[] = []
  private col: number[] = []
  private mat: number[] = []
  private index: number[] = []

  get vertices() { return this.pos.length / 3 }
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
      const [a, b, d] = g.index ? [base + g.index.getX(i), base + g.index.getX(i + 1), base + g.index.getX(i + 2)] : [base + i, base + i + 1, base + i + 2]
      this.index.push(a, flip ? d : b, flip ? b : d)
    }
    return this
  }

  append(o: Soup): this { return atOnce(this.join(o)) }
  *join(o: Soup): Generator<void, this> {
    const base = this.pos.length / 3
    for (const k of ['pos', 'nor', 'uv', 'col', 'mat'] as const) {
      const [from, to] = [o[k], this[k]]
      for (let i = 0; i < from.length; i++) to.push(from[i])
      yield
    }
    for (const i of o.index) this.index.push(i + base)
    return this
  }

  coarse(cell: number, seams: boolean): Soup { return atOnce(this.coarsen(cell, seams)) }
  *coarsen(cell: number, seams: boolean): Generator<void, Soup> {
    const out = new Soup()
    const spots = new Map<number, number>()
    const [kinds, verts] = [new Map<number, number>(), new Map<number, number>()]
    const at: number[] = []
    const id = (m: Map<number, number>, k: number) => { const old = m.get(k); if (old !== undefined) return old; m.set(k, m.size); return m.size - 1 }
    const to: number[] = []
    for (let i = 0; i < this.pos.length / 3; i++) {
      if (i % STEP === STEP - 1) yield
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
        const [s, j, q] = [at[spot] * 3, i * 3, i * 4]
        out.pos.push(this.pos[s], this.pos[s + 1], this.pos[s + 2])
        out.nor.push(this.nor[j], this.nor[j + 1], this.nor[j + 2])
        out.uv.push(this.uv[i * 2], this.uv[i * 2 + 1])
        out.col.push(this.col[j], this.col[j + 1], this.col[j + 2])
        out.mat.push(this.mat[q], this.mat[q + 1], this.mat[q + 2], this.mat[q + 3])
      }
      to.push(k)
    }
    const seen = new Set<number>()
    const same = (a: number, b: number) => out.pos[a * 3] === out.pos[b * 3] && out.pos[a * 3 + 1] === out.pos[b * 3 + 1] && out.pos[a * 3 + 2] === out.pos[b * 3 + 2]
    for (let i = 0; i < this.index.length; i += 3) {
      if (i % (STEP * 3) === 0) yield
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
