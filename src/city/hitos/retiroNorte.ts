import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { hiladas, vano } from './clasico'
import { COCHE_L, anden, buhardilla, enlaces, mansarda, ojo, playa, tren, via } from './estacion'
import { balaustrada, balcon, columna, cornisa, cupula, ventana } from './fachada'
import { type Kit, type P2, type P3, V, deUna, pintura } from './kit'
import { BALDOSA, HIERRO, VIDRIO, vidrio } from './paleta'
import { inscripcion } from './plaza'
import { LUZ, YARDA } from './retiro'
import type { Hito } from './sitios'

// The other two stations of Retiro, on the same avenue: Belgrano, with its slate dome, and San Martín, a low hall. Places from OpenStreetMap.
const MURO = pintura('#bcac8c', 1)
const CLARO = pintura('#cdbfa3', 0.95)
const SOMBRA = pintura('#8f8266', 1)
const TEJADO = pintura('#454a53', 0.65)
const ZINC = pintura('#8d979d', 0.5, 0.3)
const VERJA = pintura('#23282a', 0.5, 0.4)
const HUECO = pintura('#1a1715', 0.7, 0, '#ffc98a', 0.22)
const CHAPA = pintura('#8fa0a8', 0.6, 0.2)
const VIDRIADO = pintura('#54646c', 0.25, 0.3)
const ROJO = pintura('#c4251f', 0.5)
const ROJO_O = pintura('#8f1c18', 0.5)
const BLANCO = pintura('#e4e6e4', 0.6)
const AZUL = pintura('#22508f', 0.6)

const O = { x: 5507, z: -2745, giro: 0.9722 }
/** Center of the Belgrano front, half width, wall height. */
const [E, R, H] = [16, 26, 20]
/** The platforms turn a little against the front. */
const DESVIO = 0.055
const SAN_MARTIN: P2 = [113.4, 1.3]

