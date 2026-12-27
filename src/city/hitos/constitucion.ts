import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { anillo, bulto, dentillos, hiladas, urna, vano } from './clasico'
import { COCHE_L, anden, buhardilla, enlaces, mansarda, ojo, playa, tren, via } from './estacion'
import { arqueria, balaustrada, columna, cornisa, cupula } from './fachada'
import { cajon, viguita } from './hierros'
import { type Kit, type P2, V, deUna, pintura } from './kit'
import { BALDOSA, HIERRO, PIZARRA, VIDRIO, vidrio } from './paleta'
import { inscripcion } from './plaza'
import type { Hito } from './sitios'

// Plaza Constitución station: the pink front of 1887 and 1907, the Roca railway offices and the train shed. Place from OpenStreetMap.
const LADRILLO = pintura('#a16856', 1)
const LADRILLO_O = pintura('#7d4a3c', 1)
const PIEDRA = pintura('#b58470', 0.95)
const CREMA = pintura('#c6a985', 0.9)
const TEJADO = pintura('#434852', 0.65)
const ZINC = pintura('#a9b2b6', 0.5, 0.25)
const NERVIO = pintura('#c3c9ca', 0.5, 0.25)
const OFICINA = pintura('#beb18d', 1)
const OFICINA_L = pintura('#cfc4a4', 0.95)
const OFICINA_O = pintura('#8f8468', 1)
const VERDE = pintura('#2c4a3c', 0.55, 0.3)
const CHAPA = pintura('#b7bcbb', 0.6, 0.2)
const VIDRIADO = pintura('#5d6c70', 0.25, 0.3)
const ESFERA = pintura('#f5f2e6', 0.5, 0, '#fff2d2', 1)
const PUERTA = pintura('#1b1512', 0.6, 0, '#ffc98a', 0.25)
const AZUL = pintura('#2f62b8', 0.5)
const GALPON = pintura('#8d8478', 1)

const O = { x: 4881.5, z: 1436.6, giro: -3.1178 }
const [LON, LAT] = [-58.3802, -34.6297]
/** Heights of the three floors. */
const [P1, P2A, P3A] = [6.8, 14.5, 20]
/** Half widths: middle body, link, side body, low wing. */
const [MEDIO, UNION, CUERPO, ALA] = [8.6, 18.4, 41.6, 57.5]
const FONDO = -21

/** One bay with a segment arch on the street, a tall window and a third floor window. */
function bahia(k: Kit, x: number, z: number, w: number, arco: boolean, pisos: number, fino: boolean, rng: Rng): void {
  if (!fino) {
    for (const [y, h, a] of [[0.4, 4.6, w * 1.25], [P1 + 1.4, 4.6, w], [P2A + 1.2, 3, w * 0.8]].slice(0, pisos)) k.caja('liso', x, y + h / 2, z + 0.04, a, h, 0.06, VIDRIO, 'Z')
    return
  }
  vano(k, x, 0.3, z, w * 1.25, 5, { arco: true, hoja: HIERRO, piedra: PIEDRA, puerta: true, vidrio: vidrio(rng, 0.5), marco: 0.4 })
  vano(k, x, P1 + 1.4, z, w, 4.9, { arco, hoja: HIERRO, piedra: PIEDRA, vidrio: vidrio(rng, 0.45), corona: arco ? undefined : 'recta', marco: 0.35 })
  if (pisos > 2) vano(k, x, P2A + 1.3, z, w * 0.8, 3, { hoja: HIERRO, piedra: PIEDRA, vidrio: vidrio(rng, 0.4), marco: 0.25 })
}

