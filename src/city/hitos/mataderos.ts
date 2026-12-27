import * as THREE from 'three'
import { seeded } from '../../rules'
import type { Box } from '../../cars/types'
import type { Block, City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { convocar, presentar } from './elenco'
import { arqueria, balaustrada, cornisa, encoger, ventana } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { caballo } from './animales'
import { MANTELES, PUESTOS, TECHOS, banderines, feria, jinete } from './mataderosFeria'
import { HIERRO, HIERRO_VERDE, MADERA, MARCO, vidrio } from './paleta'
import { predio } from './mataderosPredio'
import { copasLejos } from './parque'
import { cartel, colgante, farolDoble, medioDisco } from './santelmoCalle'
import { type Hito, alMundo } from './sitios'

const ROSA = pintura('#edb9ad', 1)
const JUNTA = pintura('#94665a', 1)
const CREMA = pintura('#e9e2d3', 0.95)
const BLANCO = pintura('#ebe5da', 1)
const TEJA = pintura('#9c4a34', 1)
const MURO = pintura('#f0dcb6', 1)
const PISO = pintura('#8f5f4c', 0.85)
const PUERTA = pintura('#4a2c1b', 0.7)
const PERSIANA = pintura('#7a5230', 0.8)
const ESFERA = pintura('#f3eedd', 0.5, 0, '#fff0cc', 2)
const CEMENTO = pintura('#b5afa3', 1)
const PLINTO = pintura('#cfc9bb', 0.9)
const PATINA = pintura('#56635a', 0.5, 0.55)
const MATAS = ['#4c6b33', '#3b5729', '#648044'].map((c) => pintura(c, 0.95))
const CELESTE = pintura('#7db4dc', 0.85)
const [SAL, AP, PASO, PB, ALTO, ALTO_C] = [3.5, 11.2, 4.4, 5.7, 10.4, 11.8]
// Plan of the real place: two wings with arcades on both sides of the square, and the building with the tower at the back.
const [PATIO, ANCHO, LARGO] = [34.8, 6 * PASO, 9 * PASO]
const CENTRO = { x: 1, z: -28.6 }
const ESTATUA: P2 = [0, -7.4]
const FONDO_T = -3

const juntas = (k: Kit, x0: number, x1: number, y0: number, y1: number, z: number) => { for (let y = y0; y < y1; y += 0.46) k.quad('liso', [x0, y, z + 0.012], [x1, y, z + 0.012], [x1, y + 0.06, z + 0.012], [x0, y + 0.06, z + 0.012], JUNTA) }
function arquivolta(k: Kit, x: number, y: number, z: number, r: number, g = 0.3, n = 12) {
  const [f, q] = [z + 0.08, r + g]
  const p = (i: number, d: number): [number, number] => [x + Math.cos((i / n) * Math.PI) * d, y + Math.sin((i / n) * Math.PI) * d]
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [p(i, r), p(i, q), p(i + 1, q), p(i + 1, r)]
    k.quad('liso', [...a, f], [...b, f], [...c, f], [...e, f], CREMA).quad('liso', [...b, f], [...b, z], [...c, z], [...c, f], CREMA)
  }
}
function abertura(k: Kit, x: number, y: number, z: number, w: number, h: number, reja: boolean, luz: Pintura) {
  const p = reja ? luz : PUERTA
  k.quad('liso', [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], p)
  medioDisco(k, x, y + h, z, w / 2, w / 2, reja ? luz : pintura('#241a14', 0.4), 10)
  if (reja) { for (let i = 1; i < 6; i++) { const u = -w / 2 + (w * i) / 6; k.caja('liso', x + u, y + (h + Math.sqrt(w * w / 4 - u * u)) / 2, z + 0.08, 0.03, h + Math.sqrt(w * w / 4 - u * u), 0.03, HIERRO_VERDE, 'XxZ') } for (const t of [0.05, 0.5, 1]) k.caja('liso', x, y + h * t, z + 0.09, w, 0.04, 0.03, HIERRO_VERDE, 'ZY') }
  else for (const s of [-1, 1]) for (const [a, b] of [[0.08, 0.4], [0.46, 0.92]]) k.caja('liso', x + (s * w) / 4, y + (h * (a + b)) / 2, z + 0.02, w * 0.34, h * (b - a), 0.04, MADERA, 'XxZY')
  if (!reja) k.caja('liso', x, y + h, z + 0.04, w, 0.1, 0.08, MADERA, 'ZYy')
}
function ventanaAlta(k: Kit, x: number, y: number, z: number, i: number, rng: () => number, w = 1.3, h = 2.3) {
  const cerrada = i % 3 === 1
  ventana(k, x, y, z, w, h, { vidrio: cerrada ? PERSIANA : vidrio(rng, 0.4), marco: CREMA, fronton: 'recto', grueso: 0.2, postigo: cerrada ? undefined : PERSIANA })
  if (cerrada) for (let j = 1; j < 9; j++) k.quad('liso', [x - w / 2, y + (h * j) / 9, z + 0.03], [x + w / 2, y + (h * j) / 9, z + 0.03], [x + w / 2, y + (h * j) / 9 + 0.05, z + 0.03], [x - w / 2, y + (h * j) / 9 + 0.05, z + 0.03], PUERTA)
}
const antepecho = (k: Kit, x0: number, x1: number, y: number, z: number) => {
  k.tramo('liso', x0, x1, y, y + 0.55, z - 0.35, z, ROSA).tramo('liso', x0 - 0.05, x1 + 0.05, y + 0.55, y + 0.7, z - 0.42, z + 0.07, CREMA)
  for (let x = x0 + 0.4; x < x1; x += PASO) k.tramo('liso', x - 0.4, x + 0.4, y, y + 0.95, z - 0.4, z + 0.05, CREMA)
}
const mensulas = (k: Kit, x0: number, x1: number, y: number, z: number, paso = 0.9) => { for (let x = x0 + paso / 2; x < x1; x += paso) k.caja('liso', x, y, z + 0.14, 0.16, 0.24, 0.28, CREMA, 'XxZy') }

