import { Color } from 'three'
import type { Rng } from '../../rules'
import { type Kit, type P2, type Pintura, pintura } from './kit'
import { VIDRIO } from './paleta'

type Uso = 'casa' | 'oficina' | 'resto'
/** Un ambiente ocupa una o varias ventanas vecinas con la misma lámpara. */
interface Ambiente { uso: Uso; color: string; fuerza: number }
export type Cuarto = Ambiente | null

const CASA = ['#ffb35c', '#ffc27a', '#ff9d48', '#ffd6a0', '#ffcf8e', '#ffe6c8']
const OFICINA = ['#e6efff', '#fff1dc', '#d4e6ff']
const RESTO = ['#ffa347', '#ffb861', '#ff8f3c']
const SOMBRA = pintura('#0d1114', 0.3)
const TELAS = ['#6d655a', '#7a6a58', '#5b6066', '#6e4f45']
const uno = <T>(rng: Rng, l: readonly T[]): T => l[Math.floor(rng() * l.length)]

function ambiente(rng: Rng, uso: Uso): Ambiente {
  if (uso === 'resto') return { uso, color: uno(rng, RESTO), fuerza: 1.5 + rng() * 0.7 }
  if (uso === 'oficina') return { uso, color: uno(rng, OFICINA), fuerza: 0.6 + rng() * 0.5 }
  return { uso, color: uno(rng, CASA), fuerza: 0.3 + rng() ** 1.6 * 1.2 }
}

/** Qué ventanas están prendidas en un piso: entre un cuarto y un tercio, en grupos. */
export function cuartos(rng: Rng, n: number, piso: number): Cuarto[] {
  const l: Cuarto[] = []
  const vida = piso ? 0.16 + rng() * 0.2 : 0.34
  while (l.length < n) {
    const largo = piso ? 1 + Math.floor(rng() * 3) : 3 + Math.floor(rng() * 3)
    const a = rng() < vida ? ambiente(rng, piso ? (rng() < 0.22 ? 'oficina' : 'casa') : 'resto') : null
    for (let i = 0; i < largo && l.length < n; i++) l.push(a && { ...a, fuerza: a.fuerza * (0.75 + rng() * 0.4) })
  }
  return l
}

interface Hueco { x: number; y: number; w: number; h: number }
/** Cada recorte va medio milímetro delante del anterior para que no parpadeen. */
let capa = 0
const frente = () => 0.034 + 0.0005 * capa++

