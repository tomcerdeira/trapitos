import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { arqueria, balaustrada, cornisa, encoger, lados, ventana } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { MANTELES, PUESTOS, TECHOS, adentro, banderines, caballo, feria, jinete, vaca } from './mataderosFeria'
import { HIERRO, HIERRO_VERDE, MADERA, MARCO, vidrio } from './paleta'
import { banco } from './parque'
import { cartel, colgante, farolDoble, medioDisco } from './santelmoCalle'
import type { Hito } from './sitios'

const ROSA = pintura('#edb9ad', 1)
const JUNTA = pintura('#94665a', 1)
const CREMA = pintura('#e9e2d3', 0.95)
const MURO = pintura('#f0dcb6', 1)
const PISO = pintura('#8f5f4c', 0.85)
const PUERTA = pintura('#4a2c1b', 0.7)
const PERSIANA = pintura('#7a5230', 0.8)
const BRETE = pintura('#e4dfd3', 0.9)
const CHAPA = pintura('#a8a49a', 0.7, 0.3)
const ESFERA = pintura('#f3eedd', 0.5, 0, '#fff0cc', 2)
const TIERRA = pintura('#a08a6c', 1, 0.35)
const ADOQUIN = pintura('#9b968d', 1)
const CEMENTO = pintura('#b5afa3', 1)
const PLINTO = pintura('#cfc9bb', 0.9)
const PATINA = pintura('#56635a', 0.5, 0.55)
const MATAS = ['#4c6b33', '#3b5729', '#648044'].map((c) => pintura(c, 0.95))
const CELESTE = pintura('#7db4dc', 0.85)
const [RETIRO, SAL, AP, ALA, PASO, VANOS, PB, ALTO, ALTO_C] = [24, 3.5, 11.2, 46.4, 4.4, 8, 5.7, 10.4, 11.8]
const FONDO_T = -3

const juntas = (k: Kit, x0: number, x1: number, y0: number, y1: number, z: number) => { for (let y = y0; y < y1; y += 0.46) k.quad('liso', [x0, y, z + 0.012], [x1, y, z + 0.012], [x1, y + 0.06, z + 0.012], [x0, y + 0.06, z + 0.012], JUNTA) }
/** Raised cream ring over an arch of radius `r`. */
function arquivolta(k: Kit, x: number, y: number, z: number, r: number, g = 0.3, n = 12) {
  const [f, q] = [z + 0.08, r + g]
  const p = (i: number, d: number): [number, number] => [x + Math.cos((i / n) * Math.PI) * d, y + Math.sin((i / n) * Math.PI) * d]
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [p(i, r), p(i, q), p(i + 1, q), p(i + 1, r)]
    k.quad('liso', [...a, f], [...b, f], [...c, f], [...e, f], CREMA).quad('liso', [...b, f], [...b, z], [...c, z], [...c, f], CREMA)
  }
}
/** Arched door or grilled window recessed in the wall, base at `y`. */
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

