// Trapito clothes and what each barrio requires. No three or DOM.
import { HAZANAS } from './hazanas'
import { ESQUINAS, mias } from './imperio'
import { BARRIOS, type BarrioId, type Save, barrioById, plata } from './rules'

export type Zona = 'torso' | 'piernas' | 'pies' | 'cabeza' | 'cara'
export type RopaId = 'jean' | 'boina' | 'chaleco' | 'camisa' | 'anteojos' | 'camiseta' | 'gorra' | 'pantalon' | 'zapatos' | 'saco' | 'luces' | 'navidad'
export type Puesta = Partial<Record<Zona, RopaId>>
export interface Prenda { id: RopaId; zona: Zona; name: string; note: string; cost: number; regalo?: string }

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
  { id: 'navidad', zona: 'cabeza', name: 'Gorro de Papá Noel', note: 'Con 32 grados a la sombra. Es la tradición.', cost: 0, regalo: 'Regalo de Navidad' },
]
export const prenda = (id: RopaId): Prenda => ROPA.find((r) => r.id === id)!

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
export const PRENDA_BONUS = 0.03

export const falta = (s: Save, id: BarrioId): RopaId[] => VESTIR[id].filter((r) => !s.ropa.includes(r))
export const juntar = (list: readonly string[]): string => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`
export const puedeIr = (s: Save, id: BarrioId): boolean => s.owned.includes(id) || (s.money >= barrioById(id).cost && !falta(s, id).length)
export const vestirPara = (s: Save, id: BarrioId): Puesta => ({ ...s.puesta, ...Object.fromEntries(VESTIR[id].filter((r) => s.ropa.includes(r) && !(prenda(r).zona === 'cabeza' && s.puesta.cabeza === 'navidad')).map((r) => [prenda(r).zona, r])) })
/** Whoever plays on December 24 or 25, by their own clock, gets the Santa hat and keeps it. */
export function regaloDeNavidad(s: Save, now: Date): Pick<Save, 'ropa' | 'puesta'> | null {
  const today = now.getMonth() === 11 && [24, 25].includes(now.getDate())
  return today && !s.ropa.includes('navidad') ? { ropa: [...s.ropa, 'navidad'], puesta: { ...s.puesta, cabeza: 'navidad' } } : null
}
export function traba(s: Save, id: BarrioId): string | null {
  if (puedeIr(s, id)) return null
  const short = barrioById(id).cost - s.money
  const ropa = falta(s, id)
  return `Te falta ${juntar([...ropa.map((r) => prenda(r).name.toLowerCase()), ...(short > 0 ? [plata(short)] : [])])}.`
}

export interface Meta { text: string; k: number }
export function meta(s: Save): Meta | null {
  const b = BARRIOS.find((x) => !s.owned.includes(x.id))
  if (!b) {
    const n = mias(s).length
    if (n < ESQUINAS) return { text: `Tu ciudad: ${n} de ${ESQUINAS} esquinas`, k: n / ESQUINAS }
    const [done, all] = [s.hazanas.length, HAZANAS.length]
    return done < all ? { text: `Hazañas: ${done} de ${all}`, k: done / all } : null
  }
  if (s.money < b.cost) return { text: `${b.name}: ${plata(s.money)} de ${plata(b.cost)}`, k: s.money / b.cost }
  return { text: puedeIr(s, b.id) ? `Ya podés copar ${b.name}` : `Para ${b.name}: ${traba(s, b.id)}`, k: 1 }
}
