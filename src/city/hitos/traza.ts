import type { Vec2 } from '../../core/types'

// Road line of the Nicolás Avellaneda bridge, in world meters. No three: the streets read it too.

/** The real one is 50 m further along the same road: here the river is narrower and lies more to the north. */
export const PUENTE = { x: 7134, z: 2527.5, dx: 0.7007, dz: 0.7134 }
export const RASANTE = 21
export const MEDIO = 43
export const ANCHO = 12.4
const CANTO = 1.7
const PASO = 6

export interface Punto extends Vec2 { y: number; dx: number; dz: number; s: number }

const boca = (k: number): Vec2 => ({ x: PUENTE.x + PUENTE.dx * MEDIO * k, z: PUENTE.z + PUENTE.dz * MEDIO * k })

/** Rounds the corners of a line and samples it every few meters, with its height at each point. */
function trazar(vertices: readonly Vec2[], alto: (s: number, total: number) => number): Punto[] {
  let linea = [...vertices]
  for (let i = 0; i < 3; i++) linea = linea.flatMap((p, j) => {
    const q = linea[j + 1]
    if (!q) return [p]
    const L = Math.hypot(q.x - p.x, q.z - p.z)
    const t = Math.min(0.25, 14 / L)
    const en = (u: number) => ({ x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u })
    return [...(j ? [] : [p]), ...(j ? [en(t)] : []), ...(j < linea.length - 2 ? [en(1 - t)] : [])]
  })
  const largo = linea.reduce<number[]>((l, p, i) => [...l, i ? l[i - 1] + Math.hypot(p.x - linea[i - 1].x, p.z - linea[i - 1].z) : 0], [])
  const total = largo[largo.length - 1]
  const en = (s: number): Vec2 => {
    const i = Math.max(1, largo.findIndex((l) => l >= Math.min(total, Math.max(0, s))))
    const t = (Math.min(total, Math.max(0, s)) - largo[i - 1]) / (largo[i] - largo[i - 1] || 1)
    return { x: linea[i - 1].x + (linea[i].x - linea[i - 1].x) * t, z: linea[i - 1].z + (linea[i].z - linea[i - 1].z) * t }
  }
  const n = Math.round(total / PASO)
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (total * i) / n
    const [a, b] = [en(s - 1), en(s + 1)]
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    return { ...en(s), s, y: alto(s, total), dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }
  })
}

/** Along the street between the blocks, a little off its middle where a building sticks out. */
const CALLE: Vec2[] = [[7063.3, 2459.4], [7038, 2411.2], [6995.4, 2320.4], [6952.8, 2227.1], [6915.3, 2146.9]].map(([x, z]) => ({ x, z }))
/** The turn inside the last block, down to the avenue. */
const VUELTA: Vec2[] = [[6880, 2105], [6850, 2106], [6824.6, 2117]].map(([x, z]) => ({ x, z }))
/** Height over the last street that the north ramp crosses: a bus fits under it. */
const CRUCE = 5.7
/** Meters of ramp left after that street, inside the block where it lands. */
const CAIDA = 78
export const NORTE = trazar(
  [boca(-1), ...CALLE, ...VUELTA],
  (s, L) => (s < L - CAIDA ? RASANTE + ((CRUCE - RASANTE) * s) / (L - CAIDA) : 0.25 + (CRUCE - 0.25) * ((L - s) / CAIDA)),
)
export const SUR = trazar([boca(1), { x: boca(1).x + PUENTE.dx * 300, z: boca(1).z + PUENTE.dz * 300 }], (s, L) => RASANTE + ((0.2 - RASANTE) * s) / L)

const TODO = [...NORTE, ...SUR]
const [X0, X1, Z0, Z1] = [Math.min(...TODO.map((p) => p.x)), Math.max(...TODO.map((p) => p.x)), Math.min(...TODO.map((p) => p.z)), Math.max(...TODO.map((p) => p.z))]

/** Free height under the ramps at a point, or null when no ramp passes within `margen` meters of its edge. */
export function bajoRampa(x: number, z: number, margen = 0): number | null {
  const cerca = margen + ANCHO
  if (x < X0 - cerca || x > X1 + cerca || z < Z0 - cerca || z > Z1 + cerca) return null
  for (const p of TODO) {
    const [ox, oz] = [x - p.x, z - p.z]
    if (Math.abs(ox * p.dx + oz * p.dz) <= PASO / 2 + 0.5 && Math.abs(ox * p.dz - oz * p.dx) <= ANCHO / 2 + margen) return p.y - CANTO
  }
  return null
}
