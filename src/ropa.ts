// Ropa del trapito y qué pide cada barrio. Sin three ni DOM.
import { type BarrioId, type Save, barrioById, plata } from './rules'

export type Zona = 'torso' | 'piernas' | 'pies' | 'cabeza' | 'cara'
export type RopaId = 'jean' | 'boina' | 'chaleco' | 'camisa' | 'anteojos' | 'camiseta' | 'gorra' | 'pantalon' | 'zapatos' | 'saco' | 'luces'
export type Puesta = Partial<Record<Zona, RopaId>>
export interface Prenda { id: RopaId; zona: Zona; name: string; note: string; cost: number }

export const ROPA: readonly Prenda[] = [
  { id: 'boina', zona: 'cabeza', name: 'Boina', note: 'De paisano. En la feria sin boina no sos nadie.', cost: 12_000 },
  { id: 'jean', zona: 'piernas', name: 'Jean', note: 'Largo y sin agujeros. Un lujo.', cost: 16_000 },
  { id: 'chaleco', zona: 'torso', name: 'Chaleco naranja', note: 'Con esto parecés oficial.', cost: 32_000 },
  { id: 'anteojos', zona: 'cara', name: 'Anteojos de sol', note: 'Truchos, pero de lejos no se nota.', cost: 45_000 },
  { id: 'camisa', zona: 'torso', name: 'Camisa celeste', note: 'Planchada. Con un poco de fe.', cost: 70_000 },
  { id: 'gorra', zona: 'cabeza', name: 'Gorra', note: 'Con la visera derecha, como corresponde.', cost: 60_000 },
  { id: 'camiseta', zona: 'torso', name: 'Camiseta de fútbol', note: 'La 10. Los días de partido vale oro.', cost: 130_000 },
  { id: 'zapatos', zona: 'pies', name: 'Zapatos lustrados', note: 'Hacen ruido a persona importante.', cost: 170_000 },
  { id: 'pantalon', zona: 'piernas', name: 'Pantalón de vestir', note: 'Con raya. No te sientes en el cordón.', cost: 220_000 },
  { id: 'saco', zona: 'torso', name: 'Saco y corbata', note: 'El portero de la torre te dice "señor".', cost: 600_000 },
  { id: 'luces', zona: 'torso', name: 'Saco de lentejuelas', note: 'Para la calle Corrientes. Se ve desde el avión.', cost: 1_400_000 },
]
export const prenda = (id: RopaId): Prenda => ROPA.find((r) => r.id === id)!

/** Lo que hay que tener para laburar en cada barrio. */
export const VESTIR: Record<BarrioId, readonly RopaId[]> = {
  boca: [],
  mataderos: ['boina', 'jean'],
  santelmo: ['chaleco', 'jean'],
  palermo: ['camisa', 'anteojos', 'jean'],
  nunez: ['camiseta', 'gorra', 'jean'],
  recoleta: ['camisa', 'pantalon', 'zapatos'],
  madero: ['saco', 'pantalon', 'zapatos'],
  obelisco: ['luces', 'pantalon', 'zapatos'],
}
/** Cada prenda comprada sube las propinas. */
export const PRENDA_BONUS = 0.03

export const falta = (s: Save, id: BarrioId): RopaId[] => VESTIR[id].filter((r) => !s.ropa.includes(r))
/** "Boina y Jean" */
export const juntar = (list: readonly string[]): string => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`
export const nombres = (ids: readonly RopaId[]): string => juntar(ids.map((r) => prenda(r).name.toLowerCase()))
export const puedeIr = (s: Save, id: BarrioId): boolean => s.owned.includes(id) || (s.money >= barrioById(id).cost && !falta(s, id).length)
/** Lo puesto más la ropa que pide el barrio, si la tiene. */
export const vestirPara = (s: Save, id: BarrioId): Puesta => ({ ...s.puesta, ...Object.fromEntries(VESTIR[id].filter((r) => s.ropa.includes(r)).map((r) => [prenda(r).zona, r])) })
/** Por qué no se puede ir todavía. null: se puede. */
export function traba(s: Save, id: BarrioId): string | null {
  if (puedeIr(s, id)) return null
  const short = barrioById(id).cost - s.money
  const ropa = falta(s, id)
  return `Te falta ${juntar([...ropa.map((r) => prenda(r).name.toLowerCase()), ...(short > 0 ? [plata(short)] : [])])}.`
}
