import type * as THREE from 'three'
import { type Kit, type P3, type Pintura, V, pintura } from './kit'
import { ACERO, HIERRO, MADERA } from './paleta'

const BLANCO = pintura('#eceae2', 0.45)
const BORDO = pintura('#6d2119', 0.7)
const CREMA = pintura('#d9b978', 0.6)
const NEGRO = pintura('#1b1d1f', 0.6)
const VIDRIO = pintura('#141b20', 0.08, 0.2, '#ffd6a0', 0.6)
const VELA = pintura('#f6f3ea', 0.9)
const LONA = pintura('#e8e2d0', 0.95)

const [u, v, q] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
/** Band between two edges, smooth along them. Seen from the front, `a` runs to the right with `b` above. */
export function tira(k: Kit, a: readonly THREE.Vector3[], b: readonly THREE.Vector3[], p: Pintura): void {
  const o = k.malla('liso')
  a.forEach((c, i) => {
    const [i0, i1] = [Math.max(0, i - 1), Math.min(a.length - 1, i + 1)]
    q.crossVectors(u.subVectors(a[i1], a[i0]).add(v.subVectors(b[i1], b[i0])), v.subVectors(b[i], c)).normalize()
    if (!q.lengthSq()) q.crossVectors(u, v.subVectors(b[i ? i - 1 : 1], a[i ? i - 1 : 1])).normalize()
    const n = k.vert(o, c.x, c.y, c.z, q.x, q.y, q.z, 0, 0, p)
    k.vert(o, b[i].x, b[i].y, b[i].z, q.x, q.y, q.z, 0, 0, p)
    if (i) { o.tri(n - 2, n, n + 1); o.tri(n - 2, n + 1, n - 1) }
  })
}

/** Frame-built hull, bow toward +z. `y` is the waterline. */
export function casco(k: Kit, L: number, B: number, alto: number, calado: number, p: Pintura, fondo: Pintura = BORDO, n = 16): void {
  const manga = (t: number) => (B / 2) * Math.min(1, (1 - t) ** 0.62 * 1.9) * Math.min(1, 0.72 + t * 1.5)
  const borda = (t: number) => alto * (0.86 + 0.5 * Math.max(0, t - 0.55) ** 2 * 2.6 + 0.12 * (1 - t) ** 3)
  const at = (t: number, s: number, q: number): P3 => {
    const z = -L / 2 + L * t + (q > 0.99 ? L * 0.02 * t : 0)
    return [s * manga(t) * (q < 0.01 ? 0.45 : q < 0.5 ? 0.92 : 1), q < 0.01 ? -calado : q < 0.5 ? 0.05 : borda(t), z]
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n]
    for (const s of [-1, 1]) for (const [q0, q1, w] of [[0, 0.4, fondo], [0.4, 1, p]] as const) {
      const c: [P3, P3, P3, P3] = [at(a, s, q0), at(b, s, q0), at(b, s, q1), at(a, s, q1)]
      if (s > 0) k.quad('liso', c[1], c[0], c[3], c[2], w)
      else k.quad('liso', c[0], c[1], c[2], c[3], w)
    }
    const y = (t: number) => borda(t) - alto * 0.12
    k.quad('liso', [-manga(b), y(b), -L / 2 + L * b], [manga(b), y(b), -L / 2 + L * b], [manga(a), y(a), -L / 2 + L * a], [-manga(a), y(a), -L / 2 + L * a], MADERA)
  }
  const m = manga(0)
  k.quad('liso', [-m, 0, -L / 2], [m, 0, -L / 2], [m, borda(0), -L / 2], [-m, borda(0), -L / 2], p)
}

function palo(k: Kit, z: number, alto: number, base: number, fino: boolean) {
  k.tubo('liso', V(0, base, z), V(0, alto, z - alto * 0.03), 0.42, CREMA, fino ? 10 : 5, 0.14)
  for (const [f, w] of [[0.36, 21], [0.54, 17], [0.7, 13], [0.84, 9]]) {
    const y = base + (alto - base) * f
    k.tubo('liso', V(-w / 2, y, z + 0.3), V(w / 2, y, z + 0.3), 0.17, CREMA, fino ? 8 : 4)
    if (fino) k.tubo('liso', V(-w * 0.42, y + 0.28, z + 0.3), V(w * 0.42, y + 0.28, z + 0.3), 0.26, LONA, 7)
  }
  if (!fino) return
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.barra('liso', V(s * 6, base, z - 3 + i * 1.3), V(s * 0.3, base + (alto - base) * (i % 2 ? 0.62 : 0.88), z), 0.045, HIERRO)
  for (const s of [-1, 1]) for (let i = 1; i < 14; i++) { const t = i / 22; k.barra('liso', V(s * (6 - 5.7 * t), base + (alto - base) * 0.88 * t, z - 3 + 3 * t), V(s * (6 - 5.7 * t), base + (alto - base) * 0.88 * t, z + 2.2 - 2.2 * t), 0.03, HIERRO) }
}