/** Open gallery: eight arches, long balcony, upper floor set back. `s` is the side. */
function* ala(k: Kit, s: number): Generator<void> {
  const rng = seeded(1900 + s)
  const cx = (s * (AP + ALA)) / 2
  const [x0, x1] = [cx - (VANOS * PASO) / 2, cx + (VANOS * PASO) / 2]
  const arcos = arqueria(k, 'plaster', cx, 0.1, 0, VANOS, PASO, PB, 3, 0.62, ROSA, 3.45)
  yield
  k.tramo('plaster', x0, x1, 0.1, PB, -14, -4.4, MURO, 'Z').tramo('plaster', x0, x1, 0.1, ALTO, -14, -13.9, ROSA, 'z').tramo('plaster', x0, x1, PB, ALTO, -14, -1.5, ROSA, 'Z')
  const lado = s > 0 ? x1 : x0
  k.tramo('plaster', lado - 0.3, lado + 0.3, 0.1, ALTO, -14, -4.4, ROSA, 'XxZ').tramo('plaster', lado - 0.3, lado + 0.3, PB, ALTO, -4.4, -1.5, ROSA, 'XxZ')
  k.tramo('liso', x0, x1, 5, 5.05, -4.4, -0.6, CREMA, 'y').tramo('concrete', x0, x1, PB, PB + 0.12, -1.5, 0.2, CEMENTO, 'Y').tramo('concrete', x0, x1, ALTO, ALTO + 0.05, -14, -1.5, CEMENTO, 'Y')
  juntas(k, x0, x1, PB + 0.35, ALTO - 0.7, -1.5)
  k.quad('liso', [x0, 0.2, -4.385], [x1, 0.2, -4.385], [x1, 1.3, -4.385], [x0, 1.3, -4.385], ROSA)
  yield
  for (const [i, x] of arcos.entries()) {
    arquivolta(k, x, 3.55, 0, 1.5)
    for (const [a, b] of [[x - PASO / 2, x - 1.5], [x + 1.5, x + PASO / 2]]) juntas(k, a, b, 0.75, 3.4, 0)
    juntas(k, x - PASO / 2, x + PASO / 2, 5.4, 5.6, 0)
    abertura(k, x, i % 3 === 1 ? 0.2 : 1.05, -4.37, i % 3 === 1 ? 1.7 : 1.35, i % 3 === 1 ? 2.7 : 1.9, i % 3 !== 1, vidrio(rng, 0.8))
    arquivolta(k, x, i % 3 === 1 ? 2.9 : 2.95, -4.37, i % 3 === 1 ? 0.85 : 0.675, 0.2, 8)
    ventanaAlta(k, x, PB + 0.95, -1.5, i, rng)
    if (i % 2 === 0) colgante(k, x, 5, -2.4, 3.7, 0.2)
    if (i % 2) yield
  }
  for (let i = 0; i <= VANOS; i++) { const x = x0 + i * PASO; const [a, b] = [Math.max(x0, x - 0.7), Math.min(x1, x + 0.7)]; k.tramo('liso', a - 0.04, b + 0.04, 3.4, 3.58, -0.66, 0.1, CREMA).tramo('liso', a - 0.05, b + 0.05, 0.1, 0.62, -0.68, 0.06, CEMENTO) }
  yield
  k.tramo('liso', x0, x1, PB - 0.05, PB + 0.1, -0.3, 0.16, CREMA).tramo('liso', x0, x1, PB + 0.1, PB + 0.26, -0.3, 0.34, CREMA)
  mensulas(k, x0, x1, PB - 0.14, 0, 1.1)
  balaustrada(k, x0, x1, PB + 0.26, 0.08, CREMA, 0.95)
  cornisa(k, x0, x1, ALTO - 0.5, -1.5, 0.55, 0.55, CREMA)
  mensulas(k, x0, x1, ALTO - 0.62, -1.5)
  antepecho(k, x0, x1, ALTO + 0.05, -1.4)
  yield
}

const pilastra = (k: Kit, x: number, z: number, y0: number, y1: number, w = 0.62) => k.tramo('liso', x - w / 2, x + w / 2, y0, y1, z, z + 0.16, CREMA, 'XxZ').tramo('liso', x - w / 2 - 0.08, x + w / 2 + 0.08, y0, y0 + 0.35, z, z + 0.24, CREMA).tramo('liso', x - w / 2 - 0.1, x + w / 2 + 0.1, y1 - 0.34, y1 - 0.08, z, z + 0.28, CREMA)
const HUECOS = [[0, 2, 0.02, 3.3], [-4.1, 2.7, 0.02, 3.1], [4.1, 2.7, 0.02, 3.1], [-8.5, 1.35, 1.1, 3.1], [8.5, 1.35, 1.1, 3.1]] as const

