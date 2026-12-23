import * as THREE from 'three'
import { type Rng, pick } from '../../rules'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { HIERRO, MADERA } from './paleta'
import { persona, puestoFeria } from './santelmoCalle'

type Corte = readonly [z: number, y: number, rx: number, ry: number]
/** Smooth skin through elliptical sections along a spine in the yz plane. */
function loft(k: Kit, q: readonly Corte[], p: Pintura, seg = 12, x = 0): void {
  const o = k.malla('liso')
  const base = o.nv
  for (const [i, [z, y, rx, ry]] of q.entries()) {
    const [a, b] = [q[Math.max(0, i - 1)], q[Math.min(q.length - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [tz, ty, m] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] + b[3] - a[2] - a[3]) / 2 / l]
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2
      const [c, s] = [Math.cos(t), Math.sin(t)]
      const d = Math.hypot(c / rx, s / ry)
      const [nx, nu] = [c / rx / d, s / ry / d]
      k.vert(o, x + c * rx, y + tz * s * ry, z - ty * s * ry, nx, nu * tz - ty * m, -nu * ty - tz * m, 0, 0, p)
      if (i && j) { const v = base + i * (seg + 1) + j; const w = v - seg - 1; o.tri(w - 1, w, v - 1); o.tri(w, v, v - 1) }
    }
  }
}

