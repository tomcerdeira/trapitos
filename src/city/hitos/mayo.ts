import * as THREE from 'three'
import type { Box } from '../../cars/types'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { caballo } from './animales'
import { bulto, candelabro, estatua } from './clasico'
import { encoger } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { jinete } from './mataderosFeria'
import { GRANITO, HIERRO, PASTO } from './paleta'
import { arboleda, banco, camino, copasLejos, farol, palmera } from './parque'
import { type Bandera, banderaQuieta, banderasVivas } from './plaza'
import type { Hito } from './sitios'

const LOSA = pintura('#c3ccd8', 1)
const LOSA_LEJOS = pintura('#a5a49f', 1)
const CESPED = pintura('#6f8a3e', 1)
const SETO = pintura('#3f5a2a', 1)
const MARMOL = pintura('#ece9e1', 0.6)
const PATINA = pintura('#4c5a50', 0.55, 0.5)
const OCRE = pintura('#b0833a', 0.5, 0.45)
const AGUA = pintura('#5f7f86', 0.12, 0.1)
const BORDE = pintura('#d8cfba', 0.9)
const ACERO = pintura('#d5d8d8', 0.4, 0.5)
const TRONCO = pintura('#5b4c3e', 1)
const PALMA = pintura('#4d6334', 0.8)
const VIDRIO = pintura('#39474d', 0.1, 0.35)
const circulo = (cx: number, cz: number, r: number, n = 48): P2[] => Array.from({ length: n }, (_, i): P2 => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] })

const barrote = (k: Kit, x: number, z: number, y0: number, y1: number, w: number) => k.caja('liso', x, (y0 + y1) / 2, z, w, y1 - y0, w, HIERRO, 'XxZz')
export function reja(k: Kit, pts: readonly P2[], alto: number, fino: boolean, paso = 0.32): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (fino ? paso : 6)))
    for (const y of [0.35, alto - 0.12]) k.barra('liso', V(a[0], y, a[1]), V(b[0], y, b[1]), fino ? 0.05 : 0.12, HIERRO)
    for (let j = 0; j < n; j++) barrote(k, a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, 0.15, alto, fino && j ? 0.03 : 0.1)
  }
}
/** Tall date palm; the crown is wider than the one in the parks. */
function palma(k: Kit, x: number, z: number, h: number, fino: boolean): void {
  if (fino) k.con(new THREE.Matrix4().makeScale(1.55, 1, 1.55).setPosition(x, 0.15, z), () => { for (const i of [0, 1]) palmera(k, 0, 0, h - i * 0.4, seeded(Math.abs(Math.round(x * 7 + z)) + i)) })
  else k.tubo('liso', V(x, 0.15, z), V(x, h, z), 0.38, TRONCO, 5).torno('liso', [[4.2, -1], [3, 1.2], [0.01, 2]], x, h, z, PALMA, 7).torno('liso', [[0.4, 0], [4.2, -1.1]], x, h, z, PALMA, 7)
}

