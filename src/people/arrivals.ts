import type { BarrioId } from '../rules'

/** What is seen on arriving at each barrio: position of the famous place and flight height when passing beside it. */
export const ARRIVALS: Record<BarrioId, { x: number; z: number; y: number }> = {
  boca: { x: 6339, z: 2306, y: 62 }, // La Bombonera
  santelmo: { x: 5600, z: 451, y: 44 }, // Mercado, the gate on Bolívar
  palermo: { x: 2076, z: -5071, y: 36 }, // Planetario
  nunez: { x: -1415, z: -7744, y: 78 }, // Monumental
  recoleta: { x: 3676, z: -3722, y: 34 }, // Floralis
  madero: { x: 6323, z: -779, y: 80 }, // Puente de la Mujer, above the first line of towers
  mataderos: { x: -6272, z: 4741, y: 40 }, // Mercado de Hacienda, the clock tower
  obelisco: { x: 4805, z: -1256, y: 62 },
}