function* belgrano(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const F = -0.6
  k.tramo('liso', E - R, E + R, 0.1, H, -21, F, MURO, 'XxZz')
  k.tramo('liso', E - 6.5, E + 6.5, 0.1, H + 4.6, -19, F + 1, MURO, 'XxZz')
  for (const s of [-1, 1]) mansarda(k, s < 0 ? [E - R, E - 6, -21, F] : [E + 6, E + R, -21, F], H + 0.3, 5.4, 2.2, TEJADO, ZINC)
  for (let i = 0; i < 9; i++) {
    const x = E + (i - 4) * 5.5
    const z = Math.abs(i - 4) < 2 && Math.abs(x - E) < 6.4 ? F + 1 : F
    if (fino) vano(k, x, 0.3, z, 2.9, 5, { arco: true, hoja: VERJA, piedra: CLARO, puerta: true, vidrio: HUECO, marco: 0.4 })
    else k.caja('liso', x, 2.8, z + 0.04, 2.9, 4.6, 0.06, HUECO, 'Z')
    for (let p = 0; p < 3; p++) {
      const y = 7.1 + p * 4.2
      if (fino) { ventana(k, x, y, z, 1.6, 2.7, { marco: CLARO, vidrio: vidrio(rng, 0.45), fronton: p === 0 ? 'triangulo' : p === 1 ? 'recto' : undefined }); if (p === 1) balcon(k, x, y - 0.1, z, 2.6, 0.7, 1, HIERRO, CLARO, 0.3) }
      else k.caja('liso', x, y + 1.35, z + 0.04, 1.6, 2.7, 0.05, VIDRIO, 'Z')
    }
    if (Math.abs(i - 4) > 1) buhardilla(k, x, H + 0.6, F - 0.3, 2.2, 2.7, 2.4, CLARO, fino)
    if (i % 3 === 2) yield
  }
  if (fino) { hiladas(k, E - R, E + R, 1, 5.6, F, SOMBRA, 0.7); for (const x of [-6, -2.8, 2.8, 6]) columna(k, E + x, 6.4, F + 1.4, 0.4, H - 7.6, CLARO, 12); balaustrada(k, E - 6.5, E + 6.5, H + 4.8, F + 0.9, CLARO) }
  for (const [a, b, z] of [[E - R, E - 6.5, F], [E + 6.5, E + R, F], [E - 6.5, E + 6.5, F + 1]]) { k.tramo('liso', a, b, 6, 6.4, z, z + 0.5, CLARO); cornisa(k, a, b, H - 0.8, z, 0.8, 1, CLARO) }
  cornisa(k, E - 6.5, E + 6.5, H + 4, F + 1, 0.7, 0.8, CLARO)
  if (fino) ojo(k, E, H + 2.2, F + 1, 1, CLARO, 20)
  // Glass canopy over the doors.
  k.tramo('liso', E - 13, E + 13, 5.4, 5.6, F, F + 0.9, VIDRIADO)
  for (const s of [-1, 1]) k.en(E + s * R, 0, -11, (s * Math.PI) / 2, () => { for (const x of [-6, 0, 6]) for (let p = 0; p < 4; p++) { const y = 2.2 + p * 4.4; if (fino) ventana(k, x, y, 0, 1.5, 2.6, { marco: CLARO, vidrio: vidrio(rng, 0.4) }); else k.caja('liso', x, y + 1.3, 0.04, 1.5, 2.6, 0.05, VIDRIO, 'Z') } })
  yield
  // Tall slate dome with a lookout on top.
  const [z, r] = [-9.5, 6.2]
  k.torno('liso', [[r + 0.6, 0], [r + 0.6, 2.6], [r + 1, 2.8], [r + 1, 3.3], [r, 3.4]], E, H + 4.6, z, CLARO, fino ? 28 : 12)
  const y = fino ? cupula(k, E, H + 8, z, r, 12, TEJADO, ZINC, 12, 32) : (k.torno('liso', [[r, 0], [r * 0.92, 4], [r * 0.65, 8.6], [1.4, 11.6]], E, H + 8, z, TEJADO, 14, true), H + 19.6)
  k.torno('liso', [[1.6, -0.8], [2.6, 0], [2.7, 0.4], [2.7, 1.2], [1.6, 1.3], [1.5, 3.8], [2, 4], [1.7, 4.8], [0.9, 5.7], [0.3, 6.2], [0.35, 7], [0.05, 8.2]], E, y, z, ZINC, fino ? 16 : 8)
  if (fino) for (let i = 0; i < 6; i++) k.en(E, 0, z, (i * Math.PI) / 3, () => { ojo(k, 0, H + 11, r - 0.3, 0.75, ZINC); k.caja('liso', 0, y + 2.4, 1.6, 0.7, 1.9, 0.06, VIDRIO, 'Z') })
  yield
}

