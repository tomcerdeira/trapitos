import { barrioAt } from '../city/streets/zone'
import type { Vec2 } from '../core/types'
import { type BarrioId, CARS, type CarKind, type CarPlan, type Rng, planCar } from '../rules'
import { keyFor } from './catalog'
import type { VehicleKey } from './vehicles'

interface Flota {
  kinds: Partial<Record<CarKind, number>>
  models: Partial<Record<CarKind, VehicleKey[]>>
  paint: string[]
  /** Chance of a beaten-up car, and how much grime the rest carries. */
  worn: number
  dirt: number
}

const FADED = ['#7d3b32', '#44607c', '#b9b09a', '#8f8d86', '#6d7467', '#a38a5c', '#7f93a0', '#54483f', '#93624a']
const PLAIN = ['#8e1b16', '#1d3f7a', '#e9e7e0', '#b9bcc0', '#5d6268', '#17181b', '#2f5a45', '#c9b48a', '#6f8fa8']
const SHINY = ['#0b0c0e', '#0b0c0e', '#f1f1ef', '#f1f1ef', '#c9ccd0', '#35393f', '#10203c', '#5a0f14']

const HUMILDE: Flota = {
  kinds: { fitito: 5, sedan: 4, pickup: 2.4, flete: 1.2, taxi: 0.7 },
  models: { sedan: ['p405', 'p405', 'hatch'] }, paint: FADED, worn: 0.7, dirt: 1,
}
const MEDIA: Flota = {
  kinds: { fitito: 2, sedan: 4, pickup: 1.2, flete: 0.7, taxi: 1.2, suv: 0.8 },
  models: { sedan: ['p405', 'p405', 'hatch', 'sedan'] }, paint: [...PLAIN, ...FADED], worn: 0.3, dirt: 0.8,
}
const CARA: Flota = {
  kinds: { suv: 4.5, sedan: 3.5, cabrio: 1.2, taxi: 0.7, pickup: 0.35 },
  models: { sedan: ['sedan', 'coupe', 'coupe', 'hatch'] }, paint: SHINY, worn: 0, dirt: 0.25,
}
const LUJO: Flota = { ...CARA, kinds: { suv: 4, sedan: 3, cabrio: 2.4, taxi: 0.6 }, models: { sedan: ['coupe', 'sedan'] }, dirt: 0.12 }
const CENTRO: Flota = {
  kinds: { taxi: 3.4, sedan: 3, fitito: 1.2, suv: 1.6, pickup: 1, flete: 1, cabrio: 0.6 },
  models: {}, paint: [...PLAIN, ...SHINY, ...FADED], worn: 0.16, dirt: 0.6,
}
const RESTO: Flota = { ...MEDIA, kinds: { ...MEDIA.kinds, suv: 1.4 }, worn: 0.18 }
const POR_BARRIO: Record<BarrioId, Flota> = {
  boca: HUMILDE, mataderos: { ...HUMILDE, kinds: { ...HUMILDE.kinds, pickup: 3.6, flete: 2.6 } }, santelmo: MEDIA,
  palermo: CARA, nunez: CARA, recoleta: LUJO, madero: LUJO, obelisco: CENTRO,
}
const flotaAt = (p: Vec2): Flota => { const z = barrioAt(p.x, p.z); return z ? POR_BARRIO[z] : RESTO }
const from = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]

export function planAt(rng: Rng, p: Vec2, tier: number): CarPlan {
  const { kinds, paint } = flotaAt(p)
  const pool = (Object.entries(kinds) as [CarKind, number][]).filter(([k]) => CARS[k].tier <= tier)
  let r = rng() * pool.reduce((s, [, w]) => s + w, 0)
  const kind = (pool.find(([, w]) => (r -= w) < 0) ?? pool[0])[0]
  return { ...planCar(rng, 0, kind), color: from(rng, paint) }
}

export function keyAt(plan: CarPlan, rng: Rng, p: Vec2): VehicleKey {
  const list = flotaAt(p).models[plan.spec.kind]
  return list ? from(rng, list) : keyFor(plan, rng)
}

/** 0 to 1 is grime. From 1 to 2 the paint is also gone: rust, primer and a door of another color. */
export function dirtAt(rng: Rng, p: Vec2): number {
  const { worn, dirt } = flotaAt(p)
  const roll = rng()
  return rng() < worn ? 1.15 + roll * 0.8 : (0.12 + roll ** 2 * 0.85) * dirt
}