// Plaza de Mayo. Positions are meters from the center of the block, taken from OpenStreetMap.
const PIRAMIDE: P2 = [1, -3]
const FUENTES: readonly P2[] = [[-39, -22], [-36, 25], [38, -28], [41, 19]]
const BELGRANO: P2 = [91, -9]
const MASTIL: P2 = [77, -7.5]
const ALTO_MASTIL = 67
const PALMAS: readonly (readonly [number, number, number])[] = [[-18, -29, 17], [-14, 32, 15], [22, -34, 18], [25, 27, 16], [57, -33, 15], [61, 21, 17], [-62, -18, 13], [-60, 15, 14]]
const ARBOLES: readonly P2[] = [[-83, -19], [-63, -31], [-58, -23], [39, -42], [32, -41], [56, -32], [61, 20], [22, 25], [-74, 27], [-53, 29], [-41, -35], [-17, -35], [-11, 32], [-15, 25], [-70, 32], [80, 24], [70, -42], [10, -38], [48, -40], [-30, 33], [50, 30], [-92, 8]]
const FAROLAS: readonly P2[] = [[-24, -12], [-24, 8], [-10, -26], [-9, 21], [12, -27], [12, 20], [27, -12], [27, 6], [45, -14], [46, 5], [62, -17], [63, 7], [-45, -5], [-45, 9], [-70, 3], [-80, -30], [-80, 34], [82, -30], [85, 16]]
const VEREDAS: readonly (readonly [number, readonly P2[]])[] = [
  [13, [[24, -4], [66, -7]]], [9, [[-104, 5], [-60, 2], [-22, -1]]], [6, [[2, -27], [-1, -56]]], [6, [[2, 21], [4, 50]]],
  [7, [[-60, 2], [-97, -26]]], [7, [[-60, 2], [-91, 39]]], [8, [[59, -7], [89, -45]]], [8, [[59, -7], [96, 28]]], [12, [[64, -8], [104, -10]]],
]
function suelo(k: Kit, borde: readonly P2[], fino: boolean): void {
  const [piedra, verde] = fino ? ['tiles', 'grass'] as const : ['liso', 'liso'] as const
  const [losa, pasto] = fino ? [LOSA, PASTO] : [LOSA_LEJOS, CESPED]
  // A rounded lawn inside a stone edge; the paths and the round space go on top.
  const jardin = new THREE.Shape(encoger(borde, 7).map(([x, z]) => new THREE.Vector2(x, z))).getPoints()
  const redondo = jardin.slice(0, 4).flatMap((p, i, l) => { const [a, b] = [l[(i + 3) % 4], l[(i + 1) % 4]]; return new THREE.QuadraticBezierCurve(p.clone().lerp(a, 24 / p.distanceTo(a)), p, p.clone().lerp(b, 24 / p.distanceTo(b))).getPoints(8) })
  k.piso(piedra, borde, 0.18, losa).piso(verde, redondo.map((p): P2 => [p.x, p.y]), 0.21, pasto)
  for (const [w, pts] of VEREDAS) camino(k, piedra, pts, [w], losa, 0.24)
  k.piso(piedra, circulo(...PIRAMIDE, 27), 0.25, losa)
  k.piso(verde, circulo(...PIRAMIDE, 10.5), 0.28, pasto)
}
/** The white headscarves of the Mothers of Plaza de Mayo, painted on the floor around the pyramid. */
function panuelos(k: Kit): void {
  const forma = new THREE.Shape().moveTo(-0.3, -0.62).quadraticCurveTo(-1.05, 0.1, -0.62, 0.72).quadraticCurveTo(0, 1.3, 0.62, 0.72).quadraticCurveTo(1.05, 0.1, 0.3, -0.62).lineTo(0.62, -1.15).lineTo(0.2, -1).lineTo(0, -0.72).lineTo(-0.2, -1).lineTo(-0.62, -1.15).closePath()
  const cara = new THREE.Path().moveTo(0, -0.5).quadraticCurveTo(-0.85, 0.05, -0.38, 0.5).quadraticCurveTo(0, 0.78, 0.38, 0.5).quadraticCurveTo(0.85, 0.05, 0, -0.5)
  const plano = (q: THREE.Path) => q.getPoints(6).map((v): P2 => [v.x, 18.5 - v.y])
  for (let i = 0; i < 14; i++) k.en(PIRAMIDE[0], 0.275, PIRAMIDE[1], (i / 14) * Math.PI * 2, () => { k.piso('liso', plano(forma), 0, MARMOL, [plano(cara)]) })
}
function piramide(k: Kit, fino: boolean): void {
  k.en(PIRAMIDE[0], 0.2, PIRAMIDE[1], 0.08, () => {
    for (const [i, w] of [5.2, 4.7, 4.2].entries()) k.caja('liso', 0, 0.2 + i * 0.4, 0, w, 0.4, w, MARMOL)
    k.caja('liso', 0, 2.9, 0, 3, 3.4, 3, MARMOL).caja('liso', 0, 4.75, 0, 3.7, 0.3, 3.7, MARMOL).caja('liso', 0, 5.05, 0, 3.2, 0.3, 3.2, MARMOL).caja('liso', 0, 5.7, 0, 2.4, 1, 2.4, MARMOL)
    k.torno('liso', [[1.52, 0], [0.98, 8.2], [1.2, 8.3], [1.2, 8.55], [0.7, 8.7], [0.7, 9.1]], 0, 6.2, 0, MARMOL, 4, false, Math.PI / 4, Math.PI * 2.25)
    k.en(0, 15.3, 0, Math.PI / 2, () => {
      estatua(k, 0, 0, 0, 3.5, MARMOL)
      k.torno('liso', [[0.26, 0], [0.3, 0.3], [0.01, 0.62]], 0, 3.15, 0, MARMOL, 8, true).tubo('liso', V(0.85, 0, 0.25), V(0.85, 4.3, 0.25), 0.05, MARMOL, 5).torno('liso', [[0.01, 0], [0.14, 0.2], [0.01, 0.7]], 0.85, 4.3, 0.25, MARMOL, 4)
      bulto(k, -0.65, 0.95, 0.3, 0.42, 0.85, 0.12, MARMOL)
    })
    if (!fino) return
    for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
      estatua(k, 1.75, 1.2, 1.75, 2.1, MARMOL, q % 2 ? 1 : -1)
      k.caja('liso', 0, 2.9, 1.52, 1.9, 2.3, 0.06, pintura('#dcd8cd', 0.7), 'XxZYy')
      bulto(k, 0, 3, 1.56, 0.5, 0.7, 0.12, MARMOL)
      for (let i = -3; i <= 3; i++) k.barra('liso', V(i * 0.1, 6.6, 1.05), V(i * 0.3, 8.4 - Math.abs(i) * 0.22, 0.97), 0.1, MARMOL)
    })
  })
  const seto = (r: number) => k.torno(fino ? 'grass' : 'liso', [[r, 0], [r, 0.85], [r - 0.2, 1.05], [r - 1.2, 1.05], [r - 1.4, 0.85], [r - 1.4, 0]], PIRAMIDE[0], 0.2, PIRAMIDE[1], fino ? pintura('#8fa568', 1) : SETO, 40)
  seto(9.2)
  const vuelta = circulo(...PIRAMIDE, 11, 32)
  reja(k, [...vuelta, vuelta[0]], 1.9, fino)
}
function fuente(k: Kit, x: number, z: number): void {
  k.torno('liso', [[4.6, 0], [4.6, 0.5], [4, 0.55], [3.8, 0.35], [3.8, 0.1]], x, 0.2, z, BORDE, 28).piso('liso', circulo(x, z, 3.85, 28), 0.5, AGUA)
  k.torno('liso', [[0.5, 0.2], [0.35, 0.55], [0.7, 0.75], [0.6, 0.85], [0.1, 0.85], [0.06, 1.2], [0.01, 1.25]], x, 0.2, z, GRANITO, 10)
}
function belgrano(k: Kit, fino: boolean): void {
  const [x, z] = BELGRANO
  for (const [i, m] of [0, 0.45, 0.9].entries()) k.caja('liso', x, 0.4 + i * 0.4, z, 6.7 - m * 1.6, 0.4, 6 - m * 1.6, GRANITO)
  k.caja('liso', x, 3, z, 4.4, 3.8, 2.5, GRANITO).caja('liso', x, 4.98, z, 4.9, 0.26, 2.9, GRANITO)
  k.en(x, 5.1, z, Math.PI / 2, () => k.con(new THREE.Matrix4().makeScale(1.75, 1.75, 1.75), () => {
    if (!fino) { bulto(k, 0, 1.15, 0, 0.32, 0.4, 0.9, PATINA); bulto(k, 0, 1.75, 0.95, 0.16, 0.4, 0.3, PATINA, 0.2); bulto(k, 0, 1.9, -0.05, 0.28, 0.6, 0.24, PATINA); for (const a of [-0.2, 0.2]) for (const b of [-0.6, 0.6]) k.barra('liso', V(a, 0, b), V(a, 1, b), 0.13, PATINA); return }
    caballo(k, PATINA, PATINA, false, 1)
    jinete(k, { poncho: PATINA, bombacha: PATINA, bota: PATINA, piel: PATINA, cuero: PATINA }, false)
  }))
  k.barra('liso', V(x + 0.4, 7.4, z + 0.9), V(x + 0.1, 11.6, z + 1.1), 0.09, PATINA)
  k.quad('liso', [x + 0.1, 11.5, z + 1.1], [x - 1.7, 10.9, z + 1.2], [x - 1.5, 9.5, z + 1.2], [x + 0.2, 10, z + 1.1], PATINA).quad('liso', [x + 0.2, 10, z + 1.1], [x - 1.5, 9.5, z + 1.2], [x - 1.7, 10.9, z + 1.2], [x + 0.1, 11.5, z + 1.1], PATINA)
  reja(k, [[75, -14], [95, -14.8], [95.5, -3], [76, -2], [75, -14]], 1.7, fino)
}
const BANDERA: Bandera = { x: MASTIL[0] + 0.3, y: ALTO_MASTIL - 9.4, z: MASTIL[1], giro: 0.5, ancho: 14, alto: 8.8, tipo: 'argentina' }
const mastil = (k: Kit, fino: boolean) => k.torno('liso', [[1.3, 0], [1.3, 0.5], [0.8, 0.9]], MASTIL[0], 0.2, MASTIL[1], GRANITO, 12).tubo('liso', V(MASTIL[0], 0.6, MASTIL[1]), V(MASTIL[0], ALTO_MASTIL, MASTIL[1]), 0.34, ACERO, fino ? 14 : 6, 0.16)