/** One arcade that faces +z. `esq` is the end that turns the corner into the other arcade of the same wing. */
function* arcada(k: Kit, n: number, esq: number): Generator<void> {
  const rng = seeded(1900 + n + esq)
  const m = (n * PASO) / 2
  const [x0, x1] = [-m, m]
  const [a0, a1] = [esq < 0 ? x0 + 1.5 : x0, esq > 0 ? x1 - 1.5 : x1]
  const [g0, g1] = [esq < 0 ? x0 + 4.4 : x0, esq > 0 ? x1 - 4.4 : x1]
  const arcos = arqueria(k, 'plaster', 0, 0.1, 0, n, PASO, PB, 3, 0.62, BLANCO, 3.45)
  yield
  k.tramo('liso', x0, x1, 5, 5.05, -4.4, -0.6, CREMA, 'y').tramo('concrete', x0, x1, PB, PB + 0.12, -1.5, 0.2, CEMENTO, 'Y').tramo('tiles', x0, x1, 0.18, 0.24, -4.4, 0.6, PISO, 'YZ')
  juntas(k, a0, a1, PB + 0.35, ALTO - 0.7, -1.5)
  k.quad('liso', [g0, 0.2, -4.385], [g1, 0.2, -4.385], [g1, 1.3, -4.385], [g0, 1.3, -4.385], ROSA)
  yield
  for (const [i, x] of arcos.entries()) {
    arquivolta(k, x, 3.55, 0, 1.5)
    for (const [a, b] of [[x - PASO / 2, x - 1.5], [x + 1.5, x + PASO / 2]]) juntas(k, a, b, 0.75, 3.4, 0)
    juntas(k, x - PASO / 2, x + PASO / 2, 5.4, 5.6, 0)
    if (i % 2) yield
    if (x < a0 + 1 || x > a1 - 1) continue
    const puerta = i % 3 === 1
    abertura(k, x, puerta ? 0.2 : 1.05, -4.37, puerta ? 1.7 : 1.35, puerta ? 2.7 : 1.9, !puerta, vidrio(rng, 0.8))
    arquivolta(k, x, puerta ? 2.9 : 2.95, -4.37, puerta ? 0.85 : 0.675, 0.2, 8)
    ventanaAlta(k, x, PB + 0.95, -1.5, i, rng)
    if (i % 2 === 0) colgante(k, x, 5, -2.4, 3.7, 0.2)
  }
  for (let i = 0; i <= n; i++) { const x = x0 + i * PASO; const [a, b] = [Math.max(x0, x - 0.7), Math.min(x1, x + 0.7)]; k.tramo('liso', a - 0.04, b + 0.04, 3.4, 3.58, -0.66, 0.1, CREMA).tramo('liso', a - 0.05, b + 0.05, 0.1, 0.62, -0.68, 0.06, CEMENTO) }
  yield
  k.tramo('liso', x0, x1, PB - 0.05, PB + 0.1, -0.3, 0.16, CREMA).tramo('liso', x0, x1, PB + 0.1, PB + 0.26, -0.3, 0.34, CREMA)
  mensulas(k, x0, x1, PB - 0.14, 0, 1.1)
  balaustrada(k, x0, x1, PB + 0.26, 0.08, CREMA, 0.95)
  cornisa(k, a0, a1, ALTO - 0.5, -1.5, 0.55, 0.55, CREMA)
  mensulas(k, a0, a1, ALTO - 0.62, -1.5)
  antepecho(k, a0, a1, ALTO + 0.05, -1.4)
  yield
}
/** Where the two arcades of a wing go: center, turn, number of arches and corner end. */
const arcadas = (s: number) => [[s * PATIO, -LARGO / 2, (-s * Math.PI) / 2, 9, s], [s * (PATIO + ANCHO / 2), 0, 0, 6, -s]] as const
/** The body of a wing behind its arcades, with the two courts on the roof. */
function cuerpo(k: Kit, s: number, fino: boolean): void {
  const [muro, plano, techo, bajo, alto] = fino ? ['plaster', 'plaster', 'concrete', MURO, ROSA] as const : ['liso', 'liso', 'liso', SOMBRA, ROSA_L] as const
  const x = (d0: number, d1: number): [number, number] => (s > 0 ? [PATIO + d0, PATIO + d1] : [-PATIO - d1, -PATIO - d0])
  k.tramo(muro, ...x(4.4, ANCHO), 0.1, PB, -LARGO, -4.4, bajo, s > 0 ? 'xZ' : 'XZ')
  k.tramo(plano, ...x(1.5, ANCHO), PB, ALTO, -LARGO, -1.5, alto, s > 0 ? 'xZ' : 'XZ')
  k.tramo(plano, ...x(ANCHO - 0.3, ANCHO), 0.1, ALTO, -LARGO, -1.5, alto, 'Xx').tramo(plano, ...x(1.5, ANCHO), 0.1, ALTO, -LARGO, -LARGO + 0.3, alto, 'Zz')
  // The two open ends of the galleries.
  k.tramo(plano, ...x(0.3, 4.4), 0.1, PB, -LARGO, -LARGO + 0.4, alto).tramo(plano, ...x(ANCHO - 0.4, ANCHO), 0.1, PB, -4.4, -0.3, alto)
  k.tramo(techo, ...x(1.5, ANCHO), ALTO, ALTO + 0.05, -LARGO, -1.5, CEMENTO, 'Y')
  k.tramo('liso', ...x(ANCHO - 0.35, ANCHO + 0.05), ALTO, ALTO + 0.75, -LARGO, -1.5, alto).tramo('liso', ...x(1.5, ANCHO), ALTO, ALTO + 0.75, -LARGO - 0.05, -LARGO + 0.3, alto)
  for (const z of [-13.5, -27.5]) k.tramo('liso', ...x(9.5, 20.5), ALTO, ALTO + 0.5, z - 2.7, z + 2.7, CREMA_L).tramo('liso', ...x(9.9, 20.1), ALTO, ALTO + 0.55, z - 2.3, z + 2.3, SOMBRA, 'Y').tramo('liso', ...x(9.5, 20.5), ALTO, ALTO + 0.3, z - 7, z - 3, TEJA, 'Y')
  k.en(s * (PATIO + ANCHO), 0, -LARGO / 2, (s * Math.PI) / 2, () => {
    const rng = seeded(1904 + s)
    for (let i = 0; i < 7; i++) if (fino) ventanaAlta(k, (i - 3) * 5.2, PB + 0.95, 0.02, i, rng); else k.caja('liso', (i - 3) * 5.2, PB + 2.1, 0, 1.5, 2.4, 0.08, VIDRIO_L, 'Z')
  })
}

