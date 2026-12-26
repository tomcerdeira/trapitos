import type { Box } from '../../cars/types'
import type { Furniture } from './furniture'
import type { Item } from './pool'

/** Box flush with the ground in prop axes: center x, z, half width in x and half length in z. */
interface Foot { x: number; z: number; hx: number; hz: number; turn?: number; low?: boolean }
const round = (r: number, z = 0): Foot[] => [{ x: 0, z, hx: r * 0.93, hz: r * 0.93 }]
const pole = round(0.12)

export const FOOT: Record<Furniture, readonly Foot[]> = {
  led: round(0.17), sodio: round(0.17), farola: round(0.24), semaforoA: round(0.17), semaforoB: round(0.17), chapa: round(0.05), parada: round(0.05), poste: round(0.15), bolardo: round(0.1), buzon: round(0.27),
  tacho: round(0.22, 0.2), caja: [{ x: 0, z: 0, hx: 0.48, hz: 0.24 }], cazuela: [],
  contenedor: [{ x: 0, z: 0, hx: 0.98, hz: 0.68 }],
  kiosco: [{ x: 0, z: 0, hx: 1.35, hz: 0.7 }, { x: 1.54, z: -0.85, hx: 0.31, hz: 0.04, turn: 0.95 }, { x: -1.54, z: -0.85, hx: 0.31, hz: 0.04, turn: -0.95 }],
  refugio: [{ x: -0.13, z: -0.66, hx: 1.8, hz: 0.04 }, { x: -0.45, z: -0.36, hx: 1.15, hz: 0.2 }, { x: 2.02, z: 0.02, hx: 0.1, hz: 0.68 }, { x: -2.5, z: 0.2, hx: pole[0].hx, hz: pole[0].hz }],
  banco: [{ x: 0, z: -0.06, hx: 0.88, hz: 0.3, low: true }], bicis: [-1.1, -0.37, 0.37, 1.1].map((x) => ({ x, z: 0, hx: 0.03, hz: 0.35 })),
  mesa: [{ x: 0, z: 0, hx: 0.86, hz: 0.34, low: true }], sombrilla: [{ x: 0, z: 0, hx: 0.86, hz: 0.34, low: true }], toldito: [{ x: 0, z: 0, hx: 0.86, hz: 0.34, low: true }], maceton: [{ x: 0, z: 0, hx: 0.68, hz: 0.28 }], pizarra: [{ x: 0, z: 0, hx: 0.28, hz: 0.24, low: true }],
  parrilla: [{ x: 0.22, z: 0, hx: 0.8, hz: 0.27, low: true }], cajones: [{ x: 0, z: 0.06, hx: 0.88, hz: 0.25, low: true }], florista: [{ x: 0, z: 0, hx: 1, hz: 0.52 }], bici: [{ x: 0, z: 0, hx: 0.88, hz: 0.2, low: true }], mateada: [{ x: 0, z: 0, hx: 0.82, hz: 0.22, low: true }], bolsas: [{ x: -0.05, z: 0.05, hx: 0.6, hz: 0.24, low: true }],
  fuente: [0, 1, 2].map((i) => ({ x: 0, z: 0, hx: 3.4, hz: 1.85, turn: (i * Math.PI) / 3 })),
}

export function boxesOf(it: Item, feet: readonly Foot[]): Box[] {
  const [s, c] = [Math.sin(it.turn), Math.cos(it.turn)]
  return feet.map((f) => ({ x: it.x + (f.x * c + f.z * s) * it.sx, z: it.z + (-f.x * s + f.z * c) * it.sx, heading: it.turn + (f.turn ?? 0), halfWidth: f.hx * it.sx, halfLen: f.hz * it.sx, low: f.low }))
}
export const trunkBox = (it: Item, r: number): Box => ({ x: it.x, z: it.z, heading: it.turn, halfWidth: r * it.sx, halfLen: r * it.sx })
export const reachOf = (b: Box, nx: number, nz: number): number => {
  const [s, c] = [Math.sin(b.heading), Math.cos(b.heading)]
  return Math.abs(nx * c - nz * s) * b.halfWidth + Math.abs(nx * s + nz * c) * b.halfLen
}

/** Light things a street scene may push aside. The rest is bolted to the ground. */
export const LOOSE: readonly Furniture[] = ['mesa', 'sombrilla', 'toldito', 'maceton', 'pizarra', 'parrilla', 'cajones', 'florista', 'bici', 'mateada', 'bolsas', 'banco', 'tacho']

const CELL = 6
const WIDEST = 3.9
const key = (i: number, j: number) => i * 65536 + j
export class Solids {
  private cells = new Map<number, Box[]>()
  private at = (b: Box) => key(Math.floor(b.x / CELL), Math.floor(b.z / CELL))
  add(list: readonly Box[]) {
    for (const b of list) {
      const k = this.at(b)
      const cell = this.cells.get(k)
      if (cell) cell.push(b)
      else this.cells.set(k, [b])
    }
  }
  remove(list: readonly Box[]) {
    for (const b of list) {
      const k = this.at(b)
      const rest = (this.cells.get(k) ?? []).filter((q) => q !== b)
      if (rest.length) this.cells.set(k, rest)
      else this.cells.delete(k)
    }
  }
  near(x: number, z: number, r: number): Box[] {
    const out: Box[] = []
    const far = r + WIDEST
    for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++) for (let j = Math.floor((z - far) / CELL); j <= Math.floor((z + far) / CELL); j++) {
      const cell = this.cells.get(key(i, j))
      if (cell) for (const b of cell) if (Math.hypot(b.x - x, b.z - z) < r + Math.max(b.halfLen, b.halfWidth)) out.push(b)
    }
    return out
  }
}