/** Training frigate at Dique 3: three masts, funnel and white hull. 81 m. */
export function fragata(k: Kit, fino: boolean): void {
  casco(k, 81, 13.3, 6.4, 3, BLANCO, BORDO, fino ? 26 : 10)
  k.tubo('liso', V(0, 6.8, 38), V(0, 11, 52), 0.34, CREMA, 8, 0.16)
  for (const [z, h] of [[22, 42], [-2, 45], [-25, 38]]) palo(k, z, h, 5, fino)
  k.tubo('liso', V(0, 5, 9), V(0, 14, 8), 1.15, CREMA, 16, 1.1).tubo('liso', V(0, 13.2, 8.1), V(0, 14.2, 7.95), 1.2, NEGRO, 16, 1.18, true)
  k.caja('liso', 0, 7, 14, 6, 2.6, 7, BLANCO).caja('liso', 0, 6.6, -14, 5.6, 2.2, 12, BLANCO).caja('liso', 0, 8.4, 14, 6.8, 0.16, 8, MADERA)
  if (!fino) return
  for (const s of [-1, 1]) {
    for (let i = 0; i < 22; i++) k.caja('liso', s * (6.5 - Math.max(0, i - 16) * 0.42), 3.1, -31 + i * 2.8, 0.12, 0.5, 0.5, VIDRIO, 'Xx')
    for (let i = 0; i < 4; i++) k.en(s * 5.8, 7.4, -22 + i * 9, 0, () => casco(k, 6.5, 1.8, 0.9, 0.4, BLANCO, BLANCO, 6))
    k.barra('liso', V(s * 6.2, 6.6, -38), V(s * 6.3, 6.6, 18), 0.07, ACERO)
  }
  for (const [a, b] of [[V(0, 40, 21), V(0, 11, 52)], [V(0, 30, 21), V(0, 10, 48)], [V(0, 43, -3), V(0, 38, 21)], [V(0, 36, -26), V(0, 41, -3)]]) k.barra('liso', a, b, 0.05, HIERRO)
}

export function velero(k: Kit, x: number, z: number, giro: number, L: number, nivel: number, navegando = false): void {
  k.en(x, nivel, z, giro, () => {
    casco(k, L, L * 0.29, L * 0.1, 0.5, BLANCO, NEGRO, 8)
    k.caja('liso', 0, L * 0.13, L * 0.05, L * 0.15, L * 0.06, L * 0.32, BLANCO).caja('liso', 0, L * 0.135, L * 0.05, L * 0.155, L * 0.025, L * 0.28, VIDRIO, 'Xx')
    k.tubo('liso', V(0, L * 0.1, L * 0.08), V(0, L * 1.25, L * 0.06), 0.09, ACERO, 6, 0.05).tubo('liso', V(0, L * 0.21, L * 0.06), V(0, L * 0.2, -L * 0.38), 0.13, LONA, 6)
    if (navegando) for (const [a, b, c] of [[[0, L * 0.24, L * 0.04], [L * 0.05, L * 0.24, -L * 0.38], [0, L * 1.2, L * 0.05]], [[0, L * 0.12, L * 0.48], [L * 0.07, L * 0.2, L * 0.02], [0, L * 1.05, L * 0.07]]] as [P3, P3, P3][]) k.quad('liso', a, b, c, c, VELA).quad('liso', b, a, c, c, VELA)
    for (const q of [V(0, L * 0.1, L * 0.49), V(0, L * 0.1, -L * 0.48), V(L * 0.12, L * 0.1, 0), V(-L * 0.12, L * 0.1, 0)]) k.barra('liso', q, V(0, L * 1.2, L * 0.06), 0.025, ACERO)
  })
}
/** Freighter for the access channel, 190 m. */
export function carguero(k: Kit, color: Pintura): void {
  casco(k, 190, 30, 13, 2, color, BORDO, 14)
  const tonos = ['#8a3b2c', '#2f5d86', '#b98a34', '#5d6a63', '#a7a49b'].map((c) => pintura(c, 0.8))
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) k.caja('liso', -10.5 + j * 7, 15 + ((i * 3 + j) % 3) * 1.3, -42 + i * 13.5, 6.6, 7 + ((i * 3 + j) % 3) * 2.6, 12.4, tonos[(i * 2 + j * 3) % 5])
  k.caja('liso', 0, 22, -72, 27, 22, 15, BLANCO).caja('liso', 0, 31, -64.3, 25, 2, 0.4, VIDRIO).tubo('liso', V(0, 30, -82), V(0, 42, -83), 3, color, 10, 2.7, true)
}
