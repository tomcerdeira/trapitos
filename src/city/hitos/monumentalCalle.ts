import { type Rng, seeded } from '../../rules'
import { FOCOS, arcoDeGol, cinta, degrade, letrero, ovalo } from './estadio'
import { encoger, lados } from './fachada'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { ACERO, FOCO, HIERRO, HORMIGON, PASTO, VIDRIO, vidrio } from './paleta'

export const BLANCO = pintura('#e8e6e0', 0.8)
export const ROJO = pintura('#c3202a', 0.62)
export const GRIS = pintura('#c0bdb4', 1)
export const ROJO_LUZ = pintura('#d0222c', 0.5, 0, '#ff0a0c', 1.4)
const LETRA = pintura('#f6f4ee', 0.6, 0, '#fff4e2', 2.4)
const FONDO_MURO = pintura('#c4beb2', 1)
const GALVANIZADO = pintura('#9aa0a2', 0.5, 0.4)
const HUECO = pintura('#24272a', 0.9, 0, '#ffb060', 0.09)
const LAMPARA = pintura('#fff6e4', 0.5, 0, '#ffd89a', 7)
const SENDA = pintura('#a8332f', 1)
const JUNTA = pintura('#8b8780', 1)
const PISO_CLARO = pintura('#d6d2c8', 0.45)
const ORO = pintura('#d8a93a', 0.3, 0.8)
const LADRILLO = pintura('#b4573a', 1)
const LINEA = pintura('#f4f4ee', 0.9)
const N = 96
export const C = ovalo(62, 44, 0.72, N)
export const AFUERA = 47
export const TECHO = 46
const FONDO = 43
const PARED = 44.6
export const PISOS = [5.5, 12.6, 20, 27.6]
export const CORONA = [36, 39.6] as const
export const HALL = 9
const TORRES = [18, 30, 42, 54, 66, 78, 90]
export const FAROLES = [0, 16, 28, 40, 52, 64, 76, 88]
const MARQUESINAS = [0, 24, 48, 72]
const ACCESOS: readonly (readonly [number, number])[] = [[HALL, 17], [0, 8], [24, 9], [36, 7], [48, 9], [60, 7], [72, 10], [84, 7]]

export const tono = (p: Pintura, f: number): Pintura => ({ ...p, c: p.c.clone().multiplyScalar(f) })
const TONOS = Array.from({ length: 9 }, (_, i) => tono(BLANCO, 0.66 + i * 0.045))
const alguno = (rng: Rng, a: number, b: number) => TONOS[a + Math.floor(rng() * (b - a + 1))]
export const punto = (i: number, d: number, y: number) => { const p = C[(i + N) % N]; return V(p.x + p.nx * d, y, p.z + p.nz * d) }
/** Frame of node `i`: +x follows the ring and +z looks outward. */
export function enNodo(k: Kit, i: number, d: number, f: () => void) { const p = C[i]; k.en(p.x + p.nx * d, 0, p.z + p.nz * d, Math.atan2(p.nx, p.nz), f) }
/** Frame of the stretch between nodes `i` and `i + 1`, which measures `l`. */
export function enTramo(k: Kit, i: number, d: number, f: (l: number) => void) {
  const [a, b] = [punto(i, d, 0), punto(i + 1, d, 0)]
  k.en((a.x + b.x) / 2, 0, (a.z + b.z) / 2, Math.atan2(a.z - b.z, b.x - a.x), () => f(a.distanceTo(b)))
}

function rampa(k: Kit, i: number, n: number, y0: number, y1: number) {
  const q = (j: number, d: number, y: number): P3 => { const v = punto(i + j, d, y0 + ((y1 - y0) * j) / n + y); return [v.x, v.y, v.z] }
  for (let j = 0; j < n; j++) {
    k.quad('concrete', q(j, 46, -0.3), q(j + 1, 46, -0.3), q(j + 1, 46, 1.05), q(j, 46, 1.05), TONOS[5 + (j % 3)]).quad('concrete', q(j, 46, 1.05), q(j + 1, 46, 1.05), q(j + 1, 45.8, 1.05), q(j, 45.8, 1.05), BLANCO)
    k.quad('concrete', q(j, 43.6, -0.3), q(j + 1, 43.6, -0.3), q(j + 1, 46, -0.3), q(j, 46, -0.3), GRIS)
    k.quad('concrete', q(j, 46.03, 0.85), q(j + 1, 46.03, 0.85), q(j + 1, 46.03, 1.1), q(j, 46.03, 1.1), ROJO)
  }
}

