import type { City } from '../city/city'
import * as bombonera from '../city/hitos/bombonera'
import type { Bandeja, Paso } from '../city/hitos/estadio'
import type { Dress, Dye } from '../people/batch'
import { banded, dye, kit } from '../people/wardrobe'
import type { BarrioId } from '../rules'

/** Linear color, as the shaders use it. */
export type Tone = readonly [number, number, number]
type Kit = 'home' | 'homeKeeper' | 'away' | 'awayKeeper' | 'referee'

/** Everything that differs from one stadium to another on match day. In stadium coordinates the camera sits at -z. */
export interface Venue {
  teams: readonly [string, string]
  hail: string
  inside: string
  lugar(city: City): { x: number; z: number; giro: number }
  curve: readonly Paso[]
  tiers: readonly Bandeja[]
  /** Seat `j` of the `n` in a row of stretch `i` is an aisle. */
  aisle(i: number, j: number, n: number): boolean
  boxes?: { heights: readonly number[]; half: number; z: number }
  /** How soon a seat fills when there are more seats than fans. */
  pull?(s: { y: number; z: number }): number
  seat: { y: number; z: number }
  over: number
  papers: { width: number; z: number; depth: number }
  kits: Record<Kit, Dress>
  /** Band across the shirts dyed with `banded`; `slant` turns it into a sash. */
  band: { street: Tone; stands: Tone; slant: number }
  fans: readonly (readonly [Dye, number])[]
  /** The first one wears the band. */
  shirts: readonly (readonly [string, number])[]
  flag: { cloth: Tone; stripe: Tone }
  confetti: readonly [Tone, Tone]
}

const REFEREE = kit('#15171b', '#15171b')

export const VENUES: Partial<Record<BarrioId, Venue>> = {
  boca: {
    teams: ['Boca', 'Riachuelo'], hail: '¡Hay partido en la Bombonera!', inside: 'Adentro de la Bombonera',
    lugar: bombonera.lugar, curve: bombonera.C, tiers: bombonera.BANDEJAS,
    aisle: (i, j, n) => (i % 4 === 3 && j < 1) || (i % 4 === 2 && j === n - 1),
    boxes: { heights: [3.05, 5.4, 10, 14.6, 19.2], half: 54, z: -43 },
    seat: { y: 15.5, z: -40.5 }, over: 54, papers: { width: 128, z: -26, depth: 74 },
    kits: {
      home: kit('#0c2f8c', '#0a2468', true), homeKeeper: kit('#3f9a4b', '#23262c'),
      away: kit('#e9e7e0', '#8f1420'), awayKeeper: kit('#c9641c', '#15171b'), referee: REFEREE,
    },
    band: { street: [0.88, 0.47, 0], stands: [0.7, 0.35, 0], slant: 0 },
    fans: [[banded(dye('#0c2f8c')), 0.85], [dye('#d99a08'), 0.15]],
    shirts: [['#0d318f', 0.62], ['#0d318f', 0.12], ['#e2a100', 0.13], ['#e8e4da', 0.07], ['#1b1d24', 0.06]],
    flag: { cloth: [0.006, 0.03, 0.27], stripe: [0.78, 0.4, 0] },
    confetti: [[0.8, 0.45, 0], [0.02, 0.07, 0.4]],
  },
}
