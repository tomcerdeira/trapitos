/** Flat polygons [x, z, x, z, ...] with the orientation of the blocks: the outside of i→i+1 is (dz, -dx). */
export type Poly = number[]
type P2 = readonly [number, number]

export const at = (p: ArrayLike<number>, i: number): [number, number] => {
  const n = p.length / 2
  const k = ((i % n) + n) % n
  return [p[k * 2], p[k * 2 + 1]]
}

export function area(p: ArrayLike<number>): number {
  let s = 0
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const [ax, az] = at(p, i)
    const [bx, bz] = at(p, i + 1)
    s += ax * bz - bx * az
  }
  return s / 2
}

export function inside(p: ArrayLike<number>, x: number, z: number): boolean {
  let hit = false
  for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
    const [ax, az, bx, bz] = [p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1]]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit
  }
  return hit
}

/** Distance from (x, z) toward (dx, dz) to the first side of the polygon. */
export function rayTo(p: ArrayLike<number>, x: number, z: number, dx: number, dz: number): number {
  let best = Infinity
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const [ax, az] = at(p, i)
    const [bx, bz] = at(p, i + 1)
    const [ex, ez] = [bx - ax, bz - az]
    const den = dx * ez - dz * ex
    if (Math.abs(den) < 1e-6) continue
    const t = ((ax - x) * ez - (az - z) * ex) / den
    const u = ((ax - x) * dz - (az - z) * dx) / den
    if (t > 0.5 && u >= 0 && u <= 1 && t < best) best = t
  }
  return best
}

/** Shifts each side inward by its own distance. null if the polygon flips. */
export function inset(p: Poly, by: readonly number[]): Poly | null {
  const n = p.length / 2
  const out: Poly = []
  for (let i = 0; i < n; i++) {
    const [px, pz] = at(p, i - 1)
    const [x, z] = at(p, i)
    const [qx, qz] = at(p, i + 1)
    const [l1, l2] = [Math.hypot(x - px, z - pz), Math.hypot(qx - x, qz - z)]
    const [ax, az, bx, bz] = [(x - px) / l1, (z - pz) / l1, (qx - x) / l2, (qz - z) / l2]
    const [d1, d2] = [by[(i - 1 + n) % n], by[i]]
    const cross = ax * bz - az * bx
    if (Math.abs(cross) < 0.05) { out.push(x - bz * d2, z + bx * d2); continue }
    // Point at d1 from the previous side and d2 from the next
    out.push(x + (bx * d1 - ax * d2) / cross, z + (bz * d1 - az * d2) / cross)
  }
  for (let i = 0; i < n; i++) {
    const [ax, az, bx, bz] = [...at(p, i), ...at(p, i + 1)]
    const [cx, cz, dx, dz] = [...at(out, i), ...at(out, i + 1)]
    if ((bx - ax) * (dx - cx) + (bz - az) * (dz - cz) < 0.3) return null
  }
  return out
}

/** Ear-clipping triangulation. Vertex indices, in polygon order. */
export function triangulate(p: ArrayLike<number>): number[] {
  const left = Array.from({ length: p.length / 2 }, (_, i) => i)
  const out: number[] = []
  const turn = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  let guard = left.length * left.length
  while (left.length > 3 && guard-- > 0) {
    const n = left.length
    let cut = -1
    for (let i = 0; i < n && cut < 0; i++) {
      const [ia, ib, ic] = [left[(i + n - 1) % n], left[i], left[(i + 1) % n]]
      const [a, b, c] = [at(p, ia), at(p, ib), at(p, ic)]
      if (turn(a, b, c) <= 1e-6) continue
      const clear = left.every((k) => {
        if (k === ia || k === ib || k === ic) return true
        const q = at(p, k)
        return !(turn(a, b, q) >= 0 && turn(b, c, q) >= 0 && turn(c, a, q) >= 0)
      })
      if (clear) cut = i
    }
    if (cut < 0) cut = 0
    out.push(left[(cut + n - 1) % n], left[cut], left[(cut + 1) % n])
    left.splice(cut, 1)
  }
  if (left.length === 3) out.push(left[0], left[1], left[2])
  return out
}
