import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Bandeja, FOCOS, cancha, cinta, grada, losa, ovalo } from './estadio'
import { encoger, lados } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { ACERO, HIERRO, HORMIGON, PASTO } from './paleta'
import type { Hito } from './sitios'

const BLANCO = pintura('#e8e6e0', 0.8)
const ROJO = pintura('#c3202a', 0.62)
const GRIS = pintura('#c0bdb4', 1)
const MEMBRANA = pintura('#f1f0ea', 0.55)
const SOMBRA = pintura('#4a4d50', 0.8)
const N = 96
export const C = ovalo(62, 44, 0.72, N)
export const BANDEJAS: Bandeja[] = [{ d0: 0, y0: 1, d1: 20, y1: 11, filas: 24 }, { d0: 17, y0: 13.5, d1: 31, y1: 23, filas: 18 }, { d0: 28, y0: 25.5, d1: 45, y1: 39, filas: 22 }]
const AFUERA = 47
const TECHO = 46

const asiento = (b: number) => (f: number, t: number): Pintura => (t % 8 === 3 ? GRIS : b === 1 ? (Math.floor(t / 4) % 3 ? ROJO : BLANCO) : f % 11 < 2 ? BLANCO : ROJO)

function* exterior(k: Kit): Generator<void> {
  for (const [y0, y1] of [[5.5, 7.2], [12.6, 14.6], [20, 22], [27.6, 29.6], [36, 39.6]]) cinta(k, C, [AFUERA, y0], [AFUERA, y1], y1 > 38 ? ROJO : BLANCO, true)
  cinta(k, C, [AFUERA - 4, 0.1], [AFUERA - 4, 39], SOMBRA)
  for (const y of [5.5, 12.6, 20, 27.6]) { cinta(k, C, [AFUERA, y], [AFUERA - 4, y], GRIS, false); cinta(k, C, [AFUERA - 4, y + 0.4], [AFUERA, y + 0.4], GRIS, false) }
  yield
  for (const [i, p] of C.entries()) {
    if (i % 2 || i === N) continue
    if (i % 16 === 0) yield
    const q = (d: number, y: number) => V(p.x + p.nx * d, y, p.z + p.nz * d)
    k.barra('concrete', q(AFUERA + 3.4, 0.1), q(AFUERA + 0.6, 39.5), 0.7, HORMIGON, 1.5)
    if (i % 4 === 0) k.barra('liso', q(AFUERA + 0.6, 39), q(AFUERA + 2.2, TECHO + 3), 0.55, BLANCO, 0.8)
  }
}

/** Cantilevered ring roof with truss and ring of lights. */
function* techo(k: Kit, fino: boolean): Generator<void> {
  const [d0, d1] = [16, AFUERA + 1.5]
  cinta(k, C, [d1, TECHO + 1.4], [d0, TECHO - 1.6], (i) => (fino && i % 4 === 0 ? BLANCO : MEMBRANA), true)
  cinta(k, C, [d0, TECHO - 1.75], [d1, TECHO + 1.2], MEMBRANA, true)
  cinta(k, C, [d1, TECHO - 0.6], [d1, TECHO + 1.4], ROJO)
  cinta(k, C, [d0, TECHO - 2.6], [d0, TECHO - 1.5], BLANCO, false)
  if (!fino) return
  for (const [i, p] of C.entries()) {
    if (i === N) continue
    if (i % 8 === 0) yield
    const q = (d: number, y: number) => V(p.x + p.nx * d, y, p.z + p.nz * d)
    if (i % 4 === 0) {
      k.barra('liso', q(AFUERA + 2.2, TECHO + 3), q(d0 + 1, TECHO - 0.6), 0.3, ACERO)
      for (let j = 0; j < 7; j++) { const [a, b] = [j / 7, (j + 1) / 7]; const e = (t: number, y: number) => q(d1 + (d0 - d1) * t, TECHO + 1.2 - 2.9 * t + y); k.barra('liso', e(a, -1.7 * (1 - a)), e(b, -1.7 * (1 - b)), 0.18, ACERO).barra('liso', e(a, 0), e(b, -1.7 * (1 - b)), 0.12, ACERO) }
    }
    k.en(p.x + p.nx * (d0 + 0.4), TECHO - 2.9, p.z + p.nz * (d0 + 0.4), Math.atan2(-p.nx, -p.nz), () => k.caja('liso', 0, 0, 0, 2.1, 0.5, 0.3, HIERRO).caja('liso', 0, -0.02, 0.16, 1.9, 0.36, 0.02, FOCOS, 'Z'))
  }
}