/** Concourses: back walls with doors and stalls, ceilings with beams and lamps, ramps. */
export function* galerias(k: Kit): Generator<void> {
  const rng = seeded(1938)
  for (const y of PISOS) {
    cinta(k, C, [AFUERA, y], [FONDO, y], GRIS, false, 'concrete')
    cinta(k, C, [FONDO, y + 0.4], [AFUERA, y + 0.4], GRIS, false, 'concrete')
    yield
  }
  cinta(k, C, [AFUERA, CORONA[0]], [FONDO, CORONA[0]], GRIS, false, 'concrete')
  for (const [f, y] of PISOS.entries()) {
    const techo = PISOS[f + 1] ?? CORONA[0]
    for (let i = 0; i < N; i++) {
      enTramo(k, i, FONDO, (l) => {
        const [b, t] = [y + 0.4, (i * 7 + f * 5) % 12]
        degrade(k, 'concrete', [-l / 2, b, 0], [l / 2, b, 0], [l / 2, techo, 0], [-l / 2, techo, 0], tono(FONDO_MURO, 0.9 + rng() * 0.16), tono(FONDO_MURO, 0.78 + rng() * 0.2))
        k.caja('concrete', 0, b + 3.7, 0.05, l, 0.55, 0.1, ROJO, 'Z')
        if (t % 3 === 0) k.caja('liso', 0, b + 1.65, 0.06, 3.3, 3.5, 0.12, BLANCO, 'Z').caja('liso', 0, b + 1.6, 0.12, 2.8, 3.2, 0.12, HUECO, 'Z')
        else if (t === 4 || t === 7) k.caja('liso', 0, b + 2, 0.06, 3.4, 1.7, 0.12, vidrio(rng, 1), 'Z').caja('liso', 0, b + 3.05, 0.6, 3.9, 0.12, 1.2, ROJO, 'Zy')
        k.caja('liso', 0, techo - 0.12, 2.1, 2.2, 0.1, 0.3, LAMPARA, 'y')
      })
      if (i % 2 === 0) enNodo(k, i, AFUERA - 0.7, () => k.tramo('concrete', -0.2, 0.2, techo - 0.6, techo, -3.3, 0.6, HORMIGON, 'Xxy').tramo('concrete', -0.22, 0.22, y + 0.4, techo, -0.22, 0.22, HORMIGON, 'XxZ'))
      if (i % 8 === 7) yield
    }
  }
  for (const t of TORRES) for (let f = 0; f < 3; f++) { rampa(k, f % 2 ? (t + 6) % N : (t + 2) % N, 4, f % 2 ? PISOS[f + 1] + 0.4 : PISOS[f] + 0.4, f % 2 ? PISOS[f] + 0.4 : PISOS[f + 1] + 0.4); if (f === 2) yield }
}

/** Parapets with joints and rain stains, rails, inclined pillars and red crown. */
export function* fachada(k: Kit): Generator<void> {
  const rng = seeded(1978)
  for (const y of PISOS) for (let i = 0; i < N; i++) {
    enTramo(k, i, AFUERA, (l) => {
      const w = l / 3
      for (let j = 0; j < 3; j++) {
        if ((j === 0 && TORRES.includes(i)) || (j === 2 && TORRES.includes(i + 1))) continue
        const x = -l / 2 + w * j
        degrade(k, 'concrete', [x + 0.03, y - 0.1, 0], [x + w - 0.03, y - 0.1, 0], [x + w - 0.03, y + 1.3, 0], [x + 0.03, y + 1.3, 0], alguno(rng, 6, 8), alguno(rng, 3, 7))
        if (rng() < 0.16) { const [m, a, h] = [x + 0.4 + rng() * (w - 0.8), 0.1 + rng() * 0.25, 0.5 + rng() * 0.75]; degrade(k, 'concrete', [m - a * 0.4, y + 1.28 - h, 0.03], [m + a * 0.4, y + 1.28 - h, 0.03], [m + a, y + 1.28, 0.03], [m - a, y + 1.28, 0.03], TONOS[6], TONOS[0]) }
        if (j === 1) k.caja('liso', x, y + 1.48, -0.12, 0.07, 0.36, 0.05, ROJO, 'Z')
      }
      k.quad('concrete', [-l / 2, y - 0.1, -0.06], [l / 2, y - 0.1, -0.06], [l / 2, y + 1.3, -0.06], [-l / 2, y + 1.3, -0.06], JUNTA)
      k.caja('liso', 0, y + 1.68, -0.12, l, 0.1, 0.1, ROJO, 'Z')
    })
    if (i % 8 === 7) yield
  }
  for (let i = 0; i < N; i++) {
    enTramo(k, i, AFUERA, (l) => {
      const [y0, y1] = CORONA
      degrade(k, 'concrete', [-l / 2, y0, 0], [l / 2, y0, 0], [l / 2, y1, 0], [-l / 2, y1, 0], tono(ROJO, 0.86 + rng() * 0.1), tono(ROJO, 0.95 + rng() * 0.1))
      k.caja('concrete', -l / 2, (y0 + y1) / 2, 0.06, 0.16, y1 - y0, 0.14, ROJO, 'XxZ')
      k.caja('concrete', 0, y0 - 0.1, 0.1, l + 0.1, 0.3, 0.5, BLANCO, 'Zy').caja('liso', 0, y0 - 0.32, 0.22, l, 0.1, 0.1, ROJO_LUZ, 'Zy').caja('liso', 0, y1 + 0.05, 0.05, l + 0.1, 0.16, 0.36, BLANCO, 'Z')
    })
    if (i % 2 === 0 && !TORRES.includes(i)) {
      k.barra('concrete', punto(i, AFUERA + 3.4, 0.1), punto(i, AFUERA + 0.6, 39.5), 0.7, HORMIGON, 1.5)
      enNodo(k, i, AFUERA + 3.4, () => k.caja('concrete', 0, 0.55, -0.02, 1.15, 1, 2.05, GRIS, 'XxZY').caja('concrete', 0, 3.1, -0.2, 0.84, 0.5, 1.64, ROJO, 'XxZ'))
    }
    if (i % 4 === 0) k.barra('liso', punto(i, AFUERA + 0.6, 39), punto(i, AFUERA + 2.2, TECHO + 3), 0.55, BLANCO, 0.8)
    if (i % 8 === 7) yield
  }
}