export function plazaDeMayo(city: City): Hito {
  const m = manzanaEn(city, -58.3722, -34.6083)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const noche = (x: number, y: number, z: number, ny: number) => (Math.hypot(x - PIRAMIDE[0], z - PIRAMIDE[1]) < 5 && y > 0.5 && y < 21 && ny < 0.8 ? 0.45 : 0)
  return {
    id: 'plaza-de-mayo', x: m.cx, z: m.cz, giro: 0, radio: 110, manzanas: [m],
    luces: FAROLAS.map(([x, z]) => ({ x: m.cx + x, z: m.cz + z, radius: 15, color: '#ffd7a0', power: 0.9 })),
    lejos(k) {
      suelo(k, borde, false)
      const luz = k.marca()
      piramide(k, false)
      k.bano(luz, '#fff0d8', noche)
      belgrano(k, false); mastil(k, false); banderaQuieta(k, BANDERA)
      for (const [x, z] of FUENTES) k.torno('liso', [[4.6, 0], [4.6, 0.5], [3.9, 0.5]], x, 0.2, z, BORDE, 12).piso('liso', circulo(x, z, 4, 12), 0.6, AGUA)
      for (const [x, z, h] of PALMAS) palma(k, x, z, h, false)
      for (const [x, z] of ARBOLES) copasLejos(k, [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], 1, [], seeded(Math.abs(x * 31 + z)))
      for (const [x, z] of FAROLAS) k.tubo('liso', V(x, 0.2, z), V(x, 6.6, z), 0.12, OCRE, 4)
    },
    *cerca(k) {
      const rng = seeded(1811)
      suelo(k, borde, true)
      yield
      panuelos(k)
      yield
      const luz = k.marca()
      piramide(k, true)
      yield* k.banoPartes(luz, '#fff0d8', noche)
      belgrano(k, true)
      yield
      mastil(k, true)
      for (const [x, z] of FUENTES) fuente(k, x, z)
      for (const [x, z, h] of PALMAS) { palma(k, x, z, h, true); yield }
      for (const [x, z] of ARBOLES) k.arbol(x, z, 10 + rng() * 5, rng() < 0.6 ? 'tipa' : 'platano')
      for (const [x, z] of FAROLAS) candelabro(k, x, 0.2, z, 6.6, 4, OCRE)
      yield
      for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * Math.PI * 2; if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) > 0.3) banco(k, PIRAMIDE[0] + Math.sin(a) * 26, PIRAMIDE[1] + Math.cos(a) * 26, a + Math.PI, 0.25) }
      yield
    },
    vivo(g) {
      const mover = banderasVivas(g, [BANDERA])
      return (f) => mover(f.t)
    },
  }
}

