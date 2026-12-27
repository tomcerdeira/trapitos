import type { Vector3 } from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { toMeters } from '../city'
import { cajon, viguita } from './hierros'
import { type Kit, V, pintura } from './kit'
import { HORMIGON, MADERA, vidrio } from './paleta'
import type { Hito } from './sitios'

const HIERRO = pintura('#66727f', 0.6, 0.2)
const OXIDO = pintura('#6b4a36', 0.85, 0.2)
const FAROL = pintura('#fff0d0', 0.4, 0, '#ffcf8a', 8)
const LADRILLO = pintura('#8c4a35', 0.9)
const TORRE = 43
const TABLERO = 42
const CORDON = TABLERO + 0.8
const ANCHO = 9.2
const PUNTAS = 52
/** The truss has its full panels between the two towers; past them the top chord drops to the deck. */
const PANOS = 12
const NIVELES = [1.6, 8.6, 15.2, 21.4, 27.2, 32.6, 37.6, TABLERO]
const arriba = (x: number) => 47.4 + 3.8 * (1 - (x / TORRE) ** 2)

function* torre(k: Kit, x: number, fino: boolean): Generator<void> {
  for (const j of [-1, 1]) yield* pilar(k, x, j, fino)
  const dentro = (y: number) => { const t = y / TABLERO; return 2.9 - t * 0.7 + (t - 1) * 0.6 }
  for (const i of [-1, 1]) {
    const p = (y: number, j: number) => V(x + i * (5.2 - (y / TABLERO) * 3.6), y, j * dentro(y))
    for (let q = 2; q < NIVELES.length - 1; q++) {
      const [y0, y1] = [NIVELES[q], NIVELES[q + 1]]
      k.barra('liso', p(y1, -1), p(y1, 1), 0.34, HIERRO, 0.5).barra('liso', p(y0, -1), p(y1, 1), 0.2, HIERRO).barra('liso', p(y0, 1), p(y1, -1), 0.2, HIERRO)
    }
  }
  yield
}

/** One of the two lattice legs on each bank. */
function* pilar(k: Kit, x: number, lado: number, fino: boolean): Generator<void> {
  const p = (y: number, i: number, j: number) => { const t = y / TABLERO; return V(x + i * (5.2 - t * 3.6), y, lado * (5.8 - t * 1.2) + j * (2.9 - t * 1.9)) }
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    if (fino) cajon(k, p(1.6, i, j), p(TABLERO, i, j), 0.62, HIERRO, 1.5)
    else k.barra('liso', p(1.6, i, j), p(TABLERO, i, j), 0.62, HIERRO)
    const q = p(0, i, j)
    k.tubo(fino ? 'concrete' : 'liso', V(q.x, -5, q.z), V(q.x, 1.6, q.z), 1.4, HORMIGON, fino ? 18 : 8, 1.4, true)
    if (fino) k.caja('liso', q.x, 1.7, q.z, 1.5, 0.3, 1.5, HIERRO)
    yield
  }
  k.caja(fino ? 'concrete' : 'liso', x, -2.2, lado * 5.8, 10.4, 5.4, 6.4, HORMIGON)
  const cruz = (a: Vector3, b: Vector3) => (fino ? viguita(k, a, b, 0.36, HIERRO, 1.2) : k.barra('liso', a, b, 0.22, HIERRO))
  for (let q = 0; q < NIVELES.length - 1; q++) {
    const [y0, y1] = [NIVELES[q], NIVELES[q + 1]]
    for (const s of [-1, 1]) {
      cruz(p(y0, -1, s), p(y1, 1, s)); cruz(p(y0, 1, s), p(y1, -1, s))
      k.barra('liso', p(y1, -1, s), p(y1, 1, s), 0.3, HIERRO)
      yield
      cruz(p(y0, s, -1), p(y1, s, 1)); cruz(p(y0, s, 1), p(y1, s, -1))
      k.barra('liso', p(y1, s, -1), p(y1, s, 1), 0.3, HIERRO)
      yield
    }
  }
}

function roblones(k: Kit, c: Vector3, lado: number) {
  k.caja('liso', c.x, c.y, c.z + lado * 0.05, 1.05, 1.05, 0.05, HIERRO)
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) === 2 || Math.abs(j) === 2) k.caja('liso', c.x + i * 0.2, c.y + j * 0.2, c.z + lado * 0.09, 0.055, 0.055, 0.035, HIERRO)
}

