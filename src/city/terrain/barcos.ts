import type * as THREE from 'three'
import { carguero, velero } from '../hitos/barcos'
import { Kit, pintura } from '../hitos/kit'
import { NIVEL } from './agua'

/** [x, z, rotation, color] of the cargo ships in the roadstead, waiting for the pilot. */
const RADA: readonly (readonly [number, number, number, string])[] = [
  [13800, -9200, 0.7, '#1f4f7d'], [16800, -5200, 0.9, '#8c2f25'], [12300, -15200, 0.55, '#2c5a48'], [20500, -9800, 0.8, '#30353a'], [9400, -18600, 0.62, '#8c2f25'], [18200, 900, 1, '#1f4f7d'], [10200, -5900, -2.35, '#30353a'],
]
/** Sailboats off Núñez, Costanera and Puerto Madero: [x, z, rotation, length]. */
const REGATA: readonly (readonly [number, number, number, number])[] = [
  [1450, -8900, 0.6, 11], [1720, -9080, 0.7, 10], [2050, -8800, 0.5, 12], [2380, -9350, 0.8, 10], [3350, -7600, 0.6, 11], [3900, -7250, 0.4, 9], [5900, -5800, 0.7, 12], [9100, -3100, 0.5, 11], [9500, -1500, 2.4, 12], [9250, 200, 0.6, 10],
]

export function crearBarcos(): THREE.Object3D[] {
  const k = new Kit()
  for (const [x, z, g, c] of RADA) k.en(x, NIVEL, z, g, () => carguero(k, pintura(c, 0.6)))
  for (const [x, z, g, L] of REGATA) velero(k, x, z, g, L, NIVEL, true)
  return k.claves.map((c) => k.objeto(c))
}
