import { seeded } from '../../rules'
import { type City, toMeters } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Bandeja, FOCOS, type Paso, cancha, cinta, grada, herradura, losa } from './estadio'
import { encoger, ventana } from './fachada'
import { deUna, type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { ACERO, HIERRO, PASTO, vidrio } from './paleta'
import type { Hito } from './sitios'

const AZUL = pintura('#0b2f86', 0.6)
const AZUL_MURO = pintura('#0a2a78', 0.8)
const AZUL_HONDO = pintura('#081a45', 0.95)
const ORO = pintura('#eba900', 0.6)
const ORO_HONDO = pintura('#946800', 0.95)
const PLAYA = pintura('#918e88', 1)
const CEMENTO = pintura('#b5b0a4', 1)
const BLANCO = pintura('#e9e7df', 0.8)
const PANTALLA = pintura('#0b0f16', 0.25, 0.1, '#5f86ff', 0.25)
const VENTANAL = pintura('#8fa3b0', 0.25, 0.2)
export const BANDEJAS: Bandeja[] = [{ d0: 0, y0: 1.6, d1: 10.5, y1: 8.4, filas: 17 }, { d0: 5.4, y0: 10.4, d1: 14, y1: 20.4, filas: 18 }, { d0: 9.4, y0: 22.2, d1: 17.4, y1: 34, filas: 19 }]
const COLORES = [AZUL, ORO, AZUL]
export const C = herradura(57, 39, 17)
const BORDE = 17.8
/** The yellow stretch of the outer wall, where the ramps are. */
const [ORO0, ORO1] = [13.4, 23.4]
const ALERO = 33.2
const CIMA = 35.4
const PALCOS = 24
const [PZ0, PZ1] = [-53, -44.5]

const en = (p: Paso, d: number, y: number): P3 => [p.x + p.nx * d, y, p.z + p.nz * d]
const vec = (p: Paso, d: number, y: number) => V(...en(p, d, y))
/** Columns swell outwards at the height of the ramps. */
const PANZA: readonly P2[] = [[0.1, 0.25], [ORO0 - 1, 0.25], [16, 1.15], [19.4, 1.5], [ORO1, 0.7], [28, 0.5], [ALERO, 0.9]]

/** One flight of ramp: sloping parapet seen from the street, with its slab. */
function rampa(k: Kit, i: number, d: number, y0: number, y1: number, alto: number, p: Pintura) {
  for (const j of [0, 1]) {
    const [q, r] = [C[i + j], C[i + j + 1]]
    const [a, b] = [y0 + ((y1 - y0) * j) / 2, y0 + ((y1 - y0) * (j + 1)) / 2]
    k.quad('liso', en(q, d, a), en(r, d, b), en(r, d, b + alto), en(q, d, a + alto), p)
    k.quad('liso', en(q, d, a + alto), en(r, d, b + alto), en(r, d - 0.4, b + alto), en(q, d - 0.4, a + alto), p)
    k.quad('liso', en(q, d - 1.9, a), en(r, d - 1.9, b), en(r, d, b), en(q, d, a), p)
  }
}

/** Column that follows the swelling, always square to the wall. */
function columna(k: Kit, p: Paso) {
  const q = (d: number, y: number, s: number): P3 => [p.x + p.nx * d + p.nz * s * 0.44, y, p.z + p.nz * d - p.nx * s * 0.44]
  for (let j = 1; j < PANZA.length; j++) {
    const [[y0, a], [y1, b]] = [PANZA[j - 1], PANZA[j]]
    const [d0, d1] = [BORDE + a + 0.5, BORDE + b + 0.5]
    const color = y0 >= ORO0 - 1 && y1 <= ORO1 ? ORO : AZUL
    k.quad('liso', q(d0, y0, -1), q(d0, y0, 1), q(d1, y1, 1), q(d1, y1, -1), color)
    k.quad('liso', q(d0, y0, 1), q(d0 - 1.6, y0, 1), q(d1 - 1.6, y1, 1), q(d1, y1, 1), color)
    k.quad('liso', q(d0 - 1.6, y0, -1), q(d0, y0, -1), q(d1, y1, -1), q(d1 - 1.6, y1, -1), color)
  }
}

/** Outer ring: blue base, yellow stretch of crossed ramps, open blue stretch and cornice. */
function* anillo(k: Kit, fino: boolean): Generator<void> {
  const muro = fino ? 'concrete' : 'liso'
  cinta(k, C, [BORDE, 0.1], [BORDE, ORO0], AZUL_MURO, true, muro)
  cinta(k, C, [BORDE - 2, ORO0], [BORDE - 2, ORO1], ORO_HONDO)
  cinta(k, C, [BORDE - 2, ORO1], [BORDE - 2, ALERO], AZUL_HONDO)
  for (const [y0, y1, d, p] of [[ORO0 - 0.2, ORO0 + 1.3, 0.35, ORO], [ORO1 - 1.3, ORO1, 0.35, ORO], [28, 29.2, 0.1, AZUL_MURO], [ALERO, CIMA, 1.1, AZUL]] as const) {
    cinta(k, C, [BORDE + d, y0], [BORDE + d, y1], p)
    cinta(k, C, [BORDE - 2, y0], [BORDE + d, y0], p)
    cinta(k, C, [BORDE + d, y1], [BORDE - 2, y1], p)
  }
  cinta(k, C, [BORDE - 0.4, 34], [BORDE - 0.4, CIMA], AZUL, false)
  yield
  for (let i = 0; i + 2 < C.length; i += 2) {
    rampa(k, i, BORDE + 0.1, ORO0 + 1.3, 17.6, 1.35, ORO)
    rampa(k, i, BORDE - 0.7, 21.2, 17.4, 1.35, ORO)
    rampa(k, i, BORDE - 0.4, 23.6, 27.2, 1, AZUL_MURO)
    rampa(k, i, BORDE - 1, 32.2, 28.8, 1, AZUL_MURO)
    if (i % 12 === 10) yield
  }
  if (!fino) return
  for (let i = 0; i < C.length; i += 2) {
    columna(k, C[i])
    if (i % 8 === 0) yield
  }
}

/** Street floor: gates, office windows and railings. */
function* calle(k: Kit): Generator<void> {
  for (let i = 0; i + 1 < C.length; i++) {
    const [p, q] = [C[i], C[i + 1]]
    const [a, b] = [en(p, BORDE, 0), en(q, BORDE, 0)]
    const l = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (l < 2) continue
    k.en((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2, Math.atan2(p.nx + q.nx, p.nz + q.nz), () => {
      const w = l - 1.3
      k.caja('liso', 0, 10.4, 0.04, w, 2.5, 0.1, VENTANAL, 'Z')
      for (let j = 0; j <= 4; j++) k.caja('liso', -w / 2 + (w * j) / 4, 10.4, 0.12, 0.09, 2.5, 0.1, BLANCO, 'XxZ')
      for (const y of [9.15, 10.4, 11.65]) k.caja('liso', 0, y, 0.12, w, 0.09, 0.1, BLANCO, 'ZYy')
      k.caja('liso', 0, 7.9, 0.25, l, 0.4, 0.5, AZUL, 'ZYy').caja('liso', 0, 4.6, 0.25, l, 0.35, 0.5, AZUL, 'ZYy')
      if (i % 3 === 0) {
        k.caja('liso', 0, 1.7, 0.05, 2.9, 3.2, 0.1, HIERRO, 'Z').caja('liso', 0, 3.7, 0.9, 3.6, 0.2, 1.8, ORO)
        for (let j = 0; j < 9; j++) k.caja('liso', -1.3 + j * 0.325, 1.65, 0.14, 0.06, 3, 0.06, AZUL, 'XxZ')
      } else k.caja('liso', 0, 6.2, 0.05, w * 0.7, 1.1, 0.1, HIERRO, 'Z')
    })
    if (i % 8 === 7) yield
  }
  for (const p of C) k.barra('liso', vec(p, BORDE + 0.9, CIMA), vec(p, BORDE + 0.9, CIMA + 1.1), 0.08, HIERRO)
  cinta(k, C, [BORDE + 0.9, CIMA + 1], [BORDE + 0.9, CIMA + 1.1], AZUL)
  yield
}

/** Stairways between blocks of seats. */
function pasillos(k: Kit) {
  for (const [n, b] of BANDEJAS.entries()) for (let i = 3; i < C.length - 2; i += 4) {
    const p = C[i]
    const lado = (d: number, y: number, s: number): P3 => [p.x + p.nx * d - p.nz * s * 0.55, y, p.z + p.nz * d + p.nx * s * 0.55]
    const [y0, y1] = [b.y0 + (b.y1 - b.y0) / b.filas + 0.03, b.y1 + (b.y1 - b.y0) / b.filas + 0.03]
    k.quad('liso', lado(b.d0, y0, 1), lado(b.d0, y0, -1), lado(b.d1, y1, -1), lado(b.d1, y1, 1), n === 1 ? AZUL : ORO)
  }
}

/** The "12" painted on the yellow seats of the end stand. */
function doce(k: Kit) {
  const b = BANDEJAS[1]
  const fila = (b.y1 - b.y0) / b.filas + 0.05
  // From the pitch: `u` to the right and `v` up the stand, from 0 to 1.
  const punto = (u: number, v: number): P3 => [-57 - (b.d0 + (b.d1 - b.d0) * v), b.y0 + (b.y1 - b.y0) * v + fila, -u]
  const trazo = (u0: number, u1: number, v0: number, v1: number) => k.quad('liso', punto(u0, v0), punto(u1, v0), punto(u1, v1), punto(u0, v1), AZUL_HONDO)
  trazo(-5, -3.2, 0.15, 0.85)
  trazo(-6.4, -5, 0.66, 0.78)
  for (const v of [0.15, 0.44, 0.73]) trazo(-0.8, 5, v, v + 0.12)
  trazo(3.2, 5, 0.56, 0.73)
  trazo(-0.8, 1, 0.27, 0.44)
}

/** The cut ends of the stand, beside the boxes. */
function tajos(k: Kit) {
  const perfil: readonly P2[] = [[0, 0.1], [0, 1.6], [5.4, 10.4], [7.6, ORO0], [9.4, 22.2], [10.2, ORO1], [17.2, 34], [17.4, CIMA]]
  for (const [p, s] of [[C[0], -1], [C[C.length - 1], 1]] as const) for (let j = 1; j < perfil.length; j++) {
    const [[d0, y0], [d1, y1]] = [perfil[j - 1], perfil[j]]
    const lados: P3[] = [en(p, d0, y0), en(p, BORDE, y0), en(p, BORDE, y1), en(p, d1, y1)]
    const [a, b, c, d] = s < 0 ? lados : [lados[1], lados[0], lados[3], lados[2]]
    k.quad('liso', a, b, c, d, y0 >= ORO0 && y1 <= ORO1 ? ORO : AZUL_MURO)
  }
}

/** Straight side: thin tower of glazed boxes between two stair towers. */
function* palcos(k: Kit, fino: boolean): Generator<void> {
  const muro = fino ? 'concrete' : 'liso'
  k.tramo(muro, -56, 56, 0.1, PALCOS, PZ0, PZ1, fino ? AZUL_HONDO : AZUL_MURO).tramo('liso', -56, 56, ORO0, 17, PZ0 - 0.15, PZ0 + 1, ORO)
  k.tramo('liso', -56.6, 56.6, PALCOS, PALCOS + 0.7, PZ0 - 0.4, PZ1 + 2.6, BLANCO)
  k.tramo('liso', -56, 56, 0.2, 2.6, PZ1, PZ1 + 3.2, AZUL)
  for (const s of [-1, 1]) {
    k.tramo(muro, s < 0 ? -65 : 56, s < 0 ? -56 : 65, 0.1, 29.5, PZ0 - 1, PZ1 + 2.5, AZUL_MURO)
    k.tramo('liso', s < 0 ? -65.3 : 55.7, s < 0 ? -55.7 : 65.3, 29.5, 30.3, PZ0 - 1.3, PZ1 + 2.8, AZUL)
    if (fino) for (let y = 6; y < 29; y += 3.6) k.caja('liso', s * 60.5, y, PZ1 + 2.55, 7, 1.7, 0.12, vidrio(seeded(y), 0.3), 'Z')
  }
  if (!fino) return
  const rng = seeded(1940)
  for (const y of [5.4, 10, 14.6, 19.2]) {
    k.tramo('liso', -56, 56, y - 0.4, y, PZ1, PZ1 + 2.3, AZUL).tramo('liso', -56, 56, y, y + 0.85, PZ1 + 2.2, PZ1 + 2.32, y === 5.4 ? ORO : AZUL)
    for (let i = 0; i < 28; i++) { const x = -54 + i * 4; ventana(k, x, y + 0.15, PZ1, 3.5, 3.1, { vidrio: vidrio(rng, 0.6), marco: HIERRO }); k.tramo('liso', x + 1.95, x + 2.05, y, y + 4.2, PZ1, PZ1 + 2.1, AZUL_HONDO); if (i % 9 === 8) yield }
  }
  for (let f = 0; f < 3; f++) k.tramo('liso', -55, 55, 2.6 + f * 0.45, 3.05 + f * 0.45, PZ1 + 0.2, PZ1 + 2.9 - f * 0.9, AZUL)
  k.en(0, 0, PZ0, Math.PI, () => {
    for (let i = 0; i < 19; i++) { const x = -54 + i * 6; k.caja('concrete', x, PALCOS / 2, 0.35, 0.8, PALCOS, 0.8, AZUL_MURO, 'XxZ'); for (const y of [4.4, 8.6, 19]) k.caja('liso', x + 3, y + 1, 0.04, 3.6, 1.6, 0.08, vidrio(rng, 0.4), 'Z') }
  })
  yield
}

/** Corner tower with its shield, facing the crossing. */
function torre(k: Kit) {
  const d = 17 + BORDE
  k.en(-40 - Math.SQRT1_2 * d, 0, 22 + Math.SQRT1_2 * d, -Math.PI / 4, () => {
    k.tramo('liso', -4.6, 4.6, 0.1, 27, -3, 2.6, AZUL).tramo('liso', -2.6, 2.6, 27, 33, -3, 1.4, AZUL_MURO)
    k.tramo('liso', -5.4, 5.4, 4.2, 4.8, -1, 6, AZUL_MURO).tramo('liso', -4.7, 4.7, 12.6, 13.2, -3, 2.75, ORO).tramo('liso', -4.7, 4.7, 26.2, 27.2, -3, 2.75, ORO)
    k.tramo('liso', -1.6, 1.6, 0.2, 3.6, 2.5, 2.7, HIERRO, 'Z')
    const escudo = (e: number, z: number, p: Pintura) => { for (const [x0, x1, y0, y1, a] of [[-1, 1, 0.1, 1, 1], [-0.62, 0.62, -0.75, 0.1, 1.61]]) k.quad('liso', [x0 * e, 20 + y0 * e * 1.5, z], [x1 * e, 20 + y0 * e * 1.5, z], [x1 * e * a, 20 + y1 * e * 1.5, z], [x0 * e * a, 20 + y1 * e * 1.5, z], p) }
    escudo(3.2, 2.64, ORO)
    escudo(2.8, 2.67, AZUL_HONDO)
    k.tramo('liso', -2.7, 2.7, 20.6, 22.2, 2.66, 2.7, ORO, 'Z')
  })
}

/** Scoreboard over the end stand. */
function tablero(k: Kit) {
  k.en(-66, 0, -34, Math.PI * 0.32, () => {
    k.tramo('liso', -6, 6, 31, 43, -1.2, 0.8, AZUL).tramo('liso', -4.4, 4.4, 34.6, 41, 0.8, 0.95, PANTALLA, 'Z')
    for (const x of [-5, 5]) k.tramo('liso', x - 0.6, x + 0.6, 22, 31, -1.2, 0.6, AZUL_MURO)
  })
}

function luminarias(k: Kit) {
  for (const x of [-38, 0, 38]) {
    k.en(x, CIMA, 39 + BORDE - 1, Math.PI, () => torreta(k, 9))
    k.en(x, PALCOS + 0.7, PZ1 - 2, 0, () => torreta(k, 9))
  }
  for (const x of [-67.5, 67.5]) mastil(k, x, PZ0 - 3)
}
/** Lattice mast behind the boxes. */
function mastil(k: Kit, x: number, z: number) {
  const pata = (a: number, y: number) => V(x + Math.sin(a) * 0.9, y, z + Math.cos(a) * 0.9)
  const T = (Math.PI * 2) / 3
  for (let i = 0; i < 3; i++) {
    k.barra('liso', pata(i * T, 0), pata(i * T, 46), 0.14, BLANCO)
    for (let y = 0; y < 46; y += 2) k.barra('liso', pata(i * T, y), pata((i + 1) * T, y + 2), 0.07, BLANCO)
  }
}
function torreta(k: Kit, w: number) {
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) k.barra('liso', V(x, 0, 0), V(x, 5, 0.9), 0.22, HIERRO).barra('liso', V(x, 0, -1.8), V(x, 5, 0.9), 0.14, HIERRO)
  for (let j = 0; j < 3; j++) {
    k.barra('liso', V(-w / 2, 2.4 + j * 1.2, 0.6 + j * 0.16), V(w / 2, 2.4 + j * 1.2, 0.6 + j * 0.16), 0.12, HIERRO)
    for (let i = 0; i < 9; i++) k.caja('liso', -w / 2 + 0.5 + i * ((w - 1) / 8), 2.5 + j * 1.2, 0.85 + j * 0.16, 0.72, 0.72, 0.26, ACERO).caja('liso', -w / 2 + 0.5 + i * ((w - 1) / 8), 2.5 + j * 1.2, 0.99 + j * 0.16, 0.62, 0.62, 0.02, FOCOS, 'Z')
  }
}

const manzana = (city: City) => manzanaEn(city, -58.3648, -34.6356)
/** Center of the pitch and where the stadium faces. */
export function lugar(city: City): { x: number; z: number; giro: number } {
  const m = manzana(city)
  return { x: m.cx + 135, z: m.cz + 322, giro: Math.atan2(-0.895, 0.445) }
}

export function bombonera(city: City): Hito {
  const m = manzana(city)
  const { giro, ...o } = lugar(city)
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const local = ([x, z]: P2): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] }
  const borde = contorno(m).map(local)
  const entrena = toMeters(-58.3672, -34.6318)
  const [ex, ez] = local([entrena.x, entrena.z])
  return {
    id: 'bombonera', x: o.x, z: o.z, giro, radio: 105, cercania: 0.5, manzanas: [m],
    luces: [[-60, 62], [0, 64], [60, 62], [-60, -62], [0, -64], [60, -62]].map(([x, z]) => ({ x: o.x + c * x + s * z, z: o.z - s * x + c * z, radius: 26, color: '#dfe8ff', power: 1.1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, PLAYA)
      cancha(k, 0.25, false)
      for (const [i, b] of BANDEJAS.entries()) { cinta(k, C, [b.d0, b.y0], [b.d1, b.y1], COLORES[i], false); cinta(k, C, [b.d0, b.y0 - 1.1], [b.d0, b.y0], AZUL, false) }
      cinta(k, C, [17.4, 34], [BORDE - 0.4, CIMA], AZUL, false)
      deUna(anillo(k, false))
      tajos(k)
      deUna(palcos(k, false))
      torre(k)
      tablero(k)
      k.bano(new Map(), '#dfe6ff', (_x, y) => (y > 0.2 ? 0.45 : 0))
    },
    *cerca(k) {
      k.piso('concrete', encoger(borde, 0.5), 0.18, PLAYA)
      yield
      cancha(k, 0.25, true)
      yield
      for (const [i, b] of BANDEJAS.entries()) {
        losa(k, C, b, AZUL_HONDO, AZUL)
        yield* grada(k, C, b, () => COLORES[i], CEMENTO)
        yield
      }
      pasillos(k)
      doce(k)
      for (const [d, y0, y1] of [[10.5, 8.4, 11], [14, 20.4, 23]]) cinta(k, C, [d, y0], [d, y1], AZUL_HONDO, false)
      tajos(k)
      yield
      yield* anillo(k, true)
      yield* calle(k)
      yield* palcos(k, true)
      torre(k)
      tablero(k)
      yield
      const luz = new Map(k.marca())
      luminarias(k)
      yield* k.banoPartes(new Map([...luz].map(([q]) => [q, 0])), '#e6ecff', (x, y, z) => (Math.abs(x) < 72 && z > -44 && z < 54 && y > 0.22 ? 0.95 : y > 0.2 ? 0.42 * Math.exp(-y / 26) : 0))
      yield
      k.en(ex, 0, ez, 0.4, () => { k.tramo('grass', -48, 48, 0.18, 0.2, -31, 31, { ...PASTO, c: PASTO.c.clone().multiplyScalar(0.8) }, 'Y') })
      const rng = seeded(1905)
      for (let i = 0; i < 46; i++) { const l = borde[Math.floor(rng() * borde.length)]; k.arbol(l[0] * 0.93 + (rng() - 0.5) * 8, l[1] * 0.93 + (rng() - 0.5) * 8, 7 + rng() * 5, rng() < 0.8 ? 'platano' : 'jacaranda') }
      yield
    },
  }
}
