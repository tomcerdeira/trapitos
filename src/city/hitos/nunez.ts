import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { type Kit, type P2, V, deUna, pintura } from './kit'
import { type Zona, ZONAS } from './nunezMapa'
import { ACERO, HIERRO, HORMIGON, VIDRIO } from './paleta'
import { camino } from './parque'
import type { Hito } from './sitios'

// The grounds around the Monumental: River's fields, the clubs, the campus and the innovation park. The places come from the map table; here is how each one looks.
const [PASTO, LOSETA, TIERRA, YUYO, ASFALTO, LINEA, AGUA, BORDE] = ['#5a6b38', '#968f80', '#9a7d5b', '#8b8455', '#6d6a66', '#ecebe4', '#2b6f92', '#b5b0a4'].map((c) => pintura(c, 0.95))
const PASTO_CERCA = pintura('#64763c', 1, 0.35)
/** Grass, artificial grass, clay, hockey blue, hard court, hard tennis and sand. */
const CANCHA = ['#4f7332', '#2b4a2c', '#b5633a', '#284c8c', '#46705f', '#3b6494', '#d8c08c'].map((c) => pintura(c, 0.95))
const [TARTAN, CHAPA, BLANCO, TEJA, REVOQUE, CERCO, OBRA, GRUA] = ['#a5503f', '#a9adae', '#e4e1d9', '#a4553a', '#d8d1c2', '#4d6238', '#dfe3e4', '#dba726'].map((c) => pintura(c, 0.9))
const COPAS = ['#3f5226', '#4a5f2c', '#364a22', '#55672f'].map((c) => pintura(c, 1))
const TIPOS = ['tipa', 'platano', 'tipa', 'platano', 'jacaranda'] as const
const PISO = 3.6

const pares = (n: readonly number[], z: Zona): P2[] => Array.from({ length: n.length / 2 }, (_, i): P2 => [n[i * 2] - z.x, n[i * 2 + 1] - z.z])

function cancha(k: Kit, a: number, b: number, tipo: number, fino: boolean): void {
  const raya = (x0: number, x1: number, z0: number, z1: number) => k.tramo('liso', x0 - 0.08, x1 + 0.08, 0.6, 0.64, z0 - 0.08, z1 + 0.08, LINEA, 'Y')
  const marco = (x: number, z: number) => { for (const s of [-1, 1]) { raya(-x, x, s * z, s * z); raya(s * x, s * x, -z, z) } }
  k.tramo('liso', -a, a, 0.2, 0.45, -b, b, CANCHA[tipo], 'Y')
  if (!fino || tipo === 6) return
  if (tipo !== 2 && tipo !== 5) {
    marco(a - 1.5, b - 1.5)
    raya(0, 0, -b + 1.5, b - 1.5)
    if (b < 14) return
    for (const s of [-1, 1]) {
      const x = s * (a - 1.5)
      for (const z of [-b * 0.55, b * 0.55]) raya(Math.min(x, x - s * a * 0.28), Math.max(x, x - s * a * 0.28), z, z)
      raya(x - s * a * 0.28, x - s * a * 0.28, -b * 0.55, b * 0.55)
      for (const z of [-3.6, 3.6]) k.caja('liso', x, 1.6, z, 0.14, 2.4, 0.14, LINEA)
      k.caja('liso', x, 2.8, 0, 0.14, 0.14, 7.3, LINEA)
    }
    return
  }
  // One rectangle can hold several tennis courts side by side.
  const [largo, filas] = [Math.min(11.9, a - 1), Math.max(1, Math.round((b * 2) / 17))]
  const columnas = Math.max(1, Math.round((a * 2) / 36))
  for (let c = 0; c < columnas; c++) for (let f = 0; f < filas; f++) k.en(-a + ((c + 0.5) * a * 2) / columnas, 0, -b + ((f + 0.5) * b * 2) / filas, 0, () => {
    marco(largo, 5.5)
    for (const z of [-4.1, 4.1]) raya(-largo, largo, z, z)
    for (const x of [-6.4, 6.4]) raya(x, x, -4.1, 4.1)
    raya(-6.4, 6.4, 0, 0)
    k.caja('liso', 0, 1.05, 0, 0.06, 0.9, 12, HIERRO)
  })
}

