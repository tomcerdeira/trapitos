import * as THREE from 'three'
import { type Dress, type Dye, NO_DYE } from './batch'
import type { FolkName } from './clips'
import type { NpcRole } from './types'

type Rng = () => number
const dye = (hex: string, k = 0.92): Dye => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, k] }
const list = (colors: string, k?: number) => colors.split(' ').map((c) => dye(c, k))
const pick = <T,>(r: Rng, from: readonly T[]): T => from[Math.floor(r() * from.length)]

const SHIRTS = list('#e9e6de #15171b #1f2c4a #5a1c22 #47503a #b98a2f #6f93b5 #8d8f92 #2f4f4a #a5452f #c9b79c #37415a #7c6a8e')
const HERS = [...SHIRTS, ...list('#b8687c #d9c3b0 #2c6e76 #8c2f49 #dcd3ea')]
const PANTS = list('#1c2433 #2d3b55 #17181b #6b5f4a #4b4e52 #8a7a5c #39424a')
const HAIR = list('#150f0c #2a1a10 #3d2616 #6a4a2a #8b8780 #54301c', 0.75)
const CIVILIANS: readonly FolkName[] = ['m01', 'm08', 'm14', 'm16', 'm18', 'f01', 'f08', 'f12']
const WOMEN: readonly FolkName[] = ['f01', 'f08', 'f12']

export const isWoman = (n: FolkName): boolean => WOMEN.includes(n)
export const anyone = (r: Rng): FolkName => pick(r, CIVILIANS)

/** Ropa al azar; uno de cada cinco queda como vino. */
export function outfit(name: FolkName, r: Rng): Dress {
  if (r() < 0.2) return { shirt: NO_DYE, pants: NO_DYE, hair: r() < 0.5 ? pick(r, HAIR) : NO_DYE }
  return { shirt: pick(r, isWoman(name) ? HERS : SHIRTS), pants: r() < 0.72 ? pick(r, PANTS) : NO_DYE, hair: r() < 0.7 ? pick(r, HAIR) : NO_DYE }
}

const PLAIN: Dress = { shirt: NO_DYE, pants: NO_DYE, hair: NO_DYE }
/** Los personajes de la partida se reconocen de lejos y siempre igual. */
export function casting(role: NpcRole, r: Rng): { model: FolkName; dress: Dress; tall: number; wide: number } {
  switch (role) {
    case 'chorro': return { model: 'chorro', dress: { ...PLAIN, shirt: dye('#2b2e36'), pants: dye('#1a1c21') }, tall: 0.98, wide: 1 }
    case 'rival': return { model: 'rival', dress: PLAIN, tall: 1.01, wide: 1.03 }
    case 'policia': return { model: 'policia', dress: { ...PLAIN, hair: dye('#17110d', 0.8) }, tall: 1.03, wide: 1.05 }
    case 'jefe': return { model: 'm14', dress: { shirt: dye('#6d1020'), pants: dye('#0f1013'), hair: NO_DYE }, tall: 1.09, wide: 1.2 }
    default: { const model = anyone(r); return { model, dress: outfit(model, r), tall: 0.95 + r() * 0.09, wide: 1 } }
  }
}
