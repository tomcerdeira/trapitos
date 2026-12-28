import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { anillo, dentillos, hiladas, vano } from './clasico'
import { aLocal } from './estacion'
import { cornisa } from './fachada'
import { type Kit, type P2, type P3, V, deUna, pintura } from './kit'
import { HIERRO, vidrio } from './paleta'
import { inscripcion } from './plaza'
import type { Hito } from './sitios'

// Abasto market of 1934, a shopping center today. Every vault and its height come from OpenStreetMap.
const PIEDRA = pintura('#bda683', 1)
const CLARA = pintura('#cbb692', 1)
const SOMBRA = pintura('#98835f', 1)
const TECHO = pintura('#c3bda9', 1)
const LUCERNA = pintura('#6d7473', 0.3, 0, '#ffd9a0', 0.35)
const GRANITO = pintura('#2c2d2f', 0.35, 0.1)
const REJA = pintura('#3a4a58', 0.55, 0.3)
const CRISTAL = pintura('#1b2630', 0.12, 0.15, '#ffb964', 0.3)
const VITRINA = pintura('#1a2024', 0.1, 0, '#ffe7c4', 1.8)
const LETRA = pintura('#eef0ee', 0.5, 0.1, '#fff4dc', 2)
const ESFERA = pintura('#efeadb', 0.5, 0, '#fff2cc', 2)
const NUEVO = pintura('#8f9490', 0.8)
const BANDA = pintura('#26302f', 0.2, 0.2)
const VERDE = pintura('#3f7461', 0.7)
const CARTELES = ['#8c2f39', '#27506e', '#c98a2b', '#3c3f45', '#6a3d6f'].map((c) => pintura(c, 0.6, 0, c, 1.2))

const O = { x: 2113, z: -1234, giro: 0.0474 }
const l = (x: number, z: number): P2 => aLocal(O, x, z)
/** Front corners seen from the street, left then right, then the back corners, right then left. Height at the top. */
interface Nave { a: P2; b: P2; c: P2; d: P2; h: number; reloj?: boolean }
const nave = (h: number, p: readonly number[], reloj = false): Nave => ({ a: l(p[0], p[1]), b: l(p[2], p[3]), c: l(p[4], p[5]), d: l(p[6], p[7]), h, reloj })
const NAVES: readonly Nave[] = [
  nave(25, [2067.8, -1232.3, 2084.2, -1233.1, 2096.7, -1290.7, 2080.8, -1293.9]),
  nave(25, [2084.2, -1233.1, 2100.1, -1233.8, 2112.2, -1287.4, 2096.7, -1290.7]),
  nave(32, [2100.1, -1233.8, 2125.5, -1235.1, 2145.6, -1325.6, 2122.1, -1330.7], true),
  nave(25, [2125.5, -1235.1, 2139.4, -1235.7, 2149.1, -1279.8, 2136, -1282.5]),
  nave(25, [2139.4, -1235.7, 2154.5, -1236.4, 2162.8, -1277, 2149.1, -1279.8]),
  nave(25, [2175.8, -1274.3, 2180.1, -1287.7, 2139.1, -1296.3, 2136, -1282.5]),
  nave(25, [2180.1, -1287.7, 2184.7, -1301.7, 2142.3, -1310.6, 2139.1, -1296.3]),
  nave(25, [2184.7, -1301.7, 2189, -1314.9, 2145.3, -1324.3, 2142.3, -1310.6]),
  nave(25, [2076, -1339.3, 2072.6, -1325.3, 2118.6, -1315.6, 2121.8, -1329.4]),
  nave(25, [2072.6, -1325.3, 2069.2, -1310.9, 2115.4, -1301.2, 2118.6, -1315.6]),
  nave(25, [2069.2, -1310.9, 2065.8, -1297, 2112.2, -1287.4, 2115.4, -1301.2]),
]
const BAJO = 15.8
const FONDO = 1.5
const mezcla = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
/** Frame of a wall from a to b, seen from outside with a on the left. */
const frente = (a: P2, b: P2) => ({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, giro: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), w: Math.hypot(b[0] - a[0], b[1] - a[1]) })