const pilastra = (k: Kit, x: number, z: number, y0: number, y1: number, w = 0.62) => k.tramo('liso', x - w / 2, x + w / 2, y0, y1, z, z + 0.16, CREMA, 'XxZ').tramo('liso', x - w / 2 - 0.08, x + w / 2 + 0.08, y0, y0 + 0.35, z, z + 0.24, CREMA).tramo('liso', x - w / 2 - 0.1, x + w / 2 + 0.1, y1 - 0.34, y1 - 0.08, z, z + 0.28, CREMA)
const HUECOS = [[0, 2, 0.02, 3.3], [-4.1, 2.7, 0.02, 3.1], [4.1, 2.7, 0.02, 3.1], [-8.5, 1.35, 1.1, 3.1], [8.5, 1.35, 1.1, 3.1]] as const

function* pabellon(k: Kit): Generator<void> {
  const rng = seeded(1899)
  const forma = new THREE.Shape([[-AP, 0], [AP, 0], [AP, PB], [-AP, PB]].map(([a, b]) => new THREE.Vector2(a, b)))
  for (const [c, w, a, b] of HUECOS) { const h = new THREE.Path(); h.moveTo(c - w / 2, a).lineTo(c - w / 2, b).absarc(c, b, w / 2, Math.PI, 0, true).lineTo(c + w / 2, a).closePath(); forma.holes.push(h) }
  k.recorte('plaster', forma, 0.6, 0, 0.1, SAL - 0.6, BLANCO, 12)
  k.tramo('plaster', -AP, AP, 0.1, ALTO_C, -14, SAL - 0.6, ROSA, 'Xxz').tramo('plaster', -AP, AP, PB, ALTO_C, 0, SAL, ROSA, 'XxZ').tramo('concrete', -AP, AP, ALTO_C, ALTO_C + 0.05, -14, SAL, CEMENTO, 'Y')
  for (const [i, [c, w, a, b]] of HUECOS.entries()) { abertura(k, c, 0.1 + a, SAL - 0.5, w, b - a, i > 0, vidrio(rng, 0.7)); arquivolta(k, c, b + 0.1, SAL, w / 2, 0.3, 12) }
  yield
  const bordes = [-AP, ...[...HUECOS].sort((a, b) => a[0] - b[0]).flatMap(([c, w]) => [c - w / 2, c + w / 2]), AP]
  for (let i = 0; i < bordes.length; i += 2) { juntas(k, bordes[i], bordes[i + 1], 0.75, 3, SAL); k.tramo('liso', bordes[i], bordes[i + 1], 3.06, 3.22, SAL - 0.2, SAL + 0.08, CREMA) }
  juntas(k, -AP, AP, 5, PB, SAL)
  juntas(k, -AP, AP, PB + 0.4, ALTO_C - 1.1, SAL)
  k.tramo('liso', -AP - 0.06, AP + 0.06, 0.1, 0.62, SAL - 0.5, SAL + 0.02, CEMENTO, 'Xx')
  for (const s of [-1, 1]) for (let y = 0.75; y < ALTO_C - 1; y += 0.46) k.caja('liso', s * AP, y + 0.02, 1.75, 0.024, 0.045, 3.5, JUNTA, 'Xx')
  k.tramo('liso', -AP - 0.25, AP + 0.25, PB, PB + 0.26, SAL - 0.4, SAL + 0.25, CREMA).tramo('liso', -6.4, 6.4, PB, PB + 0.26, SAL, SAL + 1.05, CREMA)
  mensulas(k, -6.3, 6.3, PB - 0.12, SAL + 0.3, 1.5)
  balaustrada(k, -6.4, 6.4, PB + 0.26, SAL + 0.85, CREMA, 0.95)
  yield
  for (const [i, x] of [-8.5, -4.6, 0, 4.6, 8.5].entries()) ventanaAlta(k, x, PB + 0.7, SAL, i + 1, rng, 1.45, 2.75)
  for (const x of [-10.75, -6.55, -2.6, -1.75, 1.75, 2.6, 6.55, 10.75]) pilastra(k, x, SAL, PB + 0.3, ALTO_C - 0.75)
  cornisa(k, -AP, AP, ALTO_C - 0.7, SAL, 0.75, 0.7, CREMA)
  mensulas(k, -AP, AP, ALTO_C - 0.82, SAL, 0.7)
  for (const s of [-1, 1]) k.en(s * AP, 0, -5.2, (s * Math.PI) / 2, () => cornisa(k, -8.2, 8.2, ALTO_C - 0.7, 0, 0.6, 0.7, CREMA))
  antepecho(k, -AP, AP, ALTO_C, SAL)
  for (const s of [-1, 1]) k.tramo('liso', s * AP - 0.18, s * AP + 0.18, ALTO_C, ALTO_C + 0.7, -14, SAL - 0.3, ROSA)
  yield
}