/** Red board over the crown with the stadium's name. */
export function marquesinas(k: Kit, fino: boolean) {
  for (const i of MARQUESINAS) enNodo(k, i, AFUERA, () => {
    k.tramo('liso', -14.5, 14.5, 35.4, 40.4, -1.6, 2.1, ROJO).tramo('liso', -14.7, 14.7, 40.4, 40.65, -1.6, 2.3, BLANCO).tramo('liso', -14.7, 14.7, 35.15, 35.4, -1.6, 2.3, BLANCO)
    letrero(k, 'MONUMENTAL', 0, 36.55, fino ? 2.3 : 2.2, 2.7, LETRA, 0, 1.35)
  })
}

const VUELTAS = [0.2, ...PISOS.map((y) => y + 0.42)]
/** Spiral ramp towers, joined to each concourse by a bridge. */
export function* torres(k: Kit, fino: boolean): Generator<void> {
  const [seg, r0, r1, key] = [fino ? 14 : 9, 1.3, 5.6, fino ? 'concrete' : 'liso'] as const
  for (const i of TORRES) {
    enNodo(k, i, AFUERA + 6.8, () => {
      const alto = (u: number) => { const n = Math.min(3, Math.floor(u)); return VUELTAS[n] + (VUELTAS[n + 1] - VUELTAS[n]) * (u - n) }
      const q = (u: number, r: number, y: number): P3 => [Math.sin(u * Math.PI * 2 + Math.PI) * r, alto(u) + y, Math.cos(u * Math.PI * 2 + Math.PI) * r]
      k.torno(key, [[r0, 0.1], [r0, 32]], 0, 0, 0, fino ? HORMIGON : GRIS, fino ? 14 : 8)
      for (let s = 0; s < seg * 4; s++) {
        const [a, b] = [s / seg, (s + 1) / seg]
        const cerca = Math.abs(((a + b) / 2 + 0.5) % 1 - 0.5)
        k.quad(key, q(a, r0, -0.35), q(a, r1, -0.35), q(b, r1, -0.35), q(b, r0, -0.35), GRIS)
        if (fino) k.quad(key, q(a, r1, 0), q(a, r0, 0), q(b, r0, 0), q(b, r1, 0), GRIS)
        const h = cerca < 0.055 ? 0 : 1.1
        const p = fino ? TONOS[5 + (s % 4)] : tono(BLANCO, 0.92)
        k.quad(key, q(a, r1, -0.35), q(b, r1, -0.35), q(b, r1, h), q(a, r1, h), p)
        if (!fino || !h) continue
        k.quad(key, q(b, r1 - 0.2, 0), q(a, r1 - 0.2, 0), q(a, r1 - 0.2, h), q(b, r1 - 0.2, h), BLANCO)
        k.quad(key, q(a, r1 + 0.03, 0.9), q(b, r1 + 0.03, 0.9), q(b, r1 + 0.03, 1.14), q(a, r1 + 0.03, 1.14), ROJO)
        if (s % 5 === 2) k.en(...q(a, 3.4, -0.45), a * Math.PI * 2, () => k.caja('liso', 0, 0, 0, 1, 0.08, 1, LAMPARA, 'y'))
      }
      if (fino) for (let s = 0; s < 8; s++) { const u = 3 + (s + 0.5) / 8; const [x, y, z] = q(u, r1 - 0.1, 1.05); k.barra('liso', V(x, y, z), V(x, 31.6, z), 0.16, BLANCO) }
      k.torno(key, [[0.1, 31.45], [r1 + 0.5, 31.45], [r1 + 0.5, 32.5], [0.1, 33.4]], 0, 0, 0, ROJO, fino ? 20 : 12)
      if (!fino) return
      for (const y of PISOS) { k.tramo('concrete', -1.7, 1.7, y + 0.05, y + 0.41, -7.1, -5.1, GRIS, 'XxYy'); for (const x of [-1.7, 1.7]) k.tramo('concrete', x - 0.1, x + 0.1, y + 0.4, y + 1.5, -6.9, -5.2, BLANCO, 'XxY') }
    })
    yield
  }
}