/** Barrel roof between its front and its back, with rows of glass blocks. */
function boveda(k: Kit, n: Nave, fino: boolean): void {
  const w = Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1])
  const [r, s] = [w / 2, n.h - w / 2]
  const L = Math.hypot(n.d[0] - n.a[0], n.d[1] - n.a[1])
  // The stone front fills the first meters.
  const [a, b] = [mezcla(n.a, n.d, FONDO / L), mezcla(n.b, n.c, FONDO / L)]
  k.prisma('liso', [b, a, n.d, n.c], 0.1, s, PIEDRA, null)
  const seg = fino ? 18 : 8
  const punto = (t: number, q: number, sube = 0): P3 => {
    const e = (1 - Math.cos(t * Math.PI)) / 2
    const [x, z] = mezcla(mezcla(a, b, e), mezcla(n.d, n.c, e), q)
    return [x, s + Math.sin(t * Math.PI) * (r + sube), z]
  }
  for (let i = 0; i < seg; i++) k.quad('liso', punto(i / seg, 0), punto((i + 1) / seg, 0), punto((i + 1) / seg, 1), punto(i / seg, 1), TECHO).quad('liso', punto((i + 1) / seg, 1), punto(0.5, 1, -r), punto(0.5, 1, -r), punto(i / seg, 1), TECHO)
  if (!fino) return
  const filas = Math.round(L / 2.6)
  for (let f = 0; f < filas; f++) for (let i = 2; i < 16; i++) {
    if (i % 5 === 0) continue
    const [t, q, g] = [(i + 0.2) / 18, (f + 0.2) / filas, 0.05]
    k.quad('liso', punto(t, q, g), punto(t + 0.6 / 18, q, g), punto(t + 0.6 / 18, q + 0.62 / filas, g), punto(t, q + 0.62 / filas, g), LUCERNA)
  }
}

/** Iron window grid with a round top; it opens to the street at the foot. */
function enrejado(k: Kit, r: number, s: number, y0: number, z: number, fino: boolean): void {
  k.tramo('liso', -r, r, y0, s, z, z + 0.05, CRISTAL, 'Z')
  anillo(k, 0, s, z, 0.001, r, 0.05, CRISTAL, fino ? 16 : 8)
  if (!fino) {
    for (const x of [-0.5, 0, 0.5]) k.tramo('liso', x * r - 0.12, x * r + 0.12, y0, s + r * 0.8, z, z + 0.3, REJA, 'XxZ')
    k.tramo('liso', -r, r, s - 0.2, s + 0.2, z, z + 0.3, REJA, 'ZYy')
    return
  }
  const n = Math.round((r * 2) / 0.95)
  for (let i = 0; i <= n; i++) {
    const x = -r + (2 * r * i) / n
    k.tramo('liso', x - 0.07, x + 0.07, y0 + 2.4, s, z, z + 0.42, REJA, 'XxZ')
    const pie: P2[] = [[y0 + 2.4, 0.35], [y0 + 1.4, 0.5], [y0 + 0.6, 0.95], [y0, 1.7]]
    for (let j = 1; j < pie.length; j++) k.barra('liso', V(x, pie[j - 1][0], z + pie[j - 1][1]), V(x, pie[j][0], z + pie[j][1]), 0.16, REJA)
  }
  for (let y = y0 + 2.6; y < s; y += 1.25) k.tramo('liso', -r, r, y - 0.05, y + 0.05, z, z + 0.22, REJA, 'ZYy')
  k.tramo('liso', -r, r, s - 0.14, s + 0.14, z, z + 0.45, REJA)
  for (const q of [0.38, 0.62, 0.82]) anillo(k, 0, s, z, r * q - 0.07, r * q + 0.07, 0.3, REJA, 16)
  for (let i = 1; i < 14; i++) { const a = (i / 14) * Math.PI; k.barra('liso', V(Math.cos(a) * r * 0.38, s + Math.sin(a) * r * 0.38, z + 0.2), V(Math.cos(a) * r, s + Math.sin(a) * r, z + 0.2), 0.11, REJA) }
}

