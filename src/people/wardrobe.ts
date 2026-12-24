import * as THREE from 'three'
import { type Dress, type Dye, NO_DYE } from './batch'
import type { FolkName } from './clips'
import type { FanGoal, NpcRole } from './types'

type Rng = () => number
export const dye = (hex: string, k = 0.92): Dye => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, k] }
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

export function outfit(name: FolkName, r: Rng): Dress {
  if (r() < 0.2) return { shirt: NO_DYE, pants: NO_DYE, hair: r() < 0.5 ? pick(r, HAIR) : NO_DYE }
  return { shirt: pick(r, isWoman(name) ? HERS : SHIRTS), pants: r() < 0.72 ? pick(r, PANTS) : NO_DYE, hair: r() < 0.7 ? pick(r, HAIR) : NO_DYE }
}

export const banded = ([r, g, b, k]: Dye): Dye => [r, g, b, k + 1]
export const weighted = (r: Rng, options: readonly (readonly [unknown, number])[]): number => { let k = r(); return Math.max(0, options.findIndex(([, w]) => (k -= w) < 0)) }
export const fanDress = (r: Rng, shirts: FanGoal['shirts']): Dress => ({ shirt: shirts[weighted(r, shirts)][0], pants: pick(r, PANTS), hair: pick(r, HAIR) })
export const kit = (shirt: string, shorts: string, band = false): Dress => ({ shirt: band ? banded(dye(shirt)) : dye(shirt), pants: banded(dye(shorts)), hair: NO_DYE })

export const NOVIA: FolkName = 'f08'
const PLAIN: Dress = { shirt: NO_DYE, pants: NO_DYE, hair: NO_DYE }
export interface Look { model: FolkName; shirt: string; pants: string; hair?: string; tall?: number }
export function casting(role: NpcRole, r: Rng, look?: Look): { model: FolkName; dress: Dress; tall: number; wide: number } {
  if (look) return { model: look.model, dress: { shirt: dye(look.shirt), pants: dye(look.pants), hair: look.hair ? dye(look.hair, 0.8) : NO_DYE }, tall: look.tall ?? 1, wide: 1 }
  switch (role) {
    case 'chorro': return { model: 'chorro', dress: { ...PLAIN, shirt: dye('#2b2e36'), pants: dye('#1a1c21') }, tall: 0.98, wide: 1 }
    case 'rival': return { model: 'rival', dress: PLAIN, tall: 1.01, wide: 1.03 }
    case 'policia': return { model: 'policia', dress: { ...PLAIN, hair: dye('#17110d', 0.8) }, tall: 1.03, wide: 1.05 }
    case 'jefe': return { model: 'm14', dress: { shirt: dye('#6d1020'), pants: dye('#0f1013'), hair: NO_DYE }, tall: 1.09, wide: 1.2 }
    case 'novia': return { model: NOVIA, dress: { shirt: dye('#a3162c'), pants: dye('#16181f'), hair: dye('#1c0f0b', 0.7) }, tall: 0.97, wide: 1 }
    default: { const model = anyone(r); return { model, dress: outfit(model, r), tall: 0.95 + r() * 0.09, wide: 1 } }
  }
}