/** Pared del fondo: más clara arriba y alrededor de la lámpara. */
function fondo(k: Kit, v: Hueco, a: Ambiente, foco: number) {
  const [o, nx, ny] = [k.malla('liso'), 4, 4]
  const base = o.nv
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const [s, t] = [i / nx, j / ny]
    const luz = 0.12 + 0.3 * t * t + 0.95 * Math.exp(-((s - foco) ** 2) * 7 - (t - 0.72) ** 2 * 5)
    k.vert(o, v.x + (s - 0.5) * v.w, v.y + t * v.h, 0.03, 0, 0, 1, s, t, pintura('#14191b', 0.08, 0, a.color, a.fuerza * luz))
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = base + j * (nx + 1) + i
    o.tri(q, q + 1, q + nx + 2)
    o.tri(q, q + nx + 2, q + nx + 1)
  }
}
/** Recorte plano delante del fondo, en fracciones del hueco y metros de alto. */
function plano(k: Kit, v: Hueco, x: number, y: number, w: number, h: number, p: Pintura, arriba = w) {
  const [y0, y1, borde] = [v.y + y, v.y + Math.min(v.h, y + h), v.w / 2]
  const X = (q: number) => v.x + Math.max(-borde, Math.min(borde, x * borde + q))
  const z = frente()
  k.quad('liso', [X(-w / 2), y0, z], [X(w / 2), y0, z], [X(arriba / 2), y1, z], [X(-arriba / 2), y1, z], p)
}
/** Contorno de una persona en metros: mitad derecha, de abajo hacia arriba. */
const SENTADA: P2[] = [[0.17, 0], [0.2, 0.18], [0.21, 0.4], [0.15, 0.53], [0.06, 0.57], [0.055, 0.62], [0.095, 0.68], [0.11, 0.76], [0.09, 0.84], [0.045, 0.885], [0, 0.895]]
const PARADA: P2[] = [[0.1, 0], [0.14, 0.75], [0.17, 0.95], [0.16, 1.1], [0.23, 1.3], [0.18, 1.42], [0.06, 1.47], [0.055, 1.52], [0.09, 1.58], [0.105, 1.65], [0.085, 1.73], [0.04, 1.77], [0, 1.78]]
/** Silueta con un filo de luz de lámpara arriba. */
function gente(k: Kit, v: Hueco, x: number, piso: number, perfil: P2[], a: Ambiente, mira = 0) {
  const o = k.malla('liso')
  const [cx, y0, base, alto] = [v.x + x * (v.w / 2), v.y + piso, o.nv, perfil[perfil.length - 1][1]]
  const z = frente()
  for (const [w, y] of perfil) for (const s of [-1, 1]) {
    const t = y / alto
    const px = Math.min(v.x + v.w / 2, Math.max(v.x - v.w / 2, cx + s * w + mira * t * t * 0.1))
    k.vert(o, px, y0 + y, z, 0, 0, 1, 0, 0, pintura('#0d1114', 0.4, 0, a.color, a.fuerza * (0.015 + 0.08 * t * t)))
  }
  for (let i = 0; i < perfil.length - 1; i++) {
    const q = base + i * 2
    o.tri(q, q + 1, q + 3)
    o.tri(q, q + 3, q + 2)
  }
}
const PLIEGUES = [0.36, 0.2, 0.3, 0.15, 0.33, 0.18]
function cortina(k: Kit, v: Hueco, rng: Rng, a: Cuarto) {
  const tela = uno(rng, TELAS)
  const p = (q: number) => pintura(new Color(tela).multiplyScalar(q * 1.1), 0.3, 0, a?.color, a ? a.fuerza * q : 0)
  if (rng() < 0.3) {
    const tablas = Math.round((v.h * (0.2 + rng() * 0.5)) / 0.12)
    for (let i = 0; i < tablas; i++) plano(k, v, 0, v.h - (i + 1) * 0.12, v.w, 0.12, p(i % 2 ? 0.3 : 0.22))
    return
  }
  const [lado, w] = [rng() < 0.5 ? -1 : 1, 0.07 + rng() * 0.07]
  for (const s of rng() < 0.6 ? [-1, 1] : [lado]) PLIEGUES.forEach((q, i) => plano(k, v, s * (1 - (w * 2 * (i + 0.5)) / v.w), 0, w, v.h, p(q)))
}
function mesa(k: Kit, v: Hueco, rng: Rng, a: Ambiente, x: number) {
  const [mantel, copa] = [pintura('#4a4540', 0.6, 0, a.color, a.fuerza * 0.62), pintura('#2a2c2a', 0.2, 0, a.color, a.fuerza * 1.5)]
  for (const s of [-1, 1]) {
    const lado = x + s * 0.38
    plano(k, v, lado + s * 0.13, 0, 0.035, 0.98, SOMBRA)
    plano(k, v, lado + s * 0.06, 0.42, 0.26, 0.05, SOMBRA)
    if (rng() < 0.75) gente(k, v, lado, 0.44, SENTADA, a, -s)
    plano(k, v, x + s * 0.13, 0.75, 0.025, 0.1, copa); plano(k, v, x + s * 0.13, 0.83, 0.05, 0.08, copa, 0.07)
  }
  plano(k, v, x, 0.5, 0.78, 0.25, mantel, 0.7)
  plano(k, v, x, 0, 0.07, 0.5, SOMBRA)
  if (rng() < 0.6) { plano(k, v, x, 0.75, 0.075, 0.2, SOMBRA); plano(k, v, x, 0.95, 0.03, 0.1, SOMBRA) }
}
/** Pared del fondo del salón: estantes con botellas o cuadros colgados. */
function salon(k: Kit, v: Hueco, rng: Rng, a: Ambiente) {
  const tono = (c: string, q: number) => pintura(c, 0.6, 0, a.color, a.fuerza * q)
  plano(k, v, 0, 0, v.w, 1.02, tono('#2a1a10', 0.16)); plano(k, v, 0, 1.02, v.w, 0.05, tono('#3a2616', 0.5))
  if (rng() < 0.5) {
    for (const y of [1.28, 1.62]) {
      plano(k, v, 0, y, 2.2, 0.035, SOMBRA)
      for (let i = 0; i < 17; i++) if (rng() < 0.85) { const h = 0.16 + rng() * 0.1; plano(k, v, (-1 + i * 0.125) / 1.45, y + 0.035, 0.065, h, pintura('#1c2a1e', 0.2, 0, uno(rng, ['#ff9a3c', '#9fc46a', '#ffcf7a', '#d2542a']), a.fuerza * (0.12 + rng() * 0.4)), 0.035) }
    }
  } else for (const x of [-0.62, -0.05, 0.55]) { const [w, h] = [0.4 + rng() * 0.25, 0.35 + rng() * 0.2]; plano(k, v, x, 1.3, w, h, SOMBRA); plano(k, v, x, 1.34, w - 0.08, h - 0.08, tono(uno(rng, ['#5a3a2a', '#31465a', '#5c5230']), 0.45)) }
}
function resto(k: Kit, v: Hueco, rng: Rng, a: Ambiente) {
  const bombita = pintura('#6b6250', 0.4, 0, a.color, 9)
  salon(k, v, rng, a)
  if (rng() < 0.5) gente(k, v, rng() * 0.2 - 0.1, 0.05, PARADA, a)
  for (const x of [-0.5, 0.5]) {
    mesa(k, v, rng, a, x)
    plano(k, v, x, v.h * 0.78, 0.015, v.h * 0.22, SOMBRA); plano(k, v, x, v.h * 0.73, 0.34, 0.15, SOMBRA, 0.08); plano(k, v, x, v.h * 0.73 - 0.05, 0.2, 0.05, bombita)
  }
}
function oficina(k: Kit, v: Hueco, rng: Rng, a: Ambiente) {
  const tubo = pintura('#f4f8ff', 0.4, 0, a.color, 4)
  for (const x of [-0.5, 0.5]) plano(k, v, x, v.h - 0.34, 1, 0.06, tubo)
  plano(k, v, rng() - 0.5, 0, 1.5, 1.02, SOMBRA)
  plano(k, v, rng() - 0.5, 1.02, 0.55, 0.34, SOMBRA)
  if (rng() < 0.4) gente(k, v, rng() - 0.5, 0.62, SENTADA, a)
}
function casa(k: Kit, v: Hueco, rng: Rng, a: Ambiente, foco: number) {
  plano(k, v, foco * 2 - 1, v.h * 0.62, 0.42, 0.26, pintura('#ffe9c4', 0.6, 0, a.color, a.fuerza * 3.2), 0.24)
  if (rng() < 0.5) plano(k, v, rng() - 0.5, 0, 0.8, 1.2 + rng() * 0.7, SOMBRA)
  if (rng() < 0.22) gente(k, v, rng() - 0.5, 0.1, PARADA, a)
  if (rng() < 0.65) cortina(k, v, rng, a)
}