function planta(k: Kit, r: number, fino: boolean, rng: Rng): void {
  k.tramo('liso', -r, r, 0.1, 4.9, -FONDO, -FONDO + 0.3, VITRINA, 'Z').tramo('liso', -r - 0.5, r + 0.5, 4.9, 5.3, -FONDO, 1.5, GRANITO)
  if (!fino) return
  for (let i = 0; i <= 5; i++) k.tramo('liso', -r + (2 * r * i) / 5 - 0.1, -r + (2 * r * i) / 5 + 0.1, 0.1, 4.9, -FONDO, -FONDO + 0.45, HIERRO, 'XxZ')
  for (let i = 0; i < 5; i++) if (i !== 2) k.caja('liso', -r + (2 * r * (i + 0.5)) / 5, 2.4, -FONDO + 0.34, (2 * r) / 5 - 0.7, 3, 0.06, CARTELES[Math.floor(rng() * CARTELES.length)], 'Z')
  k.tramo('liso', -r, r, 3.95, 4.15, -FONDO, -FONDO + 0.4, HIERRO, 'ZYy')
}

/** Stone front of a vault: two piers, a great arch and its window. */
function portada(k: Kit, w: number, h: number, reloj: boolean, letrero: boolean, fino: boolean, rng: Rng): void {
  const R = w / 2
  const [r, s] = [R * 0.62, h - R]
  const f = new THREE.Shape()
  f.moveTo(-R, 0).lineTo(-r, 0).lineTo(-r, s).absarc(0, s, r, Math.PI, 0, true).lineTo(r, 0).lineTo(R, 0).lineTo(R, s).absarc(0, s, R, 0, Math.PI, false).lineTo(-R, 0)
  k.recorte('liso', f, FONDO, 0, 0.1, -FONDO, PIEDRA, fino ? 18 : 8)
  enrejado(k, r, s, 5.3, -FONDO + 0.2, fino)
  planta(k, r, fino, rng)
  for (const q of [-1, 1]) k.tramo('liso', q < 0 ? -R : r, q < 0 ? -r : R, 0.1, 4.9, 0, 0.14, GRANITO, 'XxZY')
  if (reloj) { anillo(k, 0, s + r * 0.42, -FONDO + 0.6, 0.001, 1.25, 0.1, ESFERA, fino ? 24 : 8, 0, Math.PI * 2); if (fino) k.barra('liso', V(0, s + r * 0.42, -0.7), V(0.5, s + r * 0.42 + 0.5, -0.7), 0.12, HIERRO, 0.04).barra('liso', V(0, s + r * 0.42, -0.7), V(-0.25, s + r * 0.42 + 0.95, -0.7), 0.09, HIERRO, 0.04) }
  if (letrero) inscripcion(k, 'ABASTO', 8.2, 1.5, r * 1.7, LETRA, (x, y) => [x, y, 0.35], 0.9)
  // Wide moulding of the arch, and the ribs of the piers under their band.
  anillo(k, 0, s + 0.1, 0, R - 0.9, R + 0.12, 0.3, CLARA, fino ? 22 : 8)
  if (!fino) return
  anillo(k, 0, s + 0.1, 0, r, r + 0.5, 0.16, CLARA, 22)
  const [u, v] = [r + 0.6, R - 0.12]
  for (const q of [-1, 1]) {
    const [x0, x1] = q < 0 ? [-v, -u] : [u, v]
    k.tramo('liso', x0, x1, s - 0.5, s + 0.1, 0, 0.5, CLARA).tramo('liso', x0, x1, s - 2.3, s - 2, 0, 0.35, CLARA)
    dentillos(k, x0, x1, s - 1.2, 0, CLARA, 0.55, 0.3)
    for (let i = 0; i < 3; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / 3; k.tramo('liso', x - 0.2, x + 0.2, 5.1, s - 2.3, 0, 0.22, CLARA, 'XxZY') }
    hiladas(k, x0, x1, 5.4, s - 2.4, 0, SOMBRA, 1.3)
  }
}