function franjas(k: Kit, x0: number, x1: number, z: number, techo: number, fino: boolean): void {
  k.tramo('liso', x0, x1, 0.1, 1.1, z, z + 0.25, LADRILLO_O, 'XxZY').tramo('liso', x0, x1, P1 - 0.5, P1, z, z + 0.45, PIEDRA)
  cornisa(k, x0, x1, P2A - 0.7, z, 0.6, 0.8, PIEDRA)
  if (techo > P2A) cornisa(k, x0, x1, techo - 0.7, z, 0.7, 0.8, PIEDRA)
  if (!fino) return
  balaustrada(k, x0, x1, P1, z + 0.28, PIEDRA, 0.95)
  dentillos(k, x0, x1, P2A - 0.85, z, CREMA, 0.8, 0.28)
  hiladas(k, x0, x1, 1.3, P1 - 0.7, z, LADRILLO_O, 0.75)
}

const chimenea = (k: Kit, x: number, z: number, y0: number, y1: number) => k.tramo('liso', x - 0.75, x + 0.75, y0, y1, z - 0.6, z + 0.6, LADRILLO, 'XxZz').tramo('liso', x - 0.95, x + 0.95, y1, y1 + 0.5, z - 0.8, z + 0.8, PIEDRA)

function* frente(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  for (const s of [-1, 1]) {
    const tramo = (a: number, b: number) => (s < 0 ? [-b, -a] : [a, b]) as [number, number]
    // Low wing.
    const [w0, w1] = tramo(CUERPO, ALA)
    k.tramo('liso', w0, w1, 0.1, P2A + 2.2, FONDO, -1.6, LADRILLO, 'XxZz')
    franjas(k, w0, w1, -1.6, P2A, fino)
    for (let i = 0; i < 4; i++) { const x = s * (CUERPO + 2.2 + i * 3.85); bahia(k, x, -1.6, 1.6, false, 2, fino, rng); k.caja('liso', x, P2A + 1.1, -1.56, 1.1, 0.9, 0.06, VIDRIO, 'Z') }
    mansarda(k, [w0, w1, FONDO, -1.8], P2A + 2.2, 3.2, 3, TEJADO, ZINC)
    chimenea(k, s * (CUERPO + 5), -4, P2A + 2, P2A + 8.5)
    yield
    // Side body with the steep roof.
    const [c0, c1] = tramo(UNION, CUERPO)
    const cx = (s * (UNION + CUERPO)) / 2
    k.tramo('liso', c0, c1, 0.1, P3A, FONDO + 2, -0.6, LADRILLO, 'XxZz')
    franjas(k, c0, c1, -0.6, P3A, fino)
    for (const [d, w] of [[-9, 1.7], [-3.1, 2.7], [3.1, 2.7], [9, 1.7]]) bahia(k, cx + d, -0.6, w, true, Math.abs(d) > 5 ? 3 : 2, fino, rng)
    for (const d of [-2.7, 0, 2.7]) { if (fino) vano(k, cx + d, P2A + 1.3, -0.6, 1.4, 3, { hoja: HIERRO, piedra: PIEDRA, vidrio: vidrio(rng, 0.4), marco: 0.25 }); else k.caja('liso', cx + d, P2A + 2.8, -0.56, 1.4, 3, 0.06, VIDRIO, 'Z') }
    if (fino) for (const d of [-11.2, -6.2, 6.2, 11.2]) k.tramo('liso', cx + d - 0.4, cx + d + 0.4, 1.1, P3A - 0.7, -0.6, -0.35, PIEDRA, 'XxZ')
    mansarda(k, [c0 + 0.3, c1 - 0.3, FONDO + 2.4, -0.9], P3A + 0.1, 11, 4.2, TEJADO, ZINC)
    buhardilla(k, cx, P3A + 0.2, -0.7, 4, 4.2, 4, CREMA, fino)
    for (const d of [-5.4, 5.4]) { k.tramo('liso', cx + d - 1.7, cx + d + 1.7, P3A + 0.2, P3A + 3, -3, -1.1, TEJADO, 'XxZY').caja('liso', cx + d, P3A + 1.6, -1.07, 2.8, 2, 0.05, VIDRIO, 'Z') }
    for (const d of [-4.6, -1.5, 1.5, 4.6]) { const y = P3A + 8.3; const z = -0.9 - (4.2 * 8.2) / 11; if (fino) ojo(k, cx + d, y, z + 0.1, 0.5, ZINC); else k.caja('liso', cx + d, y, z + 0.1, 0.9, 0.9, 0.1, VIDRIO, 'Z') }
    k.tubo('liso', V(cx, P3A + 11, -9), V(cx, P3A + 22, -9), 0.09, HIERRO, 5)
    if (fino) for (const d of [-6.2, 6.2, -11, 11]) urna(k, cx + d, P3A + 0.1, -0.5, 2, CREMA)
    for (const d of [-12.4, 12.4]) chimenea(k, cx + d * 0.97, -7, P3A, P3A + 11.5)
    yield
    // Link between the side body and the middle.
    const [u0, u1] = tramo(MEDIO, UNION)
    k.tramo('liso', u0, u1, 0.1, P3A, FONDO + 2, -1.6, LADRILLO, 'XxZz')
    franjas(k, u0, u1, -1.6, P3A, fino)
    for (const x of [11.4, 15.6]) { bahia(k, s * x, -1.6, 1.9, false, 3, fino, rng); buhardilla(k, s * x, P3A + 0.1, -1.7, 2.6, 3.2, 3, LADRILLO, fino) }
    k.quad('liso', [u0, P3A, -1.8], [u1, P3A, -1.8], [u1, P3A + 5.2, -4.6], [u0, P3A + 5.2, -4.6], TEJADO).tramo('liso', u0, u1, P3A + 5, P3A + 5.2, FONDO + 2, -4.6, ZINC, 'Yz')
    yield
  }
  yield* centro(k, fino, rng)
}