/** Horse walking toward +z; `baja` lets the head hang as in the monument. */
export function caballo(k: Kit, p: Pintura, crin: Pintura, baja: boolean, paso: number, seg = 12): void {
  loft(k, [[-0.86, 1.22, 0.05, 0.08], [-0.78, 1.21, 0.2, 0.25], [-0.55, 1.2, 0.29, 0.34], [-0.15, 1.13, 0.28, 0.32], [0.25, 1.13, 0.28, 0.34], [0.55, 1.17, 0.25, 0.35], [0.74, 1.2, 0.17, 0.26], [0.83, 1.2, 0.05, 0.08]], p, seg)
  const [cuello, cara]: Corte[][] = baja
    ? [[[0.42, 1.24, 0.17, 0.27], [0.8, 1.36, 0.12, 0.21], [1.15, 1.38, 0.09, 0.16], [1.42, 1.32, 0.07, 0.12]], [[1.38, 1.4, 0.06, 0.07], [1.45, 1.27, 0.095, 0.14], [1.52, 1.08, 0.075, 0.11], [1.57, 0.88, 0.055, 0.075], [1.59, 0.78, 0.045, 0.05]]]
    : [[[0.42, 1.22, 0.17, 0.27], [0.72, 1.45, 0.12, 0.21], [0.93, 1.68, 0.09, 0.16], [1.06, 1.88, 0.07, 0.12]], [[1, 1.95, 0.06, 0.07], [1.13, 1.88, 0.095, 0.14], [1.3, 1.72, 0.075, 0.11], [1.45, 1.56, 0.055, 0.075], [1.52, 1.49, 0.045, 0.05]]]
  loft(k, cuello, p, seg); loft(k, cara, p, seg)
  const [nz, ny] = baja ? [1.36, 1.44] : [1.02, 1.98]
  for (const s of [-0.06, 0.06]) k.tubo('liso', V(s, ny, nz), V(s * 1.3, ny + 0.15, nz + 0.02), 0.035, p, 5, 0.008)
  loft(k, cuello.map(([z, y, , ry]): Corte => [z - (baja ? 0 : ry * 0.62), y + ry * (baja ? 0.93 : 0.62), 0.025, 0.09]), crin, 6)
  loft(k, [[-0.8, 1.36, 0.04, 0.05], [-0.95, 1.22, 0.07, 0.08], [-1.02, 0.9, 0.07, 0.09], [-1, 0.5, 0.02, 0.03]], crin, 7)
  for (const [x, z, y, d, r] of [[-0.15, 0.55, 1.12, 0.3, 0.12], [0.15, 0.55, 1.12, -0.12, 0.12], [-0.16, -0.6, 1.12, -0.26, 0.17], [0.16, -0.6, 1.12, 0.2, 0.17]] as const) {
    const [e, w] = [d * paso, r > 0.15 ? -0.08 : 0]
    loft(k, [[z, y, r * 0.75, r * 1.1], [z + e * 0.4, 0.85, r * 0.6, r * 0.75], [z + e * 0.8 + w, 0.56, 0.058, 0.065], [z + e + w * 0.8, 0.3, 0.036, 0.042], [z + e * 0.9 + w * 0.6, 0.13, 0.05, 0.05], [z + e * 0.9 + w * 0.6 + 0.04, 0.09, 0.06, 0.07], [z + e * 0.9 + w * 0.6 + 0.05, 0.01, 0.07, 0.085]].map(([a, b, c, g]): Corte => [a, b, c, g]), p, 8, x)
  }
}
export interface Gaucho { poncho: Pintura; bombacha: Pintura; bota: Pintura; piel: Pintura; sombrero: Pintura; cuero: Pintura }
export function jinete(k: Kit, g: Gaucho, baja: boolean): void {
  k.con(new THREE.Matrix4().makeScale(1, 1, 1.5), () => k.torno('liso', [[0.4, 1.16], [0.36, 1.36], [0.24, 1.5], [0.02, 1.54]], 0, 0, -0.02, g.cuero, 14, true))
  for (const s of [-1, 1]) {
    k.tubo('liso', V(s * 0.16, 1.58, -0.05), V(s * 0.4, 1.28, 0.26), 0.12, g.bombacha, 9, 0.09).tubo('liso', V(s * 0.4, 1.3, 0.26), V(s * 0.4, 0.85, 0.12), 0.095, g.bombacha, 9, 0.06).tubo('liso', V(s * 0.4, 1, 0.16), V(s * 0.4, 0.74, 0.1), 0.065, g.bota, 8, 0.05)
    k.caja('liso', s * 0.4, 0.72, 0.17, 0.09, 0.07, 0.27, g.bota)
    k.barra('liso', V(s * 0.06, 1.72, 0.42), baja ? V(s * 0.08, 1, 1.52) : V(s * 0.07, 1.62, 1.38), 0.018, g.cuero)
  }
  k.con(new THREE.Matrix4().makeScale(1, 1, 0.82), () => k.torno('liso', [[0.43, 1.38], [0.39, 1.6], [0.31, 1.88], [0.25, 2.08], [0.12, 2.18], [0.07, 2.2]], 0, 0, 0, g.poncho, 14, true))
  k.tubo('liso', V(0.12, 1.86, 0.18), V(0.04, 1.74, 0.42), 0.09, g.poncho, 8, 0.05).tubo('liso', V(0, 2.15, 0), V(0, 2.26, 0.01), 0.055, g.piel, 8)
  k.con(new THREE.Matrix4().makeScale(0.92, 1.18, 1.04).setPosition(0, 2.35, 0.015), () => k.geo('liso', CARA, g.piel))
  k.torno('liso', [[0.19, 0], [0.185, 0.02], [0.112, 0.025], [0.105, 0.12], [0.06, 0.145], [0.001, 0.13]], 0, 2.42, 0, g.sombrero, 16)
  for (const r of [0.2, 0.17]) for (let i = 0; i < 10; i++) { const p = (j: number) => { const t = (j / 10) * Math.PI * 2; return V(0.38 + r * 0.1, 1.24 + Math.cos(t) * r, -0.5 + Math.sin(t) * r) }; k.barra('liso', p(i), p(i + 1), 0.022, g.cuero) }
}
const CARA = new THREE.SphereGeometry(0.108, 12, 9)

