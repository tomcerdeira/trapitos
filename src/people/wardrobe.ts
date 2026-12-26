import * as THREE from 'three'
import { type Dress, type Dye, NO_DYE } from './batch'
import type { FolkName } from './clips'
import type { BarrioId } from '../rules'
import type { FanGoal, NpcRole } from './types'

type Rng = () => number
export const dye = (hex: string, k = 0.92): Dye => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, k] }
const list = (colors: string, k?: number) => colors.split(' ').map((c) => dye(c, k))
const pick = <T,>(r: Rng, from: readonly T[]): T => from[Math.floor(r() * from.length)]

const SHIRTS = list('#e9e6de #15171b #1f2c4a #5a1c22 #47503a #b98a2f #6f93b5 #8d8f92 #2f4f4a #a5452f #c9b79c #37415a #7c6a8e')
const HERS = [...SHIRTS, ...list('#b8687c #d9c3b0 #2c6e76 #8c2f49 #dcd3ea')]
const PANTS = list('#1c2433 #2d3b55 #17181b #6b5f4a #4b4e52 #8a7a5c #39424a')
const HAIR = list('#150f0c #2a1a10 #3d2616 #6a4a2a #8b8780 #54301c', 0.75)
const SILVER = list('#908e86 #b8b4a8 #dad4c5', 0.93)
const LOCAL: Record<BarrioId, Dye[]> = {
  boca: list('#152e71 #ffc638 #308a9b'), mataderos: list('#7a412e #b6a275 #3b4b30'),
  santelmo: list('#702032 #211c20 #b1734b'), palermo: list('#aa9283 #89a795 #afa2c4'),
  nunez: list('#eae7df #b91627 #27252c'), recoleta: list('#d5c7ac #233046 #ece4db'),
  madero: list('#202833 #eaeff1 #7090b5'), obelisco: list('#639bcc #f0eeeb #35333c'),
}
const CIVILIANS: readonly FolkName[] = ['m01', 'm08', 'm14', 'm16', 'm18', 'f01', 'f08', 'f12']
const SHAVED: FolkName = 'm18'
const WOMEN: readonly FolkName[] = ['f01', 'f08', 'f12']

export const silverHair = (dress: Dress) => SILVER.includes(dress.hair)
export const isWoman = (n: FolkName): boolean => WOMEN.includes(n)
export const anyone = (r: Rng): FolkName => pick(r, CIVILIANS)

const FACES = 4
const faceOf = (r: Rng) => Math.floor(r() * FACES)

export function outfit(name: FolkName, r: Rng, zone: BarrioId | null): Dress {
  if (r() < 0.2) return { shirt: NO_DYE, pants: NO_DYE, hair: r() < 0.5 ? pick(r, HAIR) : NO_DYE, face: faceOf(r) }
  const colors = zone && r() < 0.45 ? LOCAL[zone] : isWoman(name) ? HERS : SHIRTS
  return { shirt: pick(r, colors), pants: r() < 0.72 ? pick(r, PANTS) : NO_DYE, hair: r() < 0.18 && name !== SHAVED ? pick(r, SILVER) : r() < 0.7 ? pick(r, HAIR) : NO_DYE, face: faceOf(r) }
}

const like = (a: Dye, b: Dye) => a[3] > 0 === b[3] > 0 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 0.1
export interface Worn { model: FolkName; dress: Dress }
export const shade = ([r, g, b, k]: Dye): Dye => r + g + b < 0.12 ? [r + 0.07, g + 0.07, b + 0.075, k] : [r * 0.6, g * 0.6, b * 0.6, k]
export const twins = (a: Worn, b: Worn): boolean => a !== b && a.model === b.model && like(a.dress.shirt, b.dress.shirt)
export const SUITS = list('#1b2435 #333439 #4a4038 #5b6068 #171a20 #3a2f3f #6d6455', 0.98)
export const banded = ([r, g, b, k]: Dye): Dye => [r, g, b, k + 1]
export const weighted = (r: Rng, options: readonly (readonly [unknown, number])[]): number => { let k = r(); return Math.max(0, options.findIndex(([, w]) => (k -= w) < 0)) }
export const fanDress = (r: Rng, shirts: FanGoal['shirts']): Dress => ({ shirt: shirts[weighted(r, shirts)][0], pants: pick(r, PANTS), hair: pick(r, HAIR), face: faceOf(r) })
export const kit = (shirt: string, shorts: string, band = false): Dress => ({ shirt: band ? banded(dye(shirt)) : dye(shirt), pants: banded(dye(shorts)), hair: NO_DYE })

export const NOVIA: FolkName = 'f08'
export const SUITED: readonly FolkName[] = ['m08', 'm14']
const PLAIN: Dress = { shirt: NO_DYE, pants: NO_DYE, hair: NO_DYE }
const BOSSES: Record<BarrioId, [model: FolkName, shirt: string, pants: string, hair: string, tall: number, wide: number]> = {
  boca: ['m01', '#122e78', '#dfaa23', '#21120c', 1.06, 1.2],
  mataderos: ['m14', '#924423', '#31251e', '#604330', 1.04, 1.24],
  santelmo: ['m08', '#701729', '#161415', '#b7ada0', 1.08, 1.12],
  palermo: ['m16', '#17554e', '#d1bb96', '#e2b369', 1.11, 1.06],
  nunez: ['m01', '#f5f0df', '#be1525', '#241f1d', 1.1, 1.15],
  recoleta: ['m14', '#393158', '#c8b18e', '#b9b6ab', 1.08, 1.18],
  madero: ['m18', '#17263a', '#121721', '#161513', 1.12, 1.1],
  obelisco: ['m08', '#090d13', '#222630', '#dad8ce', 1.12, 1.23],
}

export interface Look { model: FolkName; shirt: string; pants: string; hair?: string; tall?: number }
export function casting(role: NpcRole, r: Rng, zone: BarrioId | null, look?: Look): { model: FolkName; dress: Dress; tall: number; wide: number } {
  if (look) return { model: look.model, dress: { shirt: dye(look.shirt), pants: dye(look.pants), hair: look.hair ? dye(look.hair, 0.8) : NO_DYE }, tall: look.tall ?? 1, wide: 1 }
  switch (role) {
    case 'chorro': return { model: 'chorro', dress: { ...PLAIN, shirt: dye('#2b2e36'), pants: dye('#1a1c21') }, tall: 0.98, wide: 1 }
    case 'rival': return {
      model: 'rival', dress: { ...PLAIN, pants: pick(r, PANTS), hair: pick(r, HAIR) },
      tall: 0.96 + r() * 0.1, wide: 0.96 + r() * 0.16,
    }
    case 'policia': return { model: 'policia', dress: { ...PLAIN, hair: dye('#17110d', 0.8) }, tall: 1.03, wide: 1.05 }
    case 'jefe': {
      const [model, shirt, pants, hair, tall, wide] = BOSSES[zone ?? 'mataderos']
      return { model, dress: { shirt: dye(shirt), pants: dye(pants), hair: dye(hair) }, tall, wide }
    }
    case 'novia': return { model: NOVIA, dress: { shirt: dye('#a3162c'), pants: dye('#16181f'), hair: dye('#1c0f0b', 0.7) }, tall: 0.97, wide: 1 }
    default: { const model = anyone(r); return { model, dress: outfit(model, r, zone), tall: 0.95 + r() * 0.09, wide: 1 } }
  }
}