function* pabellon(k: Kit): Generator<void> {
  const rng = seeded(1899)
  const forma = new THREE.Shape([[-AP, 0], [AP, 0], [AP, PB], [-AP, PB]].map(([a, b]) => new THREE.Vector2(a, b)))
  for (const [c, w, a, b] of HUECOS) { const h = new THREE.Path(); h.moveTo(c - w / 2, a).lineTo(c - w / 2, b).absarc(c, b, w / 2, Math.PI, 0, true).lineTo(c + w / 2, a).closePath(); forma.holes.push(h) }
  k.recorte('plaster', forma, 0.6, 0, 0.1, SAL - 0.6, ROSA, 12)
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

/** Slim clock tower with a flat top, about 27 m. */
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
  const x = AP + PASO * 1.5
  k.caja('liso', x, 4.55, 0.3, 4.4, 1.2, 0.08, HIERRO).caja('liso', x, 4.55, 0.33, 4.3, 1.1, 0.06, CREMA, 'Z')
  cartel(k, 'MUSEO CRIOLLO', x, 4.62, 0.37, 0.34, HIERRO)
  cartel(k, 'DE LOS CORRALES', x, 4.13, 0.37, 0.29, HIERRO)
  rueda(k, x - 5.2, -4.1, 0.75, 0); rueda(k, x + 4.6, -4.1, 0.62, 0)
  k.en(x + 6.4, 0.24, -3.2, 0.5, () => { for (const y of [0.12, 0.6, 1.08]) k.caja('liso', 0, y, 0, 1.7, 0.09, 0.05, HIERRO_VERDE); for (const s of [-0.82, 0, 0.82]) k.caja('liso', s, 0.6, 0, 0.09, 1.2, 0.06, HIERRO_VERDE); k.barra('liso', V(-0.8, 0.14, 0), V(0, 1.06, 0), 0.06, HIERRO_VERDE).barra('liso', V(0.8, 0.14, 0), V(0, 1.06, 0), 0.06, HIERRO_VERDE) })
  mastil(k, AP + PASO * 2.5 - 0.1, PB + 0.3, 0.5, 5)
}
function* recova(k: Kit): Generator<void> { yield* ala(k, -1); yield* ala(k, 1); yield* pabellon(k); torre(k); yield; museo(k) }

const [ROSA_L, SOMBRA, VIDRIO_L] = ['#ba8e82', '#4c3a33', '#54433a'].map((c) => pintura(c, 1))
const CREMA_L = pintura('#dcd4c5', 1)
function recovaLejos(k: Kit) {
  const q = (x: number, y: number, z: number, w: number, h: number, p: Pintura) => k.quad('liso', [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], p)
  for (const s of [-1, 1]) {
    const cx = (s * (AP + ALA)) / 2
    k.tramo('liso', cx - 17.6, cx + 17.6, 0.1, PB, -14, 0, ROSA_L).tramo('liso', cx - 17.6, cx + 17.6, PB, ALTO + 0.6, -14, -1.5, ROSA_L).tramo('liso', cx - 17.6, cx + 17.6, PB, PB + 0.26, -1.5, 0.34, CREMA_L).tramo('liso', cx - 17.6, cx + 17.6, PB + 0.4, PB + 1.2, 0, 0.1, CREMA_L, 'ZzY').tramo('liso', cx - 17.6, cx + 17.6, ALTO - 0.4, ALTO, -1.5, -1, CREMA_L)
    for (let i = 0; i < VANOS; i++) { const x = cx + (i - 3.5) * PASO; q(x, 0.2, 0.03, 3, 3.35, SOMBRA); medioDisco(k, x, 3.55, 0.02, 1.8, 1.8, CREMA_L, 8); medioDisco(k, x, 3.55, 0.03, 1.5, 1.5, SOMBRA, 8); q(x, PB + 0.95, -1.47, 1.7, 2.5, CREMA_L); q(x, PB + 0.95, -1.45, 1.3, 2.3, VIDRIO_L) }
  }
  k.tramo('liso', -AP, AP, 0.1, ALTO_C + 0.6, -14, SAL, ROSA_L).tramo('liso', -AP - 0.5, AP + 0.5, ALTO_C - 0.5, ALTO_C, SAL - 0.3, SAL + 0.6, CREMA_L).tramo('liso', -6.4, 6.4, PB, PB + 1.2, SAL, SAL + 0.95, CREMA_L)
  for (const [c, w, a, b] of HUECOS) { q(c, a + 0.1, SAL + 0.02, w, b - a, SOMBRA); medioDisco(k, c, b + 0.1, SAL + 0.01, w / 2 + 0.3, w / 2 + 0.3, CREMA_L, 8); medioDisco(k, c, b + 0.1, SAL + 0.02, w / 2, w / 2, SOMBRA, 8) }
  for (const x of [-8.5, -4.6, 0, 4.6, 8.5]) { q(x, PB + 0.7, SAL + 0.02, 1.85, 2.95, CREMA_L); q(x, PB + 0.7, SAL + 0.04, 1.45, 2.75, VIDRIO_L) }
  for (const x of [-10.75, -6.55, -2.2, 2.2, 6.55, 10.75]) q(x, PB + 0.3, SAL + 0.03, Math.abs(x) < 3 ? 1.4 : 0.62, 5, CREMA_L)
  k.tramo('liso', -2.7, 2.7, ALTO_C, 16.2, FONDO_T - 2.7, FONDO_T + 2.7, ROSA_L).tramo('liso', -2.35, 2.35, 16.2, 26.2, FONDO_T - 2.35, FONDO_T + 2.35, ROSA_L).tramo('liso', -3, 3, 15.8, 16.2, FONDO_T - 3, FONDO_T + 3, CREMA_L).tramo('liso', -3, 3, 24.3, 25, FONDO_T - 3, FONDO_T + 3, CREMA_L)
  for (let i = 0; i < 4; i++) k.en(0, 0, FONDO_T, (i * Math.PI) / 2, () => { q(0, 17.1, 2.37, 2, 2.2, CREMA_L); q(0, 17.1, 2.38, 1.7, 2, SOMBRA); k.con(k.giro(0, 21.85, 2.36, 0, Math.PI / 2), () => k.torno('liso', [[1.2, 0], [1.2, 0.1], [0.001, 0.11]], 0, 0, 0, CREMA_L, 14).torno('liso', [[0.95, 0.12], [0.001, 0.125]], 0, 0, 0, ESFERA, 14)) })
  mastil(k, 0, 25.1, FONDO_T, 7)
}

