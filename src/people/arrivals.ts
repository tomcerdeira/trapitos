import type { BarrioId } from '../rules'

/** Lo que se ve al llegar a cada barrio: posición del lugar famoso y altura del vuelo al pasarle al lado. */
export const ARRIVALS: Record<BarrioId, { x: number; z: number; y: number }> = {
  boca: { x: 6339, z: 2306, y: 62 }, // La Bombonera
  santelmo: { x: 5656, z: 448, y: 44 }, // Mercado
  palermo: { x: 2076, z: -5071, y: 36 }, // Planetario
  nunez: { x: -1415, z: -7744, y: 78 }, // Monumental
  recoleta: { x: 3676, z: -3722, y: 34 }, // Floralis
  madero: { x: 6323, z: -779, y: 80 }, // Puente de la Mujer, por encima de la primera línea de torres
  mataderos: { x: -6289, z: 4724, y: 40 }, // Mercado de Hacienda
  obelisco: { x: 4805, z: -1256, y: 62 },
}