function hombro(k: Kit, l: number, y0: number, y1: number, p: Pintura) { k.tramo('concrete', -l / 2, l / 2, y0, y1, -0.3, 0, p, 'ZYy') }

function puerta(k: Kit, l: number, n: string) {
  const w = l - 1
  for (const e of [-1, 1]) k.tramo('concrete', e < 0 ? -l / 2 : w / 2, e < 0 ? -w / 2 : l / 2, 0.1, 5.5, -3.4, 0.25, ROJO, 'XxZ')
  k.quad('concrete', [-w / 2, 0.1, -3.4], [w / 2, 0.1, -3.4], [w / 2, 5.5, -3.4], [-w / 2, 5.5, -3.4], FONDO_MURO).tramo('liso', -w * 0.3, w * 0.3, 0.2, 3, -3.4, -3.3, HUECO, 'Z')
  k.tramo('concrete', -l / 2, l / 2, 3.7, 5.5, -0.2, 0.3, ROJO, 'Zy').tramo('concrete', -l / 2, l / 2, 3.55, 3.7, -0.2, 0.36, BLANCO, 'Zy').caja('liso', 0, 3.5, -1.6, w * 0.7, 0.08, 0.3, LAMPARA, 'Zy')
  k.tramo('liso', -l * 0.4, l * 0.4, 5.35, 5.45, -0.1, 0.42, ROJO_LUZ, 'Zy')
  letrero(k, n, 0, 4.02, 0.37, 1.1, LETRA, 0, 1.35)
  for (let j = 0; j < 4; j++) {
    const x = -w / 2 + 0.5 + ((w - 1) * j) / 3
    k.caja('liso', x, 0.72, -0.7, 0.28, 1.05, 1.3, ACERO, 'XxZ').caja('concrete', x, 1.29, -0.7, 0.32, 0.1, 1.34, ROJO, 'XxZY')
    if (j < 3) for (const y of [0.6, 1]) k.caja('liso', x + 0.5, y, -0.5, 0.6, 0.07, 0.06, ACERO, 'ZY')
  }
  for (const e of [-1, 1]) {
    const x = e * (w / 2 - 0.05)
    k.quad('calado', [x, 0.3, 0.3], [x, 0.3, 2], [x, 3.4, 2], [x, 3.4, 0.3], ROJO).caja('concrete', x, 1.85, 2, 0.1, 3.3, 0.1, ROJO, 'XxZz')
    for (const y of [0.3, 3.45]) k.caja('concrete', x, y, 1.15, 0.08, 0.1, 1.7, ROJO, 'Xx')
  }
}

function boleteria(k: Kit, l: number, letras: boolean, rng: Rng) {
  hombro(k, l, 0.1, 5.5, TONOS[6])
  k.tramo('concrete', -l / 2 + 0.2, l / 2 - 0.2, 3.2, 4.4, 0, 0.18, ROJO, 'XxZ').tramo('concrete', -l / 2 + 0.2, l / 2 - 0.2, 2.95, 3.12, 0, 1.3, BLANCO)
  if (letras) letrero(k, 'BOLETERIA', 0, 3.48, 0.25, 0.62, LETRA, 0, 1.3)
  for (const x of [-l / 3, 0, l / 3]) {
    k.caja('liso', x, 1.95, 0.05, 1.45, 1.35, 0.1, HIERRO, 'Z').caja('liso', x, 1.95, 0.1, 1.25, 1.15, 0.1, vidrio(rng, 0.85), 'Z').caja('liso', x, 1.24, 0.25, 1.5, 0.08, 0.5, ACERO, 'XxZY')
    k.caja('concrete', x + l / 6, 1, 2.4, 0.07, 0.08, 2.4, ROJO, 'XxY')
    for (const z of [3.55]) k.caja('concrete', x + l / 6, 0.55, z, 0.07, 0.9, 0.07, ROJO, 'XxZ')
  }
}

