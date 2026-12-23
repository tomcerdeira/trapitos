import * as THREE from 'three'
import { model } from '../../assets'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { lados } from './fachada'
import { type P2, pintura } from './kit'
import { BALDOSA, PIZARRA } from './paleta'
import type { Hito } from './sitios'
import { vecinos } from './vecinos'

export { cementerio } from './cementerio'
export { kavanagh } from './kavanagh'
export { torreMonumental } from './torreMonumental'

const GRIS = pintura('#c9c4b8', 1)

// ---------- Palacio Barolo ----------
export function barolo(city: City): Hito {
  const m = manzanaEn(city, -58.3858, -34.6096)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const norte = lados(borde).map((l, i) => ({ l, i })).sort((a, b) => a.l.z - b.l.z)[0]
  const [px, giro] = [22, norte.l.giro]
  const pie = { x: norte.l.x + Math.cos(giro) * px - Math.sin(giro) * 23.4, z: norte.l.z - Math.sin(giro) * px - Math.cos(giro) * 23.4 }
  const muro = pintura('#a69a88', 1)
  return {
    id: 'barolo', x: m.cx, z: m.cz, giro: 0, radio: 70, manzanas: [m],
    luces: [[-10, 0], [0, 0], [10, 0]].map(([d]) => ({ x: m.cx + norte.l.x + Math.cos(giro) * (px + d) + Math.sin(giro) * 3, z: m.cz + norte.l.z - Math.sin(giro) * (px + d) + Math.cos(giro) * 3, radius: 14, color: '#ffd0a0', power: 1 })),
    lejos(k) {
      k.prisma('liso', borde, 0.1, 19, pintura('#c2b7a4', 1), 'liso', PIZARRA)
      k.en(pie.x, 0, pie.z, giro, () => k.tramo('liso', -15, 15, 0.1, 46, -23, 23, muro).tramo('liso', -7, 7, 46, 62, 2, 18, muro).torno('liso', [[6.4, 62], [6, 70], [4.2, 76], [2.4, 78], [2.2, 82], [0.1, 86]], 0, 0, 10, muro, 12))
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      yield* vecinos(k, borde, seeded(1923), { fondo: 13, min: 3, max: 6.4, ancho: 11.5, saltar: (i, x) => i === norte.i && Math.abs(x - px) < 20 })
      k.en(norte.l.x, 0, norte.l.z, giro, () => { for (const s of [-1, 1]) k.tramo('plaster', px + (s > 0 ? 15 : -20), px + (s > 0 ? 20 : -15), 0.1, 24, -14, -0.2, GRIS) })
      yield
    },
    vivo(g) {
      const o = model('barolo').clone()
      o.position.set(pie.x, 0.1, pie.z)
      o.rotation.y = giro
      const compartida = o.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined
      if (compartida) compartida.geometry = compartida.geometry.clone() // the detail is freed when moving away
      g.add(o)
      return () => {}
    },
  }
}
