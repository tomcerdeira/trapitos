import { seeded } from '../rules'
import type { City, Edge } from './city'

/** Lugar para estacionar contra el cordón. `heading`: hacia dónde mira el auto (rotation.y, frente +z). */
export interface Slot { id: string; edge: number; side: 1 | -1; t: number; x: number; z: number; heading: number; len: number }

export const SLOT_LEN = 6.2
export const CAR_HALF = 1
const cache = new WeakMap<City, Map<number, Slot[]>>()

/** Lugares de un tramo, siempre los mismos. Mano única: se estaciona de los dos lados, mirando a favor. */
export function slotsOf(city: City, e: Edge): Slot[] {
  if (!cache.has(city)) cache.set(city, new Map())
  const known = cache.get(city)!
  if (known.has(e.id)) return known.get(e.id)!
  const out: Slot[] = []
  const rng = seeded(e.id * 7919 + 13)
  const room = e.length - 32
  if (e.road >= 6.5 && room > SLOT_LEN * 2) for (const side of [1, -1] as const) {
    if (side < 0 && e.road < 8.4) continue
    const n = Math.floor(room / SLOT_LEN)
    const start = (e.length - n * SLOT_LEN) / 2
    const flip = side < 0 && !e.oneWay
    for (let i = 0; i < n; i++) {
      if (rng() < 0.1) continue // garaje o rampa
      const t = start + (i + 0.5) * SLOT_LEN
      const p = city.pointOn(e, t, side * (e.road / 2 - CAR_HALF - 0.25))
      out.push({ id: `${e.id}:${side}:${i}`, edge: e.id, side, t, x: p.x, z: p.z, heading: Math.atan2(flip ? -e.dx : e.dx, flip ? -e.dz : e.dz), len: SLOT_LEN })
    }
  }
  known.set(e.id, out)
  return out
}

export const slotsNear = (city: City, x: number, z: number, r: number): Slot[] =>
  city.edgesNear(x, z, r + 40).flatMap((e) => slotsOf(city, e)).filter((s) => Math.hypot(s.x - x, s.z - z) < r)
