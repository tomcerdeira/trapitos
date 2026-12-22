import * as THREE from 'three'
import { type City, type Edge, type RoadNode } from '../city'
import { hash } from './noise'
import { type Lanes, lanesOf, nodeCobble } from './lanes'
import { barrioAt, isAvenue, isOldTown } from './zone'

/** Banderas de aFin.x: tiene que coincidir con roadShader. */
const FLAG = { lane: 1, cobble: 2, twoWay: 4, zebraA: 8, zebraB: 16, rails: 32, avenue: 64 } as const
const OVER = 0.35
/** Sin cordón de ese lado: se aleja para que no pinte mugre ni ciclovía. */
const OPEN = 40

class Sheet {
  pos: number[] = []; calle: number[] = []; tramo: number[] = []; fin: number[] = []; dir: number[] = []; idx: number[] = []
  constructor(private tramoV: number[], private finV: number[], private dirV: number[]) {}
  vertex(x: number, y: number, z: number, calle: number[]) {
    this.pos.push(x, y, z); this.calle.push(...calle); this.tramo.push(...this.tramoV); this.fin.push(...this.finV); this.dir.push(...this.dirV)
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    const n = this.pos.length / 3
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('aCalle', new THREE.Float32BufferAttribute(this.calle, 4))
    g.setAttribute('aTramo', new THREE.Float32BufferAttribute(this.tramo, 4))
    g.setAttribute('aFin', new THREE.Float32BufferAttribute(this.fin, 4))
    g.setAttribute('aDir', new THREE.Float32BufferAttribute(this.dir, 2))
    g.setIndex(this.idx)
    return g
  }
}

const flagsOf = (city: City, e: Edge, l: Lanes): number => {
  const p = city.nodes[e.a]
  const rails = l.cobble && isOldTown(barrioAt(p.x, p.z)) && hash(e.street + 71) < 0.4
  return FLAG.lane | (l.cobble ? FLAG.cobble : 0) | (e.oneWay ? 0 : FLAG.twoWay) | (l.crossA ? FLAG.zebraA : 0) | (l.crossB ? FLAG.zebraB : 0) | (rails ? FLAG.rails : 0) | (isAvenue(e) ? FLAG.avenue : 0)
}

export interface Placed { geometry: THREE.BufferGeometry; x: number; z: number }

export function edgeGeometry(city: City, e: Edge): Placed {
  const l = lanesOf(city, e)
  const p = city.nodes[e.a]
  const [x, z] = [Math.round(p.x), Math.round(p.z)]
  const s = new Sheet([l.t0, l.t1, e.road / 2, Math.floor(hash(e.id) * 200)], [flagsOf(city, e, l), l.lanes, l.driveMin, l.driveMax], [e.dx, e.dz])
  l.kerbs.forEach((k, i) => {
    for (const side of [-k.left - OVER, 0, k.right + OVER]) {
      const q = city.pointOn(e, k.t, side)
      s.vertex(q.x - x, 0, q.z - z, [side, k.t, side + k.left + (k.openL ? OPEN : 0), k.right - side + (k.openR ? OPEN : 0)])
    }
    if (i === 0) return
    const b = i * 3
    for (const c of [0, 1]) s.idx.push(b + c - 3, b + c - 2, b + c, b + c, b + c - 2, b + c + 1)
  })
  return { geometry: s.geometry(), x, z }
}

/** Bocacalle de adoquín. En asfalto alcanza con el piso general. */
export function nodeGeometry(city: City, n: RoadNode): Placed | null {
  if (!nodeCobble(city, n)) return null
  const e = city.edges[n.edges[0]]
  let r = 4
  for (const id of n.edges) {
    const f = city.edges[id]
    const l = lanesOf(city, f)
    const k = f.a === n.id ? l.kerbs[0] : l.kerbs[l.kerbs.length - 1]
    r = Math.max(r, Math.hypot(f.a === n.id ? l.t0 : f.length - l.t1, Math.max(k.left, k.right)) + 1)
  }
  const [x, z] = [Math.round(n.x), Math.round(n.z)]
  const s = new Sheet([0, 0, 0, 0], [FLAG.cobble, 0, 0, 0], [e.dx, e.dz])
  s.vertex(n.x - x, -0.012, n.z - z, [0, 0, 9, 9])
  for (let i = 0; i <= 20; i++) {
    const [u, v] = [Math.cos((i / 20) * Math.PI * 2) * r, Math.sin((i / 20) * Math.PI * 2) * r]
    s.vertex(n.x - x + u, -0.012, n.z - z + v, [-u * e.dz + v * e.dx, u * e.dx + v * e.dz, 9, 9])
    if (i) s.idx.push(0, i + 1, i)
  }
  return { geometry: s.geometry(), x, z }
}

/** Piso general que sigue al jugador. */
export function floorGeometry(size: number): THREE.BufferGeometry {
  const s = new Sheet([0, 0, 0, 0], [0, 0, 0, 0], [1, 0])
  const n = 6
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    s.vertex((i / n - 0.5) * size, 0, (j / n - 0.5) * size, [0, 0, 9, 9])
    if (i && j) { const [a, b, c, d] = [(i - 1) * (n + 1) + j - 1, (i - 1) * (n + 1) + j, i * (n + 1) + j - 1, i * (n + 1) + j]; s.idx.push(a, b, c, c, b, d) }
  }
  return s.geometry()
}