/** Gabled glass and metal sheds. Local frame: x across the tracks, z = 0 at the buffers. */
function* cobertizos(k: Kit, centros: readonly number[], w: number, z0: number, fino: boolean): Generator<void> {
  const [y, c] = [7.6, 12.2]
  for (const x of centros) {
    for (const s of [-1, 1]) {
      const cara = (a: number, ya: number, b: number, yb: number, p: typeof CHAPA) => {
        const q: [P3, P3, P3, P3] = [[x + s * a, ya, 0], [x + s * a, ya, z0], [x + s * b, yb, z0], [x + s * b, yb, 0]]
        const [e, f, g, h] = q
        if (s > 0) k.quad('liso', e, f, g, h, p).quad('liso', f, e, h, g, p)
        else k.quad('liso', f, e, h, g, p).quad('liso', e, f, g, h, p)
      }
      const m = w / 2
      cara(m, y, m * 0.62, y + (c - y) * 0.38, CHAPA)
      cara(m * 0.62, y + (c - y) * 0.38, m * 0.3, y + (c - y) * 0.7, VIDRIADO)
      cara(m * 0.3, y + (c - y) * 0.7, 0, c, CHAPA)
    }
    k.quad('liso', [x + w / 2, y, z0], [x - w / 2, y, z0], [x, c, z0], [x, c, z0], VIDRIADO).quad('liso', [x - w / 2, y, 0.02], [x + w / 2, y, 0.02], [x, c, 0.02], [x, c, 0.02], VIDRIADO)
    if (fino) for (let z = z0; z <= 0; z += 12.2) {
      k.barra('liso', V(x - w / 2, y, z), V(x + w / 2, y, z), 0.18, VERJA)
      for (const s of [-1, 1]) { k.barra('liso', V(x + (s * w) / 2, 1, z), V(x + (s * w) / 2, y, z), 0.32, VERJA).barra('liso', V(x + (s * w) / 2, y, z), V(x, c, z), 0.22, VERJA); for (const q of [0.33, 0.66]) k.barra('liso', V(x + (s * w * q) / 2, y, z), V(x + (s * w * q) / 2, c - (c - y) * q, z), 0.1, VERJA) }
    }
    yield
  }
}

interface Playa { andenes: readonly P2[]; vias: readonly number[]; trenes: readonly P2[]; fin: number }
const BELGRANO: Playa = { andenes: [[-23, 4.6], [-8.2, 7], [7.4, 7.4], [22.6, 5]], vias: [-18, -14, -2.2, 1.4, 13.6, 17.6], trenes: [[1, 6], [2, 5], [4, 7]], fin: -380 }
const MARTIN: Playa = { andenes: [[-18, 3.4], [-3, 5], [11.4, 5], [25.8, 5]], vias: [-11.6, -7.8, 2, 6.4, 16.4, 20.6], trenes: [[0, 5], [3, 7], [5, 4]], fin: -390 }

function* patio(k: Kit, p: Playa, fino: boolean, franja: typeof ROJO, chapa: typeof ROJO): Generator<void> {
  const [a, b] = [p.andenes[0], p.andenes[p.andenes.length - 1]]
  playa(k, a[0] - 6, b[0] + 6, p.fin - 60, 0)
  k.tramo('liso', a[0] - a[1] / 2, b[0] + b[1] / 2, 0.15, 1.15, -4, 5, BALDOSA, 'XxzY')
  for (const [x, w] of p.andenes) anden(k, x, w, p.fin + 20, -4, fino)
  for (const x of p.vias) { via(k, [[x, -4.5], [x, p.fin]], fino); yield }
  for (const [i, n] of p.trenes) { tren(k, p.vias[i], -8 - (i % 3) * COCHE_L * 0.8, n, fino, franja, chapa); yield }
}

function* sanMartin(k: Kit, fino: boolean): Generator<void> {
  const [x0, x1, z0] = [-18, 40, -24]
  k.tramo('liso', x0, x1, 0.1, 7.6, z0, -0.8, BLANCO, 'XxZz')
  const [m, y, c] = [(z0 - 0.8) / 2, 7.6, 11]
  k.quad('liso', [x0 - 0.6, y, 0], [x1 + 0.6, y, 0], [x1 + 0.6, c, m], [x0 - 0.6, c, m], CHAPA).quad('liso', [x1 + 0.6, y, z0 - 0.6], [x0 - 0.6, y, z0 - 0.6], [x0 - 0.6, c, m], [x1 + 0.6, c, m], CHAPA)
  k.quad('liso', [x1, y, 0], [x1, y, z0], [x1, c, m], [x1, c, m], VIDRIADO).quad('liso', [x0, y, z0], [x0, y, 0], [x0, c, m], [x0, c, m], VIDRIADO)
  for (let i = 0; i < 10; i++) {
    const x = x0 + 3 + i * 5.78
    k.caja('liso', x, 2.5, -0.75, 4.6, 4.4, 0.08, i % 3 ? VIDRIADO : HUECO, 'Z')
    if (fino) for (const d of [-2.3, 0, 2.3]) k.tramo('liso', x + d - 0.08, x + d + 0.08, 0.2, 4.8, -0.72, -0.6, VERJA, 'XxZ')
  }
  k.tramo('liso', x0, x1, 5.1, 7.3, -0.8, 0.4, AZUL).tramo('liso', x0, x1, 4.8, 5.1, -0.8, 1.1, BLANCO)
  inscripcion(k, 'RETIRO SAN MARTIN', 5.55, 1.2, 34, BLANCO, (x, y) => [11 + x, y, 0.43])
  // Second hall and the canopies of the platforms.
  k.tramo('liso', 28, 40, 0.1, 7, -58, z0, BLANCO, 'XxZz').quad('liso', [40.4, 7, z0], [40.4, 7, -58], [34, 9, -58], [34, 9, z0], CHAPA).quad('liso', [27.6, 7, -58], [27.6, 7, z0], [34, 9, z0], [34, 9, -58], CHAPA)
  yield
}