function ciego(k: Kit, l: number, t: number, rng: Rng) {
  hombro(k, l, 0.1, 5.5, alguno(rng, 3, 7))
  k.tramo('concrete', -l / 2, l / 2, 0.1, 0.9, 0, 0.08, tono(ROJO, 0.7), 'ZY')
  if (t === 0) {
    k.tramo('liso', -1.9, 1.9, 0.1, 3.3, 0, 0.1, HIERRO, 'XxZY')
    for (const x of [-0.92, 0.92]) k.caja('liso', x, 1.65, 0.13, 1.7, 3, 0.1, ROJO).caja('liso', x * 0.25, 1.4, 0.24, 0.06, 0.5, 0.1, ACERO)
    k.tramo('concrete', -2.3, 2.3, 3.5, 3.66, 0, 1.4, BLANCO).caja('liso', 0, 3.46, 0.7, 1.4, 0.06, 0.2, LAMPARA, 'y')
  } else if (t === 1) {
    k.tramo('liso', -2.4, 2.4, 0.1, 3.9, 0, 0.09, HIERRO, 'XxZY')
    for (let j = 0; j < 7; j++) k.caja('liso', 0, 0.45 + j * 0.5, 0.13, 4.5, 0.4, 0.1, GRIS, 'Zy')
    k.tramo('concrete', -2.6, 2.6, 3.9, 4.4, 0, 0.35, ROJO, 'XxZy')
  } else {
    k.tramo('concrete', -l / 2 + 0.5, l / 2 - 0.5, 1.3, 4.9, 0, 0.1, BLANCO, 'Z')
    const x = l / 2 - 0.5
    k.quad('concrete', [-x, 3.6, 0.16], [x - 1.6, 1.3, 0.16], [x, 1.3, 0.16], [x, 2.4, 0.16], ROJO).quad('concrete', [-x, 3.6, 0.16], [x, 2.4, 0.16], [-x + 1.6, 4.9, 0.16], [-x, 4.9, 0.16], ROJO)
  }
}

/** Ground floor: gates, ticket windows, doors and shutters. */
export function* planta(k: Kit): Generator<void> {
  const rng = seeded(1901)
  let n = 1
  for (let i = 0; i < N; i++) {
    const m = (i - 6 + N) % 12
    const hall = i >= HALL - 4 && i < HALL + 4
    enTramo(k, i, PARED, (l) => {
      if (hall) hombro(k, l, 0.1, 5.5, GRIS)
      else if (m >= 4 && m <= 7) puerta(k, l, String(n++))
      else if (m === 2 || m === 3) boleteria(k, l, m === 2, rng)
      else ciego(k, l, m === 1 || m === 9 ? 0 : m === 8 ? 1 : 2, rng)
      if (!hall) k.caja('liso', 0, 5.42, 1.4, 1.6, 0.1, 0.3, LAMPARA, 'Zy')
    })
    if (i % 2) yield
  }
}