const PELAJES = ['#5b3423', '#2a2320', '#8a5a3a', '#d9cbb6'].map((c) => pintura(c, 0.95))
const CARETA = pintura('#e9e2d6', 0.95)
export function vaca(k: Kit, rng: Rng, x: number, z: number): void {
  const p = pick(rng, PELAJES)
  k.en(x, 0.18, z, rng() * 6.28, () => {
    loft(k, [[-0.86, 1.1, 0.12, 0.16], [-0.7, 1.08, 0.27, 0.32], [-0.1, 1, 0.34, 0.4], [0.5, 1.05, 0.27, 0.36], [0.78, 1.12, 0.14, 0.22], [1.02, 1.2, 0.12, 0.17]], p, 8)
    loft(k, [[0.98, 1.32, 0.12, 0.13], [1.14, 1.2, 0.11, 0.12], [1.36, 0.98, 0.075, 0.08], [1.4, 0.94, 0.05, 0.05]], CARETA, 6)
    k.caja('liso', 0, 1.34, 0.98, 0.46, 0.06, 0.09, p)
    for (const [a, b] of [[-0.17, -0.62], [0.17, -0.62], [-0.17, 0.52], [0.17, 0.52]]) k.tubo('liso', V(a, 0.9, b), V(a, 0, b), 0.1, p, 5, 0.045)
  })
}

const CELESTE = pintura('#7db4dc', 0.9)
const BLANCO = pintura('#f2f0ea', 0.9)
/** Light blue and white pennants on a sagging string. */
export function banderines(k: Kit, a: THREE.Vector3, b: THREE.Vector3, cae: number): void {
  const n = Math.round(a.distanceTo(b) / 0.42)
  const en = (t: number) => { const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * cae; return p }
  for (let i = 0; i < n; i++) {
    const [p, q, m] = [en(i / n), en((i + 0.8) / n), en((i + 0.4) / n)]
    const c = i % 2 ? BLANCO : CELESTE
    k.barra('liso', p, en((i + 1) / n), 0.012, HIERRO)
const [u, v, w]: [number, number, number][] = [[p.x, p.y, p.z], [m.x, m.y - 0.36, m.z], [q.x, q.y, q.z]]
    k.quad('liso', u, v, v, w, c).quad('liso', w, v, v, u, c)
  }
}

const [NEGRO, CUERO, BOTA, ROJO] = ['#1d1a19', '#6b4426', '#2a1c14', '#9c2f26'].map((c) => pintura(c, 0.85))
const MANTA = pintura('#c4642a', 0.95)
export const PUESTOS = [-42, -37.4, -28.4, -23.8, -19.2, 19.2, 23.8, 28.4, 37.4, 42]
export const TECHOS = ['#7c2a26', '#e6dfd0', '#7c2a26', '#2f4d6e'].map((c) => pintura(c, 0.95))
export const MANTELES = ['#8f3a2c', '#c9b48a', '#3c5a48', '#b0a088'].map((c) => pintura(c, 0.95))