/** Vidrio con su interior a contraluz; de día queda oscuro. */
export function interior(k: Kit, v: Hueco, a: Cuarto, rng: Rng) {
  capa = 0
  if (!a) {
    k.quad('liso', [v.x - v.w / 2, v.y, 0.03], [v.x + v.w / 2, v.y, 0.03], [v.x + v.w / 2, v.y + v.h, 0.03], [v.x - v.w / 2, v.y + v.h, 0.03], VIDRIO)
    if (rng() < 0.3) cortina(k, v, rng, null)
    return
  }
  const foco = 0.25 + rng() * 0.5
  fondo(k, v, a, foco)
  if (a.uso === 'resto') resto(k, v, rng, a)
  else if (a.uso === 'oficina') oficina(k, v, rng, a)
  else casa(k, v, rng, a, foco)
}
/** Centros de los restaurantes de la planta baja, en metros a lo largo de la cara. */
export function restos(fila: readonly Cuarto[], ancho: number): number[] {
  const centros: number[] = []
  for (let i = 0; i < fila.length; i++) {
    if (!fila[i]) continue
    const desde = i
    while (fila[i + 1]) i++
    centros.push(-ancho / 2 + (ancho * ((desde + i) / 2 + 0.5)) / fila.length)
  }
  return centros
}
/** La misma ventana vista de lejos: solo el promedio de su luz. */
export const destello = (a: Ambiente): Pintura => pintura('#33302e', 0.3, 0.2, a.color, a.fuerza * 0.5)
