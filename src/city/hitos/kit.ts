import * as THREE from 'three'
import type { Species } from '../streets/zone'
import { BRILLO_MAX, type Clave, PASO, material } from './materiales'

/** Color, roughness, metal and own light (night only). */
export interface Pintura { c: THREE.Color; r: number; m: number; g: THREE.Color | null }
export const pintura = (color: THREE.ColorRepresentation, r = 0.75, m = 0, luz?: THREE.ColorRepresentation, fuerza = 1): Pintura =>
  ({ c: new THREE.Color(color), r, m, g: luz === undefined ? null : new THREE.Color(luz).multiplyScalar(fuerza) })
export type P3 = readonly [number, number, number]
export type P2 = readonly [number, number]
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export const BLANCO = pintura('#fff', 1)

export interface Arbol { x: number; y: number; z: number; h: number; tipo: Species; giro: number }

class Malla {
  p = new Float32Array(3 * 4096)
  n = new Int16Array(4 * 4096)
  t = new Float32Array(2 * 4096)
  c = new Uint16Array(4 * 4096)
  g = new Uint16Array(4 * 4096)
  s = new Uint8Array(4 * 4096)
  i = new Uint32Array(8192)
  nv = 0
  ni = 0
  private grow() {
    const twice = <T extends Float32Array | Int16Array | Uint16Array | Uint8Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b }
    this.p = twice(this.p); this.n = twice(this.n); this.t = twice(this.t); this.c = twice(this.c); this.g = twice(this.g); this.s = twice(this.s)
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, w: Pintura): number {
    if ((this.nv + 1) * 3 > this.p.length) this.grow()
    const k = this.nv++
    const q = k * 4
    this.p[k * 3] = x; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = z
    this.n[q] = nx * 32767; this.n[q + 1] = ny * 32767; this.n[q + 2] = nz * 32767
    this.t[k * 2] = u; this.t[k * 2 + 1] = v
    this.c[q] = Math.min(1, w.c.r) * 65535; this.c[q + 1] = Math.min(1, w.c.g) * 65535; this.c[q + 2] = Math.min(1, w.c.b) * 65535; this.c[q + 3] = 65535
    if (w.g) this.luz(k, w.g.r, w.g.g, w.g.b)
    this.s[q] = w.r * 255; this.s[q + 1] = w.m * 255
    return k
  }
  luz(k: number, r: number, g: number, b: number) {
    const f = 65535 / BRILLO_MAX
    this.g[k * 4] = Math.min(65535, this.g[k * 4] + r * f); this.g[k * 4 + 1] = Math.min(65535, this.g[k * 4 + 1] + g * f); this.g[k * 4 + 2] = Math.min(65535, this.g[k * 4 + 2] + b * f)
  }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.i.length) { const j = new Uint32Array(this.i.length * 2); j.set(this.i); this.i = j }
    this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c
  }
  geometria(): THREE.BufferGeometry {
    const { nv } = this
    const b = new THREE.BufferGeometry()
    b.setAttribute('position', new THREE.BufferAttribute(this.p.subarray(0, nv * 3), 3))
    b.setAttribute('normal', new THREE.BufferAttribute(this.n.subarray(0, nv * 4), 4, true))
    b.setAttribute('uv', new THREE.BufferAttribute(this.t.subarray(0, nv * 2), 2))
    b.setAttribute('color', new THREE.BufferAttribute(this.c.subarray(0, nv * 4), 4, true))
    b.setAttribute('brillo', new THREE.BufferAttribute(this.g.subarray(0, nv * 4), 4, true))
    b.setAttribute('pasta', new THREE.BufferAttribute(this.s.subarray(0, nv * 4), 4, true))
    b.setIndex(new THREE.BufferAttribute(this.i.subarray(0, this.ni), 1))
    return b
  }
}

