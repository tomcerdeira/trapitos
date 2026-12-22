import type * as THREE from 'three'
import type { City } from '../city'
import { Kit, type P2, pintura } from '../hitos/kit'
import { encoger, lados } from '../hitos/fachada'
import { NIVEL } from './agua'
import { contorno, diques } from './lugares'

const MURO = pintura('#8d877b', 1)
const CORDON = pintura('#bdb7ab', 1)
const BITA = pintura('#23282a', 0.5, 0.5)
const VERDIN = pintura('#4a4c36', 0.8)

/** Paredes de granito de los cuatro diques, con cordón y bitas de amarre. */
export function crearDiques(city: City): THREE.Object3D[] {
  const k = new Kit()
  for (const b of diques(city)) {
    const pts = contorno(b)
    const agua: P2[] = encoger(pts, 0.9).reverse()
    k.prisma('concrete', agua, NIVEL + 0.4, 0.2, MURO, null).prisma('concrete', agua, NIVEL - 2, NIVEL + 0.4, VERDIN, null)
    for (const l of lados(pts)) k.en(l.x, 0, l.z, l.giro, () => {
      k.tramo('concrete', -l.largo / 2, l.largo / 2, 0.1, 0.24, -0.95, 0.35, CORDON)
      for (let x = -l.largo / 2 + 10; x < l.largo / 2 - 5; x += 24) k.torno('liso', [[0.2, 0], [0.17, 0.4], [0.3, 0.46], [0.01, 0.62]], x, 0.24, -0.45, BITA, 6)
    })
  }
  return k.claves.map((c) => k.objeto(c))
}