function torre(k: Kit) {
  const [y0, y1, y2] = [ALTO_C, 16.2, 24.2]
  k.tramo('plaster', -2.7, 2.7, y0, y1, FONDO_T - 2.7, FONDO_T + 2.7, ROSA, 'XxZz').tramo('plaster', -2.3, 2.3, y1, y2 + 0.9, FONDO_T - 2.3, FONDO_T + 2.3, ROSA, 'XxZz')
  for (let i = 0; i < 4; i++) k.en(0, 0, FONDO_T, (i * Math.PI) / 2, () => {
    juntas(k, -2.7, 2.7, y0 + 0.5, y1 - 0.5, 2.7)
    cornisa(k, -2.7, 2.7, y1 - 0.45, 2.7, 0.35, 0.5, CREMA)
    for (const s of [-1, 1]) k.tramo('liso', s * 1.95 - 0.36, s * 1.95 + 0.36, y1, y2 - 0.3, 2.3, 2.46, ROSA, 'XxZ').tramo('liso', s * 1.95 - 0.44, s * 1.95 + 0.44, y2 - 0.75, y2 - 0.45, 2.3, 2.54, CREMA)
    for (const s of [-1, 1]) juntas(k, s * 1.95 - 0.36, s * 1.95 + 0.36, y1 + 0.4, y2 - 0.9, 2.46)
    for (const s of [-0.62, 0.62]) { abertura(k, s, y1 + 0.95, 2.32, 0.78, 1.9, false, MARCO); arquivolta(k, s, y1 + 2.85, 2.3, 0.39, 0.2, 8) }
    k.tramo('liso', -1.5, 1.5, y1 + 0.75, y1 + 0.95, 2.3, 2.5, CREMA)
    k.con(k.giro(0, y2 - 2.35, 2.3, 0, Math.PI / 2), () => k.torno('liso', [[1.2, 0], [1.2, 0.16], [0.98, 0.16], [0.98, 0.07], [0.001, 0.07]], 0, 0, 0, CREMA, 24).torno('liso', [[0.96, 0.08], [0.001, 0.085]], 0, 0, 0, ESFERA, 24))
    for (let h = 0; h < 12; h++) { const t = (h / 12) * Math.PI * 2; k.barra('liso', V(Math.sin(t) * 0.68, y2 - 2.35 + Math.cos(t) * 0.68, 2.4), V(Math.sin(t) * 0.88, y2 - 2.35 + Math.cos(t) * 0.88, 2.4), 0.07, HIERRO, 0.02) }
    k.barra('liso', V(0, y2 - 2.35, 2.42), V(0.42, y2 - 2.1, 2.42), 0.09, HIERRO, 0.02).barra('liso', V(0, y2 - 2.35, 2.43), V(-0.32, y2 - 1.68, 2.43), 0.06, HIERRO, 0.02)
    cornisa(k, -2.3, 2.3, y2, 2.3, 0.75, 0.8, CREMA)
    mensulas(k, -2.3, 2.3, y2 - 0.12, 2.3, 0.55)
    k.tramo('liso', -2.3, 2.3, y2 + 0.8, y2 + 1.95, 2, 2.3, ROSA).tramo('liso', -2.45, 2.45, y2 + 1.95, y2 + 2.12, 1.9, 2.42, CREMA)
    for (let j = -2; j <= 2; j++) k.caja('liso', j * 0.72, y2 + 1.4, 2.32, 0.34, 0.75, 0.06, CREMA, 'XxZ')
  })
  k.tramo('concrete', -2.3, 2.3, y2 + 0.8, y2 + 0.95, FONDO_T - 2.3, FONDO_T + 2.3, CEMENTO, 'Y')
  mastil(k, 0, y2 + 0.9, FONDO_T, 7)
}
function mastil(k: Kit, x: number, y: number, z: number, h: number) {
  k.tubo('liso', V(x, y, z), V(x, y + h, z), 0.07, CREMA, 6, 0.035)
  for (const [i, c] of [CELESTE, CREMA, CELESTE].entries()) for (let j = 0; j < 5; j++) {
    const [a, b, y1] = [j / 5, (j + 1) / 5, y + h - 0.15 - i * 0.42]
    const at = (t: number, q: number): [number, number, number] => [x + t * 1.9, q - t * t * 0.35, z + Math.sin(t * 5) * 0.14 * t]
    k.quad('liso', at(a, y1 - 0.42), at(b, y1 - 0.42), at(b, y1), at(a, y1), c).quad('liso', at(b, y1 - 0.42), at(a, y1 - 0.42), at(a, y1), at(b, y1), c)
  }
}
function rueda(k: Kit, x: number, z: number, r: number, giro: number) {
  k.en(x, 0.24 + r, z, giro, () => {
    const p = (i: number, d: number) => V(Math.sin((i / 14) * Math.PI * 2) * d, Math.cos((i / 14) * Math.PI * 2) * d, 0)
    for (let i = 0; i < 14; i++) k.barra('liso', p(i, r - 0.05), p(i + 1, r - 0.05), 0.08, PERSIANA, 0.1).barra('liso', p(i, 0.08), p(i, r - 0.08), 0.045, PERSIANA)
    k.tubo('liso', V(0, 0, -0.14), V(0, 0, 0.14), 0.11, PERSIANA, 8, 0.11, true)
  })
}
function museo(k: Kit) {
  const x = 0
  k.caja('liso', x, 4.55, 0.3, 4.4, 1.2, 0.08, HIERRO).caja('liso', x, 4.55, 0.33, 4.3, 1.1, 0.06, CREMA, 'Z')
  cartel(k, 'MUSEO CRIOLLO', x, 4.62, 0.37, 0.34, HIERRO)
  cartel(k, 'DE LOS CORRALES', x, 4.13, 0.37, 0.29, HIERRO)
  rueda(k, x - 5.2, -4.1, 0.75, 0); rueda(k, x + 4.6, -4.1, 0.62, 0)
  k.en(x + 6.4, 0.24, -3.2, 0.5, () => { for (const y of [0.12, 0.6, 1.08]) k.caja('liso', 0, y, 0, 1.7, 0.09, 0.05, HIERRO_VERDE); for (const s of [-0.82, 0, 0.82]) k.caja('liso', s, 0.6, 0, 0.09, 1.2, 0.06, HIERRO_VERDE); k.barra('liso', V(-0.8, 0.14, 0), V(0, 1.06, 0), 0.06, HIERRO_VERDE).barra('liso', V(0.8, 0.14, 0), V(0, 1.06, 0), 0.06, HIERRO_VERDE) })
  mastil(k, PASO * 1.5, PB + 0.3, 0.5, 5)
}
function* recova(k: Kit): Generator<void> {
  for (const s of [-1, 1]) {
    cuerpo(k, s, true)
    yield
    for (const [x, z, g, n, esq] of arcadas(s)) yield* k.enPartes(x, 0, z, g, arcada(k, n, esq))
  }
  yield* k.enPartes(CENTRO.x, 0, CENTRO.z, 0, pabellon(k))
  k.en(CENTRO.x, 0, CENTRO.z, 0, () => torre(k))
  yield
  const [x, z, g] = arcadas(1)[0]
  k.en(x, 0, z, g, () => museo(k))
}

