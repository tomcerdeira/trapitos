import type { BarrioId } from '../rules'

export const ARRIVALS: Record<BarrioId, { x: number; z: number; y: number }> = {
  boca: { x: 6339, z: 2306, y: 62 },
  santelmo: { x: 5600, z: 451, y: 44 },
  palermo: { x: 2076, z: -5071, y: 36 },
  nunez: { x: -1415, z: -7744, y: 78 },
  recoleta: { x: 3676, z: -3722, y: 34 },
  madero: { x: 6323, z: -779, y: 80 },
  mataderos: { x: -6272, z: 4741, y: 40 },
  obelisco: { x: 4805, z: -1256, y: 62 },
}
