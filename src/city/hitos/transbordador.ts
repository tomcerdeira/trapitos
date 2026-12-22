import type { Vector3 } from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { toMeters } from '../city'
import { type Kit, type Pintura, V, pintura } from './kit'
import { HORMIGON, MADERA, vidrio } from './paleta'
import type { Hito } from './sitios'

const HIERRO = pintura('#4a4f4e', 0.62, 0.42)
const OXIDO = pintura('#6b4a36', 0.85, 0.2)
const FAROL = pintura('#fff0d0', 0.4, 0, '#ffcf8a', 8)
const TORRE = 43
const TABLERO = 38.5
const VIGA = 6.2
const ANCHO = 8.4
const PUNTAS = 56

/** Cordón formado por cuatro ángulos y su celosía, como en el puente real. */
function cajon(k: Kit, a: Vector3, b: Vector3, w: number, p: Pintura, paso = 1.1) {
  const d = b.clone().sub(a)
  const L = d.length()
  d.normalize()
  const u = V(0, 0, 0).crossVectors(Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), d).normalize()
  const v = V(0, 0, 0).crossVectors(d, u)
  const at = (t: number, i: number, j: number) => a.clone().addScaledVector(d, t).addScaledVector(u, (i * w) / 2).addScaledVector(v, (j * w) / 2)
  const esquinas: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  for (const [i, j] of esquinas) k.barra('liso', at(0, i, j), at(L, i, j), 0.17, p)
  const n = Math.max(1, Math.round(L / paso))
  for (let s = 0; s < n; s++) esquinas.forEach(([i, j], q) => {
    const [i2, j2] = esquinas[(q + 1) % 4]
    const [t0, t1] = [(L * s) / n, (L * (s + 1)) / n]
    k.barra('liso', at(s % 2 ? t0 : t1, i, j), at(s % 2 ? t1 : t0, i2, j2), 0.075, p, 0.035)
  })
}

function* torre(k: Kit, x: number, fino: boolean): Generator<void> {
  const ancho = (y: number) => 5.2 - (y / TORRE) * 2.9
  const largo = (y: number) => ANCHO / 2 + 1.9 - (y / TORRE) * 1.9
  const niveles = [1.6, 8.2, 14.4, 20.2, 25.6, 30.6, 35.1, TORRE]
  const p = (y: number, i: number, j: number) => V(x + i * ancho(y), y, j * largo(y))
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    if (fino) cajon(k, p(1.6, i, j), p(TORRE, i, j), 0.85, HIERRO, 0.95)
    else k.barra('liso', p(1.6, i, j), p(TORRE, i, j), 0.8, HIERRO)
    k.tubo(fino ? 'concrete' : 'liso', V(x + i * 5.2, -5, j * (ANCHO / 2 + 1.9)), V(x + i * 5.2, 1.7, j * (ANCHO / 2 + 1.9)), 1.75, HORMIGON, fino ? 20 : 8, 1.75, true)
    if (fino) k.caja('liso', x + i * 5.2, 1.85, j * (ANCHO / 2 + 1.9), 1.9, 0.35, 1.9, OXIDO)
    yield
  }
  for (let q = 0; q < niveles.length - 1; q++) {
    const [y0, y1] = [niveles[q], niveles[q + 1]]
    const cruz = (a: Vector3, b: Vector3, w: number) => (fino ? viguita(k, a, b, w) : k.barra('liso', a, b, 0.22, HIERRO))
    for (const j of [-1, 1]) { cruz(p(y0, -1, j), p(y1, 1, j), 0.42); cruz(p(y0, 1, j), p(y1, -1, j), 0.42); cruz(p(y1, -1, j), p(y1, 1, j), 0.5) }
    yield
    for (const i of [-1, 1]) {
      if (y1 < 9 && fino) continue
      cruz(p(y0, i, -1), p(y1, i, 1), 0.42); cruz(p(y0, i, 1), p(y1, i, -1), 0.42); cruz(p(y1, i, -1), p(y1, i, 1), 0.5)
    }
    yield
    if (fino) for (const j of [-1, 1]) roblones(k, V((p(y0, -1, j).x + p(y1, 1, j).x) / 2, (y0 + y1) / 2, j * largo((y0 + y1) / 2)), j)
    yield
  }
}

/** Diagonal de dos planchuelas unidas por zigzag. */
function viguita(k: Kit, a: Vector3, b: Vector3, w: number) {
  const d = b.clone().sub(a)
  const L = d.length()
  d.normalize()
  const u = V(0, 0, 0).crossVectors(Math.abs(d.z) > 0.7 ? V(1, 0, 0) : V(0, 0, 1), d).normalize()
  const at = (t: number, s: number) => a.clone().addScaledVector(d, t).addScaledVector(u, (s * w) / 2)
  for (const s of [-1, 1]) k.barra('liso', at(0, s), at(L, s), 0.1, HIERRO)
  const n = Math.max(2, Math.round(L / 0.8))
  for (let i = 0; i < n; i++) k.barra('liso', at((L * i) / n, i % 2 ? 1 : -1), at((L * (i + 1)) / n, i % 2 ? -1 : 1), 0.055, HIERRO, 0.03)
}

