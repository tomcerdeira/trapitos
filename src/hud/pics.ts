import type { BarrioId } from '../rules'
import { h } from './dom'

const PICS = import.meta.glob<string>('./celu/*.webp', { eager: true, query: '?url', import: 'default' })
const PLACES = import.meta.glob<string>('../landing/{boca,mataderos,santelmo,palermo,nunez,recoleta,madero,obelisco}.webp', { eager: true, query: '?url', import: 'default' })

export const pic = (id: string): HTMLImageElement => h('img', { src: PICS[`./celu/${id}.webp`], alt: '', decoding: 'sync', draggable: 'false' })
export const placeUrl = (id: BarrioId): string => PLACES[`../landing/${id}.webp`]
