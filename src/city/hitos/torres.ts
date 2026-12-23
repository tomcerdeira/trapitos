import * as THREE from 'three'
import { model } from '../../assets'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { balaustrada, columna, cornisa, encoger, lados, paneles, ventana } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, COBRE, GRANITO, HIERRO, MADERA, MARCO, PASTO, PIZARRA } from './paleta'
import { arboleda, banco, copasLejos, farol, sendero } from './parque'
import { type Hito, alMundo } from './sitios'
import { vecinos } from './vecinos'

export { cementerio } from './cementerio'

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

// ---------- Torre Monumental ----------
const LADRILLO = pintura('#e2a78c', 1)
const ESFERA = pintura('#f6f2e4', 0.45, 0, '#fff2cf', 3.2)
const PLAZA = pintura('#697a42', 1)
export function torreMonumental(city: City): Hito {
  const m = manzanaEn(city, -58.3739, -34.5923)
  const o = { x: m.cx, z: m.cz, giro: 0.99 }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const claros: [number, number, number][] = [[0, 0, 22]]
  const fuste = (k: Kit, fino: boolean) => {
    const a = fino ? 'brick' : 'liso'
    const lad = fino ? LADRILLO : pintura('#8d4a37', 0.95)
    const piedra = fino ? 'concrete' : 'liso'
    k.caja(piedra, 0, 0.8, 0, 17, 1.4, 17, GRANITO).caja(piedra, 0, 5, 0, 10.6, 7.4, 10.6, MARCO).caja(a, 0, 23.5, 0, 8, 29.8, 8, lad).caja(piedra, 0, 43.4, 0, 9, 10, 9, MARCO).caja(a, 0, 50.4, 0, 6.6, 4.4, 6.6, lad)
    k.torno('liso', [[5.2, 0], [4.6, 1], [3, 4.4], [2.6, 4.6], [2.4, 6], [0.1, 8.4]], 0, 52.4, 0, COBRE, 8).tubo('liso', V(0, 60, 0), V(0, 64.5, 0), 0.08, HIERRO, 6)
    for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
      k.con(k.giro(0, 43.6, 4.5, 0, Math.PI / 2), () => { k.torno('liso', [[2.5, 0], [2.5, 0.22], [2.2, 0.22], [2.2, 0.1]], 0, 0, 0, MARCO, fino ? 36 : 12).torno('liso', [[2.2, 0.11], [0.01, 0.12]], 0, 0, 0, ESFERA, fino ? 36 : 12) })
      if (!fino) return
      for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; k.barra('liso', V(Math.sin(t) * 1.75, 43.6 + Math.cos(t) * 1.75, 4.66), V(Math.sin(t) * 2.05, 43.6 + Math.cos(t) * 2.05, 4.66), 0.11, HIERRO, 0.05) }
      k.barra('liso', V(0, 43.4, 4.7), V(0.65, 44.7, 4.7), 0.14, HIERRO, 0.05).barra('liso', V(0, 43.6, 4.72), V(-0.9, 45.2, 4.72), 0.09, HIERRO, 0.05)
      cornisa(k, -5.3, 5.3, 8, 5.3, 0.6, 0.9, MARCO); cornisa(k, -4.5, 4.5, 37.6, 4.3, 0.9, 1, MARCO); cornisa(k, -4.5, 4.5, 47.6, 4.5, 0.8, 0.9, MARCO); balaustrada(k, -4.6, 4.6, 48.5, 4.9, MARCO, 1.1)
      for (const x of [-3.7, 3.7]) k.tramo('concrete', x - 0.45, x + 0.45, 8.7, 37.8, 4, 4.24, MARCO, 'XxZ')
      for (let y = 12; y < 36; y += 5.6) ventana(k, 0, y, 4, 1.1, 2.8, { fronton: 'recto' })
      ventana(k, 0, 1.6, 5.3, 2, 4.4, { vidrio: MADERA, fronton: 'triangulo' })
      for (const x of [-4.2, 4.2]) columna(k, x, 1.5, 5.7, 0.4, 6.6, MARCO)
      for (const x of [-3.9, -1.3, 1.3, 3.9]) columna(k, x, 38.6, 4.75, 0.26, 9, MARCO, 10)
      ventana(k, 0, 49.4, 3.3, 1.4, 2.2)
    })
  }
  return {
    id: 'torre-monumental', ...o, radio: 120, manzanas: [m],
    luces: [[12, 12], [-12, 12], [12, -12], [-12, -12]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 16, color: '#ffd7a4', power: 1 })),
    lejos(k) { k.piso('liso', borde, 0.18, PLAZA); fuste(k, false); k.bano(new Map(), '#ffd9a6', (_x, y) => (y > 1 ? 0.7 : 0)); copasLejos(k, encoger(borde, 8), 70, claros, seeded(1916)) },
    *cerca(k) {
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      k.caja('tiles', 0, 0.16, 0, 34, 0.12, 34, BALDOSA)
      sendero(k, [[0, 17], [0, 110]], 7, 0.23); sendero(k, [[0, -17], [0, -110]], 7, 0.23); sendero(k, [[17, 0], [70, 0]], 5, 0.23); sendero(k, [[-17, 0], [-70, 0]], 5, 0.23)
      yield
      fuste(k, true)
      yield* k.banoPartes(new Map(), '#ffd9a6', (_x, y) => (y > 0.4 ? 0.55 + 0.6 * Math.exp(-y / 20) : 0))
      yield
      const rng = seeded(1916)
      arboleda(k, encoger(borde, 6), 85, [...claros, [0, 60, 7], [0, -60, 7], [0, 85, 7], [0, 35, 7], [0, -35, 7], [0, -85, 7]], ['tipa', 'platano', 'jacaranda'], rng)
      for (const z of [-90, -65, -40, 40, 65, 90]) for (const x of [-4.6, 4.6]) { farol(k, x, z); banco(k, x * 1.1, z + 8, x > 0 ? -Math.PI / 2 : Math.PI / 2) }
      yield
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
