import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Bandeja, FOCOS, cancha, cinta, grada, letrero, losa } from './estadio'
import { encoger } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { AFUERA, BLANCO, C, CORONA, FAROLES, GRIS, PISOS, ROJO, ROJO_LUZ, TECHO, enNodo, enTramo, fachada, galerias, hall, marquesinas, planta, predio, punto, tono, torres, vereda } from './monumentalCalle'
import { ACERO, HIERRO, vidrio } from './paleta'
import { seeded } from '../../rules'
import type { Hito } from './sitios'

export { C }
export const BANDEJAS: Bandeja[] = [{ d0: 0, y0: 1, d1: 20, y1: 11, filas: 24 }, { d0: 17, y0: 13.5, d1: 31, y1: 23, filas: 18 }, { d0: 28, y0: 25.5, d1: 45, y1: 39, filas: 22 }]
const MEMBRANA = pintura('#f1f0ea', 0.55)
const SOMBRA = pintura('#8f8a80', 0.9, 0, '#ff9a40', 0.08)
const BOCA = pintura('#1d1f21', 0.9, 0, '#ffb060', 0.12)
const PANTALLA = pintura('#0b0f16', 0.25, 0.1, '#5f86ff', 0.25)
const CIFRA = pintura('#dfe6ee', 0.5, 0, '#ffffff', 3)
const CARTELES = ['#c3202a', '#e8e6e0', '#1d2126', '#d8b23c', '#2f6b45', '#2d5f9a'].map((c) => pintura(c, 0.5, 0, c, 0.8))
const N = C.length - 1

/** A white tier crossed by red diagonals between two red ones. */
const asiento = (b: number) => (f: number, t: number): Pintura => (b === 1 ? ((t * 3 + f) % 24 < 10 ? ROJO : BLANCO) : f % 11 === 9 ? BLANCO : ROJO)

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
    const q = (d: number, y: number) => punto(i, d, y)
    if (i % 4 === 0) {
      k.barra('liso', q(AFUERA + 2.2, TECHO + 3), q(d0 + 1, TECHO - 0.6), 0.3, ACERO)
      for (let j = 0; j < 4; j++) { const [a, b] = [j / 4, (j + 1) / 4]; const e = (t: number, y: number) => q(d1 + (d0 - d1) * t, TECHO + 1.2 - 2.9 * t + y); k.barra('liso', e(a, -1.7 * (1 - a)), e(b, -1.7 * (1 - b)), 0.18, ACERO).barra('liso', e(a, 0), e(b, -1.7 * (1 - b)), 0.12, ACERO) }
    }
    k.en(p.x + p.nx * (d0 + 0.4), TECHO - 2.9, p.z + p.nz * (d0 + 0.4), Math.atan2(-p.nx, -p.nz), () => k.caja('liso', 0, 0, 0, 2.1, 0.5, 0.3, HIERRO, 'Zy').caja('liso', 0, -0.02, 0.16, 1.9, 0.36, 0.02, FOCOS, 'Z'))
  }
}

function pasillos(k: Kit) {
  for (const b of BANDEJAS) for (let i = 3; i < N; i += 4) enNodo(k, i, 0, () => {
    const s = (b.y1 - b.y0) / b.filas + 0.03
    k.quad('liso', [0.55, b.y0 + s, b.d0], [-0.55, b.y0 + s, b.d0], [-0.55, b.y1 + s, b.d1], [0.55, b.y1 + s, b.d1], GRIS)
  })
}

/** Back wall of a tier, seen from the pitch: tunnel mouths on the aisles and glass boxes between them. */
function* fondo(k: Kit, d: number, y0: number, y1: number, palcos: boolean): Generator<void> {
  const rng = seeded(d)
  cinta(k, C, [d, y0], [d, y1], BLANCO, false, 'concrete')
  for (let i = 0; i < N; i++) {
    enTramo(k, i, d, (l) => k.en(0, 0, 0, Math.PI, () => {
      if (palcos) {
        for (const x of [-l / 4, l / 4]) k.caja('liso', x, y0 + 1.75, 0.05, l / 2 - 0.3, 1.8, 0.1, vidrio(rng, 0.7), 'Z')
        k.caja('concrete', 0, y0 + 0.75, 0.15, l, 0.14, 0.3, ROJO, 'ZY')
      } else k.caja('concrete', 0, y0 + 2.6, 0.06, l, 0.35, 0.12, ROJO, 'Z')
    }))
    if (i % 4 === 3 && (!palcos || i % 8 === 3)) enNodo(k, i, d, () => k.en(0, 0, 0, Math.PI, () => {
      k.tramo('liso', -1.2, 1.2, y0, y0 + 2.4, 0.1, 0.32, BOCA, 'Z')
      for (const s of [-1, 1]) k.caja('concrete', s * 1.3, y0 + 1.25, 0.25, 0.22, 2.5, 0.5, BLANCO, 'XxZ')
      k.caja('concrete', 0, y0 + 2.5, 0.25, 2.8, 0.22, 0.5, ROJO, 'XxZYy')
    }))
    if (i % 12 === 11) yield
  }
}