function edificio(k: Kit, [alto, clase]: readonly number[], pts: readonly P2[], fino: boolean): void {
  const [cx, cz] = [0, 1].map((e) => pts.reduce((s, p) => s + p[e], 0) / pts.length)
  if (clase === 5) {
    const r = Math.max(...pts.map(([x, z]) => Math.hypot(x - cx, z - cz)))
    k.torno('liso', [[r, 0.1], [r, r * 0.35], [r * 0.88, r * 0.7], [r * 0.6, r * 0.98], [0.01, r * 1.15]], cx, 0, cz, BLANCO, fino ? 24 : 10, true)
    return
  }
  const muro = [REVOQUE, BLANCO, HORMIGON, HORMIGON, REVOQUE][clase]
  k.prisma('liso', pts, 0.1, alto, muro, 'liso', [BORDE, CHAPA, BORDE, HORMIGON, TEJA][clase])
  // Windows in long bands, as in the campus blocks; a sports hall only has the high one.
  const pisos = Math.max(1, Math.round(alto / PISO))
  if (!fino && clase !== 2) return
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 5) return
    k.en((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], -(b[0] - a[0])), () => {
      for (let f = clase === 1 ? pisos - 1 : 0; f < pisos; f++) {
        const y = (alto * f) / pisos
        k.tramo('liso', -l / 2 + 1, l / 2 - 1, y + 1.2, y + 2.6, 0, 0.06, VIDRIO, 'Z')
        if (fino && clase !== 1) for (let x = -l / 2 + 4; x < l / 2 - 2; x += 4) k.tramo('liso', x - 0.12, x + 0.12, y + 1.2, y + 2.6, 0, 0.14, muro, 'XxZ')
      }
      if (fino) k.tramo('liso', -l / 2, l / 2, alto - 0.1, alto + 0.5, -0.2, 0.15, muro)
    })
  })
}

/** A building lot: bare ground behind a white hoarding, or a concrete frame that goes up. */
function lote(k: Kit, pisos: number, pts: readonly P2[], fino: boolean, seco: boolean): void {
  k.piso('liso', pts, 0.3, seco ? TIERRA : YUYO)
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    k.en((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => k.caja('liso', 0, 1.25, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), 2.3, 0.12, OBRA, 'ZzY'))
  })
  if (!pisos) return
  const planta = encoger(pts, 5)
  for (let f = 1; f <= pisos; f++) k.prisma('liso', planta, f * PISO - 0.3, f * PISO, HORMIGON).piso('liso', [...planta].reverse(), f * PISO - 0.31, HORMIGON)
  const [cx, cz] = [0, 1].map((e) => planta.reduce((s, p) => s + p[e], 0) / planta.length)
  for (const [i, a] of planta.entries()) {
    const b = planta[(i + 1) % planta.length]
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (fino ? 6 : 14)))
    for (let j = 0; j < n; j++) k.caja('liso', (a[0] + ((b[0] - a[0]) * j) / n) * 0.97 + cx * 0.03, ((pisos + 0.5) * PISO) / 2, (a[1] + ((b[1] - a[1]) * j) / n) * 0.97 + cz * 0.03, 0.5, (pisos + 0.5) * PISO, 0.5, HORMIGON, 'XxZz')
  }
  k.caja('liso', cx, (pisos * PISO + 3) / 2, cz, 6, pisos * PISO + 3, 6, HORMIGON)
  if (pisos < 4) return
  const h = pisos * PISO + 17
  k.barra('liso', V(cx + 7, 0, cz), V(cx + 7, h, cz), 1.3, GRUA).barra('liso', V(cx - 5, h - 2, cz - 4), V(cx + 38, h - 2, cz + 11), 0.9, GRUA).barra('liso', V(cx + 7, h + 3, cz), V(cx + 30, h - 1.6, cz + 8), 0.16, ACERO).caja('liso', cx - 4, h - 3.4, cz - 3.6, 3, 2.4, 2, HORMIGON)
}

