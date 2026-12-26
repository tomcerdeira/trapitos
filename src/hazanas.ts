// Goals with no end date. Each one reads only the save. No three or DOM.
import { ESQUINAS, mias } from './imperio'
import { ROPA } from './ropa'
import { BARRIOS, SELF_UPS, type Save, dailyAverage, zonaCaliente } from './rules'
import { COSAS } from './ventas'

export type HazanaId = 'cinco' | 'doce' | 'limpio' | 'seguidos' | 'pegado' | 'segundo' | 'ciudad' | 'gente' | 'ocho' | 'esquinas' | 'ropa' | 'cosas' | 'manas' | 'millon' | 'rey' | 'racha' | 'mes' | 'desafio' | 'semana' | 'caliente'
interface Hazana { id: HazanaId; text: string; done: (s: Save, now: Date) => boolean }

export const HAZANAS: readonly Hazana[] = [
  { id: 'cinco', text: 'Clavá 5 autos en un día', done: (s) => (s.media?.stats.perfect ?? 0) >= 5 },
  { id: 'doce', text: 'Estacioná 12 autos en un día', done: (s) => (s.media?.stats.parked ?? 0) >= 12 },
  { id: 'limpio', text: 'Estacioná 10 en un día sin chocar', done: (s) => !!s.media && s.media.stats.parked >= 10 && !s.media.stats.crashes },
  { id: 'seguidos', text: 'Clavá 4 seguidos', done: (s) => (s.media?.stats.row ?? 0) >= 4 },
  { id: 'pegado', text: 'Dejá uno a 3 cm o menos', done: (s) => s.best !== null && s.best <= 3 },
  { id: 'segundo', text: 'Copá otro barrio', done: (s) => s.owned.length > 1 },
  { id: 'ciudad', text: 'Copá los ocho barrios', done: (s) => s.owned.length >= BARRIOS.length },
  { id: 'gente', text: 'Poné a alguien en una esquina', done: (s) => mias(s).length > 0 },
  { id: 'ocho', text: 'Tené 8 esquinas', done: (s) => mias(s).length >= 8 },
  { id: 'esquinas', text: 'Tené las 16 esquinas', done: (s) => mias(s).length >= ESQUINAS },
  { id: 'ropa', text: 'Comprá toda la ropa', done: (s) => ROPA.every((r) => r.regalo || s.ropa.includes(r.id)) },
  { id: 'cosas', text: 'Comprá todo lo que se ofrece', done: (s) => COSAS.every((c) => s.cosas.includes(c.id)) },
  { id: 'manas', text: 'Llevá trapo, zapatillas y mañas al máximo', done: (s) => SELF_UPS.every((u) => s.self[u.id] >= u.levels.length) },
  { id: 'millon', text: 'Ganá un millón en total', done: (s) => s.total >= 1_000_000 },
  { id: 'rey', text: 'Ganá veinte millones en total', done: (s) => s.total >= 20_000_000 },
  { id: 'racha', text: 'Jugá 7 días seguidos', done: (s) => s.racha >= 7 },
  { id: 'mes', text: 'Llegá al día 30', done: (s) => s.day >= 30 },
  { id: 'desafio', text: 'Terminá un desafío con 25 cm o menos', done: (s) => s.desafios.some((d) => dailyAverage(d.cms) <= 25) },
  { id: 'semana', text: 'Terminá 7 desafíos', done: (s) => s.desafios.length >= 7 },
  { id: 'caliente', text: 'Estacioná 8 en un día en la zona caliente', done: (s, now) => !!s.media && s.media.stats.parked >= 8 && s.media.barrio === zonaCaliente(s, now) },
]

/** Reached now and not in the save yet. */
export const logradas = (s: Save, now: Date): HazanaId[] => HAZANAS.filter((z) => !s.hazanas.includes(z.id) && z.done(s, now)).map((z) => z.id)