/** Low wall with a row of smaller arches. */
function ala(k: Kit, w: number, fino: boolean, rng: Rng, n = Math.max(1, Math.round(w / 7.4))): void {
  k.tramo('liso', -w / 2, w / 2, 0.1, 3.4, 0, 0.14, GRANITO, 'XxZY').tramo('liso', -w / 2, w / 2, BAJO - 2.6, BAJO - 2.3, 0, 0.3, CLARA)
  cornisa(k, -w / 2, w / 2, BAJO - 0.5, 0, 0.5, 0.7, CLARA)
  if (fino) { dentillos(k, -w / 2, w / 2, BAJO - 1.4, 0, CLARA, 0.7, 0.36); hiladas(k, -w / 2, w / 2, 4, BAJO - 2.8, 0, SOMBRA, 1.3) }
  for (let i = 0; i < n; i++) k.en(-w / 2 + (w * (i + 0.5)) / n, 0, 0, 0, () => {
    k.caja('liso', 0, 1.6, 0.16, 3.4, 2.8, 0.06, VITRINA, 'Z').tramo('liso', -2.2, 2.2, 3.2, 3.5, 0, 1, GRANITO)
    if (!fino) { k.tramo('liso', -1.8, 1.8, 3.6, 10, 0, 0.05, CRISTAL, 'Z'); anillo(k, 0, 10, 0, 0.001, 1.8, 0.05, CRISTAL, 8); return }
    vano(k, 0, 3.6, 0, 3.6, 8.2, { arco: true, hoja: REJA, piedra: CLARA, vidrio: vidrio(rng, 0.5), marco: 0.4 })
    for (const x of [-1.2, -0.6, 0.6, 1.2]) k.tramo('liso', x - 0.05, x + 0.05, 3.6, 10, 0, 0.16, REJA, 'XxZ')
    for (let y = 4.6; y < 10; y += 1) k.tramo('liso', -1.8, 1.8, y - 0.04, y + 0.04, 0, 0.12, REJA, 'ZYy')
    for (const x of [-3.2, -2.7, 2.7, 3.2]) k.tramo('liso', x - 0.13, x + 0.13, 3.4, BAJO - 2.6, 0, 0.18, CLARA, 'XxZ')
  })
}

/** Rounded corner with one big arch and the name. */
function esquina(k: Kit, w: number, fino: boolean, rng: Rng): void {
  const [r, s] = [4.1, 8.8]
  const f = new THREE.Shape()
  f.moveTo(-w / 2, 0).lineTo(-r, 0).lineTo(-r, s).absarc(0, s, r, Math.PI, 0, true).lineTo(r, 0).lineTo(w / 2, 0).lineTo(w / 2, BAJO).lineTo(-w / 2, BAJO).lineTo(-w / 2, 0)
  k.recorte('liso', f, FONDO, 0, 0.1, -FONDO, PIEDRA, fino ? 14 : 6)
  enrejado(k, r, s, 5.3, -FONDO + 0.2, fino)
  planta(k, r, fino, rng)
  inscripcion(k, 'ABASTO', 6.2, 1.2, r * 1.8, LETRA, (x, y) => [x, y, 0.35], 0.9)
  k.tramo('liso', -w / 2, w / 2, BAJO - 2.4, BAJO - 2.1, 0, 0.35, CLARA)
  cornisa(k, -w / 2, w / 2, BAJO - 0.5, 0, 0.7, 0.9, CLARA)
  for (const q of [-1, 1]) k.tramo('liso', q < 0 ? -w / 2 : r, q < 0 ? -r : w / 2, 0.1, 4.9, 0, 0.14, GRANITO, 'XxZY')
  if (!fino) return
  dentillos(k, -w / 2, w / 2, BAJO - 1.3, 0, CLARA, 0.6, 0.4)
  anillo(k, 0, s + 0.1, 0, r, r + 0.55, 0.2, CLARA, 18)
  for (const q of [-1, 1]) for (let x = r + 0.9; x < w / 2 - 0.2; x += 0.65) k.tramo('liso', q * x - 0.17, q * x + 0.17, 5, BAJO - 2.4, 0, 0.22, CLARA, 'XxZ')
}

const SE: readonly P2[] = [l(2175.8, -1274.3), l(2166.4, -1246.2), l(2157, -1236.5), l(2154.5, -1236.4), l(2162.8, -1277)]
const SO: readonly P2[] = [l(2067.8, -1232.3), l(2062, -1232), l(2053.6, -1243.5), l(2065.8, -1297), l(2080.8, -1293.9)]
const CINES: readonly P2[] = [l(2209.2, -1380.2), l(2189.9, -1335.5), l(2166.2, -1353.5), l(2121.3, -1371.4), l(2087.6, -1376.3), l(2108.7, -1420.5)]
const PATIO: readonly P2[] = [l(2189.9, -1335.5), l(2189, -1314.9), l(2145.3, -1324.3), l(2121.8, -1329.4), l(2076, -1339.3), l(2087.6, -1376.3), l(2121.3, -1371.4), l(2166.2, -1353.5)]