/** Chapa de nudo con remaches. */
function roblones(k: Kit, c: Vector3, lado: number) {
  k.caja('liso', c.x, c.y, c.z + lado * 0.05, 1.05, 1.05, 0.05, HIERRO)
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) === 2 || Math.abs(j) === 2) k.caja('liso', c.x + i * 0.2, c.y + j * 0.2, c.z + lado * 0.09, 0.055, 0.055, 0.035, HIERRO)
}

function* tablero(k: Kit, fino: boolean): Generator<void> {
  const n = 28
  const paso = (PUNTAS * 2) / n
  const [y0, y1] = [TABLERO, TABLERO + VIGA]
  for (const z of [-ANCHO / 2, ANCHO / 2]) {
    for (const y of [y0, y1]) { if (fino) cajon(k, V(-PUNTAS, y, z), V(PUNTAS, y, z), 0.7, HIERRO, 1.15); else k.barra('liso', V(-PUNTAS, y, z), V(PUNTAS, y, z), 0.65, HIERRO) }
    for (let i = 0; i < n; i++) {
      const [a, b] = [-PUNTAS + i * paso, -PUNTAS + (i + 1) * paso]
      const [p, q] = i < n / 2 ? [V(a, y0, z), V(b, y1, z)] : [V(a, y1, z), V(b, y0, z)]
      if (fino) { viguita(k, p, q, 0.4); viguita(k, V(a, y0, z), V(a, y1, z), 0.42) }
      else k.barra('liso', p, q, 0.24, HIERRO).barra('liso', V(a, y0, z), V(a, y1, z), 0.24, HIERRO)
      yield
    }
    if (fino) for (let i = 0; i <= n; i++) { roblones(k, V(-PUNTAS + i * paso, y0, z), Math.sign(z)); if (i % 5 === 4) yield }
  }
  for (let i = 0; i <= n; i++) {
    const x = -PUNTAS + i * paso
    for (const y of [y0, y1]) k.barra('liso', V(x, y, -ANCHO / 2), V(x, y, ANCHO / 2), 0.26, HIERRO, 0.34)
    if (fino && i < n) for (const y of [y0, y1]) k.barra('liso', V(x, y, -ANCHO / 2), V(x + paso, y, ANCHO / 2), 0.1, HIERRO).barra('liso', V(x, y, ANCHO / 2), V(x + paso, y, -ANCHO / 2), 0.1, HIERRO)
    if (i % 8 === 7) yield
  }
  for (const z of [-2.2, 2.2]) k.barra('liso', V(-PUNTAS, y0 - 0.3, z), V(PUNTAS, y0 - 0.3, z), 0.3, OXIDO, 0.5)
  if (!fino) return
  k.caja('liso', 0, y1 + 0.12, 0, PUNTAS * 2, 0.08, 1.6, MADERA)
  for (const z of [-0.85, 0.85]) { k.barra('liso', V(-PUNTAS, y1 + 1.15, z), V(PUNTAS, y1 + 1.15, z), 0.06, HIERRO); for (let i = 0; i <= 56; i++) k.barra('liso', V(-PUNTAS + (PUNTAS * i) / 28, y1 + 0.1, z), V(-PUNTAS + (PUNTAS * i) / 28, y1 + 1.15, z), 0.05, HIERRO) }
}

/** Barquilla colgada de cables que cruza autos y gente. */
function barquilla(k: Kit, x: number, fino: boolean) {
  const rng = seeded(1914)
  k.caja('liso', x, TABLERO - 0.9, 0, 8.5, 0.6, 5.4, OXIDO)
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
      for (const g of [torre(k, -43, false), torre(k, 43, false), tablero(k, false)]) for (const _ of g) void _
      barquilla(k, -20, false)
      k.bano(new Map(), '#ffb765', (_x, y) => (y > 1 ? 1.1 : 0))
    },
    *cerca(k) {
      for (const x of [-43, 43]) yield* torre(k, x, true)
      yield* tablero(k, true)
      yield
      barquilla(k, -20, true)
      yield
      yield* k.banoPartes(new Map(), '#ffb765', (_x, y) => (y > 1.8 ? 0.8 + 0.5 * Math.exp(-y / 20) : 0))
      for (const x of [-49.5, -36.5, 36.5, 49.5]) for (const z of [-7.4, 7.4]) k.barra('liso', V(x, 1.7, z), V(x, 4.4, z), 0.1, HIERRO).caja('liso', x, 4.5, z, 0.5, 0.24, 0.3, FAROL)
      yield
      for (const x of [-50, 50]) k.caja('concrete', x, 0.05, 0, 10, 0.4, 13, HORMIGON)
      yield
    },
  }
}
