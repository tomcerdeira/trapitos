import * as THREE from 'three'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Bandeja, FOCOS, cancha, cinta, grada, letrero, losa } from './estadio'
import { encoger } from './fachada'
import { deUna, type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { AFUERA, BLANCO, C, CORONA, FAROLES, GRIS, PISOS, ROJO, ROJO_LUZ, enNodo, enTramo, fachada, galerias, hall, marquesinas, planta, punto, tono, torres, vereda } from './monumentalCalle'
import { ACERO, HIERRO, vidrio } from './paleta'
import { seeded } from '../../rules'
import type { Hito } from './sitios'

export { C }
export const BANDEJAS: Bandeja[] = [{ d0: 0, y0: 1, d1: 20, y1: 11, filas: 24 }, { d0: 17, y0: 13.5, d1: 31, y1: 23, filas: 18 }, { d0: 28, y0: 25.5, d1: 45, y1: 39, filas: 22 }]
const BUTACA = pintura('#9ba0a3', 0.85)
const BUTACA_OSCURA = pintura('#6d7479', 0.85)
const ESCUDO = ([[-3.6, 3.4], [-3.4, -0.6], [0, -4.2], [3.4, -0.6], [3.6, 3.4], [0, 2.7]] as const).map(([x, y]) => new THREE.Vector2(x, y))
const SOMBRA = pintura('#8f8a80', 0.9, 0, '#ff9a40', 0.08)
const BOCA = pintura('#1d1f21', 0.9, 0, '#ffb060', 0.12)
const PANTALLA = pintura('#0b0f16', 0.25, 0.1, '#5f86ff', 0.25)
const CIFRA = pintura('#dfe6ee', 0.5, 0, '#ffffff', 3)
const CARTELES = ['#c3202a', '#e8e6e0', '#1d2126', '#d8b23c', '#2f6b45', '#2d5f9a'].map((c) => pintura(c, 0.5, 0, c, 0.8))
const N = C.length - 1
/** Seat colors of the real bowl: grey, with white ends and the red and white flag on the river side. Node 24 is the Centenario end, 72 the Sívori end and 48 the Belgrano side. */
const asiento = (b: number) => (f: number, t: number): Pintura => {
  if (b === 2) return BUTACA
  if (b === 1) return BUTACA_OSCURA
  if (Math.min(Math.abs(t - 24), Math.abs(t - 72)) < 10) return f > 20 ? ROJO : BLANCO
  return t > 33 && t < 63 ? ((t * 3 + f) % 24 < 10 ? ROJO : BLANCO) : BUTACA_OSCURA
}
/** Runs f on the slope of a stand, with x to the right and y uphill as seen from the pitch. */
function enGrada(k: Kit, i: number, b: Bandeja, parte: number, f: () => void): void {
  const [dd, dy] = [b.d1 - b.d0, b.y1 - b.y0]
  enNodo(k, i, 0, () => k.en(0, 0, 0, Math.PI, () => { k.con(k.giro(0, b.y0 + dy * parte + 0.75, -b.d0 - dd * parte, 0, -Math.atan2(dd, dy)), f) }))
}
function pintadas(k: Kit): void {
  enGrada(k, 72, BANDEJAS[0], 0.3, () => letrero(k, '1901', 0, 0, 0, 8, ROJO, 0, 1.6))
  enGrada(k, 24, BANDEJAS[0], 0.5, () => k.recorte('liso', new THREE.Shape(ESCUDO), 0.05, 0, 0, 0, ROJO).quad('liso', [-3.4, 2.6, 0.12], [-3.4, 0.6, 0.12], [3.2, -2.6, 0.12], [3.4, -0.6, 0.12], BLANCO))
  for (const [j, l] of [...'RIVER PLATE'].entries()) if (l !== ' ') enGrada(k, 53 - j, BANDEJAS[1], 0.3, () => letrero(k, l, 0, 0, 0, 5, BLANCO, 0, 1.5))
}
/** The square mouths where people come out in the top stand. */
function bocas(k: Kit): void {
  const b = BANDEJAS[2]
  for (let j = 0; j < 14; j++) enGrada(k, Math.round(((j + 0.5) * N) / 14), b, 0.34, () => k.tramo('liso', -2.6, 2.6, -1.4, 4, 0, 0.5, BLANCO, 'XxZYy').tramo('liso', -1.5, 1.5, -0.6, 3, 0.5, 0.56, BOCA, 'Z'))
}
/** Lamps on the open rim: a long rack on the San Martín side, and the 22 columns of 2026 on the Belgrano side. */
function luminarias(k: Kit, fino: boolean): void {
  const rampa = (i: number, y: number, d: number) => {
    const [a, b] = [punto(i, d, y), punto(i + 1, d, y)]
    k.barra('liso', a, b, 0.4, ACERO, 0.7)
    enTramo(k, (i + N) % N, d, (l) => k.en(0, 0, 0, Math.PI, () => { k.con(k.giro(0, y - 0.9, 0.3, 0, 0.5), () => k.caja('liso', 0, 0, 0, l * 0.92, 1.1, 0.35, HIERRO).caja('liso', 0, 0, 0.2, l * 0.86, 0.85, 0.03, FOCOS, 'Z')) }))
  }
  for (let i = -9; i < 9; i++) { rampa(i, 43.4, 44.5); if (fino || i % 2) k.barra('liso', punto(i, 46, 39.4), punto(i, 44.5, 43.4), 0.28, ACERO) }
  for (let i = 38; i < 59; i++) rampa(i, 47.6, 43)
  for (let i = 38; i < 60; i++) k.barra('liso', punto(i, 45.6, 39.4), punto(i, 45.6, 48.4), 0.55, BLANCO).barra('liso', punto(i, 45.6, 48), punto(i, 43, 47.8), 0.3, ACERO)
}
/** The white roof over the way to the club, wide at the stadium and thin at the tip. */
function ala(k: Kit): void {
  const [largo, n] = [34, 9]
  const q = (j: number, s: number, y: number): P3 => { const t = j / n; return [s * (22 * (1 - t) ** 1.7 + 2.5), 11 - 1.5 * Math.sin(t * Math.PI) + y, 3 + largo * t] }
  enNodo(k, 49, AFUERA, () => {
    for (let j = 0; j < n; j++) {
      k.quad('liso', q(j, -1, 0.5), q(j + 1, -1, 0.5), q(j + 1, 1, 0.5), q(j, 1, 0.5), BLANCO).quad('liso', q(j, 1, 0), q(j + 1, 1, 0), q(j + 1, -1, 0), q(j, -1, 0), GRIS)
      k.quad('liso', q(j + 1, 1, 0), q(j, 1, 0), q(j, 1, 0.5), q(j + 1, 1, 0.5), BLANCO).quad('liso', q(j, -1, 0), q(j + 1, -1, 0), q(j + 1, -1, 0.5), q(j, -1, 0.5), BLANCO)
    }
    for (const [x, z] of [[-9, 11], [9, 11], [0, 24], [0, 35]]) k.barra('liso', V(x, 0.1, z), V(x, 10.6, z), 0.5, BLANCO)
  })
}

function pasillos(k: Kit) {
  for (const b of BANDEJAS) for (let i = 3; i < N; i += 4) enNodo(k, i, 0, () => {
    const s = (b.y1 - b.y0) / b.filas + 0.03
    k.quad('liso', [0.55, b.y0 + s, b.d0], [-0.55, b.y0 + s, b.d0], [-0.55, b.y1 + s, b.d1], [0.55, b.y1 + s, b.d1], GRIS)
  })
}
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

// Workers took down half of the Sívori screen in November 2026.
function pantallas(k: Kit, fino: boolean) {
  for (const [i, x1] of [[24, 9.5], [72, 0]]) enNodo(k, i, 46, () => k.en(0, 0, 0, Math.PI, () => {
    for (const x of [-8, x1 - 1.5]) k.barra('liso', V(x, 38, -0.7), V(x, 41, -0.7), 0.5, HIERRO)
    k.tramo('liso', -9.5, x1, 40.6, 48.8, -1, 0, HIERRO).tramo('liso', -9.1, x1 - 0.4, 41, 48.4, 0, 0.1, PANTALLA, 'Z')
    if (!fino) return
    letrero(k, i === 24 ? 'MONUMENTAL' : 'RIVER', (x1 - 9.5) / 2, 44, 0.16, 1.4, CIFRA)
    k.tramo('liso', -9.1, x1 - 0.4, 41, 41.35, 0.1, 0.18, ROJO_LUZ, 'ZY')
  }))
}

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

const CAMPOS = [-58.44753, -34.54445] as const
const manzana = (city: City) => manzanaEn(city, -58.4498, -34.5453)
/** Center and turn of the real pitch, moved 8 m away from Av. Udaondo so the ramps fit. */
export function lugar(city: City): { x: number; z: number; giro: number } {
  const m = manzana(city)
  return { x: m.cx - 66, z: m.cz - 41, giro: 1.39 - Math.PI }
}

export function monumental(city: City): Hito {
  const m = manzana(city)
  const { giro, ...o } = lugar(city)
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const local = (pts: P2[]) => pts.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const borde = local(contorno(m))
  // The fence goes around the whole club: this block and the one with the fields.
  const [a, b] = [contorno(m), contorno(manzanaEn(city, ...CAMPOS))]
  const club = local([...a.slice(1), ...b.slice(0, 6)])
  const adentro = (x: number, y: number, z: number) => (Math.hypot(x / 108, z / 90) < 1 && y > 0.22 ? 0.95 : 0)
  const afuera = (_x: number, y: number) => (y > 45 ? 0 : y > 35 ? 0.75 : y > 0.27 ? 0.16 + 0.34 * Math.exp(-y / 7) : 0)
  return {
    id: 'monumental', x: o.x, z: o.z, giro, radio: 125, cercania: 0.6, manzanas: [m],
    luces: FAROLES.map((i) => { const p = punto(i, AFUERA + 11, 0); return { x: o.x + c * p.x + s * p.z, z: o.z - s * p.x + c * p.z, radius: 26, color: '#ffe9d0', power: 1 } }),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRIS)
      cancha(k, 0.25, false, 8, 8)
      for (const [i, b] of BANDEJAS.entries()) {
        const n = i ? 1 : 6
        const en = (j: number): P2 => [b.d0 + ((b.d1 - b.d0) * j) / n, b.y0 + ((b.y1 - b.y0) * j) / n]
        for (let j = 0; j < n; j++) cinta(k, C, en(j), en(j + 1), (t) => asiento(i)(j * 4 + 1, t), false)
        cinta(k, C, [b.d0, b.y0 - 1.1], [b.d0, b.y0 + 0.9], i ? ROJO : BLANCO, false)
      }
      pantallas(k, false)
      bocas(k)
      pintadas(k)
      k.bano(new Map(), '#eef2ff', adentro)
      const luz = k.marca()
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
      ala(k)
      k.bano(luz, '#fff1de', (x, y) => afuera(x, y) * 0.62)
      luminarias(k, false)
    },
    *cerca(k) {
      k.piso('concrete', encoger(borde, 0.02), 0.18, GRIS)
      cancha(k, 0.25, true, 8, 8)
      yield
      for (const [i, b] of BANDEJAS.entries()) {
        losa(k, C, b, GRIS, BLANCO)
        if (i) cinta(k, C, [b.d0 - 0.04, b.y0 - 0.6], [b.d0 - 0.04, b.y0 + 0.5], ROJO_LUZ, false)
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
      bocas(k)
      pintadas(k)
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
      ala(k)
      yield* vereda(k, club)
      yield* k.banoPartes(luz, '#fff1de', afuera)
      luminarias(k, true)
    },
  }
}