const manzana = (city: City) => manzanaEn(city, -58.4498, -34.5453)
export function lugar(city: City): { x: number; z: number; giro: number } {
  const m = manzana(city)
  return { x: m.cx - 48, z: m.cz - 28, giro: -0.577 }
}

export function monumental(city: City): Hito {
  const m = manzana(city)
  const { giro, ...o } = lugar(city)
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  return {
    id: 'monumental', x: o.x, z: o.z, giro, radio: 125, cercania: 0.6, manzanas: [m],
    luces: Array.from({ length: 8 }, (_, i) => { const p = C[i * 12]; const [x, z] = [p.x + p.nx * 58, p.z + p.nz * 58]; return { x: o.x + c * x + s * z, z: o.z - s * x + c * z, radius: 26, color: '#ffe9d0', power: 1 } }),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRIS)
      cancha(k, 0.25, false, 8, 8)
      for (const b of BANDEJAS) { cinta(k, C, [b.d0, b.y0], [b.d1, b.y1], ROJO, false); cinta(k, C, [b.d0, b.y0 - 1.6], [b.d0, b.y0], BLANCO, false) }
      cinta(k, C, [AFUERA, 0.1], [AFUERA, 5.5], SOMBRA)
      for (const [y0, y1, p] of [[5.5, 7.2, BLANCO], [7.2, 12.6, SOMBRA], [12.6, 14.6, BLANCO], [14.6, 20, SOMBRA], [20, 22, BLANCO], [22, 27.6, SOMBRA], [27.6, 29.6, BLANCO], [29.6, 36, SOMBRA], [36, 39.6, ROJO]] as const) cinta(k, C, [AFUERA, y0], [AFUERA, y1], p)
      deUna(techo(k, false))
      k.bano(new Map(), '#f4efe6', (_x, y) => (y > 0.2 ? 0.45 : 0))
    },
    *cerca(k) {
      k.piso('concrete', encoger(borde, 0.4), 0.18, GRIS)
      cancha(k, 0.25, true, 8, 8)
      yield
      for (const [i, b] of BANDEJAS.entries()) { losa(k, C, b, GRIS, BLANCO); yield* grada(k, C, b, asiento(i), GRIS); yield }
      for (const [d, y0, y1] of [[20, 11, 14], [31, 23, 26], [45, 39, 39.8]]) cinta(k, C, [d, y0], [d, y1], BLANCO, false)
      cinta(k, C, [45, 39.8], [AFUERA, 39.6], GRIS, false)
      yield
      yield* exterior(k)
      yield
      yield* k.banoPartes(new Map(), '#eef2ff', (x, y, z) => (Math.hypot(x / 107, z / 89) < 1 && y > 0.22 ? 0.95 : y > 0.2 ? 0.4 : 0))
      yield* techo(k, true)
      yield
      const rng = seeded(1901)
      for (const l of lados(encoger(borde, 5))) for (let x = -l.largo / 2 + 6; x < l.largo / 2; x += 11) k.en(l.x, 0, l.z, l.giro, () => k.arbol(x, 0, 7 + rng() * 4, rng() < 0.7 ? 'tipa' : 'jacaranda'))
      k.tramo('grass', -150, -118, 0.17, 0.2, -30, 60, PASTO, 'Y')
      yield
    },
  }
}
