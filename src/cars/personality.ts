import type { Driver } from '../rules'

/** Cómo maneja cada conductor cuando lo guían. */
export interface Style {
  /** Metros que se abre del cordón al final si nadie lo corrige. */
  bias: number
  /** Amplitud y cantidad de vaivenes en el camino. */
  sway: number
  waves: number
  /** Demora del volante en segundos. */
  lag: number
  /** Cuánto se pasa al corregir. */
  over: number
  /** Tironeo del pedal, 0 a 1. */
  nerves: number
  /** Segundos que tarda en soltar o pisar. */
  delay: number
  /** Velocidad marcha atrás en m/s. */
  speed: number
}

const CALM: Style = { bias: 0.50, sway: 0.1, waves: 1.2, lag: 0.12, over: 0.1, nerves: 0.1, delay: 0.22, speed: 1.15 }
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
export const styleOf = (d: Driver): Style => ({ ...CALM, ...STYLES[d.name] })