function* centro(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const M = MEDIO
  // The great arch, open to a dark hall.
  arqueria(k, 'liso', 0, 0.1, 0, 1, M * 2, P2A - 0.1, 7.6, 2.4, LADRILLO, 8.4)
  k.tramo('liso', -M, M, 0.1, P3A, FONDO + 2, -2.4, LADRILLO_O, 'XxZz').caja('liso', 0, 6, -2.36, 7.6, 12, 0.06, PUERTA, 'Z')
  if (fino) {
    anillo(k, 0, 8.5, 0, 3.8, 4.7, 0.3, CREMA, 20)
    for (const x of [-2.5, 0, 2.5]) k.tramo('liso', x - 0.08, x + 0.08, 5.4, 12, -2.34, -2.2, HIERRO, 'XxZ')
    for (const y of [5.4, 8.2]) k.tramo('liso', -3.8, 3.8, y - 0.2, y + 0.2, -2.34, -2.1, HIERRO, 'ZYy')
  }
  for (const s of [-1, 1]) for (const x of [5.6, 7.5]) {
    if (!fino) { k.torno('liso', [[0.62, 0], [0.55, 11]], s * x, 1.4, 0.35, PIEDRA, 7); continue }
    columna(k, s * x, 1.2, 0.35, 0.58, 11.8, PIEDRA, 12)
    for (let y = 2.6; y < 11.6; y += 1.5) k.torno('liso', [[0.7, 0], [0.7, 0.7]], s * x, y, 0.35, LADRILLO, 12).torno('liso', [[0.5, 0.7], [0.7, 0.7]], s * x, y, 0.35, LADRILLO, 12)
  }
  cornisa(k, -M, M, P2A - 1.4, 0.5, 0.7, 1.4, PIEDRA)
  k.tramo('liso', -M, M, P2A, P3A, -2.4, 0, LADRILLO, 'XxZ')
  for (const x of [-3.2, 0, 3.2]) { if (fino) vano(k, x, P2A + 1.2, 0, 1.7, 3.2, { hoja: HIERRO, piedra: CREMA, vidrio: vidrio(rng, 0.6) }); else k.caja('liso', x, P2A + 2.8, 0.04, 1.7, 3.2, 0.06, VIDRIO, 'Z') }
  for (const x of [-7.4, -5.8, 5.8, 7.4]) columna(k, x, P2A + 0.2, 0.4, 0.32, P3A - P2A - 0.9, CREMA, fino ? 10 : 5)
  cornisa(k, -M, M, P3A - 0.7, 0.4, 0.8, 0.9, PIEDRA)
  yield
  // Gallery of six arches and the clock.
  k.tramo('liso', -7, 7, P3A, P3A + 5.4, -4, -0.6, LADRILLO, 'XxZY')
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 1.95; if (fino) vano(k, x, P3A + 1.1, -0.6, 1.15, 3.1, { arco: true, hoja: HIERRO, piedra: CREMA, vidrio: vidrio(rng, 0.6), marco: 0.18 }); else k.caja('liso', x, P3A + 2.6, -0.56, 1.15, 3, 0.06, VIDRIO, 'Z') }
  if (fino) balaustrada(k, -M, M, P3A + 0.2, 0.5, PIEDRA, 0.9)
  cornisa(k, -7, 7, P3A + 4.8, -0.6, 0.6, 0.7, CREMA)
  const y = P3A + 5.5
  k.tramo('liso', -3, 3, y, y + 4.2, -4, -0.7, LADRILLO, 'XxZY').quad('liso', [-3.6, y + 4.2, -0.6], [3.6, y + 4.2, -0.6], [0, y + 6.4, -0.6], [0, y + 6.4, -0.6], CREMA)
  for (const s of [-1, 1]) {
    k.barra('liso', V(s * 3.7, y + 4.2, -0.5), V(0, y + 6.5, -0.5), 0.4, CREMA, 1)
    if (fino) { urna(k, s * 6.2, y + 0.2, -0.6, 2, CREMA); bulto(k, s * 3.9, y + 1.4, -0.5, 0.6, 1.5, 0.5, CREMA, -s * 0.35); bulto(k, s * 3.5, y + 3.1, -0.4, 0.32, 0.36, 0.32, CREMA) }
  }
  anillo(k, 0, y + 2.3, -0.7, 0.001, 1.25, 0.1, ESFERA, fino ? 24 : 10, 0, Math.PI * 2)
  anillo(k, 0, y + 2.3, -0.7, 1.25, 1.75, 0.25, CREMA, fino ? 24 : 10, 0, Math.PI * 2)
  if (fino) k.barra('liso', V(0, y + 2.3, -0.55), V(0.45, y + 2.9, -0.55), 0.12, HIERRO, 0.04).barra('liso', V(0, y + 2.3, -0.55), V(-0.2, y + 3.35, -0.55), 0.09, HIERRO, 0.04)
  // Slate dome with light ribs.
  const [CZ, R] = [-9.6, 7.9]
  k.tramo('liso', -8.4, 8.4, P3A, P3A + 5.6, -18.2, -1.2, LADRILLO, 'XxZzY')
  k.torno('liso', [[R + 0.5, 0], [R + 0.5, 0.8], [R, 1]], 0, P3A + 5.6, CZ, CREMA, fino ? 32 : 12)
  const alto = fino ? cupula(k, 0, P3A + 6.5, CZ, R, 12, TEJADO, NERVIO, 12, 36) : (k.torno('liso', [[R, 0], [R * 0.92, 4], [R * 0.65, 8.6], [1.6, 11.6]], 0, P3A + 6.5, CZ, TEJADO, 14, true), P3A + 18)
  k.torno('liso', [[2.5, -0.6], [2.5, 0], [2.1, 0.2], [2, 2.6], [2.5, 2.9], [2.2, 3.3], [1.1, 4.3], [0.4, 4.7], [0.5, 5.6], [0.7, 6], [0.05, 6.5]], 0, alto, CZ, ZINC, fino ? 16 : 8)
  if (fino) for (let i = 0; i < 10; i++) k.en(0, 0, CZ, (i * Math.PI) / 5, () => k.caja('liso', 0, alto + 1.4, 2.06, 0.7, 1.7, 0.06, VIDRIO, 'Z'))
  yield
}

