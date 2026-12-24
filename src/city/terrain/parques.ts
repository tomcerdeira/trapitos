import * as THREE from 'three'
import type { City } from '../city'
import { predio } from '../hitos/bombonera'
import { Kit, pintura } from '../hitos/kit'
import { materialCampo } from './campo'
import { contorno } from './lugares'

const PASTO = pintura('#7d8f4a', 1)

/** Plazas and parks seen from far away. Up close the street floor, which is higher, covers them. */
export function crearParques(city: City): THREE.Mesh {
  const k = new Kit()
  for (const b of city.blocks) if (b.kind === 1) k.piso('liso', contorno(b), 0.12, PASTO)
  for (const b of predio(city)) k.piso('liso', contorno(b), 0.16, PASTO)
  const o = new THREE.Mesh(k.geometria('liso'), materialCampo(true))
  o.receiveShadow = true
  return o
}
