import type { P2 } from '../hitos/kit'
import { type Block, type City, toMeters } from '../city'

/** Manzana que contiene el punto. Las ids del archivo pueden cambiar: siempre se busca por lugar. */
export function manzanaEn(city: City, lon: number, lat: number): Block {
  const p = toMeters(lon, lat)
  const b = city.blocksNear(p.x, p.z, 60).find((q) => city.toBlock(q, p.x, p.z).dist < 0) ?? city.blocksNear(p.x, p.z, 60)[0]
  if (!b) throw new Error(`No hay manzana en ${lon}, ${lat}`)
  return b
}
/** Contorno en metros de mundo. */
export const contorno = (b: Block): P2[] => Array.from({ length: b.pts.length / 2 }, (_, i): P2 => [b.cx + b.pts[i * 2], b.cz + b.pts[i * 2 + 1]])

/** Los cuatro diques de Puerto Madero, de norte a sur. */
const DIQUES: P2[] = [[-58.3658, -34.602], [-58.365, -34.6086], [-58.3644, -34.615], [-58.3633, -34.6215]]
export const diques = (city: City): Block[] => DIQUES.map(([lon, lat]) => manzanaEn(city, lon, lat))

/** Playas de maniobras y corredores de tren que ocupan toda su manzana. */
const VIAS: P2[] = [
  [-58.3803, -34.5847], [-58.4508, -34.6213], [-58.4499, -34.6223], [-58.4714, -34.5989], [-58.3968, -34.646], [-58.4511, -34.5715],
  [-58.3802, -34.6297], [-58.3806, -34.6362], [-58.5182, -34.6387], [-58.5251, -34.6384], [-58.4935, -34.6013], [-58.4672, -34.681],
]
export const playas = (city: City): Block[] => VIAS.map(([lon, lat]) => manzanaEn(city, lon, lat))
export const aeroparque = (city: City): Block => manzanaEn(city, -58.413, -34.5608)

export function adentro(x: number, z: number, xz: readonly number[]): boolean {
  let hit = false
  for (let i = 0, j = xz.length - 2; i < xz.length; j = i, i += 2) {
    if (xz[i + 1] > z !== xz[j + 1] > z && x < ((xz[j] - xz[i]) * (z - xz[i + 1])) / (xz[j + 1] - xz[i + 1]) + xz[i]) hit = !hit
  }
  return hit
}