/** Glazed hall over the avenue, with the museum inside and the big sign on its roof. */
export function* hall(k: Kit, fino: boolean): Generator<void> {
  const [W, Z, H] = [21, 7.6, 8.4]
  const partes = function* (): Generator<void> {
    k.tramo(fino ? 'concrete' : 'liso', -W - 1.6, W + 1.6, H, H + 0.9, -5, Z + 3.4, BLANCO).tramo('liso', -W - 1.62, W + 1.62, H + 0.3, H + 0.5, Z, Z + 3.45, ROJO_LUZ, 'XxZ')
    for (const s of [-1, 1]) k.tramo(fino ? 'concrete' : 'liso', s < 0 ? -W - 0.6 : W, s < 0 ? -W : W + 0.6, 0.1, H, -5, Z + 0.3, ROJO)
    letrero(k, 'MONUMENTAL', 0, H + 1.5, Z + 2.6, 3.4, ROJO_LUZ, fino ? 0.5 : 0, 1.45)
    if (!fino) { k.quad('liso', [-W, 0.1, Z], [W, 0.1, Z], [W, H, Z], [-W, H, Z], pintura('#2a2c2e', 0.3, 0, '#ffb870', 0.16)); return }
    k.barra('liso', V(-15.8, H + 1.2, Z + 2.35), V(15.8, H + 1.2, Z + 2.35), 0.2, HIERRO)
    for (let i = 0; i < 6; i++) k.barra('liso', V(-15 + i * 6, H + 0.9, Z + 0.6), V(-15 + i * 6, H + 1.6, Z + 2.2), 0.14, HIERRO)
    yield
    k.tramo('liso', -W, W, 0.2, 0.3, -1, Z + 0.2, PISO_CLARO, 'YZ')
    k.quad('liso', [-W, 0.3, -1], [W, 0.3, -1], [W, H, -1], [-W, H, -1], tono(ROJO, 0.9)).quad('liso', [-W, H - 0.02, -1], [W, H - 0.02, -1], [W, H - 0.02, Z], [-W, H - 0.02, Z], BLANCO)
    k.quad('liso', [-W, 6.6, -0.9], [-W + 4, 4.4, -0.9], [-W + 4, 6.6, -0.9], [-W, 8.2, -0.9], BLANCO)
    const rng = seeded(9)
    for (let i = 0; i < 9; i++) {
      const x = -17.6 + i * 4.4
      k.tramo('liso', x - 1.5, x + 1.5, 0.3, 1.1, -0.2, 0.9, BLANCO).tramo('liso', x - 1.5, x + 1.5, 1.1, 3.6, -0.95, -0.8, pintura('#3a2f28', 0.6, 0, '#ffc98c', 0.45), 'Z')
      for (let j = 0; j < 3; j += 2) k.torno('liso', [[0.16, 0], [0.05, 0.12], [0.05, 0.35], [0.2 + rng() * 0.08, 0.75], [0.16, 0.95]], x - 0.9 + j * 0.9, 1.1, 0.35, ORO, 7, true)
      k.caja('liso', x, H - 0.1, 2.6, 0.3, 0.1, 5.4, LAMPARA, 'XxZzy')
      if (i % 3 === 2) yield
    }
    for (let i = 0; i <= 20; i++) { const [x, y0] = [-W + i * 2.1, i % 5 || i % 20 === 0 ? 0.1 : 4.2]; k.tramo('liso', x - 0.05, x + 0.05, y0, H, Z - 0.11, Z + 0.11, HIERRO, 'XxZz'); if (i < 20) k.caja('liso', x + 1.05, 7.15, Z, 2, 2.3, 0.06, i % 3 ? VIDRIO : vidrio(rng, 1), 'Zz') }
    for (const y of [3.3, 6]) k.caja('liso', 0, y, Z, W * 2, 0.14, 0.2, HIERRO, 'ZzYy')
    yield
    for (const x of [-10.5, 0, 10.5]) {
      for (const s of [-1, 1]) k.caja('concrete', x + s * 2.35, 1.9, Z + 0.5, 0.4, 3.6, 1.4, ROJO)
      k.caja('concrete', x, 3.85, Z + 0.5, 5.1, 0.7, 1.4, ROJO).caja('liso', x, 3.47, Z + 0.5, 3, 0.06, 0.3, LAMPARA, 'y')
      for (const s of [-1, 1]) k.caja('liso', x + s * 1.05, 1.7, Z + 0.1, 0.08, 3, 0.1, HIERRO, 'XxZz').caja('liso', x + s * 0.3, 1.4, Z + 0.2, 0.05, 0.9, 0.08, ACERO)
    }
    for (const x of [-W - 0.6, -W / 2 + 5.2, W / 2 - 5.2, W + 0.6]) k.tubo('liso', V(x, 0.15, Z + 2.8), V(x, H, Z + 2.8), 0.22, BLANCO, 12)
    for (let i = 0; i < 3; i++) k.tramo('concrete', -W - 1.6 - 0.5 * i, W + 1.6 + 0.5 * i, 0.16, 0.36 - 0.06 * i, Z + 0.2, Z + 3.4 + 0.5 * i, GRIS, 'XxZY')
  }
  const p = C[HALL]
  yield* k.enPartes(p.x + p.nx * AFUERA, 0, p.z + p.nz * AFUERA, Math.atan2(p.nx, p.nz), partes())
}

function bandera(k: Kit, x: number, z: number, h: number, i: number) {
  k.tubo('liso', V(x, 0.15, z), V(x, h, z), 0.09, BLANCO, 5, 0.05).caja('concrete', x, 0.4, z, 0.7, 0.5, 0.7, GRIS, 'XxZzY')
  const [c, d] = i % 2 ? [ROJO, BLANCO] : [BLANCO, ROJO]
  const q = (s: number, y: number): P3 => [x + 0.08 + s * 1.07, y - s * 0.12, z + Math.sin(s * 1.5 + i) * 0.22 * Math.min(1, s)]
  for (let s = 0; s < 3; s++) for (const [a, b, p] of [[2.4, 1.65, c], [1.65, 0.9, d], [0.9, 0.15, c]] as const) k.quad('liso', q(s, h - a), q(s + 1, h - a), q(s + 1, h - b), q(s, h - b), p).quad('liso', q(s + 1, h - a), q(s, h - a), q(s, h - b), q(s + 1, h - b), p)
}

function farol(k: Kit) {
  k.tubo('liso', V(0, 0.15, 0), V(0, 9, 0), 0.13, HIERRO, 8, 0.07).caja('concrete', 0, 0.35, 0, 0.6, 0.4, 0.6, GRIS, 'XxZzY')
  for (const s of [-1, 1]) k.barra('liso', V(0, 8.7, 0), V(s * 1.5, 9.1, 0), 0.08, HIERRO).caja('liso', s * 1.7, 9.12, 0, 0.9, 0.12, 0.32, HIERRO).caja('liso', s * 1.7, 9.04, 0, 0.8, 0.05, 0.26, FOCO, 'XxZzy')
}