/** Tall window strips of the railway offices. */
function tiras(k: Kit, xs: readonly number[], z: number, y0: number, y1: number, w: number, fino: boolean, rng: Rng): void {
  const pisos = Math.round((y1 - y0) / 3.9)
  for (const x of xs) {
    k.caja('liso', x, (y0 + y1) / 2, z + 0.02, w, y1 - y0, 0.04, OFICINA_O, 'Z')
    for (let i = 0; i < pisos; i++) k.caja('liso', x, y0 + ((y1 - y0) * (i + 0.5)) / pisos, z + 0.05, w - 0.2, (y1 - y0) / pisos - 1, 0.05, fino ? vidrio(rng, 0.4) : VIDRIO, 'Z')
    if (fino) for (const s of [-1, 0, 1]) k.caja('liso', x + (s * w) / 2, (y0 + y1) / 2, z + 0.12, 0.2, y1 - y0, 0.2, OFICINA_L, 'XxZ')
  }
}

function* oficinas(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const [X0, X1, H] = [-93, -ALA, 25]
  k.tramo('liso', X0, X1, 0.1, H, -94, -0.8, OFICINA, 'XxZz').tramo('liso', X0, X1, H - 0.05, H, -94, -0.8, OFICINA_O, 'Y')
  k.tramo('liso', X0 + 6, X1 - 5, H, H + 4.5, -30, -10, OFICINA, 'XxZzY').tramo('liso', X0 + 8, X1 - 8, H, H + 5.5, -80, -64, OFICINA, 'XxZzY')
  // North front, on the square: four giant columns.
  const m = (X0 + X1) / 2
  tiras(k, [-13.5, -8, -2.7, 2.7, 8, 13.5].map((d) => m + d), -0.8, 6.6, 21, 2.3, fino, rng)
  for (const d of [-10.8, -5.4, 0, 5.4, 10.8]) columna(k, m + d, 6, -0.4, 0.8, 15.4, OFICINA_L, fino ? 14 : 6)
  for (const d of [-13, -7.8, -2.6, 2.6, 7.8, 13]) { if (fino) vano(k, m + d, 0.3, -0.8, 2.4, 4.4, { arco: true, hoja: VERDE, piedra: OFICINA_L, puerta: true, vidrio: vidrio(rng, 0.5) }); else k.caja('liso', m + d, 2.5, -0.76, 2.4, 4.4, 0.06, VIDRIO, 'Z') }
  k.tramo('liso', X0, X1, 5.4, 6, -0.8, 0.4, OFICINA_L)
  cornisa(k, X0, X1, 21.4, -0.8, 1.1, 1.2, OFICINA_L)
  yield
  // East front, on Hornos street: the great arch of the main hall.
  yield* k.enPartes(-99.6, 0, -47.6, -Math.PI / 2, arcoRoca(k, fino, rng))
}