const [ROSA_L, SOMBRA, VIDRIO_L] = ['#ba8e82', '#4c3a33', '#54433a'].map((c) => pintura(c, 1))
const CREMA_L = pintura('#dcd4c5', 1)
const BLANCO_L = pintura('#d8d1c4', 1)
function recovaLejos(k: Kit) {
  const q = (x: number, y: number, z: number, w: number, h: number, p: Pintura) => k.quad('liso', [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], p)
  for (const s of [-1, 1]) {
    cuerpo(k, s, false)
    for (const [ax, az, g, n, esq] of arcadas(s)) k.en(ax, 0, az, g, () => {
      const m = (n * PASO) / 2
      const [a0, a1] = [esq < 0 ? -m + 1.5 : -m, esq > 0 ? m - 1.5 : m]
      k.tramo('liso', -m, m, 0.1, PB, -0.6, 0, BLANCO_L).tramo('liso', -m, m, PB, PB + 0.26, -1.5, 0.34, CREMA_L).tramo('liso', -m, m, PB + 0.4, PB + 1.2, 0, 0.1, CREMA_L, 'ZzY').tramo('liso', a0, a1, ALTO - 0.4, ALTO, -1.6, -1, CREMA_L).tramo('liso', a0, a1, ALTO, ALTO + 0.75, -1.8, -1.4, ROSA_L)
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * PASO
        q(x, 0.2, 0.03, 3, 3.35, SOMBRA); medioDisco(k, x, 3.55, 0.03, 1.5, 1.5, SOMBRA, 8)
        if (x > a0 + 1 && x < a1 - 1) { q(x, PB + 0.95, -1.47, 1.7, 2.5, CREMA_L); q(x, PB + 0.95, -1.45, 1.3, 2.3, VIDRIO_L) }
      }
    })
  }
  k.en(CENTRO.x, 0, CENTRO.z, 0, () => pabellonLejos(k, q))
}
function pabellonLejos(k: Kit, q: (x: number, y: number, z: number, w: number, h: number, p: Pintura) => void) {
  k.tramo('liso', -AP, AP, 0.1, PB, SAL - 0.1, SAL + 0.01, BLANCO_L, 'Z').tramo('liso', -AP, AP, 0.1, ALTO_C + 0.6, -14, SAL, ROSA_L).tramo('liso', -AP - 0.5, AP + 0.5, ALTO_C - 0.5, ALTO_C, SAL - 0.3, SAL + 0.6, CREMA_L).tramo('liso', -6.4, 6.4, PB, PB + 1.2, SAL, SAL + 0.95, CREMA_L)
  for (const [c, w, a, b] of HUECOS) { q(c, a + 0.1, SAL + 0.02, w, b - a, SOMBRA); medioDisco(k, c, b + 0.1, SAL + 0.01, w / 2 + 0.3, w / 2 + 0.3, CREMA_L, 8); medioDisco(k, c, b + 0.1, SAL + 0.02, w / 2, w / 2, SOMBRA, 8) }
  for (const x of [-8.5, -4.6, 0, 4.6, 8.5]) { q(x, PB + 0.7, SAL + 0.02, 1.85, 2.95, CREMA_L); q(x, PB + 0.7, SAL + 0.04, 1.45, 2.75, VIDRIO_L) }
  for (const x of [-10.75, -6.55, -2.2, 2.2, 6.55, 10.75]) q(x, PB + 0.3, SAL + 0.03, Math.abs(x) < 3 ? 1.4 : 0.62, 5, CREMA_L)
  k.tramo('liso', -2.7, 2.7, ALTO_C, 16.2, FONDO_T - 2.7, FONDO_T + 2.7, ROSA_L).tramo('liso', -2.35, 2.35, 16.2, 26.2, FONDO_T - 2.35, FONDO_T + 2.35, ROSA_L).tramo('liso', -3, 3, 15.8, 16.2, FONDO_T - 3, FONDO_T + 3, CREMA_L).tramo('liso', -3, 3, 24.3, 25, FONDO_T - 3, FONDO_T + 3, CREMA_L)
  for (let i = 0; i < 4; i++) k.en(0, 0, FONDO_T, (i * Math.PI) / 2, () => { q(0, 17.1, 2.37, 2, 2.2, CREMA_L); q(0, 17.1, 2.38, 1.7, 2, SOMBRA); k.con(k.giro(0, 21.85, 2.36, 0, Math.PI / 2), () => k.torno('liso', [[1.2, 0], [1.2, 0.1], [0.001, 0.11]], 0, 0, 0, CREMA_L, 14).torno('liso', [[0.95, 0.12], [0.001, 0.125]], 0, 0, 0, ESFERA, 14)) })
  mastil(k, 0, 25.1, FONDO_T, 7)
}