const paralela = (eje: readonly P2[], d: number): P2[] => eje.map((p, i): P2 => {
  const [a, b] = [eje[Math.max(0, i - 1)], eje[Math.min(eje.length - 1, i + 1)]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]
})
/** Lane marks and guard rails of the motorway. */
function marcas(k: Kit, eje: readonly P2[], ancho: number): void {
  for (let i = 0; i < eje.length - 1; i++) {
    const [a, b] = [eje[i], eje[i + 1]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    k.en((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
      for (const s of [-1, 1]) k.tramo('liso', -l / 2, l / 2, 0.16, 0.2, s * ancho * 0.5 - 0.1, s * ancho * 0.5 + 0.1, LINEA, 'Y').caja('liso', 0, 0.7, s * (ancho * 0.5 + 1.2), l, 0.35, 0.08, ACERO, 'ZzY')
      for (let c = 1; c < Math.round(ancho / 3.6); c++) for (let x = -l / 2 + 2; x < l / 2 - 4; x += 12) k.tramo('liso', x, x + 4, 0.16, 0.2, -ancho / 2 + c * 3.6 - 0.08, -ancho / 2 + c * 3.6 + 0.08, LINEA, 'Y')
    })
  }
}

interface Suelo { pts: P2[]; club: boolean; cerco: boolean }
function* zona(k: Kit, z: Zona, suelos: readonly Suelo[], fino: boolean): Generator<void> {
  for (const { pts, club, cerco } of suelos) {
    if (!club) k.piso('liso', pts, 0.18, LOSETA)
    else if (fino) k.piso('campo', pts, 0.18, PASTO_CERCA)
    else k.piso('liso', pts, 0.18, PASTO)
    yield
    if (!cerco) continue
    const linea = encoger(pts, 1)
    for (const [i, a] of linea.entries()) {
      const b = linea[(i + 1) % linea.length]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < (fino ? 0.5 : 6)) continue
      k.en((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
        k.caja('liso', 0, club ? 0.85 : 0.5, 0.5, l, club ? 1.4 : 0.8, 0.7, CERCO, 'ZzY')
        if (fino && club) k.quad('calado', [-l / 2, 0.2, 0], [l / 2, 0.2, 0], [l / 2, 2.6, 0], [-l / 2, 2.6, 0], HIERRO).caja('liso', 0, 2.62, 0, l, 0.07, 0.07, HIERRO)
      })
    }
    yield
  }
  for (const [, ancho, ...n] of z.vias ?? []) {
    const eje = pares(n, z)
    camino(k, 'liso', eje, [ancho + 1], ASFALTO, 0.12)
    // Green strips on both sides only: a full strip under the road flickers from the air.
    for (const s of [-1, 1]) camino(k, 'liso', paralela(eje, s * (ancho / 2 + 7.5)), [14], PASTO, 0.09)
    if (fino) marcas(k, eje, ancho)
  }
  for (const v of z.verdes ?? []) k.piso('liso', pares(v, z), 0.26, PASTO)
  const sobre = (lista: number[][] | undefined, f: (n: number[]) => void) => lista?.forEach((n) => { k.en(n[0] - z.x, 0, n[1] - z.z, n[4], () => { f(n) }) })
  sobre(z.playas, ([, , a, b]) => k.tramo('liso', -a, a, 0.2, 0.32, -b, b, ASFALTO, 'Y'))
  sobre(z.pistas, ([, , a, b]) => {
    const ovalo = (r: number): P2[] => Array.from({ length: 24 }, (_, i): P2 => { const m = i < 12 ? 1 : -1; const g = ((i % 12) / 11) * Math.PI - Math.PI / 2; return [m * (a - b) + m * Math.cos(g) * r, m * Math.sin(g) * r] })
    k.piso('liso', ovalo(b), 0.34, TARTAN).piso('liso', ovalo(b - 9), 0.4, CANCHA[0])
  })
  yield
  sobre(z.canchas, ([, , a, b, , tipo]) => { cancha(k, a, b, tipo, fino) })
  sobre(z.piletas, ([, , a, b]) => k.tramo('liso', -a - 2.5, a + 2.5, 0.2, 0.42, -b - 2.5, b + 2.5, BORDE, 'Y').tramo('liso', -a, a, 0.2, 0.5, -b, b, AGUA, 'Y'))
  yield
  for (const e of z.edificios ?? []) { edificio(k, e, pares(e.slice(2), z), fino); if (fino) yield }
  for (const [i, l] of (z.lotes ?? []).entries()) { lote(k, l[0], pares(l.slice(1), z), fino, i % 3 !== 1); if (fino) yield }
  const rng = seeded(1901)
  for (const [x, zz] of pares(z.arboles, z)) {
    if (fino) { k.arbol(x, zz, 8 + rng() * 6, TIPOS[Math.floor(rng() * TIPOS.length)]); continue }
    const r = 3.4 + rng() * 2.4
    k.torno('liso', [[r * 0.6, 2.2], [r, 5], [0.01, 9.5]], x, 0, zz, COPAS[Math.floor(rng() * COPAS.length)], 5, true)
  }
  yield
}

/** The tree pool ends at 420 m, so the near model must not show farther than that. */
const cercania = (radio: number) => Math.min(0.6, (395 - radio) / 420)

export const nunez = (city: City): Hito[] => ZONAS.map((z, i) => {
  const manzanas = z.manzanas.map(([lon, lat]) => manzanaEn(city, lon, lat))
  const suelos = manzanas.map((m, j): Suelo => ({ pts: contorno(m).map(([x, zz]): P2 => [x - z.x, zz - z.z]), club: z.manzanas[j][2] === 1, cerco: z.manzanas[j][2] > 0 }))
  return {
    id: `nunez-${i}`, x: z.x, z: z.z, giro: 0, radio: z.radio, cercania: cercania(z.radio), manzanas,
    lejos: (k) => { deUna(zona(k, z, suelos, false)) },
    cerca: (k) => zona(k, z, suelos, true),
  }
})