function* tablero(k: Kit, fino: boolean): Generator<void> {
  const xs = Array.from({ length: PANOS + 1 }, (_, i) => -TORRE + (i * TORRE * 2) / PANOS)
  const nudos = [V(-PUNTAS, CORDON + 0.8, 0), ...xs.map((x) => V(x, arriba(x), 0)), V(PUNTAS, CORDON + 0.8, 0)]
  const en = (v: Vector3, z: number) => V(v.x, v.y, z)
  for (const z of [-ANCHO / 2, ANCHO / 2]) {
    const lado = Math.sign(z)
    k.caja('liso', 0, CORDON, z, PUNTAS * 2, 1.6, 0.5, HIERRO)
    k.caja('liso', 0, CORDON - 0.55, z + lado * 1.1, PUNTAS * 2, 0.14, 1.7, HIERRO)
    nudos.slice(1).forEach((b, i) => k.barra('liso', en(nudos[i], z), en(b, z), 0.62, HIERRO, 0.7))
    yield
    for (const [i, x] of xs.entries()) {
      const pie = V(x, CORDON + 0.6, z)
      const cima = V(x, arriba(x), z)
      if (fino) viguita(k, pie, cima, 0.62, HIERRO, 0.7)
      else k.barra('liso', pie, cima, 0.4, HIERRO)
      if (fino) { roblones(k, V(x, CORDON + 0.1, z + lado * 0.24), lado); roblones(k, V(x, arriba(x) - 0.1, z + lado * 0.3), lado) }
      yield
      if (i === PANOS) break
      // The solid diagonals climb toward the middle; the light ones cross them.
      const x1 = xs[i + 1]
      const sube = i < PANOS / 2
      const [bajo, alto] = sube ? [x, x1] : [x1, x]
      k.barra('liso', V(bajo, CORDON + 0.6, z), V(alto, arriba(alto), z), 0.45, HIERRO, 0.5)
      if (fino) viguita(k, V(alto, CORDON + 0.6, z), V(bajo, arriba(bajo), z), 0.4, HIERRO, 0.9)
      else k.barra('liso', V(alto, CORDON + 0.6, z), V(bajo, arriba(bajo), z), 0.16, HIERRO)
      yield
    }
  }
  for (const [i, x] of xs.entries()) {
    k.barra('liso', V(x, arriba(x), -ANCHO / 2), V(x, arriba(x), ANCHO / 2), 0.26, HIERRO, 0.4).barra('liso', V(x, CORDON - 0.4, -ANCHO / 2), V(x, CORDON - 0.4, ANCHO / 2), 0.3, HIERRO, 0.7)
    if (i === PANOS) break
    const x1 = xs[i + 1]
    k.barra('liso', V(x, arriba(x), -ANCHO / 2), V(x1, arriba(x1), ANCHO / 2), 0.14, HIERRO).barra('liso', V(x, arriba(x), ANCHO / 2), V(x1, arriba(x1), -ANCHO / 2), 0.14, HIERRO)
    if (fino) k.barra('liso', V(x, CORDON - 0.4, -ANCHO / 2), V(x1, CORDON - 0.4, ANCHO / 2), 0.12, HIERRO).barra('liso', V(x, CORDON - 0.4, ANCHO / 2), V(x1, CORDON - 0.4, -ANCHO / 2), 0.12, HIERRO)
  }
  yield
  for (const z of [-2.2, 2.2]) k.barra('liso', V(-PUNTAS, TABLERO - 0.3, z), V(PUNTAS, TABLERO - 0.3, z), 0.3, HIERRO, 0.6)
  for (const x of [-PUNTAS, PUNTAS]) k.caja('liso', x, CORDON - 0.3, 0, 1.6, 0.9, ANCHO + 3.8, HIERRO)
  if (!fino) return
  const pasos = 60
  for (const lado of [-1, 1]) {
    const z = lado * (ANCHO / 2 + 1.9)
    for (const y of [0.55, 1.05]) k.barra('liso', V(-PUNTAS, CORDON - 0.5 + y, z), V(PUNTAS, CORDON - 0.5 + y, z), 0.05, HIERRO)
    for (let i = 0; i <= pasos; i++) {
      const x = -PUNTAS + (PUNTAS * 2 * i) / pasos
      k.barra('liso', V(x, CORDON - 0.5, z), V(x, CORDON + 0.55, z), 0.05, HIERRO).barra('liso', V(x, CORDON - 0.75, lado * (ANCHO / 2)), V(x, CORDON - 0.65, z), 0.12, HIERRO, 0.2)
      if (i % 15 === 14) yield
    }
  }
}