function* arcoRoca(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const [W, H, R] = [27, 24, 9.6]
  arqueria(k, 'liso', 0, 0.1, 0, 1, W * 2, H - 0.1, R * 2, 2, OFICINA, 11)
  k.tramo('liso', -W, W, 0.1, H, -8, -2, OFICINA, 'XxY').caja('liso', 0, 10.5, -1.9, R * 2, 21, 0.06, VIDRIADO, 'Z')
  anillo(k, 0, 11.1, 0, R, R + 2.8, 0.35, OFICINA_L, fino ? 32 : 14)
  k.tramo('liso', -R - 2.8, -R, 5, 11.1, 0, 0.35, OFICINA_L, 'XxZ').tramo('liso', R, R + 2.8, 5, 11.1, 0, 0.35, OFICINA_L, 'XxZ').tramo('liso', -R, R, 5.2, 6, -1.9, -0.6, VERDE)
  if (fino) {
    for (let i = -3; i <= 3; i++) { const x = i * 2.75; k.tramo('liso', x - 0.12, x + 0.12, 0.2, 11 + Math.sqrt(R * R - x * x), -1.86, -1.5, VERDE, 'XxZ') }
    for (const y of [8.5, 11, 14, 17]) { const r = y > 11 ? Math.sqrt(R * R - (y - 11) ** 2) : R; k.tramo('liso', -r, r, y - 0.08, y + 0.08, -1.86, -1.55, VERDE, 'ZYy') }
    k.caja('liso', 0, 22, 0.5, 1.5, 2.4, 0.7, OFICINA_L)
    for (const s of [-1, 1]) { ojo(k, s * 11, 19.6, 0.02, 1, OFICINA_L); for (let i = -4; i <= 4; i++) k.caja('liso', i * 5.4, 22.6, 0.04, 2.2, 0.9, 0.06, VIDRIO, 'Z') }
  }
  tiras(k, [-22, -17.4, 17.4, 22].map((x) => x), 0, 6.4, 21, 2.4, fino, rng)
  for (const x of [-19.7, 19.7]) k.caja('liso', x, 2.3, 0.05, 3, 4, 0.1, PUERTA, 'Z').tramo('liso', x - 2.6, x + 2.6, 4.6, 5, 0, 1.6, VERDE)
  cornisa(k, -W, W, H - 1, 0, 1.3, 1.2, OFICINA_L)
  if (fino) dentillos(k, -W, W, H - 1.15, 0, OFICINA_L, 1.1, 0.5)
  k.tramo('liso', -W, W, H + 0.2, H + 2.4, -6, -0.3, OFICINA, 'XxZzY').tramo('liso', -17, 17, H + 2.4, H + 6.4, -6, -0.3, OFICINA, 'XxZzY').tramo('liso', -17.5, 17.5, H + 6.4, H + 7, -6.4, 0.1, OFICINA_L)
  inscripcion(k, 'GENERAL ROCA', H + 3.2, 2, 24, OFICINA_O, (x, y) => [x, y, -0.26], 0.95)
  yield
  for (const s of [-1, 1]) {
    tiras(k, [30.5, 35, 39.5, 44].map((x) => s * x), -6.6, 6.4, 21, 2.2, fino, rng)
    const [a, b] = s < 0 ? [-46.4, -W] : [W, 46.8]
    cornisa(k, a, b, H, -6.6, 0.9, 1, OFICINA_L)
    k.tramo('liso', a, b, 5.2, 5.8, -6.6, -6.2, OFICINA_L)
    for (const x of [32, 40]) k.caja('liso', s * x, 2.6, -6.55, 4, 4.2, 0.08, VIDRIO, 'Z')
  }
  yield
}

