import * as THREE from 'three'
import type { City } from '../city'
import { Kit, pintura } from '../hitos/kit'
import { materialCampo } from './campo'
import { contorno } from './lugares'

const PASTO = pintura('#7d8f4a', 1)

/** Plazas y parques vistos desde lejos. De cerca los tapa el piso de la calle, que está más arriba. */
export function crearParques(city: City): THREE.Mesh {
  const k = new Kit()
  for (const b of city.blocks) if (b.kind === 1) k.piso('liso', contorno(b), 0.12, PASTO)
  const o = new THREE.Mesh(k.geometria('liso'), materialCampo(true))
  o.receiveShadow = true
  return o
}
