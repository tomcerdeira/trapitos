import * as THREE from 'three'
import { model } from '../../assets'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { lados, paneles } from './fachada'
import { type P2, V, pintura } from './kit'
import { BALDOSA, GRANITO, HIERRO, PIZARRA } from './paleta'
import { type Hito, alMundo } from './sitios'
import { vecinos } from './vecinos'

export { cementerio } from './cementerio'
export { torreMonumental } from './torreMonumental'

// ---------- Kavanagh: 120 m of stepped concrete ----------
const GRIS = pintura('#c9c4b8', 1)
const VENTANA_LEJOS = pintura('#575a5c', 0.35, 0.1, '#ffc78a', 0.28)
/** Volumes [half width x, half depth z, center z, height]. */
const CUERPOS: [number, number, number, number][] = [[21, 26, 4, 34], [17.5, 21, 3, 58], [14, 16.5, 1, 78], [10, 13, 0, 97], [7, 9.5, -1, 111], [4.2, 5.5, -1, 117], [1.6, 2, -1, 120]]
export function kavanagh(city: City): Hito {
  const m = manzanaEn(city, -58.3745, -34.5955)
  const o = { x: m.cx + 4, z: m.cz + 14, giro: 0.02 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  return {
    id: 'kavanagh', ...o, radio: 65, manzanas: [m],
    luces: [[-30, 30], [10, 34], [26, 0]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffd2a0', power: 0.9 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRANITO)
      let y0 = 0.1
      for (const [w, d, z, h] of CUERPOS) { k.tramo('liso', -w, w, y0, h, z - d, z + d, GRIS); for (let y = y0 + 1.2; y < h - 3 && w > 5; y += 6.4) k.tramo('liso', -w - 0.04, w + 0.04, y, y + 3.4, z - d - 0.04, z + d + 0.04, VENTANA_LEJOS, 'XxZz'); y0 = h }
      k.bano(new Map(), '#ffe0b8', (_x, y) => (y > 90 ? 0.5 : 0))
    },
    *cerca(k) {
      const rng = seeded(1936)
      k.piso('tiles', borde, 0.18, BALDOSA)
      let y0 = 0.1
      for (const [w, d, z, h] of CUERPOS) {
        k.tramo('plaster', -w, w, y0, h, z - d, z + d, GRIS)
        for (const [g, ww, zz] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) k.en(0, 0, z, g, () => {
          const filas = Array.from({ length: Math.max(0, Math.floor((h - y0 - 1) / 3.2)) }, (_, i) => y0 + 1 + i * 3.2)
          if (ww > 3) paneles(k, -ww + 0.6, ww - 0.6, zz, filas, 1.5, 1.7, 2.9, rng, { marco: GRIS, grueso: 0.08 }, 0.5)
          const n = Math.max(1, Math.round((ww * 2) / 8.7))
          for (let i = 0; i <= n; i++) k.tramo('plaster', -ww + (2 * ww * i) / n - 0.4, -ww + (2 * ww * i) / n + 0.4, y0, h + 1.1, zz, zz + 0.4, GRIS)
          k.tramo('plaster', -ww, ww, h, h + 1, zz - 0.25, zz, GRIS)
        })
        y0 = h
        yield
      }
      k.tubo('liso', V(0, 120, -1), V(0, 131, -1), 0.14, HIERRO, 8, 0.05)
      yield* k.banoPartes(new Map(), '#ffe0b8', (_x, y) => (y > 78 ? 0.75 : y > 0.3 ? 0.35 * Math.exp(-y / 9) : 0))
      yield* vecinos(k, borde, rng, { fondo: 9, min: 1, max: 3, ancho: 10 })
    },
  }
}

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
