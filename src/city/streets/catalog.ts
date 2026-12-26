import type * as THREE from 'three'
import { type Furniture, MAKERS, RANGE } from './furniture'
import { furnitureMaterial } from './furnitureMaterial'
import { Pool } from './pool'
import { treeMaterial, treeShadow } from './treeMaterial'
import { buildHedge, buildPotted, buildTree, buildTuft } from './treeShape'
import type { Species } from './zone'

const SPECIES: Species[] = ['platano', 'jacaranda', 'tipa', 'borracho']
const VARIANTS = 3
const TRUNK: Record<Species, number> = { platano: 0.32, jacaranda: 0.25, tipa: 0.38, borracho: 0.46 }
export const TREE_TO_KERB = 0.85
const TREE_RANGE = [42, 125, 420]
const TUFT_RANGE = 34

export interface TreePool { pool: Pool; tree(species: Species, park: boolean, roll: number): number; tuft: number; hedge: number; potted: number; trunk(kind: number): number }
export function createTreePool(capacity: number): TreePool {
  const geometries: THREE.BufferGeometry[] = []
  const spots: { key: string; first: number }[] = []
  for (const s of SPECIES) for (let v = 0; v < VARIANTS; v++) {
    const park = v === VARIANTS - 1
    const t = buildTree(s, v, park ? null : TREE_TO_KERB)
    spots.push({ key: `${s}${v}`, first: geometries.length })
    geometries.push(t.near, t.mid, t.far)
  }
  const tuftAt = geometries.push(buildTuft()) - 1
  const hedgeAt = geometries.push(buildHedge(170, 0.4), buildHedge(30, 0.8)) - 2
  const pottedAt = geometries.push(...buildPotted()) - 2
  const pool = new Pool(capacity, geometries, treeMaterial(), true, treeShadow())
  const kinds = new Map(spots.map(({ key, first }) => [key, pool.define(TREE_RANGE.map((until, i) => ({ geometry: first + i, until })))]))
  const radius = new Map(spots.map(({ key }, i) => [kinds.get(key)!, TRUNK[SPECIES[Math.floor(i / VARIANTS)]]]))
  const tuft = pool.define([{ geometry: tuftAt, until: TUFT_RANGE }])
  const hedge = pool.define([{ geometry: hedgeAt, until: 32 }, { geometry: hedgeAt + 1, until: 170 }])
  const potted = pool.define([{ geometry: pottedAt, until: 24 }, { geometry: pottedAt + 1, until: 90 }])
  return { pool, tuft, hedge, potted, trunk: (kind) => radius.get(kind) ?? 0, tree: (s, park, roll) => kinds.get(`${s}${park ? VARIANTS - 1 : Math.floor(roll * (VARIANTS - 1))}`)! }
}

export interface FurniturePool { pool: Pool; kind: Record<Furniture, number> }
export function createFurniturePool(capacity: number): FurniturePool {
  const names = Object.keys(MAKERS) as Furniture[]
  const levels = names.map((n) => MAKERS[n]())
  const pool = new Pool(capacity, levels.flat(), furnitureMaterial(), false)
  let first = 0
  const kind = Object.fromEntries(names.map((n, i) => {
    const at = first
    first += levels[i].length
    return [n, pool.define(levels[i].map((_, k) => ({ geometry: at + k, until: k === levels[i].length - 1 ? RANGE[n][1] : RANGE[n][0] })))]
  })) as Record<Furniture, number>
  return { pool, kind }
}
