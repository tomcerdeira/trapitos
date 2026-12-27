import * as THREE from 'three'
import { forget, LATE } from '../assets'
import { atOnce } from '../core/spread'
import type { CarKind, CarPlan, Rng } from '../rules'
import { buildColectivo } from './colectivo'
import { balloons, champions, lightBar, taxiSign } from './extras'
import { buildBici, buildMoto } from './moto'
import { buildVehicle, upholstery, type VehicleKey, type VehicleModel } from './vehicles'

const RECIPES: Record<string, Parameters<typeof buildVehicle>[1]> = {
  fiat147: { file: 'fiat147', len: 3.6, cell: 0.012 },
  p405: { file: 'p405', len: 4.4, panes: /Plastic/, extra: (s) => upholstery(s, 4.4, 1.7, [0.1, -0.85]) },
  sedan: { file: 'sedan', len: 4.4 },
  hatch: { file: 'hatch', len: 3.95 },
  coupe: { file: 'coupe', len: 4.4 },
  minivan: { file: 'minivan', len: 4.6 },
  offroad: { file: 'offroad', len: 4.6 },
  pickup: { file: 'pickup', len: 5.2 },
  sport: { file: 'sport', len: 4.3 },
  truck: { file: 'truck', len: 5.6, cell: 0.012, shell: (s) => s.add(new THREE.BoxGeometry(2.16, 1.72, 3.66), { paint: 1, rough: 0.4 }, new THREE.Matrix4().setPosition(0, 1.74, -0.92)) },
  limo: { file: 'limo', len: 7.8, panes: /Plastic/, extra: (s) => { upholstery(s, 7.8, 1.7, [1.8, 0.4, -1, -2.4]); balloons(s) } },
  tow: { file: 'tow', len: 6.4 },
  taxi: { file: 'p405', len: 4.4, livery: 'taxi', panes: /Plastic/, extra: (s, a) => { upholstery(s, 4.4, 1.7, [0.1, -0.85]); taxiSign(s, a) } },
  patrulla: { file: 'sedan', len: 4.4, livery: 'patrulla', extra: lightBar },
  campeones: { file: 'campeones', len: 9, cell: 0.02, yaw: 0, tint: '#0d1518', alpha: 0.4, extra: champions },
  ufo: { file: 'ufo', len: 5, cell: 0.03, yaw: 0, tint: '#bfe8ff', alpha: 0.22 },
}

const isLate = (file: string) => (LATE as readonly string[]).includes(file)

export type Catalog = Map<VehicleKey, VehicleModel>
export function buildCatalog(): Catalog {
  const out: Catalog = new Map()
  const now = Object.entries(RECIPES).filter(([, r]) => !isLate(r.file))
  for (const [key, r] of now) out.set(key as VehicleKey, atOnce(buildVehicle(key as VehicleKey, r)))
  for (const m of [buildColectivo(), buildMoto(), buildBici()]) out.set(m.key, m)
  forget(now.map(([, r]) => r.file))
  return out
}
export function* buildLate(name: (typeof LATE)[number]): Generator<void, VehicleModel> {
  const v = yield* buildVehicle(name, RECIPES[name])
  forget([name])
  return v
}

const VARIANTS: Record<CarKind, VehicleKey[]> = {
  fitito: ['fiat147'], sedan: ['p405', 'sedan', 'hatch', 'coupe'], taxi: ['taxi'], suv: ['offroad', 'minivan'], pickup: ['pickup'],
  flete: ['truck'], cabrio: ['sport'], limo: ['limo'], bus: ['campeones'], ufo: ['ufo'],
}
export const isIn = (c: Catalog, kind: CarKind): boolean => VARIANTS[kind].every((k) => c.has(k))
export const keyFor = (plan: CarPlan, rng: Rng): VehicleKey => { const l = VARIANTS[plan.spec.kind]; return l[Math.floor(rng() * l.length)] }

const c = new THREE.Color()
export function tintFor(key: VehicleKey, color: string): [number, number, number] {
  if (key === 'colectivo') return [1, 1, 1]
  c.set(key === 'limo' ? '#f3eef0' : key === 'taxi' ? '#0c0c0e' : color)
  return [c.r, c.g, c.b]
}