/** Winch house on the La Boca bank, on its own steel legs beside the tower. */
function casilla(k: Kit, fino: boolean) {
  const [x, y] = [-53, 10.4]
  k.caja('liso', x, y, 0, 7.6, 0.4, 10.4, HIERRO)
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.barra('liso', V(x + i * 3.2, 0, j * 4.4), V(x + i * 3.2, y, j * 4.4), 0.3, HIERRO)
  for (const j of [-1, 1]) k.barra('liso', V(x - 3.2, 0.3, j * 4.4), V(x + 3.2, y, j * 4.4), 0.14, HIERRO).barra('liso', V(x + 3.2, 0.3, j * 4.4), V(x - 3.2, y, j * 4.4), 0.14, HIERRO)
  k.caja('liso', x, y + 0.75, 0, 5.4, 1.1, 8, LADRILLO).caja('liso', x, y + 3.35, 0, 5.4, 0.5, 8, LADRILLO).caja('liso', x, y + 3.72, 0, 6.6, 0.24, 9.2, HIERRO)
  const rng = seeded(1908)
  k.caja('liso', x, y + 2.2, 0, 5.2, 1.8, 7.8, vidrio(rng, 1))
  if (!fino) return
  for (let i = 0; i <= 4; i++) for (const z of [-4, 4]) k.caja('liso', x - 2.65 + i * 1.32, y + 2.2, z, 0.16, 1.9, 0.12, LADRILLO)
  for (let i = 0; i <= 6; i++) for (const s of [-2.7, 2.7]) k.caja('liso', x + s, y + 2.2, -3.9 + i * 1.3, 0.12, 1.9, 0.16, LADRILLO)
  for (const [a, b] of [[V(-3.7, 0, -5.1), V(3.7, 0, -5.1)], [V(3.7, 0, -5.1), V(3.7, 0, 5.1)], [V(3.7, 0, 5.1), V(-3.7, 0, 5.1)], [V(-3.7, 0, 5.1), V(-3.7, 0, -5.1)]]) {
    const n = Math.round(a.distanceTo(b) / 1.2)
    for (const h of [0.75, 1.2]) k.barra('liso', V(x + a.x, y + h, a.z), V(x + b.x, y + h, b.z), 0.05, HIERRO)
    for (let i = 0; i < n; i++) { const q = a.clone().lerp(b, i / n); k.barra('liso', V(x + q.x, y + 0.2, q.z), V(x + q.x, y + 1.2, q.z), 0.05, HIERRO) }
  }
}

function barquilla(k: Kit, x: number, fino: boolean) {
  const rng = seeded(1914)
  k.caja('liso', x, TABLERO - 0.9, 0, 8.5, 0.6, 5.4, HIERRO)
  k.caja('liso', x, 0.55, 0, 12, 0.5, 8, HIERRO).caja('liso', x, 0.83, 0, 11.8, 0.08, 7.8, MADERA)
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    k.barra('liso', V(x + i * 4, TABLERO - 0.9, j * 2.4), V(x + i * 5.6, 4, j * 3.7), 0.07, HIERRO).barra('liso', V(x + i * 4, TABLERO - 0.9, j * 2.4), V(x - i * 2, 4, j * 3.7), 0.05, HIERRO)
    k.barra('liso', V(x + i * 5.6, 0.8, j * 3.7), V(x + i * 5.6, 4, j * 3.7), 0.16, HIERRO)
  }
  for (const j of [-1, 1]) {
    k.barra('liso', V(x - 5.8, 4, j * 3.7), V(x + 5.8, 4, j * 3.7), 0.22, HIERRO).barra('liso', V(x - 5.8, 1.9, j * 3.8), V(x + 5.8, 1.9, j * 3.8), 0.07, HIERRO)
    if (fino) for (let i = 0; i <= 40; i++) k.barra('liso', V(x - 5.8 + i * 0.29, 0.9, j * 3.8), V(x - 5.8 + i * 0.29, 1.9, j * 3.8), 0.03, HIERRO)
  }
  k.caja('liso', x + 2.6, 2.3, 2.2, 2.6, 2.8, 2, MADERA).caja('liso', x + 2.6, 3.85, 2.2, 3, 0.16, 2.4, OXIDO)
  if (fino) for (const z of [1.18, 3.22]) k.caja('liso', x + 2.6, 2.75, z, 1.9, 1, 0.05, vidrio(rng, 1))
}

export function transbordador(_city: City): Hito {
  const c = toMeters(-58.35662, -34.63809)
  const giro = Math.atan2(-38, 78)
  return {
    id: 'transbordador', x: c.x, z: c.z, giro, radio: 60, hundido: true, manzanas: [],
    luces: [[-48, 0], [48, 0], [-20, 0]].map(([x, z]) => ({ x: c.x + Math.cos(giro) * x + Math.sin(giro) * z, z: c.z - Math.sin(giro) * x + Math.cos(giro) * z, radius: 26, color: '#ffc37a', power: 1 })),
    lejos(k) {
      for (const g of [torre(k, -TORRE, false), torre(k, TORRE, false), tablero(k, false)]) for (const _ of g) void _
      barquilla(k, -20, false)
      casilla(k, false)
      k.bano(new Map(), '#ffb765', (_x, y) => (y > 1 ? 1.1 : 0))
    },
    *cerca(k) {
      for (const x of [-TORRE, TORRE]) yield* torre(k, x, true)
      yield* tablero(k, true)
      yield
      barquilla(k, -20, true)
      yield
      casilla(k, true)
      yield
      yield* k.banoPartes(new Map(), '#ffb765', (_x, y) => (y > 1.8 ? 0.8 + 0.5 * Math.exp(-y / 20) : 0))
      for (const x of [-49.5, -36.5, 36.5, 49.5]) for (const z of [-7.4, 7.4]) k.barra('liso', V(x, 1.7, z), V(x, 4.4, z), 0.1, HIERRO).caja('liso', x, 4.5, z, 0.5, 0.24, 0.3, FAROL)
      yield
      for (const x of [-50, 50]) k.caja('concrete', x, 0.05, 0, 10, 0.4, 13, HORMIGON)
      yield
    },
  }
}
