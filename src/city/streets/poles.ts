import type { City, Edge } from '../city'
import { bajoRampa } from '../hitos/traza'
import { lanesOf } from './lanes'
import { hash } from './noise'
import { atStart } from './starts'
import { barrioAt, isAvenue } from './zone'

const POLE_STEP = 28
const END = 6
const SHIFTS = Array.from({ length: 33 }, (_, i) => Math.ceil(i / 2) * (i % 2 ? 0.25 : -0.25))
interface Pole { t: number; x: number; z: number }

const hasPoles = (city: City, e: Edge): boolean => {
  const p = city.nodes[e.a]
  const mid = city.pointOn(e, e.length / 2)
  if (bajoRampa(mid.x, mid.z) !== null) return false
  const zone = barrioAt(p.x, p.z)
  if (isAvenue(e) || e.width < 11 || zone === 'madero' || zone === 'obelisco' || zone === 'recoleta') return false
  return hash(e.street + 19) < (zone === 'boca' || zone === 'mataderos' ? 0.75 : 0.42)
}
export function polesOf(city: City, e: Edge): Pole[] {
  if (!hasPoles(city, e)) return []
  const l = lanesOf(city, e)
  const room = l.t1 - l.t0 - END * 2
  if (room < 20) return []
  const n = Math.round(room / POLE_STEP)
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = (t: number) => {
      const k = l.kerbs.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))
      return { t, ...city.pointOn(e, t, -k.left - 0.24) }
    }
    const t = l.t0 + END + (room * i) / n
    return at(t + (SHIFTS.find((d) => !atStart(city, at(t + d))) ?? 0))
  })
}