function resero(k: Kit) {
  k.caja('concrete', 0, 0.38, 0, 6.6, 0.36, 4, PLINTO).caja('concrete', 0, 1.62, 0, 5.2, 2.2, 2.5, PLINTO).caja('liso', 0, 2.8, 0, 4.7, 0.18, 1.7, PATINA)
  for (const y of [1.25, 1.98]) for (const s of [-1, 1]) k.caja('liso', 0, y, s * 1.25, 5.2, 0.025, 0.012, GRIS, s > 0 ? 'Z' : 'z')
  for (const [x, y0] of [[-1.3, 0.56], [1.3, 0.56], [0, 1.26], [-1.3, 1.99], [1.3, 1.99]]) k.caja('liso', x, y0 + 0.34, 1.25, 0.025, 0.7, 0.012, GRIS, 'Z')
  k.caja('liso', 0, 1.62, 1.27, 1.1, 0.6, 0.04, PATINA).caja('liso', -1.75, 1.5, 1.27, 0.6, 0.42, 0.04, PATINA)
  k.en(-0.35, 2.89, 0, Math.PI / 2, () => k.con(new THREE.Matrix4().makeScale(1.3, 1.3, 1.3), () => { caballo(k, PATINA, PATINA, true, 1, 16); jinete(k, { poncho: PATINA, bombacha: PATINA, bota: PATINA, piel: PATINA, sombrero: PATINA, cuero: PATINA }, true) }))
  const rng = seeded(1932)
  for (let i = 0; i < 30; i++) {
    const t = (i / 30) * Math.PI * 2
    const [x, z, r] = [Math.cos(t) * (3.55 + rng() * 0.3), Math.sin(t) * (2.4 + rng() * 0.25), 0.3 + rng() * 0.25]
    k.torno('liso', [[r * 0.6, 0], [r * 0.7, r * 0.5], [r * 0.4, r * 0.95], [0.01, r * 1.05]], x, 0.2, z, MATAS[1], 5, true)
    for (let j = 0; j < 44; j++) k.en(x, 0.2 + r * 0.3, z, j * 2.4, () => k.con(k.giro(0, 0, 0, 0, -1.45 * (j / 44) ** 1.3), () => k.quad('liso', [0, -0.09, r * 0.85], [0.1, 0.02, r], [0, 0.17, r * 1.2], [-0.1, 0.02, r], MATAS[(j * 7 + i) % 3])))
  }
}
const GRIS = pintura('#8f897c', 1)