const abierto = (x: number, z: number) => ACCESOS.some(([i, ancho]) => { const p = C[i]; const [dx, dz] = [x - p.x, z - p.z]; return dx * p.nx + dz * p.nz > 0 && Math.abs(dx * p.nz - dz * p.nx) < ancho })

function* reja(k: Kit, borde: readonly P2[]): Generator<void> {
  for (const l of lados(encoger(borde, 0.7))) {
    const n = Math.round(l.largo / 4.6)
    const w = l.largo / n
    const cerrado = Array.from({ length: n }, (_, i) => { const x = -l.largo / 2 + w * (i + 0.5); return !abierto(l.x + Math.cos(l.giro) * x, l.z - Math.sin(l.giro) * x) })
    k.en(l.x, 0, l.z, l.giro, () => {
      k.tramo('concrete', -l.largo / 2 - 0.8, l.largo / 2 + 0.8, 0.05, 0.22, 0.4, 0.85, GRIS, 'ZzY')
      let desde = 0
      for (let i = 0; i <= n; i++) {
        const x = -l.largo / 2 + w * i
        const [antes, ahora] = [cerrado[i - 1] ?? false, cerrado[i] ?? false]
        if (antes !== ahora && i && i < n) k.caja('concrete', x, 1.7, 0, 0.8, 3.1, 0.8, TONOS[7], 'XxZz').caja('concrete', x, 3.3, 0, 1, 0.16, 1, ROJO)
        else if (antes || ahora) k.caja('liso', x, 1.75, 0, 0.1, 2.6, 0.1, ROJO, 'XxZz')
        else for (const e of [-w / 4, w / 4]) k.caja('concrete', x + e, 0.55, 0, 0.24, 0.9, 0.24, e < 0 ? ROJO : BLANCO, 'XxZzY')
        if (ahora && !antes) desde = x
        if (!antes || ahora) continue
        k.tramo('concrete', desde, x, 0.13, 0.6, -0.12, 0.12, GRIS, 'ZzY').quad('calado', [desde, 0.62, 0], [x, 0.62, 0], [x, 2.75, 0], [desde, 2.75, 0], GALVANIZADO)
        for (const y of [0.7, 2.78]) k.tramo('liso', desde, x, y - 0.04, y + 0.04, -0.04, 0.04, GALVANIZADO, 'ZzY')
      }
    })
    yield
  }
}

/** Paving, fence, lamps, flags, planters and trees. */
export function* vereda(k: Kit, borde: readonly P2[]): Generator<void> {
  cinta(k, C, [51.6, 0.25], [53.2, 0.25], SENDA, false, 'concrete')
  for (let i = 0; i < N; i += 4) enNodo(k, i, 0, () => k.tramo('concrete', -0.2, 0.2, 0.24, 0.25, 53.2, 61, SENDA, 'Y'))
  yield
  for (const i of FAROLES) enNodo(k, i, AFUERA + 11, () => farol(k))
  for (const t of TORRES) for (const s of [-3, 3]) {
    enNodo(k, (t + s + N) % N, AFUERA + 9.5, () => {
      k.tramo('concrete', -2.6, 2.6, 0.16, 0.75, -0.9, 0.9, TONOS[6]).tramo('grass', -2.4, 2.4, 0.75, 1.15, -0.7, 0.7, tono(PASTO, 0.8)).arbol(0, 0, 4.5, 'jacaranda', 0.7)
      for (const x of [-4.2, 4.2]) { k.caja('concrete', x, 0.6, 0, 1.9, 0.12, 0.5, ROJO); for (const e of [-0.7, 0.7]) k.caja('concrete', x + e, 0.35, 0, 0.16, 0.42, 0.44, GRIS, 'XxZz') }
    })
    if (s > 0) yield
  }
  enNodo(k, HALL, AFUERA, () => { for (let i = 0; i < 8; i++) bandera(k, (i < 4 ? -1 : 1) * (22 + (i % 4) * 3.6), 13.5, 11, i) })
  for (const n of [24, 48, 72]) { enNodo(k, n, AFUERA + 12.5, () => { for (const [j, x] of [-12, -9, 9, 12].entries()) bandera(k, x, 0, 10, j) }); yield }
  yield* reja(k, borde)
  const rng = seeded(1901)
  for (const l of lados(encoger(borde, 4.2))) for (let x = -l.largo / 2 + 6; x < l.largo / 2; x += 12) {
    if (!abierto(l.x + Math.cos(l.giro) * x, l.z - Math.sin(l.giro) * x)) k.en(l.x, 0, l.z, l.giro, () => k.arbol(x, 0, 7 + rng() * 4, rng() < 0.7 ? 'tipa' : 'jacaranda'))
  }
}

