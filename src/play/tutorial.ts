import { falta, prenda, puedeIr } from '../ropa'
import { BARRIOS, type Leccion, type Save, type Tutorial } from '../rules'
import { COSAS, abierta } from '../ventas'

/** Cars guided with hints. Until then nothing unusual gets in the way. */
const PRACTICE = 2
const AFTER: readonly Leccion[] = ['guardado', 'celu', 'ofrecer', 'ropa', 'mapa']

export const practicing = (s: Save): boolean => !!s.tutorial && s.tutorial.autos < PRACTICE
export const finished = (s: Save): boolean => !!s.tutorial && s.tutorial.autos >= PRACTICE
/** Has not parked a car with hints yet: the welcome is shown. */
export const isNew = (s: Save): boolean => s.tutorial?.autos === 0

export const learn = (s: Save, id: Leccion): Partial<Save> =>
  s.tutorial && !s.tutorial.vistas.includes(id) ? { tutorial: { ...s.tutorial, vistas: [...s.tutorial.vistas, id] } } : {}
/** Whoever skips still gets the street hints for their first car, and nothing after it. */
export const skipped = (s: Save): Tutorial | null => (s.total > 0 ? null : { autos: PRACTICE - 1, vistas: [...AFTER] })
const skipping = (s: Save): boolean => practicing(s) && AFTER.every((id) => s.tutorial!.vistas.includes(id))
export const practice = (s: Save): Partial<Save> => {
  if (!practicing(s)) return {}
  return { tutorial: skipping(s) ? null : { ...s.tutorial!, autos: s.tutorial!.autos + 1 } }
}

/** Saves from before the tutorial: whoever has taken a barrio already knows it all. */
export const inherited = (total: number, owned: number): Tutorial | null => (owned > 1 ? null : { autos: total > 0 ? PRACTICE : 0, vistas: [] })

/** What to teach between cars, once parking is learned. */
export function nextLesson(s: Save, canOffer: boolean): Leccion | null {
  if (!finished(s)) return null
  const next = BARRIOS.find((b) => !s.owned.includes(b.id))
  const veteran = s.owned.length > 1
  const ready: Record<Leccion, boolean> = {
    guardado: true,
    celu: COSAS.some((c) => !s.cosas.includes(c.id) && abierta(s, c) && s.money >= c.cost),
    ofrecer: canOffer,
    ropa: veteran || (!!next && falta(s, next.id).some((r) => s.money >= prenda(r).cost)),
    mapa: veteran || (!!next && puedeIr(s, next.id)),
  }
  return AFTER.find((id) => ready[id] && !s.tutorial!.vistas.includes(id)) ?? null
}