/** Main hall: a long zinc vault with two rows of skylights. */
function bovedaHall(k: Kit, fino: boolean): void {
  const [x0, x1, z0, z1] = [-76, 44, -67, -32]
  const [c, r, n] = [(z0 + z1) / 2, (z1 - z0) / 2, fino ? 16 : 8]
  const at = (i: number, x: number): [number, number, number] => { const a = (Math.PI * i) / n; return [x, 13 + Math.sin(a) * 11, c + Math.cos(a) * r] }
  k.tramo('liso', x0 - 1, x1 + 13, 0.1, 13, z0 - 14, FONDO + 2, OFICINA_O, 'XxZzY')
  for (let i = 0; i < n; i++) k.quad('liso', at(i, x0), at(i, x1), at(i + 1, x1), at(i + 1, x0), ZINC)
  for (const [x, s] of [[x0, -1], [x1, 1]] as const) for (let i = 0; i < n; i++) { const [a, b]: [number, number, number][] = s > 0 ? [at(i, x), at(i + 1, x)] : [at(i + 1, x), at(i, x)]; k.quad('liso', [x, 13, a[2]], [x, 13, b[2]], b, a, OFICINA) }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.con(k.giro(-61 + i * 18, 22.4, c + s * 7.7, 0, s * 0.36), () => k.caja('liso', 0, 0.35, 0, 7, 0.7, 5, VIDRIADO, 'XxZzY'))
}

