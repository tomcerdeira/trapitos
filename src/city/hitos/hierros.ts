import type { Vector3 } from 'three'
import { type Kit, type Pintura, V } from './kit'

/** Square lattice column: four bars and zigzag lacing on every face. */
export function cajon(k: Kit, a: Vector3, b: Vector3, w: number, p: Pintura, paso = 1.1): void {
  const d = b.clone().sub(a)
  const L = d.length()
  d.normalize()
  const u = V(0, 0, 0).crossVectors(Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), d).normalize()
  const v = V(0, 0, 0).crossVectors(d, u)
  const at = (t: number, i: number, j: number) => a.clone().addScaledVector(d, t).addScaledVector(u, (i * w) / 2).addScaledVector(v, (j * w) / 2)
  const esquinas: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  for (const [i, j] of esquinas) k.barra('liso', at(0, i, j), at(L, i, j), 0.17, p)
  const n = Math.max(1, Math.round(L / paso))
  for (let s = 0; s < n; s++) esquinas.forEach(([i, j], q) => {
    const [i2, j2] = esquinas[(q + 1) % 4]
    const [t0, t1] = [(L * s) / n, (L * (s + 1)) / n]
    k.barra('liso', at(s % 2 ? t0 : t1, i, j), at(s % 2 ? t1 : t0, i2, j2), 0.075, p, 0.035)
  })
}

/** Flat lattice bar: two rails and zigzag lacing. */
export function viguita(k: Kit, a: Vector3, b: Vector3, w: number, p: Pintura, paso = 0.8): void {
  const d = b.clone().sub(a)
  const L = d.length()
  d.normalize()
  const u = V(0, 0, 0).crossVectors(Math.abs(d.z) > 0.7 ? V(1, 0, 0) : V(0, 0, 1), d).normalize()
  const at = (t: number, s: number) => a.clone().addScaledVector(d, t).addScaledVector(u, (s * w) / 2)
  for (const s of [-1, 1]) k.barra('liso', at(0, s), at(L, s), 0.1, p)
  const n = Math.max(2, Math.round(L / paso))
  for (let i = 0; i < n; i++) k.barra('liso', at((L * i) / n, i % 2 ? 1 : -1), at((L * (i + 1)) / n, i % 2 ? -1 : 1), 0.055, p, 0.03)
}
