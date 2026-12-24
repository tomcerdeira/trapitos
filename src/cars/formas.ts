import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type P2 = readonly [number, number]
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function loft(rings: THREE.Vector3[][], caps = true): THREE.BufferGeometry {
  const n = rings[0].length
  const pos = rings.flat().flatMap((p) => p.toArray())
  const index: number[] = []
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)]
    index.push(a, b, a + n, b, b + n, a + n)
  }
  if (caps) for (const r of [0, rings.length - 1]) {
    const center = pos.length / 3
    pos.push(...rings[r].reduce((sum, p) => sum.add(p), V(0, 0, 0)).divideScalar(n).toArray())
    for (let i = 0; i < n; i++) index.push(...(r ? [r * n + i, r * n + ((i + 1) % n), center] : [(i + 1) % n, i, center]))
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index)
  g.computeVertexNormals()
  return g
}

export interface Hoop { at: THREE.Vector3; w: number; d: number }
/** Tube along the hoops. `w` is the half width across `side`, `d` the half depth: positive sines face the front of a leg and the back of a torso. `fold` moves the skin by angle and position. */
export function limbOf(hoops: Hoop[], n: number, side = V(1, 0, 0), fold: (angle: number, t: number) => number = () => 0): THREE.BufferGeometry {
  return loft(hoops.map(({ at, w, d }, k) => {
    const along = hoops[Math.min(hoops.length - 1, k + 1)].at.clone().sub(hoops[Math.max(0, k - 1)].at).normalize()
    const across = side.clone().addScaledVector(along, -side.dot(along)).normalize()
    const out = along.clone().cross(across)
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2
      const swell = 1 + fold(a, k / (hoops.length - 1))
      return at.clone().addScaledVector(across, Math.cos(a) * w * swell).addScaledVector(out, Math.sin(a) * d * swell)
    })
  }))
}

type Warp = (p: THREE.Vector3, u: THREE.Vector3) => void
/** Soft box. `warp` receives each vertex and its place in the box, from -1 to 1. */
export function pillow(w: number, h: number, d: number, cuts: readonly [number, number, number], round: number, warp?: Warp): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d, ...cuts)
  box.deleteAttribute('normal')
  box.deleteAttribute('uv')
  const g = mergeVertices(box, 1e-5)
  const p = g.attributes.position
  const half = V(w / 2, h / 2, d / 2)
  const core = half.clone().subScalar(round).max(V(0, 0, 0))
  const [q, inner, u] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i)
    u.copy(q).divide(half)
    inner.copy(q).clamp(core.clone().negate(), core)
    const reach = q.sub(inner).length()
    if (reach > 0) q.multiplyScalar(round / reach)
    q.add(inner)
    warp?.(q, u)
    p.setXYZ(i, q.x, q.y, q.z)
  }
  g.computeVertexNormals()
  return g
}

export function inset(poly: readonly P2[], by: number): P2[] {
  const n = poly.length
  const turn = Math.sign(area(poly))
  return poly.map((p, i) => {
    const [a, b] = [poly[(i + n - 1) % n], poly[(i + 1) % n]]
    const [u, w] = [unit(a, p), unit(p, b)]
    const [x, y] = [-(u[1] + w[1]), u[0] + w[0]]
    const k = (2 * by * turn) / Math.max(0.6, x * x + y * y)
    return [p[0] + x * k, p[1] + y * k]
  })
}
const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
const area = (poly: readonly P2[]) => poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0)

/** Part of the outline above (`side` 1) or below (`side` -1) a height. */
export function clip(poly: readonly P2[], y: number, side: 1 | -1): P2[] {
  const out = (p: P2) => (p[1] - y) * side < 0
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length]
    const cut: P2[] = out(p) === out(q) ? [] : [[p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]), y]]
    return out(p) ? cut : [p, ...cut]
  })
}

export function soften(poly: readonly P2[], steps: number): P2[] {
  return Array.from({ length: steps }).reduce<P2[]>((line) => line.flatMap((p, i) => {
    const q = line[(i + 1) % line.length]
    return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]]
  }), [...poly])
}