const foco = (_x: number, y: number, z: number, ny: number) => (z < -24 ? (y < 8 ? 0.1 : 0) : y > 24 ? 0.32 : ny > 0.8 ? 0.05 : 0.14 + 0.5 * Math.exp(-(y % 10) / 6))

export function retiroNorte(city: City): Hito {
  const [c, s] = [Math.cos(O.giro), Math.sin(O.giro)]
  // Each group of platforms has its own frame: place in this site and turn.
  const grupos = [{ p: BELGRANO, x: 16.5, z: -36, giro: DESVIO }, { p: MARTIN, x: SAN_MARTIN[0], z: SAN_MARTIN[1] - 30, giro: 0.03 }]
  const curvas = enlaces(city, ...YARDA, O, grupos.flatMap((g) => g.p.vias.map((x) => ({ x: g.x + Math.cos(g.giro) * x + Math.sin(g.giro) * g.p.fin, z: g.z - Math.sin(g.giro) * x + Math.cos(g.giro) * g.p.fin, giro: g.giro }))))
  const todo = function* (k: Kit, fino: boolean): Generator<void> {
    yield* belgrano(k, fino, seeded(1914))
    yield* k.enPartes(SAN_MARTIN[0], 0, SAN_MARTIN[1], 0, sanMartin(k, fino))
    const [b, m] = grupos
    yield* k.enPartes(b.x, 0, b.z, b.giro, function* () { yield* patio(k, b.p, fino, ROJO_O, ROJO); yield* cobertizos(k, [-17, 0, 17], 17, -244, fino) }())
    yield* k.enPartes(m.x, 0, m.z, m.giro, function* () {
      yield* patio(k, m.p, fino, AZUL, BLANCO)
      for (const [x, w] of MARTIN.andenes) {
        k.tramo('liso', x - w * 0.6, x + w * 0.6, 4.6, 4.8, -170, -4, CHAPA)
        if (fino) for (let z = -165; z < -5; z += 10) k.barra('liso', V(x, 1.1, z), V(x, 4.6, z), 0.22, VERJA)
      }
      yield
    }())
    for (const l of curvas) { via(k, l, fino); yield }
  }
  return {
    id: 'retiro-norte', ...O, radio: 150, cercania: 0.4, manzanas: [manzanaEn(city, ...YARDA)],
    luces: [-5, 16, 37, 100, 125, 145].map((x) => ({ x: O.x + c * x + s * 4, z: O.z - s * x + c * 4, radius: 16, color: LUZ, power: 0.8 })),
    lejos(k) { deUna(todo(k, false)); k.bano(new Map(), LUZ, foco) },
    *cerca(k) {
      yield* todo(k, true)
      yield* k.banoPartes(new Map(), LUZ, foco)
    },
  }
}