// Parque Colón. The avenue of the game takes the place of the museum, so its glass roof is 26 m to the east of the real one.
const COLON = { x: 5988, z: -753 }
const o = (x: number, z: number): P2 => [x - COLON.x, z - COLON.z]
const MUSEO = { x0: 5924 - COLON.x, x1: 5938 - COLON.x, z0: -808 - COLON.z, z1: -696 - COLON.z }
const REJA: readonly P2[] = [[5923, -684], [5936, -670], [5950, -683], [5961, -697], [5970, -712], [5976, -726], [5983, -747], [5986, -763], [5987, -788], [5986, -811], [5985, -828], [5980, -846], [5960, -851], [5935, -852], [5923, -846]].map(([x, z]) => o(x, z))
const PASEO: readonly P2[] = [[5940, -644], [5973, -672], [5994, -699], [6004, -728], [6010, -757], [6011, -800], [6006, -830], [5999, -846]].map(([x, z]) => o(x, z))
const SENDAS: readonly (readonly P2[])[] = [[[6011, -768], [6040, -764], [6074, -767]], [[6004, -728], [6028, -700], [6048, -688], [6060, -682]], [[6040, -764], [6050, -712], [6048, -688]], [[6040, -764], [6039, -813], [6052, -816]]].map((s) => s.map(([x, z]) => o(x, z)))
const ARCOS: readonly (readonly [number, number])[] = [[0.35, 1.1], [2.04, 2.8]]