function pantallas(k: Kit, fino: boolean) {
  for (const i of [24, 72]) enNodo(k, i, 18.2, () => k.en(0, 0, 0, Math.PI, () => {
    k.tramo('liso', -9.5, 9.5, 35.6, 43.8, -1, 0, HIERRO).tramo('liso', -9.1, 9.1, 36, 43.4, 0, 0.1, PANTALLA, 'Z')
    if (!fino) return
    letrero(k, 'MONUMENTAL', 0, 41.4, 0.16, 1.1, CIFRA)
    letrero(k, '0', -4.4, 37.1, 0.16, 3, CIFRA)
    letrero(k, '0', 4.4, 37.1, 0.16, 3, CIFRA)
    k.tramo('liso', -9.1, 9.1, 36, 36.35, 0.1, 0.18, ROJO_LUZ, 'ZY').tramo('liso', -0.6, 0.6, 38.4, 38.8, 0.1, 0.16, CIFRA, 'Z')
    for (const x of [-7, 7]) k.barra('liso', V(x, 43.8, -0.5), V(x, 45.6, -2.4), 0.25, ACERO)
  }))
}

/** Ad boards, benches and the players' tunnel around the pitch. */
function campo(k: Kit) {
  const cartel = (x: number, z: number, giro: number, n: number) => k.en(x, 0, z, giro, () => { for (let i = 0; i < n; i++) k.caja('liso', (i - (n - 1) / 2) * 5, 0.75, 0, 4.94, 0.95, 0.14, CARTELES[(i * 5 + (giro ? 2 : 0)) % CARTELES.length]) })
  cartel(0, 38.6, Math.PI, 15)
  for (const s of [-1, 1]) { cartel(s * 57.4, 0, -s * Math.PI / 2, 9); cartel(s * 28, -38.6, 0, 4) }
  for (const s of [-1, 1]) k.en(s * 10.5, 0.25, -39.6, 0, () => {
    k.tramo('liso', -5, 5, 0, 0.12, -1.1, 1, GRIS).tramo('liso', -5, 5, 0.12, 2, -1.1, -1, ROJO).quad('liso', [-5, 2, -1.05], [-5, 2.3, 0.7], [5, 2.3, 0.7], [5, 2, -1.05], BLANCO).quad('liso', [-5, 2, -1.05], [5, 2, -1.05], [5, 2.3, 0.7], [-5, 2.3, 0.7], BLANCO)
    for (const x of [-5, 5]) k.caja('liso', x, 1.05, -0.3, 0.08, 1.95, 1.6, ACERO)
    for (let i = 0; i < 11; i++) k.caja('liso', -4.4 + i * 0.88, 0.55, -0.6, 0.6, 0.16, 0.6, BLANCO, 'XxZY').caja('liso', -4.4 + i * 0.88, 1, -0.88, 0.6, 0.8, 0.12, BLANCO, 'XxZY')
  })
  k.en(0, 0.25, -44, 0, () => {
    k.tramo('liso', -1.7, 1.7, 0, 2.5, 0, 0.1, BOCA, 'Z')
    for (let j = 0; j < 6; j++) for (const s of [-1, 1]) k.tramo('liso', s < 0 ? -1.9 : 1.6, s < 0 ? -1.6 : 1.9, 0, 2.5, j, j + 1, j % 2 ? BLANCO : ROJO).tramo('liso', s < 0 ? -1.9 : 0, s < 0 ? 0 : 1.9, 2.5, 2.7, j, j + 1, j % 2 ? BLANCO : ROJO)
  })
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
  const adentro = (x: number, y: number, z: number) => (Math.hypot(x / 108, z / 90) < 1 && y > 0.22 ? 0.95 : 0)
  const afuera = (_x: number, y: number) => (y > 45 ? 0 : y > 35 ? 0.75 : y > 0.27 ? 0.16 + 0.34 * Math.exp(-y / 7) : 0)
  return {
    id: 'monumental', x: o.x, z: o.z, giro, radio: 125, cercania: 0.6, manzanas: [m],
    luces: FAROLES.map((i) => { const p = punto(i, AFUERA + 11, 0); return { x: o.x + c * p.x + s * p.z, z: o.z - s * p.x + c * p.z, radius: 26, color: '#ffe9d0', power: 1 } }),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRIS)
      cancha(k, 0.25, false, 8, 8)
      for (const [i, b] of BANDEJAS.entries()) {
        const n = i === 1 ? 6 : 1
        const en = (j: number): P2 => [b.d0 + ((b.d1 - b.d0) * j) / n, b.y0 + ((b.y1 - b.y0) * j) / n]
        for (let j = 0; j < n; j++) cinta(k, C, en(j), en(j + 1), (t) => asiento(i)(j * 3 + 1, t), false)
        cinta(k, C, [b.d0, b.y0 - 1.1], [b.d0, b.y0 + 0.9], BLANCO, false)
      }
      pantallas(k, false)
      k.bano(new Map(), '#eef2ff', adentro)
      let luz = k.marca()
      cinta(k, C, [AFUERA - 2.4, 0.1], [AFUERA - 2.4, PISOS[0]], (i) => ([4, 5, 6, 7].includes((i + 6) % 12) ? tono(ROJO, 0.7) : tono(GRIS, 0.8)))
      for (const [f, y] of PISOS.entries()) {
        cinta(k, C, [AFUERA - 4, y], [AFUERA - 4, PISOS[f + 1] ?? CORONA[0]], SOMBRA)
        cinta(k, C, [AFUERA, y], [AFUERA - 4, y], GRIS, false)
        cinta(k, C, [AFUERA, y], [AFUERA, y + 1.45], tono(BLANCO, 0.92))
      }
      cinta(k, C, [AFUERA, CORONA[0]], [AFUERA, CORONA[1]], ROJO)
      cinta(k, C, [AFUERA + 0.3, CORONA[0] - 0.35], [AFUERA + 0.3, CORONA[0]], ROJO_LUZ)
      for (let i = 0; i < N; i += 2) if (i % 12 !== 6 || i === 6) k.barra('liso', punto(i, AFUERA + 3.4, 0.1), punto(i, AFUERA + 0.6, 39.5), 0.7, GRIS, 1.5)
      marquesinas(k, false)
      deUna(torres(k, false))
      deUna(hall(k, false))
      deUna(predio(k, false))
      k.bano(luz, '#fff1de', (x, y) => afuera(x, y) * 0.62)
      luz = k.marca()
      deUna(techo(k, false))
      for (let i = 0; i < N; i += 4) k.barra('liso', punto(i, AFUERA + 0.6, 39), punto(i, AFUERA + 2.2, TECHO + 3), 0.55, BLANCO, 0.8).barra('liso', punto(i, AFUERA + 2.2, TECHO + 3), punto(i, 17, TECHO - 0.6), 0.3, ACERO)
      k.bano(luz, '#fff1de', () => 0.12)
    },
    *cerca(k) {
      k.piso('concrete', encoger(borde, 0.02), 0.18, GRIS)
      cancha(k, 0.25, true, 8, 8)
      yield
      for (const [i, b] of BANDEJAS.entries()) {
        losa(k, C, b, GRIS, BLANCO)
        cinta(k, C, [b.d0 + 0.06, b.y0 + 1.08], [b.d0 + 0.06, b.y0 + 1.18], ROJO, false)
        yield* grada(k, C, b, asiento(i), null)
        yield
      }
      pasillos(k)
      yield* fondo(k, 20, 11, 14.2, true)
      yield* fondo(k, 31, 23, 26.2, false)
      cinta(k, C, [45, 39], [45, 39.8], BLANCO, false)
      cinta(k, C, [45, 39.8], [AFUERA, 39.6], GRIS, false)
      pantallas(k, true)
      campo(k)
      yield
      yield* k.banoPartes(new Map(), '#eef2ff', adentro)
      let luz = k.marca()
      yield* galerias(k)
      yield* k.banoPartes(luz, '#ffc684', (_x, y) => 0.42 + 0.2 * Math.sin(y * 0.9))
      luz = k.marca()
      yield* fachada(k)
      marquesinas(k, true)
      yield
      yield* torres(k, true)
      yield* planta(k)
      yield* hall(k, true)
      yield* predio(k, true)
      yield* vereda(k, borde)
      yield* k.banoPartes(luz, '#fff1de', afuera)
      luz = k.marca()
      yield* techo(k, true)
      yield* k.banoPartes(luz, '#fff1de', () => 0.12)
    },
  }
}