function* mercado(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  for (const [i, n] of NAVES.entries()) {
    boveda(k, n, fino)
    yield
    const f = frente(n.a, n.b)
    k.en(f.x, 0, f.z, f.giro, () => portada(k, f.w, n.h, !!n.reloj, !!n.reloj || i === 6, fino, rng))
    yield
  }
  for (const [p, lados] of [[SE, [[1, 0], [2, 1]]], [SO, [[2, 3], [1, 2]]]] as const) {
    k.piso('liso', p, BAJO, TECHO)
    // Seen from outside, a is on the left.
    const [largo, chaflan] = lados.map(([a, b]) => (p === SO ? frente(p[b], p[a]) : frente(p[a], p[b])))
    k.prisma('liso', p, 5, BAJO - 0.1, PIEDRA, null)
    k.en(largo.x, 0, largo.z, largo.giro, () => { k.tramo('liso', -largo.w / 2, largo.w / 2, 0.1, 5, -0.3, 0, PIEDRA, 'Z'); ala(k, largo.w, fino, rng) })
    k.en(chaflan.x, 0, chaflan.z, chaflan.giro, () => k.en(0, 0, FONDO + 0.05, 0, () => esquina(k, chaflan.w + 0.6, fino, rng)))
    yield
  }
}

/** The modern part behind: shops and cinemas. */
function* nuevo(k: Kit, fino: boolean): Generator<void> {
  k.prisma('liso', PATIO, 0.1, 17, NUEVO, 'liso', TECHO)
  k.prisma('liso', CINES, 0.1, 26, NUEVO, 'liso', TECHO)
  for (const [p, alto] of [[CINES, 26], [PATIO, 17]] as const) for (let i = 0; i < p.length; i++) {
    const f = frente(p[(i + 1) % p.length], p[i])
    if (f.w < 12) continue
    k.en(f.x, 0, f.z, f.giro, () => {
      const [a, b] = [-f.w / 2, f.w / 2]
      k.tramo('liso', a, b, alto - 1.4, alto + 0.6, 0, 0.5, VERDE).tramo('liso', a, b, 0.1, 4.4, 0, 0.12, VITRINA, 'ZY')
      for (let y = 6; y < alto - 4; y += 4.6) k.tramo('liso', a + 1, b - 1, y, y + 2.2, 0, 0.08, BANDA, 'ZYy')
      if (fino) for (let x = a + 2; x < b; x += 4) k.tramo('liso', x - 0.18, x + 0.18, 0.1, alto - 1.4, 0, 0.35, NUEVO, 'XxZ')
    })
    yield
  }
  if (fino) for (const [x, z] of [[2130, -1392], [2150, -1385], [2175, -1372], [2150, -1340]]) { const [u, v] = l(x, z); k.caja('liso', u, x === 2150 && z === -1340 ? 18 : 27, v, 6, 2.2, 4, BANDA, 'XxZzY') }
  yield
}

const LUZ = '#ffa63e'
/** At night, floods light the arches from the bands of the piers. */
const foco = (_x: number, y: number, z: number, ny: number) => (z < -104 ? 0.05 : y < 5 ? 0.12 : y > 17 ? (ny > 0.75 ? 0.1 : 0.85) : 0.12 + 0.5 * Math.exp(-(y - 5) / 4))
export function abasto(city: City): Hito {
  const luces = [[2076, -1229], [2092, -1229], [2113, -1229], [2132, -1231], [2147, -1232], [2166, -1238], [2186, -1294], [2064, -1310]]
  return {
    id: 'abasto', ...O, radio: 125, cercania: 0.6, manzanas: [manzanaEn(city, -58.41074, -34.60328)],
    luces: luces.map(([x, z]) => ({ x, z, radius: 17, color: '#ffb452', power: 1 })),
    lejos(k) { const r = seeded(1934); deUna(mercado(k, false, r)); deUna(nuevo(k, false)); k.bano(new Map(), LUZ, foco) },
    *cerca(k) { const r = seeded(1934); yield* mercado(k, true, r); yield* nuevo(k, true); yield* k.banoPartes(new Map(), LUZ, foco) },
  }
}
