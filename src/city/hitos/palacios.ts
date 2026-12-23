import { seeded } from '../../rules'
import type { City } from '../city'
import { manzanaRecta } from './clasico'
import { balaustrada, columna, cornisa, cupula, fronton, paneles, ventana } from './fachada'
import { deUna, type Kit, V, pintura } from './kit'
import { BALDOSA, BRONCE, COBRE, GRANITO, HIERRO, PIZARRA, vidrio } from './paleta'
import { farol } from './parque'
import { type Hito, alMundo } from './sitios'

export { teatroColon } from './colon'
export { casaRosada } from './rosada'
export { manzanaRecta }

const alPie = (f: number) => (_x: number, y: number, _z: number, ny: number) => (y > 0.4 && ny < 0.8 ? f * (0.55 + 0.6 * Math.exp(-y / 16)) : 0)
const bano = (k: Kit, luz: string, f: number) => k.bano(new Map(), luz, alPie(f))
const banoPartes = (k: Kit, luz: string, f = 0.95) => k.banoPartes(new Map(), luz, alPie(f))

// ---------- Congreso ----------
const MARMOL = pintura('#dcd8cc', 1)
const MARMOL_L = pintura('#ece8dd', 0.8)
export function congreso(city: City): Hito {
  const { m, o, borde, ancho: w, fondo: d } = manzanaRecta(city, -58.3926, -34.6098, 1, 0)
  const [hw, hd, h] = [w / 2 - 4, d / 2 - 9, 21]
  const masa = (k: Kit, clave: 'concrete' | 'liso') => {
    k.tramo(clave, -hw, hw, 0.1, h, -hd, hd, MARMOL, 'XxZz').tramo('liso', -hw, hw, h, h + 0.05, -hd, hd, PIZARRA, 'Y')
    k.tramo(clave, -17, 17, 0.1, 27, hd - 12, hd + 2.6, MARMOL).tramo(clave, -15, 15, h, 30, hd - 40, hd - 14, MARMOL)
    for (const s of [-1, 1]) k.tramo(clave, s > 0 ? hw - 14 : -hw, s > 0 ? hw : -hw + 14, h, 25, -hd, hd, MARMOL)
  }
  const domo = function* (k: Kit, fino: boolean): Generator<void> {
    const z = hd - 27
    k.torno(fino ? 'concrete' : 'liso', [[14.6, 30], [14.6, 34], [13.4, 34.4], [12.2, 34.8], [12.2, 47], [13.8, 47.4], [14, 48.6], [12.6, 48.8], [12.2, 51]], 0, 0, z, MARMOL_L, fino ? 48 : 16)
    if (fino) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; columna(k, Math.sin(a) * 13, 34.8, z + Math.cos(a) * 13, 0.52, 12.6, MARMOL_L, 10); k.en(0, 0, z, a + Math.PI / 24, () => ventana(k, 0, 37.4, 12.12, 1.4, 6, { fronton: 'arco' })); if (i % 4 === 3) yield }
    yield
    const y = cupula(k, 0, 51, z, 12, 18.5, COBRE, MARMOL_L, fino ? 16 : 8, fino ? 48 : 16)
    k.torno('liso', [[3.2, 0], [3.2, 0.6], [2.2, 0.7], [2.2, 5.4], [2.9, 5.8], [2, 6.6], [0.5, 9.4], [0.12, 13.2]], 0, y - 0.5, z, MARMOL_L, fino ? 24 : 8)
    if (fino) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; columna(k, Math.sin(a) * 2.6, y + 0.2, z + Math.cos(a) * 2.6, 0.2, 5, MARMOL_L, 8) }
  }
  return {
    id: 'congreso', ...o, radio: 65, manzanas: [m],
    luces: [[-40, hd + 5], [-20, hd + 6], [0, hd + 9], [20, hd + 6], [40, hd + 5]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffdcb0', power: 1.1 })),
    lejos(k) { k.piso('liso', borde, 0.18, GRANITO); masa(k, 'liso'); deUna(domo(k, false)); fronton(k, 0, 27, hd - 4, 30, 5, 6, MARMOL_L); for (const y of [3, 10]) k.tramo('liso', -hw - 0.05, hw + 0.05, y, y + 4.4, -hd - 0.05, hd + 0.05, pintura('#5e5b54', 0.6), 'XxZz'); bano(k, '#ffe3bd', 0.7) },
    *cerca(k) {
      const rng = seeded(1906)
      k.piso('tiles', borde, 0.18, BALDOSA)
      masa(k, 'concrete')
      yield
      for (const [g, ww, z] of [[0, hw * 2, hd], [Math.PI, hw * 2, hd], [Math.PI / 2, hd * 2, hw], [-Math.PI / 2, hd * 2, hw]]) {
        yield* k.enPartes(0, 0, 0, g, (function* () {
          const n = Math.round(ww / 5.2)
          cornisa(k, -ww / 2, ww / 2, 7.4, z, 0.5, 0.8, MARMOL_L); cornisa(k, -ww / 2, ww / 2, h - 1.8, z, 1.4, 1.9, MARMOL_L); balaustrada(k, -ww / 2, ww / 2, h + 0.1, z + 0.4, MARMOL_L, 1.3)
          yield
          for (let i = 0; i < n; i++) {
            const x = -ww / 2 + (ww / n) * (i + 0.5)
            if (g === 0 && Math.abs(x) < 18) continue
            ventana(k, x, 1.8, z, 1.8, 4, { vidrio: vidrio(rng), fronton: 'recto' }); ventana(k, x, 9.4, z, 1.9, 5.2, { vidrio: vidrio(rng), fronton: i % 2 ? 'arco' : 'triangulo', reja: HIERRO }); ventana(k, x, 16.6, z, 1.5, 1.7, { vidrio: vidrio(rng) })
            columna(k, x - ww / n / 2, 8.3, z + 0.35, 0.48, 11, MARMOL_L, 12)
            yield
          }
        })())
        yield
      }
      for (let i = 0; i < 6; i++) columna(k, -11.5 + i * 4.6, 7.6, hd + 4.6, 0.72, 15.6, MARMOL_L, 20)
      yield
      k.tramo('concrete', -15, 15, 0.2, 7.6, hd + 2.6, hd + 6, MARMOL)
      for (let i = 0; i < 20; i++) k.tramo('concrete', -13 - i * 0.12, 13 + i * 0.12, 0.18, 7.4 - i * 0.37, hd + 6 + i * 0.2 - 0.2, hd + 6.2 + i * 0.2 + 0.2, MARMOL_L, 'XxZY')
      cornisa(k, -14.4, 14.4, 23.2, hd + 5.2, 1, 2, MARMOL_L); fronton(k, 0, 25.2, hd + 1, 30.6, 5.2, 4.8, MARMOL_L); fronton(k, 0, 25.9, hd + 5.75, 23, 3.6, 0.15, MARMOL)
      paneles(k, -13.8, 13.8, hd + 2.6, [9], 1.9, 5.6, 4.6, rng, { fronton: 'arco' }, 1)
      yield
      yield* domo(k, true)
      yield
      for (const s of [-1, 1]) cuadriga(k, s * (hw - 7), 25, hd - 5)
      cuadriga(k, 0, 30.6, hd + 1)
      yield* banoPartes(k, '#ffe3bd')
      for (let x = -48; x <= 48; x += 16) farol(k, x, hd + 7.6 - (Math.abs(x) < 20 ? -3 : 0))
      yield
    },
  }
}
/** Bronze chariot with four horses, seen from thirty meters up. */
function cuadriga(k: Kit, x: number, y: number, z: number) {
  k.caja('liso', x, y + 0.4, z, 5.4, 0.8, 4.4, MARMOL_L)
  for (let i = 0; i < 4; i++) { const u = x - 1.8 + i * 1.2; k.tubo('liso', V(u, y + 2.2, z - 0.6), V(u, y + 2.5, z + 1.2), 0.34, BRONCE, 8, 0.3, true).tubo('liso', V(u, y + 2.6, z + 1.1), V(u, y + 3.5, z + 1.8), 0.24, BRONCE, 8, 0.13, true); for (const s of [-0.7, 1]) k.tubo('liso', V(u, y + 2.2, z + s), V(u, y + 0.8, z + s + 0.3), 0.11, BRONCE, 6, 0.07) }
  k.tubo('liso', V(x, y + 1.6, z - 1.6), V(x, y + 4.4, z - 1.5), 0.42, BRONCE, 10, 0.26, true).tubo('liso', V(x, y + 4.4, z - 1.5), V(x, y + 5, z - 1.5), 0.2, BRONCE, 8, 0.16, true).tubo('liso', V(x + 0.2, y + 4.1, z - 1.5), V(x + 0.9, y + 5.4, z - 1.1), 0.1, BRONCE, 6)
}