function parque(k: Kit, borde: readonly P2[], fino: boolean): void {
  const [piedra, verde] = fino ? ['tiles', 'grass'] as const : ['liso', 'liso'] as const
  const [losa, pasto] = fino ? [LOSA, PASTO] : [LOSA_LEJOS, CESPED]
  k.piso(verde, borde, 0.18, pasto)
  camino(k, piedra, PASEO, [8], losa, 0.22)
  for (const s of SENDAS) camino(k, piedra, s, [4], losa, 0.23)
  reja(k, REJA, 2.8, fino, 0.4)
  reja(k, [REJA[REJA.length - 1], REJA[0]], 2.8, fino, 0.4)
  const { x0, x1, z0, z1 } = MUSEO
  k.tramo('liso', x0, x1, 0.1, 1.1, z0, z1, GRANITO)
  k.quad('liso', [x0 + 0.5, 1.12, z1 - 0.5], [x1 - 0.5, 1.12, z1 - 0.5], [x1 - 0.5, 1.9, z0 + 0.5], [x0 + 0.5, 1.9, z0 + 0.5], VIDRIO)
  const n = fino ? 38 : 12
  for (let i = 0; i <= n; i++) { const t = i / n; k.barra('liso', V(x0 + 0.5, 1.16 + t * 0.78, z1 - 0.5 + t * (z0 - z1 + 1)), V(x1 - 0.5, 1.16 + t * 0.78, z1 - 0.5 + t * (z0 - z1 + 1)), 0.09, ACERO) }
  for (const q of [0.5, 5, 9.5, 13.5]) k.barra('liso', V(x0 + q, 1.16, z1 - 0.5), V(x0 + q, 1.94, z0 + 0.5), 0.09, ACERO)
  // The two low stone arcs around the round space where the statue of Columbus was.
  const [cx, cz] = o(5953, -748)
  k.piso(piedra, circulo(cx, cz, 10, 32), 0.23, losa)
  for (const [a, b] of ARCOS) k.torno('liso', [[15.5, 0], [15.5, 1.1], [13, 1.1], [13, 0]], cx, 0.18, cz, BORDE, 10, false, a, b)
  const [mx, mz] = o(6018, -676)
  k.caja('liso', mx, 1.6, mz, 7, 3, 0.8, GRANITO).caja('liso', mx, 0.35, mz, 9, 0.4, 3, BORDE)
}