const SHED = { x0: -74.8, x1: 57.6, z0: -262, z1: -80, bahias: 4, filas: 14 }
/** Center and width of each platform; platform 1 is the narrow one next to the street. */
const PLATAFORMAS: readonly P2[] = [[52.8, 5], [38.6, 7], [20.8, 8], [3.1, 9], [-13.9, 8.7], [-32.4, 9.3], [-48.9, 7.8], [-66.4, 9]]
const [Z_ANDEN, Z_SALIDA] = [-352, -372]
const VIAS = PLATAFORMAS.flatMap(([x, w], i) => {
  const otra = PLATAFORMAS[i + 1]
  if (!otra) return [x - w / 2 - 2]
  const [a, b] = [x - w / 2, otra[0] + otra[1] / 2]
  return a - b < 8 ? [(a + b) / 2] : [a - 2, b + 2]
})
const TRENES = [[1, 6], [2, 5], [4, 7], [6, 6], [7, 4], [9, 7], [12, 6]] as const

function* andenes(k: Kit, fino: boolean, curvas: readonly P2[][]): Generator<void> {
  playa(k, SHED.x0 - 3, SHED.x1, Z_SALIDA - 52, SHED.z1)
  k.tramo('liso', SHED.x0, SHED.x1, 0.15, 1.15, SHED.z1 - 22, SHED.z1 + 4, BALDOSA, 'zY')
  for (const [i, [x, w]] of PLATAFORMAS.entries()) {
    anden(k, x, w, i ? Z_ANDEN : SHED.z0 - 60, SHED.z1 - 22, fino)
    if (!i) continue
    // Canopy after the end of the big shed.
    k.tramo('liso', x - w * 0.42, x + w * 0.42, 5, 5.25, Z_ANDEN + 16, SHED.z0 - 2, CHAPA)
    if (fino) for (let z = SHED.z0 - 6; z > Z_ANDEN + 16; z -= 9) k.barra('liso', V(x, 1.1, z), V(x, 5, z), 0.24, VERDE).barra('liso', V(x - w * 0.4, 4.9, z), V(x + w * 0.4, 4.9, z), 0.16, VERDE)
    if (i % 3 === 0) yield
  }
  for (const [i, x] of VIAS.entries()) { via(k, [[x, SHED.z1 - 23], [x, SHED.z0]], false); via(k, [[x, SHED.z0], [x, Z_SALIDA]], fino); if (i % 4 === 3) yield }
  yield
  for (const [i, c] of curvas.entries()) { via(k, c, fino); if (i % 4 === 3) yield }
  yield
  for (const [i, n] of TRENES) { tren(k, VIAS[i], SHED.z1 - 26 - (i % 3) * COCHE_L * 0.7, n, fino, AZUL); yield }
}