function pareja(k: Kit): void {
  const panuelo = (x: number, y: number, z: number) => k.quad('liso', [x - 0.16, y - 0.3, z], [x + 0.12, y - 0.26, z], [x + 0.14, y, z], [x - 0.02, y + 0.02, z], BLANCO).quad('liso', [x + 0.12, y - 0.26, z], [x - 0.16, y - 0.3, z], [x - 0.02, y + 0.02, z], [x + 0.14, y, z], BLANCO)
  figura(k, -0.75, 0, 0, Math.PI / 2 - 0.3, { torso: BLANCO, piernas: NEGRO, piel: PIEL[1], pelo: PELOS[0], sombrero: NEGRO }, { der: [0.12, 0.48, 0.18], izq: [-0.06, -0.36, -0.12], paso: 0.2 })
  figura(k, 0.75, 0, 0, -Math.PI / 2 - 0.3, { torso: BLANCO, piernas: ROJO, piel: PIEL[2], pelo: PELOS[1], pollera: ROJO }, { der: [0.12, 0.48, 0.18], izq: [-0.3, -0.36, 0.12], paso: 0.14 })
  k.en(0.75, 0, 0, 0, () => k.torno('liso', [[0.62, 0.2], [0.44, 0.5], [0.26, 0.85], [0.15, 1.05]], 0, 0, 0, ROJO, 16, true))
  panuelo(-0.6, 1.96, 0.35); panuelo(0.55, 1.96, -0.3)
}
function musicos(k: Kit, rng: Rng): void {
  persona(k, rng, 0, 0, 0, 0, { izq: [-0.02, -0.28, 0.32], der: [-0.02, -0.3, 0.3] }, ROJO)
  k.con(k.giro(0, 0.98, 0.32, 0, Math.PI / 2), () => k.torno('liso', [[0.24, -0.22], [0.25, 0.22]], 0, 0, 0, CUERO, 14).torno('liso', [[0.26, 0.2], [0.26, 0.24], [0.001, 0.24]], 0, 0, 0, BLANCO, 14))
  persona(k, rng, 1.3, 0, 0, -0.25, { izq: [-0.34, -0.12, 0.26], der: [-0.16, -0.38, 0.24] }, BLANCO)
  k.en(1.24, 1.02, 0.2, -0.25, () => k.con(k.giro(0, 0, 0, 0, Math.PI / 2), () => k.torno('liso', [[0.17, -0.05], [0.17, 0.05], [0.001, 0.05]], 0.12, 0, 0, MADERA, 12).torno('liso', [[0.13, -0.05], [0.13, 0.05], [0.001, 0.05]], -0.1, 0, 0, MADERA, 12)).barra('liso', V(-0.1, 0, 0.02), V(-0.72, 0.24, 0.02), 0.05, BOTA))
}

/** Sunday fair on the square, all inside the site: `libre` rejects spots off the block. */
export function* feria(k: Kit, rng: Rng, y: number, libre: (x: number, z: number) => boolean): Generator<void> {
  for (const [i, x] of PUESTOS.entries()) {
    if (!libre(x, -3)) continue
    puestoFeria(k, rng, x, -4.6, y, 0, TECHOS[i % 4], MANTELES[i % 4], i % 3 === 1 ? 'comida' : 'artesania')
    if (i % 2) persona(k, rng, x + 0.7, y, -5, 0.1, { izq: [-0.1, -0.4, 0.3], der: [0.1, -0.4, 0.3] })
    else persona(k, rng, x - 0.5, y, -2.6, Math.PI + 0.3)
    if (i % 2) yield
  }
  k.en(9.5, y, -6, -0.3, () => pareja(k))
  k.en(14, y, -8.6, -0.5, () => musicos(k, rng))
  for (const [x, z, a] of [[6.6, -3.6, 2.3], [11.6, -3, 3.5]]) persona(k, rng, x, y, z, a)
  yield
  k.en(-9.6, y, -5.4, 0.7, () => { caballo(k, PELAJES[1], NEGRO, false, 0.8); jinete(k, { poncho: MANTA, bombacha: NEGRO, bota: BOTA, piel: PIEL[1], sombrero: NEGRO, cuero: CARETA }, false) })
  k.en(-14.2, y, -8.4, -0.5, () => { caballo(k, PELAJES[2], NEGRO, false, 0.2); k.con(new THREE.Matrix4().makeScale(1, 1, 1.4), () => k.torno('liso', [[0.36, 1.2], [0.33, 1.38], [0.2, 1.5], [0.02, 1.53]], 0, 0, 0, MANTA, 12, true)) })
  figura(k, -13.4, y, -7.1, 0.4, { torso: NEGRO, piernas: TELAS[2], piel: PIEL[0], pelo: PELOS[0], sombrero: NEGRO }, { der: [0.02, -0.3, 0.3] })
  yield
}
export const adentro = (pts: readonly P2[], x: number, z: number, margen: number): boolean =>
  pts.every((a, i) => { const b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / l < -margen })
