import { BARRIOS, type BarrioId, type Driver } from '../rules'

export interface Style {
  bias: number
  sway: number
  waves: number
  lag: number
  over: number
  nerves: number
  delay: number
  speed: number
  /** How hard the car brakes, m/s². */
  brake: number
  /** Seconds of each cycle in which the driver looks at the phone and not at you. */
  phone: number
}

const CALM: Style = { bias: 0.50, sway: 0.1, waves: 1.2, lag: 0.12, over: 0.1, nerves: 0.1, delay: 0.22, speed: 1.15, brake: 4.2, phone: 0 }
const STYLES: Record<string, Partial<Style>> = {
  'Turista': { bias: 0.54, sway: 0.16, waves: 1.6, lag: 0.2, delay: 0.3, speed: 1 },
  'Jubilado': { bias: 0.59, sway: 0.08, waves: 0.8, lag: 0.3, delay: 0.35, speed: 0.92, nerves: 0.05 },
  'Cheto': { bias: 0.56, sway: 0.13, lag: 0.1, over: 0.3, delay: 0.2, speed: 1.35, nerves: 0.2 },
  'Recién recibida': { bias: 0.57, sway: 0.2, waves: 2.2, lag: 0.22, over: 0.4, nerves: 0.5, delay: 0.32, speed: 0.95 },
  'Hincha': { bias: 0.53, sway: 0.17, waves: 1.8, over: 0.35, nerves: 0.4, delay: 0.18, speed: 1.42 },
  'Porteño de ley': { bias: 0.47, sway: 0.09, over: 0.2, delay: 0.17, speed: 1.3 },
  'Influencer': { bias: 0.60, sway: 0.18, waves: 1.4, lag: 0.32, nerves: 0.25, delay: 0.34, speed: 1.05 },
  'Mamá al volante': { bias: 0.51, sway: 0.14, waves: 2, nerves: 0.35, delay: 0.24, speed: 1.2 },
  'Economista de la tele': { bias: 0.56, sway: 0.15, waves: 2.6, lag: 0.18, over: 0.25, delay: 0.28, speed: 1.02 },
  'Tachero': { bias: 0.44, sway: 0.06, lag: 0.08, delay: 0.15, speed: 1.45 },
  'Chofer de la quinceañera': { bias: 0.52, sway: 0.1, lag: 0.2, delay: 0.25, speed: 1.1 },
  'Marciano': { bias: 0.54, sway: 0.22, waves: 3, lag: 0.06, over: 0.5, nerves: 0.3, delay: 0.16, speed: 1.5 },
  'Chofer del micro': { bias: 0.53, sway: 0.08, lag: 0.25, delay: 0.3, speed: 1 },
}
const HARDER = 1.08
interface Twist { tip: string; change: (s: Style) => Partial<Style> }
const TWISTS: Partial<Record<BarrioId, Twist>> = {
  mataderos: { tip: 'Vienen cargados: se van de costado', change: (s) => ({ bias: s.bias * 1.2 }) },
  santelmo: { tip: 'Hay adoquines: el auto baila', change: (s) => ({ sway: s.sway + 0.06, waves: s.waves + 1 }) },
  palermo: { tip: 'Miran el celular: a veces no te ven', change: (s) => ({ phone: 1.1, sway: s.sway + 0.03 }) },
  nunez: { tip: 'Vienen nerviosos: aceleran de golpe', change: (s) => ({ nerves: s.nerves + 0.6 }) },
  recoleta: { tip: 'Son cortos de vista: doblan tarde', change: (s) => ({ lag: s.lag + 0.16 }) },
  madero: { tip: 'La calle está mojada: frená antes', change: () => ({ brake: 0.9 }) },
  obelisco: { tip: 'Es hora pico: vienen rápido', change: (s) => ({ speed: s.speed * 1.25 }) },
}
export const tipOf = (place: BarrioId): string | null => TWISTS[place]?.tip ?? null

export function styleOf(d: Driver, place: BarrioId = 'boca'): Style {
  const style = { ...CALM, ...STYLES[d.name] }
  const k = HARDER ** BARRIOS.findIndex((b) => b.id === place)
  const harder = { ...style, bias: style.bias * k, sway: style.sway * k, nerves: style.nerves * k }
  return { ...harder, ...TWISTS[place]?.change(harder) }
}
/** The hot place: the same driver, with less patience and a worse hand. */
export const bravo = (s: Style): Style => ({ ...s, bias: s.bias * 1.25, sway: s.sway * 2.2, over: s.over + 0.2, nerves: s.nerves + 0.3, delay: s.delay * 1.2, speed: s.speed * 1.2 })