const FAROLES: readonly P2[] = [[-19, -3], [19, -3], [-14, -23], [16, -23]]
const TIPAS: readonly (readonly [number, number, number])[] = [
  [-30.5, -4, 13], [-30, -13, 14], [-30.5, -22, 12], [-29.5, -31, 14], [30.5, -5, 14], [30, -14, 12], [30.5, -23, 14], [29.5, -31, 13],
  [-19, -33, 13], [20, -33, 13], [-7.5, -11.5, 11], [7.5, -11.5, 12],
]
function* plaza(k: Kit, isla: readonly P2[]): Generator<void> {
  const desde = k.marca()
  k.piso('tiles', isla, 0.2, CEMENTO)
  k.en(...enEstatua, () => resero(k))
  yield
  for (const [x, z] of FAROLES) farolDoble(k, x, z, 0)
  for (const [x, z, h] of TIPAS) k.torno('concrete', [[1.2, 0], [1.2, 0.3], [1, 0.3], [1, 0.24], [0.01, 0.24]], x, 0, z, CEMENTO, 16).arbol(x, z, h, 'tipa')
  const bolardo = (x: number, z: number) => k.torno('liso', [[0.2, 0], [0.24, 0.22], [0.2, 0.42], [0.09, 0.58], [0.001, 0.62]], x, 0.12, z, HIERRO, 8, true)
  for (let z = -1; z > -37; z -= 3) for (const s of [-1, 1]) bolardo(s * 32, z)
  for (const [x, z] of encoger(isla, 0.6)) bolardo(x, z)
  yield
  const p = ([x, z]: P2) => V(x, 3.6, z)
  for (const [a, b] of [[0, 2], [2, 3], [3, 1]]) banderines(k, p(FAROLES[a]), p(FAROLES[b]), 0.7)
  yield
  yield* feria(k, seeded(1986), 0.02)
  yield* k.banoPartes(desde, '#ffb878', (_, y) => 0.22 * Math.exp(-Math.abs(y - 1.5) / 3))
}
const enEstatua = [ESTATUA[0], 0, ESTATUA[1], 0] as const

