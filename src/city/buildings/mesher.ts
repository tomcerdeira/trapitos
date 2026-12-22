/** Geometría lista para la placa: un arreglo por atributo. */
export interface MeshData { pos: Float32Array; nrm: Int8Array; fuv: Float32Array; dim: Uint16Array; a: Uint8Array; b: Uint8Array; c: Uint8Array; d: Uint8Array; index: Uint32Array | Uint16Array; radius: number; y: number }

export interface Look { style: number; layer: number; seed: number; face: number; color: number; bays: number; trim: number; flags: number; door: number; garage: number; dirt: number; floors: number; w: number; h: number; ground: number; floor: number }
type V3 = readonly [number, number, number]

const grow = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array | Uint32Array>(a: T, n: number): T => {
  if (n <= a.length) return a
  const b = new (a.constructor as new (n: number) => T)(Math.max(n, a.length * 2))
  b.set(a as never)
  return b
}
const cm = (v: number) => Math.min(65535, Math.max(0, Math.round(v * 100)))

/** Junta cuadriláteros con los datos de su lote. Los buffers se reusan entre manzanas. */
export class Mesher {
  count = 0
  tris = 0
  private pos = new Float32Array(3 * 8192)
  private nrm = new Int8Array(4 * 8192)
  private fuv = new Float32Array(2 * 8192)
  private dim = new Uint16Array(4 * 8192)
  private at = new Uint8Array(16 * 8192)
  private index = new Uint32Array(3 * 8192)
  private look = new Uint8Array(16)
  private size = new Uint16Array(4)
  ox = 0
  oz = 0

  reset() { this.count = 0; this.tris = 0; this.ox = 0; this.oz = 0 }
  set(l: Look) {
    const { look, size } = this
    look[0] = l.style; look[1] = l.layer; look[2] = l.seed; look[3] = l.face
    look[4] = l.color >> 16; look[5] = l.color >> 8; look[6] = l.color; look[7] = Math.min(255, l.bays)
    look[8] = l.trim >> 16; look[9] = l.trim >> 8; look[10] = l.trim; look[11] = l.flags
    look[12] = l.door; look[13] = l.garage; look[14] = l.dirt; look[15] = l.floors
    size[0] = cm(l.w); size[1] = cm(l.h); size[2] = cm(l.ground); size[3] = cm(l.floor)
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const i = this.count++
    if (i * 3 + 3 > this.pos.length) {
      this.pos = grow(this.pos, i * 6); this.nrm = grow(this.nrm, i * 8); this.fuv = grow(this.fuv, i * 4); this.dim = grow(this.dim, i * 8); this.at = grow(this.at, i * 32)
    }
    const { pos, nrm, fuv } = this
    pos[i * 3] = x + this.ox; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + this.oz
    nrm[i * 4] = nx * 127; nrm[i * 4 + 1] = ny * 127; nrm[i * 4 + 2] = nz * 127
    fuv[i * 2] = u; fuv[i * 2 + 1] = v
    this.dim.set(this.size, i * 4)
    this.at.set(this.look, i * 16)
    return i
  }
  tri(a: number, b: number, c: number) {
    const k = this.tris++ * 3
    this.index = grow(this.index, k + 3)
    this.index[k] = a; this.index[k + 1] = b; this.index[k + 2] = c
  }
  /** Cuatro puntos en sentido antihorario vistos de afuera. */
  quad(p: V3, q: V3, r: V3, s: V3, n: V3, uv: readonly number[]) {
    const a = this.vert(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1])
    this.vert(q[0], q[1], q[2], n[0], n[1], n[2], uv[2], uv[3])
    this.vert(r[0], r[1], r[2], n[0], n[1], n[2], uv[4], uv[5])
    this.vert(s[0], s[1], s[2], n[0], n[1], n[2], uv[6], uv[7])
    this.tri(a, a + 1, a + 2)
    this.tri(a, a + 2, a + 3)
  }
  /** Caja con frente hacia (nx, nz), apoyada en y0. Sin tapa de abajo. */
  box(cx: number, cz: number, nx: number, nz: number, w: number, d: number, y0: number, y1: number) {
    const [tx, tz] = [nz, -nx]
    const p = (u: number, v: number, y: number): V3 => [cx + tx * u + nx * v, y, cz + tz * u + nz * v]
    const [a, b] = [w / 2, d / 2]
    const side = (u0: number, v0: number, u1: number, v1: number, n: V3, l: number) => this.quad(p(u0, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v0, y1), n, [0, y0, l, y0, l, y1, 0, y1])
    side(-a, b, a, b, [nx, 0, nz], w)
    side(a, b, a, -b, [tx, 0, tz], d)
    side(a, -b, -a, -b, [-nx, 0, -nz], w)
    side(-a, -b, -a, b, [-tx, 0, -tz], d)
    this.quad(p(-a, b, y1), p(a, b, y1), p(a, -b, y1), p(-a, -b, y1), [0, 1, 0], [0, 0, w, 0, w, d, 0, d])
  }
  cylinder(cx: number, cz: number, r: number, y0: number, y1: number, n: number) {
    const ring = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI * 2; const [c, s] = [Math.sin(t), Math.cos(t)]; const u = t * r; return [this.vert(cx + c * r, y0, cz + s * r, c, 0, s, u, y0), this.vert(cx + c * r, y1, cz + s * r, c, 0, s, u, y1)] })
    const top = this.vert(cx, y1 + r * 0.22, cz, 0, 1, 0, 0, 0)
    const lid = ring.map((_, i) => { const t = (i / n) * Math.PI * 2; return this.vert(cx + Math.sin(t) * r, y1, cz + Math.cos(t) * r, Math.sin(t) * 0.4, 0.9, Math.cos(t) * 0.4, Math.sin(t), Math.cos(t)) })
    for (let i = 0; i < n; i++) { this.tri(ring[i][0], ring[i + 1][0], ring[i + 1][1]); this.tri(ring[i][0], ring[i + 1][1], ring[i][1]); this.tri(top, lid[i], lid[i + 1]) }
  }

  finish(): MeshData {
    const n = this.count
    const part = (o: number) => { const out = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = this.at[i * 16 + o + k]; return out }
    let [r, y] = [0, 0]
    for (let i = 0; i < n; i++) { r = Math.max(r, Math.hypot(this.pos[i * 3], this.pos[i * 3 + 2])); y = Math.max(y, this.pos[i * 3 + 1]) }
    const index = n < 65536 ? Uint16Array.from(this.index.subarray(0, this.tris * 3)) : this.index.slice(0, this.tris * 3)
    return { pos: this.pos.slice(0, n * 3), nrm: this.nrm.slice(0, n * 4), fuv: this.fuv.slice(0, n * 2), dim: this.dim.slice(0, n * 4), a: part(0), b: part(4), c: part(8), d: part(12), index, radius: r, y }
  }
}
export const buffersOf = (m: MeshData): ArrayBuffer[] => [m.pos, m.nrm, m.fuv, m.dim, m.a, m.b, m.c, m.d, m.index].map((x) => x.buffer as ArrayBuffer)
