import type { P2 } from '../hitos/kit'
import { type Block, type City, toMeters } from '../city'

/** Block containing the point. The ids in the file may change: always search by location. */
export function manzanaEn(city: City, lon: number, lat: number): Block {
  const p = toMeters(lon, lat)
  const b = city.blocksNear(p.x, p.z, 60).find((q) => city.toBlock(q, p.x, p.z).dist < 0) ?? city.blocksNear(p.x, p.z, 60)[0]
  if (!b) throw new Error(`No hay manzana en ${lon}, ${lat}`)
  return b
}
export const contorno = (b: Block): P2[] => Array.from({ length: b.pts.length / 2 }, (_, i): P2 => [b.cx + b.pts[i * 2], b.cz + b.pts[i * 2 + 1]])

const DIQUES: P2[] = [[-58.3658, -34.602], [-58.365, -34.6086], [-58.3644, -34.615], [-58.3633, -34.6215]]
export const diques = (city: City): Block[] => DIQUES.map(([lon, lat]) => manzanaEn(city, lon, lat))

const VIAS: P2[] = [
  [-58.3803, -34.5847], [-58.4508, -34.6213], [-58.4499, -34.6223], [-58.4714, -34.5989], [-58.3968, -34.646], [-58.4511, -34.5715],
  [-58.3802, -34.6297], [-58.3806, -34.6362], [-58.5182, -34.6387], [-58.5251, -34.6384], [-58.4935, -34.6013], [-58.4672, -34.681],
]
export const playas = (city: City): Block[] => VIAS.map(([lon, lat]) => manzanaEn(city, lon, lat))
interface Limite { lon: number; lat: number; nx: number; nz: number; d: number; eje?: { x: number; z: number; ux: number; uz: number } }
/** A station lays its own rails: those of the yard stop on this line (world meters, normal toward the yard). In Retiro they run along the sheds, not along the block. */
const LIMITES: Limite[] = [
  { lon: -58.3803, lat: -34.5847, nx: -0.8296, nz: -0.5585, d: -2560, eje: { x: 5004, z: -3040, ux: -0.8296, uz: -0.5585 } },
  { lon: -58.3802, lat: -34.6297, nx: 0.0238, nz: 0.9997, d: 1977 },
]
export const limite = (city: City, b: Block) => LIMITES.find((l) => manzanaEn(city, l.lon, l.lat) === b)

export const aeroparque = (city: City): Block => manzanaEn(city, -58.413, -34.5608)

export function adentro(x: number, z: number, xz: readonly number[]): boolean {
  let hit = false
  for (let i = 0, j = xz.length - 2; i < xz.length; j = i, i += 2) {
    if (xz[i + 1] > z !== xz[j + 1] > z && x < ((xz[j] - xz[i]) * (z - xz[i + 1])) / (xz[j + 1] - xz[i + 1]) + xz[i]) hit = !hit
  }
  return hit
}