// The middle of the front line between the two wings, on Av. Lisandro de la Torre. The avenue runs at 45 degrees.
const O = { x: -6052.5, z: 5284.5, giro: -Math.PI / 4 }
/** What a person cannot walk through in the square: the statue, the trunks, the stalls and the horses. */
export const solidosDeMataderos = (): Box[] => {
  const caja = (x: number, z: number, halfWidth: number, halfLen: number, giro = 0): Box => ({ ...alMundo(O, x, z), heading: O.giro + giro, halfWidth, halfLen })
  return [caja(...ESTATUA, 3.4, 2.1), ...TIPAS.map(([x, z]) => caja(x, z, 0.4, 0.4)), ...PUESTOS.map(([x, z, g]) => caja(x, z, 1.45, 0.9, g)), caja(-13.4, -4.8, 0.5, 1.3, 0.7), caja(-18.9, -8.9, 0.5, 1.3, -0.5)]
}

export function mataderos(city: City): Hito {
  const [m, isla] = [manzanaEn(city, -58.497, -34.6625), manzanaEn(city, -58.50001, -34.66243)]
  const [c, s] = [Math.cos(O.giro), Math.sin(O.giro)]
  const local = (b: Block) => contorno(b).map(([x, z]): P2 => { const [dx, dz] = [x - O.x, z - O.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const [borde, ovalo] = [local(m), local(isla)]
  const noche = (x: number, y: number, z: number) => Math.abs(x) > PATIO + ANCHO + 1 || z < -LARGO - 4 ? 0 : 0.36 * Math.exp(-Math.max(0, y - 2.5) / 5) + (Math.abs(x - CENTRO.x) < 3.4 && y > ALTO_C ? 0.32 * Math.exp(-(y - ALTO_C) / 14) : 0)
  return {
    id: 'mataderos', ...O, radio: 100, cercania: 0.6, manzanas: [m, isla],
    luces: [...FAROLES, ESTATUA].map(([x, z]) => ({ ...alMundo(O, x, z), radius: 15, color: '#ffc48a', power: 0.9 })),
    lejos(k) {
      deUna(predio(k, borde, false))
      const desde = k.marca()
      recovaLejos(k)
      k.bano(desde, '#ffb878', noche)
      k.piso('liso', ovalo, 0.2, pintura('#a9a397', 1))
      k.en(...enEstatua, () => {
        k.caja('liso', 0, 1.45, 0, 5.2, 2.5, 2.5, pintura('#a9a397', 1)).caja('liso', -0.4, 4.3, 0, 2.3, 0.9, 0.75, PATINA).caja('liso', -0.4, 5.3, 0, 0.9, 1.3, 0.8, PATINA).caja('liso', 1.1, 4.5, 0, 1.2, 0.5, 0.35, PATINA)
        for (const x of [-1.2, 0.4]) k.caja('liso', x, 3.3, 0, 0.3, 1.2, 0.5, PATINA, 'XxZz')
      })
      for (const [i, [x, z, g]] of PUESTOS.entries()) k.en(x, 0, z, g, () => k.caja('liso', 0, 2.45, 0, 2.9, 0.35, 2.1, TECHOS[i % 4]).caja('liso', 0, 0.55, 0.3, 2.7, 0.75, 0.7, MANTELES[i % 4], 'XxZz'))
      for (const [i, [x, z]] of TIPAS.entries()) copasLejos(k, [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], 1, [], seeded(300 + i))
    },
    *cerca(k) {
      convocar(k, 'mataderos')
      yield* predio(k, borde, true)
      const desde = k.marca()
      yield* recova(k)
      yield* k.banoPartes(desde, '#ffb878', noche)
      yield* plaza(k, ovalo)
    },
    vivo: presentar,
  }
}
