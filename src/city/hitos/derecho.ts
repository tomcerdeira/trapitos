import type { Box } from '../../cars/types'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { candelabro, hiladas } from './clasico'
import { aLocal } from './estacion'
import { cornisa, encoger } from './fachada'
import { type Kit, type P2, type P3, deUna, pintura } from './kit'
import { BALDOSA, HIERRO, PASTO, VIDRIO, vidrio } from './paleta'
import { arboleda, camino, copasLejos, farol } from './parque'
import type { Hito } from './sitios'
import { alMundo } from './sitios'

// Law School of the University of Buenos Aires, 1949. Columns, blocks and place from OpenStreetMap.
const PIEDRA = pintura('#8d8677', 1)
const CLARA = pintura('#9c9585', 1)
const OSCURA = pintura('#736c5f', 1)
const ESCALON = pintura('#6f685c', 1)
const TECHO = pintura('#7d7a73', 1)
const TOLDO = pintura('#2f5544', 0.9)
const LADRILLO = pintura('#a2553c', 1)
const CESPED = pintura('#6f8a3e', 1)

const O = { x: 3839.5, z: -3578.8, giro: -0.506 }
/** Floor of the porch, top of the columns, top of the porch, attic, side wings. */
const [T, COL, PORCHE, ATICO, LADO] = [5.5, 20, 24, 26.8, 22.5]
const [PILAR0, PILAR1, FRENTE, LARGO] = [36.2, 43, 49, 60]

/** Fluted column with no base, like the old Greek ones. */
function estriada(k: Kit, x: number, z: number, fino: boolean): void {
  const h = COL - T
  if (!fino) { k.torno('liso', [[1.18, 0], [0.98, h]], x, T, z, CLARA, 8); return }
  const n = 16
  const at = (i: number, r: number, y: number): P3 => { const a = (i / (n * 2)) * Math.PI * 2; const q = i % 2 ? r : r * 0.93; return [x + Math.sin(a) * q, y, z + Math.cos(a) * q] }
  for (let i = 0; i < n * 2; i++) k.quad('liso', at(i, 1.2, T), at(i + 1, 1.2, T), at(i + 1, 1, COL - 0.9), at(i, 1, COL - 0.9), CLARA)
  k.torno('liso', [[1, -0.95], [1.06, -0.8], [1.35, -0.42]], x, COL, z, CLARA, 18).caja('liso', x, COL - 0.21, z, 2.8, 0.42, 2.8, CLARA)
}

function* portico(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  // Tall front body behind the columns, with an attic.
  k.tramo('liso', -FRENTE, FRENTE, 0.1, ATICO, -20, -4, PIEDRA, 'XxZz').tramo('liso', -FRENTE, FRENTE, ATICO - 0.05, ATICO, -20, -4, TECHO, 'Y')
  cornisa(k, -FRENTE, FRENTE, ATICO - 0.9, -4, 0.5, 0.9, CLARA)
  for (const s of [-1, 1]) {
    k.tramo('liso', s < 0 ? -PILAR1 : PILAR0, s < 0 ? -PILAR0 : PILAR1, 0.1, COL, -4.1, 1, PIEDRA, 'XxZ')
    if (fino) {
      hiladas(k, s < 0 ? -PILAR1 : PILAR0, s < 0 ? -PILAR0 : PILAR1, T, COL, 1, OSCURA, 0.95)
      // Stone grille in the setback.
      k.tramo('liso', s * 46 - 0.8, s * 46 + 0.8, T + 1.5, 20, -4, -3.96, VIDRIO, 'Z')
      for (let y = T + 1.6; y < 20; y += 1.3) { k.caja('liso', s * 46, y, -3.92, 1.6, 0.16, 0.12, CLARA, 'ZYy'); k.caja('liso', s * 46, y + 0.65, -3.92, 0.5, 0.5, 0.12, CLARA, 'XxZYy') }
      for (const d of [-0.45, 0.45]) k.tramo('liso', s * 46 + d - 0.07, s * 46 + d + 0.07, T + 1.5, 20, -4, -3.86, CLARA, 'XxZ')
    }
  }
  k.tramo('liso', -PILAR1, PILAR1, COL, PORCHE, -4.1, 1.1, PIEDRA).tramo('liso', -PILAR1, PILAR1, COL + 1.5, COL + 1.75, 1.1, 1.3, CLARA)
  cornisa(k, -PILAR1, PILAR1, PORCHE - 0.5, 1.1, 0.8, 1, CLARA)
  k.tramo('liso', -PILAR0, PILAR0, 0.1, T, -4.1, 6, OSCURA, 'XxZ').tramo('liso', -PILAR0, PILAR0, T - 0.05, T, -4.1, 6, BALDOSA, 'Y')
  yield
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 5.02
    if (i < 14) estriada(k, x + 2.51, -0.2, fino)
    // Dark glass between the columns, over the doors.
    const w = i === 0 || i === 14 ? 1.2 : 3
    if (Math.abs(x) > PILAR0 - 1) continue
    k.caja('liso', x, (T + 18.6) / 2, -3.96, w, 18.6 - T, 0.06, fino ? vidrio(rng, 0.7) : VIDRIO, 'Z')
    if (fino) {
      for (const d of [-0.5, -0.17, 0.17, 0.5]) k.caja('liso', x + d * w, (T + 18.6) / 2, -3.9, 0.12, 18.6 - T, 0.12, HIERRO, 'XxZ')
      for (let y = T + 3.4; y < 18.6; y += 1.9) k.caja('liso', x, y, -3.9, w, 0.12, 0.1, HIERRO, 'ZYy')
      k.caja('liso', x, T + 3.3, -3.8, w, 0.4, 0.3, HIERRO)
    }
    if (i % 5 === 4) yield
  }
  yield
}