/** Triangles per chunk: with fewer, the extra draw calls cost what is saved. */
const TROZO = 7000
/** Splits a mesh into neighboring chunks, so each camera draws only those it sees. */
function* trozos(g: THREE.BufferGeometry): Generator<THREE.BufferGeometry | null> {
  const indice = g.index!.array
  const p = g.getAttribute('position').array
  function* partir(t: Uint32Array): Generator<null, Uint32Array[]> {
    if (t.length <= TROZO) return [t]
    yield null
    const lado = [0, 2].map((e) => {
      let [min, max, suma] = [Infinity, -Infinity, 0]
      for (const k of t) { const v = p[indice[k * 3] * 3 + e]; min = Math.min(min, v); max = Math.max(max, v); suma += v }
      return { e, largo: max - min, medio: suma / t.length }
    }).sort((a, b) => b.largo - a.largo)[0]
    if (lado.largo < 6) return [t]
    yield null
    const antes = t.filter((k) => p[indice[k * 3] * 3 + lado.e] < lado.medio)
    const despues = t.filter((k) => p[indice[k * 3] * 3 + lado.e] >= lado.medio)
    return [...yield* partir(antes), ...yield* partir(despues)]
  }
  const listas = yield* partir(Uint32Array.from({ length: indice.length / 3 }, (_, i) => i))
  if (listas.length === 1) { g.computeBoundingSphere(); yield g; return }
  yield null
  const nuevo = new Int32Array(p.length / 3)
  for (const t of listas) {
    nuevo.fill(-1)
    const viejos: number[] = []
    const i = new Uint32Array(t.length * 3)
    t.forEach((k, n) => { for (let j = 0; j < 3; j++) { const v = indice[k * 3 + j]; if (nuevo[v] < 0) nuevo[v] = viejos.push(v) - 1; i[n * 3 + j] = nuevo[v] } })
    const b = new THREE.BufferGeometry()
    for (const [nombre, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
      const d = new (a.array.constructor as new (n: number) => Float32Array)(viejos.length * a.itemSize)
      viejos.forEach((v, n) => { for (let c = 0; c < a.itemSize; c++) d[n * a.itemSize + c] = a.array[v * a.itemSize + c] })
      b.setAttribute(nombre, new THREE.BufferAttribute(d, a.itemSize, a.normalized))
    }
    b.setIndex(new THREE.BufferAttribute(i, 1))
    b.computeBoundingSphere()
    yield b
  }
}

const CARAS: readonly [P3, P3, P3][] = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
]
const [e1, e2, e3, tv, tn] = Array.from({ length: 5 }, () => new THREE.Vector3())
const REF_X = V(1, 0, 0)
const REF_Y = V(0, 1, 0)

/** Runs in one go a job meant to span several frames. */
export const deUna = (g: Iterable<void>): void => { for (const _ of g) void _ }

const TANDA = 6000
function banar(o: Malla, i0: number, i1: number, c: THREE.Color, f: (x: number, y: number, z: number, ny: number) => number) {
  for (let i = i0; i < i1; i++) {
    const q = f(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2], o.n[i * 4 + 1] / 32767) / 65535
    if (q > 0) o.luz(i, o.c[i * 4] * c.r * q, o.c[i * 4 + 1] * c.g * q, o.c[i * 4 + 2] * c.b * q)
  }
}

/** Builds thousands of pieces into one mesh per material. All in meters, with a current matrix. */
export class Kit {
  private mallas = new Map<Clave, Malla>()
  private m = new THREE.Matrix4()
  private nm = new THREE.Matrix3()
  readonly arboles: Arbol[] = []

  malla(k: Clave): Malla {
    if (!this.mallas.has(k)) this.mallas.set(k, new Malla())
    return this.mallas.get(k)!
  }
  get claves(): Clave[] { return [...this.mallas.keys()] }
  get vertices(): number { return [...this.mallas.values()].reduce((s, x) => s + x.nv, 0) }