function* galpon(k: Kit, fino: boolean): Generator<void> {
  const { x0, x1, z0, z1, bahias, filas } = SHED
  const [w, d, y, c] = [(x1 - x0) / bahias, (z1 - z0) / filas, 11.5, 15]
  for (let j = 0; j < filas; j++) {
    const [b, a] = [z1 - d * j, z1 - d * (j + 1)]
    const m = (a + b) / 2
    // Four gables in a row: sheet metal on the ridge, glass on the low part of each slope.
    for (let i = 0; i < bahias; i++) {
      const [p, q] = [x0 + w * i, x0 + w * (i + 1)]
      for (const s of [1, -1]) {
        const [zb, zm] = [s > 0 ? b : a, m + (s > 0 ? b - m : a - m) * 0.5]
        const cara = (za: number, ya: number, zc: number, yc: number, in0: number, in1: number, pin: typeof CHAPA) => {
          const [e, f, g, h] = [[p + in0, ya, za], [q - in0, ya, za], [q - in1, yc, zc], [p + in1, yc, zc]] as [number, number, number][]
          if (s > 0) k.quad('liso', e, f, g, h, pin).quad('liso', f, e, h, g, pin)
          else k.quad('liso', f, e, h, g, pin).quad('liso', e, f, g, h, pin)
        }
        cara(zb, y, zm, (y + c) / 2, 0, 1.6, VIDRIADO)
        cara(zm, (y + c) / 2, m, c, 1.6, 3.2, CHAPA)
      }
    }
    if (fino) for (let i = 0; i <= bahias; i++) {
      const x = x0 + w * i
      cajon(k, V(x, 1, b - 0.4), V(x, y, b - 0.4), 0.6, VERDE, 1.8)
      if (i === bahias) continue
      viguita(k, V(x, y - 0.6, b - 0.4), V(x + w, y - 0.6, b - 0.4), 1.1, VERDE, 2.6)
      for (const s of [0, 1]) k.barra('liso', V(x + w * s, y - 4, b - 0.4), V(x + w * s + (s ? -5 : 5), y - 1.1, b - 0.4), 0.26, VERDE)
    } else for (let i = 0; i <= bahias; i += 2) k.barra('liso', V(x0 + w * i, 1, b - 0.4), V(x0 + w * i, y, b - 0.4), 0.7, VERDE)
    yield
  }
  // Brick wall on Lima street.
  k.en(x1 + 0.2, 0, (z0 + z1) / 2, Math.PI / 2, () => {
    const h = (z1 - z0) / 2
    k.tramo('liso', -h, h, 0.1, 9, -0.8, 0, LADRILLO).tramo('liso', -h, h, 9, 9.5, -1, 0.3, PIEDRA)
    for (let x = -h + 5; x < h - 3; x += 8.6) {
      if (fino) vano(k, x, 1.6, 0, 3, 5, { arco: true, hoja: HIERRO, piedra: PIEDRA })
      else k.caja('liso', x, 4, 0.04, 3, 5, 0.06, VIDRIO, 'Z')
    }
  })
  yield
}

/** Parcel sheds next to the platforms, with a saw roof. */
function encomiendas(k: Kit): void {
  k.en(-121, 0, -249, 0.28, () => {
    for (let i = 0; i < 6; i++) {
      const [a, b] = [-48 + i * 16, -32 + i * 16]
      k.tramo('liso', -17, 17, 0.1, 6, a, b, GALPON, 'XxZz').quad('liso', [-17.6, 6, b], [17.6, 6, b], [17.6, 9, a + 1], [-17.6, 9, a + 1], TEJADO).quad('liso', [17, 6, a + 1], [-17, 6, a + 1], [-17, 9, a + 1], [17, 9, a + 1], VIDRIADO)
      for (const s of [-1, 1]) k.caja('liso', s * 17.05, 2.2, a + 8, 0.08, 4, 6, PIZARRA, s > 0 ? 'X' : 'x')
    }
  })
}

const LUZ = '#ffc26a'
const foco = (x: number, y: number, z: number, ny: number) => (z < -30 && x > -90 ? (y < 10 ? 0.12 : 0) : ny > 0.8 ? 0.05 : 0.16 + 0.6 * Math.exp(-y / 14))

export function constitucion(city: City): Hito {
  const curvas = enlaces(city, LON, LAT, O, VIAS.map((x) => ({ x, z: Z_SALIDA, giro: 0 })))
  const [c, s] = [Math.cos(O.giro), Math.sin(O.giro)]
  const todo = function* (k: Kit, fino: boolean): Generator<void> {
    const rng = seeded(1887)
    yield* frente(k, fino, rng)
    yield* oficinas(k, fino, rng)
    bovedaHall(k, fino)
    yield
    yield* galpon(k, fino)
    encomiendas(k)
    yield
    yield* andenes(k, fino, curvas)
  }
  return {
    id: 'constitucion', ...O, radio: 150, cercania: 0.5, manzanas: [manzanaEn(city, LON, LAT)],
    luces: [[-75, 6], [-45, 6], [-15, 6], [15, 6], [45, 6], [-108, -48], [-108, -70]].map(([x, z]) => ({ x: O.x + c * x + s * z, z: O.z - s * x + c * z, radius: 18, color: LUZ, power: 0.9 })),
    lejos(k) { deUna(todo(k, false)); k.bano(new Map(), LUZ, foco) },
    *cerca(k) {
      yield* todo(k, true)
      yield* k.banoPartes(new Map(), LUZ, foco)
    },
  }
}