function escalinata(k: Kit, fino: boolean): void {
  const tramo = (x: number, y0: number, y1: number, z0: number, z1: number, n: number) => {
    const m = fino ? n : Math.ceil(n / 5)
    for (let i = 0; i < m; i++) { const z = z0 + ((z1 - z0) * i) / m; k.tramo('liso', -x, x, 0.1, y0 - ((y0 - y1) * i) / m, z, z + (z1 - z0) / m, ESCALON, 'XxZY') }
  }
  tramo(33, T, 1.6, 6, 18, 24)
  k.tramo('liso', -41, 41, 0.1, 1.6, 18, 22.5, OSCURA, 'XxZY')
  tramo(41, 1.6, 0.2, 22.5, 33, 10)
  for (const s of [-1, 1]) {
    // Big block with a lamp, and the car ramp.
    k.tramo('liso', s * 37 - 4, s * 37 + 4, 0.1, T + 0.4, 9, 17, CLARA, 'XxZzY')
    if (fino) { hiladas(k, s * 37 - 4, s * 37 + 4, 0.8, T, 17, OSCURA, 0.95); candelabro(k, s * 37, T + 0.4, 13, 8.5, 2) } else k.tramo('liso', s * 37 - 0.12, s * 37 + 0.12, T, T + 8, 12.9, 13.1, HIERRO, 'XxZz')
    const [a, b] = [s * 36, s * 66]
    const q: P3[] = [[a, T, 6], [b, 0.22, 10], [b, 0.22, 4], [a, T, 1]]
    if (s < 0) q.reverse()
    k.quad('liso', q[0], q[1], q[2], q[3], BALDOSA)
    const m: P3[] = [[a, 0.1, 6], [b, 0.1, 10], [b, 1, 10], [a, T + 0.8, 6]]
    if (s < 0) m.reverse()
    k.quad('liso', m[0], m[1], m[2], m[3], CLARA)
  }
}

/** Long wall of a side wing: small base windows, tall windows in two floors, square ones on top with green awnings. */
function pared(k: Kit, x0: number, x1: number, fino: boolean, rng: Rng): void {
  const n = Math.round((x1 - x0) / 4.9)
  k.tramo('liso', x0, x1, 0.1, 0.9, 0, 0.3, OSCURA, 'XxZY').tramo('liso', x0, x1, 4.6, 4.95, 0, 0.18, CLARA)
  cornisa(k, x0, x1, LADO - 0.9, 0, 0.5, 0.9, CLARA)
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n
    for (const [y, h, w] of [[2, 1.5, 1.7], [6.2, 4.6, 1.9], [11.8, 3.6, 1.9], [17.2, 2.1, 1.7]]) {
      k.caja('liso', x, y + h / 2, 0.03, w, h, 0.05, fino ? vidrio(rng, 0.4) : VIDRIO, 'Z')
      if (!fino) continue
      k.caja('liso', x, y + h / 2, 0.06, 0.09, h, 0.06, HIERRO, 'XxZ').caja('liso', x, y - 0.08, 0.12, w + 0.4, 0.16, 0.24, CLARA)
      for (const s of [-1, 1]) k.caja('liso', x + s * (w / 2 + 0.12), y + h / 2, 0.08, 0.24, h, 0.16, CLARA, 'XxZ')
      if (y > 11 && rng() < 0.45) k.quad('liso', [x - w / 2, y + h * 0.5, 0.95], [x + w / 2, y + h * 0.5, 0.95], [x + w / 2, y + h, 0.1], [x - w / 2, y + h, 0.1], TOLDO)
    }
  }
}