/** El Resero: the tired horse walks with its head low, the rider wears a long poncho. */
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

function* corrales(k: Kit, pts: readonly P2[], fino: boolean): Generator<void> {
  const rng = seeded(1901)
  const [xs, zs] = [pts.map((p) => p[0]), pts.map((p) => p[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  for (let x = x0; x < x1; x += 16) for (let z = z0; z < z1; z += 16) {
    if (![[0, 0], [15, 0], [0, 15], [15, 15]].every(([a, b]) => adentro(pts, x + a, z + b, 11))) continue
    if (Math.round((x - x0) / 16) % 4 === 1) { k.tramo(fino ? 'chapa' : 'liso', x + 1, x + 15, 5, 5.25, z, z + 16, CHAPA); if (fino) for (const [a, b] of [[1.5, 0.5], [14.5, 0.5]]) k.caja('liso', x + a, 2.6, z + b, 0.22, 5, 0.22, BRETE); continue }
    if (!fino) continue
    for (const y of [0.6, 1, 1.4]) k.caja('liso', x + 8, y, z, 16, 0.14, 0.06, BRETE).caja('liso', x, y, z + 8, 0.06, 0.14, 16, BRETE)
    for (let i = 0; i < 4; i++) k.caja('liso', x + i * 4, 0.9, z, 0.16, 1.7, 0.16, BRETE).caja('liso', x, 0.9, z + i * 4, 0.16, 1.7, 0.16, BRETE)
    if (rng() < 0.22) for (let i = 0; i < 5; i++) vaca(k, rng, x + 3 + (i % 3) * 4.6 + rng() * 1.5, z + 4 + Math.floor(i / 3) * 6 + rng() * 2)
    yield
  }
}

const FAROLES: readonly P2[] = [[-36, -18], [-12, -18], [12, -18], [36, -18]]
const ARBOLES: readonly P2[] = [[-33, -10], [-16.5, -14], [16.5, -14], [33, -10]]
function* plaza(k: Kit, libre: (x: number, z: number) => boolean): Generator<void> {
  k.en(0, 0, -9, 0, () => resero(k))
  yield
  for (const [x, z] of FAROLES) farolDoble(k, x, z, 0.2)
  for (const [x, z] of ARBOLES) { k.torno('concrete', [[1.55, 0.2], [1.55, 0.72], [1.3, 0.72], [1.3, 0.6], [0.01, 0.6]], x, 0, z, CEMENTO, 20).arbol(x, z, 9, 'tipa'); banco(k, x + 3.4, z - 0.5, 0, 0.2) }
  for (let x = -45; x <= 45; x += 3) if (libre(x, -1)) k.torno('liso', [[0.2, 0], [0.24, 0.22], [0.2, 0.42], [0.09, 0.58], [0.001, 0.62]], x, 0.18, -1, HIERRO, 8, true)
  yield
  const desde = k.marca()
  const palos: readonly P2[] = [[-31, -2], [-16, -2], [16, -2], [31, -2]]
  for (const [x, z] of palos) k.tubo('liso', V(x, 0.2, z), V(x, 4.6, z), 0.05, HIERRO_VERDE, 6)
  const p = ([x, z]: P2, y: number) => V(x, y, z)
  for (const [a, b] of [[palos[0], palos[1]], [palos[2], palos[3]]]) banderines(k, p(a, 4.5), p(b, 4.5), 0.7)
  for (const [i, f] of FAROLES.entries()) banderines(k, p(palos[i], 4.5), p(f, 3.6), 0.6)
  yield
  yield* feria(k, seeded(1986), 0.2, libre)
  yield* k.banoPartes(desde, '#ffb878', (_, y) => 0.22 * Math.exp(-Math.abs(y - 1.5) / 3))
}

export function mataderos(city: City): Hito {
  const m = manzanaEn(city, -58.503, -34.6585)
  const mundo = contorno(m)
  const frente = lados(mundo).map((l) => ({ l, d: Math.hypot(l.x + 6330, l.z - 4770) })).sort((a, b) => a.d - b.d)[0].l
  const o = { x: frente.x - Math.cos(frente.giro) * 55, z: frente.z + Math.sin(frente.giro) * 55, giro: frente.giro }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = mundo.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const atras: P2[] = encoger(borde, 0.5).map(([x, z]) => [x, Math.min(z, -RETIRO - 26)])
  const noche = (x: number, y: number, z: number) => Math.abs(x) > ALA + 1 || z < -RETIRO - 6 ? 0 : 0.36 * Math.exp(-Math.max(0, y - 2.5) / 5) + (Math.abs(x) < 3.4 && y > ALTO_C ? 0.32 * Math.exp(-(y - ALTO_C) / 14) : 0)
  return {
    id: 'mataderos', ...o, radio: 190, manzanas: [m],
    luces: [...FAROLES, [0, -8] as const].map(([x, z]) => ({ x: o.x + c * x + s * z, z: o.z - s * x + c * z, radius: 15, color: '#ffc48a', power: 0.9 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#9a8a70', 1)).tramo('liso', -60, 60, 0.18, 0.2, -RETIRO, -1, pintura('#77736c', 1), 'Y')
      const desde = k.marca()
      k.en(0, 0, -RETIRO, 0, () => recovaLejos(k))
      k.bano(desde, '#ffb878', noche)
      deUna(corrales(k, atras, false))
      k.caja('liso', 0, 1.45, -9, 5.2, 2.5, 2.5, pintura('#a9a397', 1)).caja('liso', -0.4, 4.3, -9, 2.3, 0.9, 0.75, PATINA).caja('liso', -0.4, 5.3, -9, 0.9, 1.3, 0.8, PATINA).caja('liso', 1.1, 4.5, -9, 1.2, 0.5, 0.35, PATINA)
      for (const [i, x] of PUESTOS.entries()) if (adentro(borde, x, -3, 0.6)) k.caja('liso', x, 2.45, -4.5, 2.9, 0.35, 2.1, TECHOS[i % 4]).caja('liso', x, 0.55, -4.2, 2.7, 0.75, 0.7, MANTELES[i % 4], 'XxZz')
      for (const x of [-1.2, 0.4]) k.caja('liso', x, 3.3, -9, 0.3, 1.2, 0.5, PATINA, 'XxZz')
    },
    *cerca(k) {
      const libre = (x: number, z: number) => adentro(borde, x, z, 0.6)
      k.piso('campo', borde, 0.17, TIERRA).tramo('cobble', -60, 60, 0.16, 0.2, -RETIRO + 0.2, 0, ADOQUIN, 'Y').tramo('tiles', -47, 47, 0.18, 0.24, -RETIRO - 4.4, -RETIRO + 1.2, PISO, 'YZ')
      const desde = k.marca()
      yield* k.enPartes(0, 0, -RETIRO, 0, recova(k))
      yield* k.banoPartes(desde, '#ffb878', noche)
      yield* plaza(k, libre)
      yield* corrales(k, atras, true)
    },
  }
}