export function parqueColon(city: City): Hito {
  const m = manzanaEn(city, -58.369, -34.6078)
  const borde = contorno(m).map(([x, z]) => o(x, z))
  const bajo = encoger(borde, 5).filter(([x]) => x > 26)
  const claros = [...PASEO, ...SENDAS.flat()].map(([x, z]): [number, number, number] => [x, z, 7])
  const sueltos = [[5949, -696], [5944, -678], [5956, -707], [5945, -690], [5962, -820], [5968, -838], [5950, -838]].map(([x, z]) => o(x, z))
  const faroles = PASEO.slice(1).flatMap(([x, z]): P2[] => [[x + 5, z]])
  return {
    id: 'parque-colon', ...COLON, giro: 0, radio: 125, manzanas: [m],
    luces: faroles.map(([x, z]) => ({ x: COLON.x + x, z: COLON.z + z, radius: 15, color: '#ffd7a0', power: 0.8 })),
    lejos(k) {
      parque(k, borde, false)
      copasLejos(k, bajo, 26, claros, seeded(1921))
      for (const [x, z] of sueltos) copasLejos(k, [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], 1, [], seeded(Math.abs(x * 31 + z)))
    },
    *cerca(k) {
      const rng = seeded(1921)
      parque(k, borde, true)
      yield
      arboleda(k, bajo, 26, claros, ['tipa', 'platano'], rng, [6, 10])
      for (const [x, z] of sueltos) k.arbol(x, z, 9 + rng() * 4, 'tipa')
      for (const [x, z] of faroles) { farol(k, x, z, 0.2); banco(k, x, z + 4, -Math.PI / 2, 0.2) }
      yield
    },
  }
}

/** What a person cannot walk through in the two squares. */
export function monumentos(city: City): Box[] {
  const m = manzanaEn(city, -58.3722, -34.6083)
  const caja = (x: number, z: number, w: number, l: number): Box => ({ x, z, heading: 0, halfWidth: w / 2, halfLen: l / 2 })
  const bajo = (x: number, z: number, w: number, l: number, top: number): Box => ({ ...caja(x, z, w, l), low: true, top })
  return [
    ...([[...PIRAMIDE, 5.2, 5.2], [...BELGRANO, 6.7, 6], [...MASTIL, 2.6, 2.6]] as [number, number, number, number][]).map(([x, z, w, l]) => caja(m.cx + x, m.cz + z, w, l)),
    ...FUENTES.map(([x, z]) => bajo(m.cx + x, m.cz + z, 7.6, 7.6, 0.7)),
    // In short pieces: the search for solids looks for the center of each box.
    ...Array.from({ length: 11 }, (_, i) => { const l = (MUSEO.z1 - MUSEO.z0) / 11; return bajo(COLON.x + (MUSEO.x0 + MUSEO.x1) / 2, COLON.z + MUSEO.z0 + l * (i + 0.5), MUSEO.x1 - MUSEO.x0, l, 1.9) }),
  ]
}