function* cuerpos(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const [Z0, Z1] = [-11, -90]
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-LARGO, -FRENTE + 1] : [FRENTE - 1, LARGO]
    k.tramo('liso', a, b, 0.1, LADO, Z1, Z0, PIEDRA, 'XxZz').tramo('liso', a, b, LADO - 0.05, LADO, Z1, Z0, TECHO, 'Y')
    k.en(0, 0, Z0, 0, () => pared(k, s < 0 ? a : FRENTE, s < 0 ? -FRENTE : b, fino, rng))
    k.en(s * LARGO, 0, (Z0 + Z1) / 2, (s * Math.PI) / 2, () => pared(k, -(Z0 - Z1) / 2, (Z0 - Z1) / 2, fino, rng))
    yield
  }
  // Back body, great hall and the low floor between them.
  k.tramo('liso', -FRENTE, FRENTE, 0.1, LADO, Z1, -73, PIEDRA, 'Zz').tramo('liso', -FRENTE, FRENTE, LADO - 0.05, LADO, Z1, -73, TECHO, 'Y')
  k.en(0, 0, Z1, Math.PI, () => pared(k, -LARGO, LARGO, fino, rng))
  k.tramo('liso', -FRENTE, FRENTE, 8.9, 9, -73, -20, TECHO, 'Y').tramo('liso', -19.4, 18.6, 9, 18.5, -73, -20, PIEDRA, 'XxY')
  if (fino) for (let i = 0; i < 9; i++) k.caja('liso', -30 + i * 7, ATICO + 0.6, -12, 2.4, 1.2, 1.8, TECHO, 'XxZzY')
  yield
}

const SENDAS: readonly { pts: readonly P2[]; w: number }[] = [
  { pts: [[-72, 38], [72, 38]], w: 7 }, { pts: [[-66, 7], [-66, 38]], w: 6 }, { pts: [[66, 7], [66, 38]], w: 6 }, { pts: [[-66, 7], [-66, -101], [66, -101], [66, 7]], w: 6 },
]
function suelo(k: Kit, borde: readonly P2[], fino: boolean): void {
  k.piso(fino ? 'grass' : 'liso', borde, 0.17, fino ? PASTO : CESPED)
  for (const [i, s] of SENDAS.entries()) camino(k, fino ? 'concrete' : 'liso', s.pts, [s.w], fino ? BALDOSA : TECHO, 0.19 + i * 0.004)
  // Red gravel strip along the avenue.
  k.tramo('liso', -73, 73, 0.18, 0.2, 43, 50, LADRILLO, 'Y')
}

const LUZ = '#ffe2b4'
const foco = (x: number, y: number, z: number, ny: number) => (y < 0.4 ? 0 : z > -5 && Math.abs(x) < PILAR1 ? 0.2 + 0.5 * Math.exp(-Math.max(0, y - T) / 9) : ny > 0.8 ? 0.03 : 0.12)
const PLANTAS = { claros: [[0, 20, 48], [-52, -10, 16], [52, -10, 16]] as [number, number, number][] }
export function derecho(city: City): Hito {
  const m = manzanaEn(city, -58.39193, -34.58272)
  const borde = contorno(m).map(([x, z]) => aLocal(O, x, z))
  const adentro = encoger(borde, 4)
  const libres = [...PLANTAS.claros, ...Array.from({ length: 9 }, (_, i): [number, number, number] => [-60 + i * 15, -50, 24])]
  const faroles: P2[] = [[-60, 41.5], [-30, 41.5], [0, 41.5], [30, 41.5], [60, 41.5], [-69, -30], [69, -30], [-69, -70], [69, -70]]
  return {
    id: 'derecho', ...O, radio: 110, cercania: 0.6, manzanas: [m],
    luces: faroles.slice(0, 7).map(([x, z]) => ({ ...alMundo(O, x, z), radius: 16, color: '#ffd7a0', power: 0.9 })),
    lejos(k) {
      suelo(k, borde, false)
      const rng = seeded(1949)
      deUna(portico(k, false, rng))
      escalinata(k, false)
      deUna(cuerpos(k, false, rng))
      copasLejos(k, adentro, 14, libres, seeded(49))
      k.bano(new Map(), LUZ, foco)
    },
    *cerca(k) {
      suelo(k, borde, true)
      const rng = seeded(1949)
      yield* portico(k, true, rng)
      escalinata(k, true)
      yield
      yield* cuerpos(k, true, rng)
      yield* k.banoPartes(new Map(), LUZ, foco)
      for (const [x, z] of faroles) farol(k, x, z, 0.2)
      arboleda(k, adentro, 14, libres, ['tipa', 'platano', 'jacaranda'], seeded(49), [7, 11])
      yield
    },
  }
}
/** The game finds a solid box only near its center, so a big solid is a grid of small ones. Local x0, x1, z0, z1. */
export const cuadros = (o: { x: number; z: number; giro: number }, x0: number, x1: number, z0: number, z1: number): Box[] => {
  const [nx, nz] = [Math.ceil((x1 - x0) / 7.6), Math.ceil((z1 - z0) / 7.6)]
  const [w, l] = [(x1 - x0) / nx, (z1 - z0) / nz]
  return Array.from({ length: nx * nz }, (_, i) => ({ ...alMundo(o, x0 + w * ((i % nx) + 0.5), z0 + l * (Math.floor(i / nx) + 0.5)), heading: o.giro, halfWidth: w / 2, halfLen: l / 2 }))
}
export const solidosDeDerecho = (): Box[] => [...cuadros(O, -LARGO, LARGO, -90, -4), ...cuadros(O, -PILAR1, PILAR1, -4, 22), ...cuadros(O, -41, 41, 22, 33)]