const [AX, AZ, AL, AA] = [190, -58, 88, 56]
const CANCHAS = [152, 171, 190, 209]
/** Club grounds on the empty side of the block: training pitch and clay courts. */
export function* predio(k: Kit, fino: boolean): Generator<void> {
  const [x0, x1, z0, z1] = [AX - AL / 2, AX + AL / 2, AZ - AA / 2, AZ + AA / 2]
  k.tramo(fino ? 'grass' : 'liso', x0 - 3, x1 + 3, 0.17, 0.26, z0 - 3, z1 + 3, fino ? tono(PASTO, 0.85) : pintura('#57823a', 1), 'Y')
  for (const x of CANCHAS) k.tramo('liso', x - 8.5, x + 8.5, 0.17, 0.26, -7, 27, LADRILLO, 'Y')
  if (!fino) return
  const raya = (a: number, b: number, c: number, d: number) => k.tramo('liso', a - 0.06, b + 0.06, 0.29, 0.31, c - 0.06, d + 0.06, LINEA, 'Y')
  for (const z of [z0, z1]) raya(x0, x1, z, z)
  for (const x of [x0, AX, x1]) raya(x, x, z0, z1)
  for (const s of [-1, 1]) { const e = AX + (s * AL) / 2; raya(e - s * 14, e - s * 14, AZ - 18, AZ + 18); for (const q of [-18, 18]) raya(Math.min(e, e - s * 14), Math.max(e, e - s * 14), AZ + q, AZ + q); k.en(0, 0, AZ, 0, () => arcoDeGol(k, e, 0.27, s)) }
  yield
  for (const x of CANCHAS) {
    for (const s of [-4.1, 4.1, -5.5, 5.5]) raya(x + s, x + s, -1.9, 21.9)
    for (const z of [-1.9, 21.9]) raya(x - 5.5, x + 5.5, z, z)
    for (const z of [3.6, 16.4]) raya(x - 4.1, x + 4.1, z, z)
    raya(x, x, 3.6, 16.4)
    k.quad('calado', [x - 6.2, 0.26, 10], [x + 6.2, 0.26, 10], [x + 6.2, 1.2, 10], [x - 6.2, 1.2, 10], HIERRO).caja('liso', x, 1.22, 10, 12.4, 0.08, 0.05, LINEA)
  }
  yield
  const malla = (a: number, b: number, c: number, d: number, h: number) => { for (const [p, q] of [[[a, c], [b, c]], [[b, c], [b, d]], [[b, d], [a, d]], [[a, d], [a, c]]] as const) {
    k.quad('calado', [p[0], 0.2, p[1]], [q[0], 0.2, q[1]], [q[0], h, q[1]], [p[0], h, p[1]], HIERRO).barra('liso', V(p[0], h, p[1]), V(q[0], h, q[1]), 0.08, HIERRO)
    const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)
    for (let i = 0; i < n; i++) k.caja('liso', p[0] + ((q[0] - p[0]) * i) / n, h / 2, p[1] + ((q[1] - p[1]) * i) / n, 0.1, h, 0.1, HIERRO, 'XxZz')
  } }
  for (let z = -86; z < 30; z += 13) k.arbol(137, z, 8 + (z & 3), z % 2 ? 'tipa' : 'jacaranda')
  malla(x0 - 3.2, x1 + 3.2, z0 - 3.2, z1 + 3.2, 4)
  malla(CANCHAS[0] - 9, CANCHAS[3] + 9, -7.6, 27.6, 3.4)
  yield
  for (const [x, z] of [[x0 - 4.5, z0], [x1 + 4.5, z0], [x0 - 4.5, z1], [x1 + 4.5, z1]]) k.en(x, 0, z, Math.atan2(AX - x, AZ - z), () => {
    k.tubo('liso', V(0, 0.1, 0), V(0, 16, 0), 0.2, ACERO, 8, 0.12)
    for (const y of [15, 16]) for (const e of [-1.1, 0, 1.1]) k.caja('liso', e, y, 0.2, 0.9, 0.7, 0.3, HIERRO).caja('liso', e, y, 0.37, 0.8, 0.6, 0.02, FOCOS, 'Z')
  })
  k.en(AX, 0, -18, 0, () => {
    const rng = seeded(5)
    k.tramo('concrete', -17, 17, 0.1, 4, -4, 4, TONOS[7], 'XxZz').tramo('liso', -17.8, 17.8, 4, 4.4, -4.8, 5.4, ROJO)
    for (const g of [0, Math.PI]) k.en(0, 0, 0, g, () => { for (let i = 0; i < 9; i++) k.caja('liso', -14.4 + i * 3.6, 2, 4.03, 2.4, i % 4 === 1 ? 3.4 : 1.5, 0.1, i % 4 === 1 ? ROJO : vidrio(rng, 0.6), 'XxZYy') })
  })
  yield
}