  /** Draws `f` shifted and rotated relative to the current matrix. */
  en(x: number, y: number, z: number, giro: number, f: () => void): this { return this.con(new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z), f) }
  /** Like `en`, but for long jobs spread across several frames. */
  *enPartes(x: number, y: number, z: number, giro: number, partes: Iterator<void>): Generator<void> {
    for (;;) {
      let fin = false
      this.en(x, y, z, giro, () => { fin = !!partes.next().done })
      if (fin) return
      yield
    }
  }
  con(m: THREE.Matrix4, f: () => void): this {
    const antes = this.m.clone()
    this.m.multiply(m)
    this.nm.getNormalMatrix(this.m)
    f()
    this.m.copy(antes)
    this.nm.getNormalMatrix(this.m)
    return this
  }
  /** Matrix of a loose part tilted on two axes. */
  giro(x: number, y: number, z: number, ry: number, rx: number): THREE.Matrix4 { return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z) }
  punto(x: number, y: number, z: number): THREE.Vector3 { return V(x, y, z).applyMatrix4(this.m) }

  vert(o: Malla, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, w: Pintura): number {
    tv.set(x, y, z).applyMatrix4(this.m)
    tn.set(nx, ny, nz).applyMatrix3(this.nm).normalize()
    return o.vert(tv.x, tv.y, tv.z, tn.x, tn.y, tn.z, u, v, w)
  }

  /** Counterclockwise quad seen from the front. UV in meters. */
  quad(k: Clave, a: P3, b: P3, c: P3, d: P3, w: Pintura): this {
    const o = this.malla(k)
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])
    e3.crossVectors(e1, e2).normalize()
    const [L, H, s] = [e1.length(), e2.length(), 1 / PASO[k]]
    const base = o.nv
    const [n0, n1, n2] = [e3.x, e3.y, e3.z]
    const u0 = Math.abs(n1) > 0.7 ? 0 : (a[0] + a[2]) * s
    const v0 = Math.abs(n1) > 0.7 ? 0 : a[1] * s
    this.vert(o, a[0], a[1], a[2], n0, n1, n2, u0, v0, w)
    this.vert(o, b[0], b[1], b[2], n0, n1, n2, u0 + L * s, v0, w)
    this.vert(o, c[0], c[1], c[2], n0, n1, n2, u0 + L * s, v0 + H * s, w)
    this.vert(o, d[0], d[1], d[2], n0, n1, n2, u0, v0 + H * s, w)
    o.tri(base, base + 1, base + 2)
    o.tri(base, base + 2, base + 3)
    return this
  }

  /** Box by center and size. `caras` limits what is drawn: xXzZyY (uppercase = positive side). */
  caja(k: Clave, x: number, y: number, z: number, w: number, h: number, d: number, p: Pintura, caras = 'XxZzYy'): this {
    const o = this.malla(k)
    const s = 1 / PASO[k]
    const [c, r] = [[x, y, z], [w / 2, h / 2, d / 2]]
    CARAS.forEach(([n, u, v], i) => {
      if (!caras.includes('XxZzYy'[i])) return
      const base = o.nv
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = [0, 1, 2].map((j) => c[j] + (n[j] + u[j] * a + v[j] * b) * r[j])
        this.vert(o, q[0], q[1], q[2], n[0], n[1], n[2], (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) * s, (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) * s, p)
      }
      o.tri(base, base + 1, base + 2)
      o.tri(base, base + 2, base + 3)
    })
    return this
  }
  /** Box by its ends. */
  tramo(k: Clave, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, p: Pintura, caras?: string): this {
    return this.caja(k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, p, caras)
  }

  /** Rectangular section between two points, no caps. */
  barra(k: Clave, a: THREE.Vector3, b: THREE.Vector3, w: number, p: Pintura, h = w): this {
    const o = this.malla(k)
    const dir = V(b.x - a.x, b.y - a.y, b.z - a.z)
    const L = dir.length()
    dir.divideScalar(L || 1)
    const u = V(0, 0, 0).crossVectors(Math.abs(dir.y) > 0.95 ? REF_X : REF_Y, dir).normalize()
    const v = V(0, 0, 0).crossVectors(dir, u)
    const s = 1 / PASO[k]
    for (const [n, t, rn, rt] of [[u, v, w, h], [v, u.clone().negate(), h, w], [u.clone().negate(), v.clone().negate(), w, h], [v.clone().negate(), u, h, w]] as const) {
      const base = o.nv
      for (const [q, e, uu, vv] of [[a, -1, 0, 0], [a, 1, 0, rt], [b, 1, L, rt], [b, -1, L, 0]] as const)
        this.vert(o, q.x + (n.x * rn + t.x * rt * e) / 2, q.y + (n.y * rn + t.y * rt * e) / 2, q.z + (n.z * rn + t.z * rt * e) / 2, n.x, n.y, n.z, uu * s, vv * s, p)
      o.tri(base, base + 1, base + 2)
      o.tri(base, base + 2, base + 3)
    }
    return this
  }

  /** Round pipe or cone between two points. */
  tubo(k: Clave, a: THREE.Vector3, b: THREE.Vector3, r: number, p: Pintura, seg = 8, r1 = r, tapa = false): this {
    const o = this.malla(k)
    const dir = V(b.x - a.x, b.y - a.y, b.z - a.z)
    const L = dir.length()
    dir.divideScalar(L || 1)
    const u = V(0, 0, 0).crossVectors(Math.abs(dir.y) > 0.95 ? REF_X : REF_Y, dir).normalize()
    const v = V(0, 0, 0).crossVectors(dir, u)
    const s = 1 / PASO[k]
    const base = o.nv
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2
      const [c, q] = [Math.cos(t), Math.sin(t)]
      const [nx, ny, nz] = [u.x * c + v.x * q, u.y * c + v.y * q, u.z * c + v.z * q]
      this.vert(o, a.x + nx * r, a.y + ny * r, a.z + nz * r, nx, ny, nz, t * r * s, 0, p)
      this.vert(o, b.x + nx * r1, b.y + ny * r1, b.z + nz * r1, nx, ny, nz, t * r * s, L * s, p)
      if (i) { const j = base + i * 2; o.tri(j - 2, j, j + 1); o.tri(j - 2, j + 1, j - 1) }
    }
    if (tapa) for (const [q, rr, d] of [[a, r, -1], [b, r1, 1]] as const) {
      const c0 = this.vert(o, q.x, q.y, q.z, dir.x * d, dir.y * d, dir.z * d, 0, 0, p)
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * Math.PI * 2 * d
        const [c, e] = [Math.cos(t) * rr, Math.sin(t) * rr]
        this.vert(o, q.x + u.x * c + v.x * e, q.y + u.y * c + v.y * e, q.z + u.z * c + v.z * e, dir.x * d, dir.y * d, dir.z * d, c * s, e * s, p)
        if (i) o.tri(c0, c0 + i, c0 + i + 1)
      }
    }
    return this
  }

  /** Lathe from bottom to top: profile [radius, height]. `suave` also rounds the profile. */
  torno(k: Clave, perfil: readonly P2[], x: number, y: number, z: number, p: Pintura, seg = 32, suave = false, a0 = 0, a1 = Math.PI * 2): this {
    const o = this.malla(k)
    const s = 1 / PASO[k]
    const nor = perfil.slice(1).map(([r, h], i) => { const [dr, dh] = [r - perfil[i][0], h - perfil[i][1]]; const l = Math.hypot(dr, dh) || 1; return [dh / l, -dr / l] })
    const medio = (i: number) => { const a = nor[Math.max(0, i - 1)]; const b = nor[Math.min(nor.length - 1, i)]; const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] }
    let largo = 0
    for (let j = 0; j < nor.length; j++) {
      const [[r0, y0], [r1, y1]] = [perfil[j], perfil[j + 1]]
      const [n0, n1] = suave ? [medio(j), medio(j + 1)] : [nor[j], nor[j]]
      const d = Math.hypot(r1 - r0, y1 - y0)
      const base = o.nv
      const rr = Math.max(r0, r1)
      for (let i = 0; i <= seg; i++) {
        const t = a0 + ((a1 - a0) * i) / seg
        const [c, q] = [Math.sin(t), Math.cos(t)]
        this.vert(o, x + c * r0, y + y0, z + q * r0, c * n0[0], n0[1], q * n0[0], (t - a0) * rr * s, largo * s, p)
        this.vert(o, x + c * r1, y + y1, z + q * r1, c * n1[0], n1[1], q * n1[0], (t - a0) * rr * s, (largo + d) * s, p)
        if (i) { const v = base + i * 2; if (r0 > 1e-4) o.tri(v - 2, v, v + 1); if (r1 > 1e-4 || r0 <= 1e-4) o.tri(v - 2, v + 1, v - 1) }
      }
      largo += d
    }
    return this
  }

  /** Horizontal polygon facing up. */
  piso(k: Clave, pts: readonly P2[], y: number, p: Pintura, huecos: readonly (readonly P2[])[] = []): this {
    const o = this.malla(k)
    const s = 1 / PASO[k]
    const v2 = (l: readonly P2[]) => l.map(([x, z]) => new THREE.Vector2(x, z))
    const caras = THREE.ShapeUtils.triangulateShape(v2(pts), huecos.map(v2))
    const base = o.nv
    const todos = [...pts, ...huecos.flat()]
    for (const [x, z] of todos) this.vert(o, x, y, z, 0, 1, 0, x * s, -z * s, p)
    for (const [a, b, c] of caras) {
      const [A, B, C] = [todos[a], todos[b], todos[c]]
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0) o.tri(base + a, base + b, base + c)
      else o.tri(base + a, base + c, base + b)
    }
    return this
  }
  /** Walls of a polygon with the outside at (dz, -dx), and optional cap. */
  prisma(k: Clave, pts: readonly P2[], y0: number, y1: number, p: Pintura, tapa: Clave | null = k, pt = p): this {
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]
      this.quad(k, [b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], p)
    })
    return tapa ? this.piso(tapa, pts, y1, pt) : this
  }
  /** Outline in the xy plane extruded toward +z, with holes (arches, doors). */
  recorte(k: Clave, s: THREE.Shape, fondo: number, x: number, y: number, z: number, p: Pintura, curva = 10): this {
    const g = new THREE.ExtrudeGeometry(s, { depth: fondo, bevelEnabled: false, curveSegments: curva }).translate(x, y, z)
    this.geo(k, g, p)
    g.dispose()
    return this
  }
  /** Any three geometry; `uv` converts its UVs to meters. */
  geo(k: Clave, g: THREE.BufferGeometry, p: Pintura, uv = 1): this {
    const o = this.malla(k)
    const [a, n, t] = ['position', 'normal', 'uv'].map((q) => g.getAttribute(q) as THREE.BufferAttribute)
    const s = uv / PASO[k]
    const base = o.nv
    for (let i = 0; i < a.count; i++) this.vert(o, a.getX(i), a.getY(i), a.getZ(i), n.getX(i), n.getY(i), n.getZ(i), (t?.getX(i) ?? 0) * s, (t?.getY(i) ?? 0) * s, p)
    if (g.index) for (let i = 0; i < g.index.count; i += 3) o.tri(base + g.index.getX(i), base + g.index.getX(i + 1), base + g.index.getX(i + 2))
    else for (let i = 0; i < a.count; i += 3) o.tri(base + i, base + i + 1, base + i + 2)
    return this
  }

  arbol(x: number, z: number, h: number, tipo: Species = 'tipa', y = 0.1): this {
    const q = this.punto(x, y, z)
    this.arboles.push({ x: q.x, y: q.y, z: q.z, h, tipo, giro: (x * 1.7 + z * 2.3) % 3.14 })
    return this
  }

  /** Mark to floodlight only what comes after. */
  marca(): Map<Clave, number> { return new Map([...this.mallas].map(([k, o]) => [k, o.nv])) }
  /** Floodlights: adds night light proportional to the color. Coordinates are the site's. */
  bano(desde: Map<Clave, number>, luz: THREE.ColorRepresentation, f: (x: number, y: number, z: number, ny: number) => number): this {
    const c = new THREE.Color(luz)
    for (const [k, o] of this.mallas) banar(o, desde.get(k) ?? 0, o.nv, c, f)
    return this
  }

  /** `bano` in batches. */
  *banoPartes(desde: Map<Clave, number>, luz: THREE.ColorRepresentation, f: (x: number, y: number, z: number, ny: number) => number): Generator<void> {
    const c = new THREE.Color(luz)
    for (const [k, o] of this.mallas) for (let i = desde.get(k) ?? 0; i < o.nv; i += TANDA) { banar(o, i, Math.min(o.nv, i + TANDA), c, f); yield }
  }

  geometria(k: Clave): THREE.BufferGeometry { return this.malla(k).geometria() }
  *objetos(k: Clave): Generator<THREE.Mesh | null> {
    for (const g of trozos(this.geometria(k))) {
      if (!g) { yield null; continue }
      yield this.vestir(k, g)
    }
  }
  objeto(k: Clave): THREE.Mesh { return this.vestir(k, this.geometria(k)) }
  private vestir(k: Clave, g: THREE.BufferGeometry): THREE.Mesh {
    const o = new THREE.Mesh(g, material(k))
    o.castShadow = k !== 'grass' && k !== 'tiles' && k !== 'campo'
    o.receiveShadow = true
    return o
  }
}
