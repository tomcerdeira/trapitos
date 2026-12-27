import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { anillo, urna, vano } from './clasico'
import { arqueria, balcon, cornisa, lados } from './fachada'
import { type Kit, type P2, type Pintura, V, deUna, pintura } from './kit'
import { reja } from './mayo'
import { HIERRO, vidrio } from './paleta'
import { type Bandera, banderaQuieta } from './plaza'
import type { Hito } from './sitios'
import { vecinos, vecinosLejos } from './vecinos'

// The Cabildo (1725), as rebuilt in 1940: two floors of arches, a long balcony and the clock tower. Size and place from OpenStreetMap.
const CAL = pintura('#e0ddd4', 0.95)
const CAL_L = pintura('#ece9e1', 0.9)
const SOMBRA = pintura('#b5b1a7', 1)
/** Walls inside the galleries, always in the shade. */
const INTERIOR = pintura('#8f8b82', 1)
export const TEJA = pintura('#a5533a', 0.95)
const TEJA_L = pintura('#b9674a', 0.95)
const VERDE = pintura('#2f5a41', 0.6)
const TABLON = pintura('#3a2f27', 0.85)
const CUPULA = pintura('#cfd0cd', 0.8)
const LADRILLO = pintura('#8a5a48', 1)
const ESFERA = pintura('#f7f5ec', 0.5, 0, '#fff2d2', 0.9)
const NEGRO = pintura('#16181a', 0.6)
const FAROL = pintura('#fff1d0', 0.4, 0, '#ffd08a', 6)

/** Half width of the front, half width of the middle body, depth, and heights: balcony, eave, middle body, tower. */
const [R, C, FONDO] = [17.6, 5.9, 14.2]
const [PISO, ALERO, CUERPO, TORRE] = [6.9, 12.3, 16.4, 27.2]
const GALERIA = 4.2
const T = 3.5
/** Center of the tower, from the front line. */
const TZ = -3.2

/** Two slopes of tiles over a box, with the ridge along x. */
export function tejado(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, sube: number, fino: boolean, muro: Pintura): void {
  const m = (z0 + z1) / 2
  k.quad('liso', [x0, y, z1], [x1, y, z1], [x1, y + sube, m], [x0, y + sube, m], TEJA).quad('liso', [x1, y, z0], [x0, y, z0], [x0, y + sube, m], [x1, y + sube, m], TEJA)
  k.quad('liso', [x1, y, z1], [x1, y, z0], [x1, y + sube, m], [x1, y + sube, m], muro).quad('liso', [x0, y, z0], [x0, y, z1], [x0, y + sube, m], [x0, y + sube, m], muro)
  k.tramo('liso', x0, x1, y - 0.14, y, z0, z1, SOMBRA)
  if (!fino) return
  const n = Math.round((x1 - x0) / 0.55)
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; for (const z of [z0, z1]) k.barra('liso', V(x, y + 0.03, z), V(x, y + sube + 0.03, m), 0.2, TEJA_L, 0.12) }
  k.barra('liso', V(x0, y + sube + 0.05, m), V(x1, y + sube + 0.05, m), 0.34, TEJA_L, 0.22)
}

function farolito(k: Kit, x: number, y: number, z: number): void {
  k.barra('liso', V(x, y + 0.5, z), V(x, y + 0.5, z + 0.45), 0.05, HIERRO).caja('liso', x, y + 0.1, z + 0.45, 0.24, 0.42, 0.24, FAROL).caja('liso', x, y + 0.36, z + 0.45, 0.34, 0.1, 0.34, HIERRO).caja('liso', x, y - 0.15, z + 0.45, 0.28, 0.08, 0.28, HIERRO)
}

function* galerias(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const abertura = { hoja: VERDE, piedra: CAL_L, marco: 0.2 }
  k.tramo('liso', -R, R, 0, ALERO, -FONDO, -GALERIA, CAL, 'Xxz').tramo('liso', -R, R, 0, ALERO, -FONDO, -GALERIA, INTERIOR, 'Z').tramo('liso', -R, R, PISO - 0.4, PISO, -GALERIA, 0, INTERIOR)
  for (const s of [-1, 1]) {
    for (const [y, alto, luz, sube] of [[0, PISO - 0.4, 2.9, 3.7], [PISO, ALERO - PISO, 2.7, 2.7]] as const) {
      const x = s * ((C + R - 0.9) / 2)
      arqueria(k, 'liso', x, y, 0, 2, (R - 0.9 - C) / 2, alto, luz, 0.9, CAL, sube)
      k.en(s * R, 0, -GALERIA / 2, (s * Math.PI) / 2, () => arqueria(k, 'liso', 0, y, 0, 1, GALERIA, alto, luz - 0.4, 0.8, CAL, sube))
      for (const q of [-1, 1]) {
        const c = x + (q * (R - 0.9 - C)) / 4
        if (fino) vano(k, c, y + (y ? 0.05 : 0.2), -GALERIA, 1.5, y ? 3.3 : 3.7, { ...abertura, puerta: true, vidrio: vidrio(rng, 0.6) })
        else k.caja('liso', c, y + 2, -GALERIA + 0.04, 1.6, 3.6, 0.06, VERDE, 'Z')
      }
    }
    // The end pier leans out at the bottom.
    k.tramo('liso', s * (R - 0.45) - 0.6, s * (R - 0.45) + 0.6, 0, PISO - 0.4, -0.9, 0.14, CAL, 'XxZY').tramo('liso', s * (R - 0.45) - 0.45, s * (R - 0.45) + 0.45, PISO, ALERO, -0.9, 0.05, CAL, 'XxZ')
    tejado(k, s < 0 ? -R - 0.7 : C - 0.4, s < 0 ? -C + 0.4 : R + 0.7, -FONDO - 0.7, 0.85, ALERO + 0.14, 2.9, fino, CAL)
    yield
    if (!fino) continue
    k.en(s * R, 0, -(GALERIA + FONDO) / 2, (s * Math.PI) / 2, () => { for (const x of [-2.6, 2.6]) for (const y of [1.6, PISO + 1]) vano(k, x, y, 0, 1.3, 2.5, { ...abertura, vidrio: vidrio(rng, 0.5) }) })
    for (const x of [C + 5.35]) for (const y of [2.5, PISO + 2.2]) farolito(k, s * x, y, 0)
    k.tramo('liso', s < 0 ? -R - 0.2 : C, s < 0 ? -C : R + 0.2, ALERO - 0.4, ALERO, 0, 0.35, CAL_L)
  }
  k.tramo('liso', -C, C, 0, CUERPO, -FONDO + 5, -GALERIA, CAL, 'XxzY')
  yield
}

const lomo = (): THREE.Shape => {
  // The wavy top of the middle body.
  const s = new THREE.Shape()
  s.moveTo(-C, 0).lineTo(C, 0).lineTo(C, 0.35).lineTo(3.3, 0.35).bezierCurveTo(2.7, 0.35, 2.7, 2.2, 0, 2.2).bezierCurveTo(-2.7, 2.2, -2.7, 0.35, -3.3, 0.35).lineTo(-C, 0.35).closePath()
  return s
}

function* centro(k: Kit, fino: boolean): Generator<void> {
  const Z = 0.5
  arqueria(k, 'liso', 0, 0, Z, 1, C * 2, PISO - 0.4, 2.9, 1.4, CAL, 4)
  arqueria(k, 'liso', 0, PISO - 0.4, Z, 1, C * 2, CUERPO - PISO + 0.4, 2.7, 1.4, CAL, 3.6)
  k.tramo('liso', -C, C, CUERPO - 0.02, CUERPO, -FONDO + 5, Z, CAL, 'Y')
  for (const s of [-1, 1]) k.tramo('liso', s * C - 0.05, s * C + 0.05, ALERO, CUERPO, -GALERIA, Z - 1.4, CAL)
  if (fino) { vano(k, 0, 0.2, -GALERIA + 0.02, 2.4, 4.6, { hoja: VERDE, piedra: CAL_L, puerta: true, arco: true }); vano(k, 0, PISO, -GALERIA + 0.02, 1.8, 3.8, { hoja: VERDE, piedra: CAL_L, puerta: true, arco: true }) } else for (const y of [2.2, PISO + 1.9]) k.caja('liso', 0, y, -GALERIA + 0.05, 2, 4, 0.06, VERDE, 'Z')
  for (const s of [-1, 1]) {
    k.tramo('liso', s * 3.75 - 1.9, s * 3.75 + 1.9, 0, 4.1, Z, Z + 0.45, CAL, 'XxZ').tramo('liso', s * 3.75 - 2.05, s * 3.75 + 2.05, 4.1, 4.5, Z, Z + 0.6, CAL_L).tramo('liso', s * 3.75 - 2.05, s * 3.75 + 2.05, 0, 0.9, Z, Z + 0.6, CAL, 'XxZY')
    if (!fino) continue
    for (const x of [2.15, 5.3]) k.tramo('liso', s * x - 0.45, s * x + 0.45, PISO, ALERO + 0.3, Z, Z + 0.22, CAL_L, 'XxZ')
    k.caja('liso', s * 3.7, PISO + 3.2, Z + 0.02, 0.8, 1.7, 0.04, SOMBRA, 'Z')
    anillo(k, s * 3.7, PISO + 4.05, Z, 0.001, 0.4, 0.04, SOMBRA, 10)
    anillo(k, s * 3.7, PISO + 4.05, Z, 0.4, 0.56, 0.14, CAL_L, 10)
  }
  if (fino) anillo(k, 0, PISO - 0.4 + 3.6, Z, 1.38, 1.75, 0.16, CAL_L, 16)
  k.tramo('liso', -C - 0.1, C + 0.1, ALERO + 0.3, ALERO + 0.75, Z - 0.3, Z + 0.4, CAL_L)
  cornisa(k, -C, C, CUERPO - 0.7, Z, 0.6, 0.7, CAL_L)
  k.recorte('liso', lomo(), 1.1, 0, CUERPO, Z - 1, CAL, 14)
  for (const s of [-1, 1]) urna(k, s * 5.1, CUERPO + 0.3, Z - 0.5, 2.5, CAL_L, fino ? 10 : 5)
  yield
}

function* torre(k: Kit, fino: boolean): Generator<void> {
  const [y0, vano0] = [CUERPO, 22.6]
  k.tramo('liso', -T, T, y0, vano0, -T, T, CAL, 'XxZzY')
  for (let i = 0; i < 4; i++) k.en(0, 0, 0, (i * Math.PI) / 2, () => {
    arqueria(k, 'liso', 0, vano0, T, 1, T * 2, TORRE - vano0, 2.1, 0.8, CAL, 2.3)
    k.tramo('liso', -T - 0.12, T + 0.12, vano0 - 0.5, vano0 - 0.2, T, T + 0.14, CAL_L)
    cornisa(k, -T, T, TORRE - 0.1, T, 0.5, 0.7, CAL_L)
    // Parapet with a small curved top on each side.
    k.tramo('liso', -T, T, TORRE + 0.6, TORRE + 1.1, T - 0.5, T, CAL)
    k.recorte('liso', (() => { const s = new THREE.Shape(); s.moveTo(-1.7, 0).lineTo(1.7, 0).absarc(0, -0.4, 1.75, 0.23, Math.PI - 0.23, false).closePath(); return s })(), 0.45, 0, TORRE + 1.1, T - 0.48, CAL_L, 10)
    k.con(k.giro(T - 0.35, TORRE + 1.05, T - 0.35, 0, 0), () => urna(k, 0, 0, 0, 2.2, CAL_L, fino ? 10 : 5))
    if (fino) for (const s of [-1, 1]) k.tramo('liso', s * (T - 0.35) - 0.35, s * (T - 0.35) + 0.35, vano0 - 0.2, TORRE, T, T + 0.1, CAL_L, 'XxZ')
    if (i) k.caja('liso', 0, 20.4, T + 0.02, 0.35, 1.3, 0.05, NEGRO, 'Z')
  })
  k.tramo('liso', -T, T, TORRE, TORRE + 0.7, -T, T, CAL, 'y')
  yield
  k.torno('liso', [[0.62, 0], [0.55, 0.5], [0.4, 0.95], [0.12, 1.15]], 0, 24.1, 0, pintura('#6f6243', 0.5, 0.6), 10)
  k.torno('liso', [[2.9, 0], [2.85, 0.8], [2.55, 1.7], [1.9, 2.5], [1, 3], [0.4, 3.15]], 0, TORRE + 0.7, 0, CUPULA, fino ? 20 : 8, true)
  k.torno('liso', [[0.5, 0], [0.32, 0.3], [0.42, 0.55], [0.2, 0.8], [0.26, 1], [0.05, 1.5]], 0, TORRE + 3.75, 0, CAL_L, 8)
  k.tubo('liso', V(0, TORRE + 5, 0), V(0, TORRE + 7, 0), 0.05, HIERRO, 5).tubo('liso', V(-0.55, TORRE + 6.3, 0), V(0.55, TORRE + 6.3, 0), 0.05, HIERRO, 5)
  // Clock, only on the side of the square.
  const y = 20.5
  k.con(k.giro(0, y, T, 0, Math.PI / 2), () => k.torno('liso', [[1.02, 0], [1.02, 0.14], [0.86, 0.14], [0.86, 0.06], [0.001, 0.06]], 0, 0, 0, NEGRO, fino ? 28 : 12))
  anillo(k, 0, y, T, 0.001, 0.84, 0.09, ESFERA, fino ? 28 : 12, 0, Math.PI * 2)
  if (fino) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.barra('liso', V(Math.sin(a) * 0.6, y + Math.cos(a) * 0.6, T + 0.1), V(Math.sin(a) * 0.78, y + Math.cos(a) * 0.78, T + 0.1), 0.07, NEGRO, 0.02) }
  k.barra('liso', V(0, y, T + 0.12), V(0.3, y + 0.32, T + 0.12), 0.09, NEGRO, 0.02).barra('liso', V(0, y, T + 0.12), V(-0.42, y + 0.52, T + 0.12), 0.06, NEGRO, 0.02)
  yield
}

const BANDERA: Bandera = { x: 0.1, y: PISO + 2, z: 2, giro: -0.9, ancho: 2.2, alto: 1.4, tipo: 'argentina' }
/** The whole building: x along the front, the square on +z. */
function* edificio(k: Kit, fino: boolean): Generator<void> {
  yield* galerias(k, fino, seeded(1725))
  yield* centro(k, fino)
  yield* k.enPartes(0, 0, TZ, 0, torre(k, fino))
  k.tramo('liso', -R - 0.8, R + 0.8, PISO - 0.1, PISO + 0.06, -0.2, 1.7, TABLON)
  if (fino) {
    balcon(k, 0, PISO + 0.05, 0.2, R * 2 + 1.6, 1.5, 1, HIERRO, TABLON, 0.17)
    for (let x = -R; x <= R; x += 1.1) k.barra('liso', V(x, PISO - 1, 0.1), V(x, PISO - 0.12, 1.5), 0.09, TABLON)
  } else k.tramo('liso', -R - 0.8, R + 0.8, PISO + 0.95, PISO + 1.05, 1.6, 1.7, HIERRO, 'ZYy')
  k.barra('liso', V(0, PISO + 1, 1.6), V(0, PISO + 3.6, 2.1), 0.07, HIERRO)
  banderaQuieta(k, BANDERA)
  yield
}

/** The courtyard behind, with its low wings, the well and the big tree. `n` is north, x runs along the front. */
function* patio(k: Kit, x0: number, x1: number, z0: number, fino: boolean): Generator<void> {
  const [a, b] = [x0 + 6.5, x1 - 6.5]
  k.tramo(fino ? 'tiles' : 'liso', a, b, 0.1, 0.24, z0, -FONDO, LADRILLO, 'Y')
  for (const [q0, q1, h] of [[x0, a, 4.8], [b, x1, 7]]) {
    k.tramo('liso', q0, q1, 0, h, z0, -FONDO - 0.1, CAL, 'XxZz')
    const [cx, cz, w] = [(q0 + q1) / 2, (z0 - FONDO) / 2, -FONDO - z0]
    k.en(cx, 0, cz, Math.PI / 2, () => tejado(k, -w / 2, w / 2 - 1, (q0 - q1) / 2 - 0.5, (q1 - q0) / 2 + 0.5, h + 0.14, 1.6, fino, CAL))
    if (fino) for (const s of [-1, 1]) k.en(s < 0 ? q0 : q1, 0, cz, (s * Math.PI) / 2, () => { for (let x = -w / 2 + 3; x < w / 2 - 2; x += 4.2) vano(k, x, 1.2, 0, 1.3, 2.3, { hoja: VERDE, piedra: CAL_L, marco: 0.2, arco: true }) })
    yield
  }
  k.torno('liso', [[0.95, 0], [0.8, 0.3], [0.9, 1.1], [1.05, 1.2], [0.75, 1.2], [0.7, 0.5]], (a + b) / 2 - 3, 0.2, (z0 - FONDO) / 2 + 4, CAL_L, 14)
  if (fino) k.arbol((a + b) / 2 + 3, (z0 - FONDO) / 2 - 1, 11, 'tipa').arbol(b - 3, z0 + 4, 5.5, 'ficus')
  else k.torno('liso', [[0.3, 0], [3.8, 5], [3, 9], [0.01, 11]], (a + b) / 2 + 3, 0, (z0 - FONDO) / 2 - 1, pintura('#3d4f24', 1), 7)
}

const LUZ = '#fff0d6'
const foco = (_x: number, y: number, _z: number, ny: number) => (ny > 0.8 ? 0.02 : 0.16 + 0.3 * Math.exp(-Math.abs(y - PISO - 1) / 5) + (y > CUERPO ? 0.16 : 0))
/** From the front line back to the ordinary houses. */
const HASTA = 40

export function cabildo(city: City): Hito {
  const m = manzanaEn(city, -58.3743, -34.6088)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const l = lados(borde).filter((q) => q.largo > 25).sort((a, b) => b.x - a.x)[0]
  const [c, s] = [Math.cos(l.giro), Math.sin(l.giro)]
  const local = ([x, z]: P2): P2 => [c * (x - l.x) - s * (z - l.z), s * (x - l.x) + c * (z - l.z)]
  const [adelante, atras] = [borde.map(local).filter(([, z]) => z > -HASTA), borde.map(local).filter(([, z]) => z <= -HASTA)]
  // Where the line behind the courtyard crosses the two long sides of the block.
  const [norte, sur] = [1, -1].map((q) => {
    const [u, v] = [adelante.filter(([x]) => x * q > 0).sort((a, b) => a[1] - b[1])[0], atras.filter(([x]) => x * q > 0)[0]]
    return u[0] + ((v[0] - u[0]) * (-HASTA - u[1])) / (v[1] - u[1])
  })
  const resto = borde.map(local).flatMap((p, i, t): P2[] => {
    const q = t[(i + 1) % t.length]
    const corte: P2 = [p[0] > 0 && q[0] > 0 ? norte : sur, -HASTA]
    return [...(p[1] <= -HASTA ? [p] : []), ...((p[1] <= -HASTA) !== (q[1] <= -HASTA) ? [corte] : [])]
  })
  const tapia: P2[] = [[-R, -4], ...adelante.filter(([x]) => x < -R).sort((a, b) => b[1] - a[1]).map(([x, z]): P2 => [x + 0.4, z - 0.4]), [sur + 0.4, -HASTA]]
  return {
    id: 'cabildo', x: m.cx, z: m.cz, giro: 0, radio: 62, manzanas: [m],
    lejos(k) {
      k.en(l.x, 0, l.z, l.giro, () => {
        vecinosLejos(k, resto, 6)
        const desde = k.marca()
        deUna(edificio(k, false))
        k.bano(desde, LUZ, foco)
        deUna(patio(k, sur + 5, norte - 0.6, -HASTA + 0.2, false))
      })
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.16, pintura('#b7b0a4', 1))
      yield* k.enPartes(l.x, 0, l.z, l.giro, vecinos(k, resto, seeded(1810), { fondo: 13, min: 5, max: 7, ancho: 13 }))
      yield* k.enPartes(l.x, 0, l.z, l.giro, patio(k, sur + 5, norte - 0.6, -HASTA + 0.2, true))
      const desde = k.marca()
      yield* k.enPartes(l.x, 0, l.z, l.giro, edificio(k, true))
      yield* k.banoPartes(desde, LUZ, foco)
      k.en(l.x, 0, l.z, l.giro, () => {
        for (let i = 0; i < tapia.length - 1; i++) { const [a, b] = [tapia[i], tapia[i + 1]]; k.barra('liso', V(a[0], 1.4, a[1]), V(b[0], 1.4, b[1]), 0.4, CAL, 2.7) }
        reja(k, [[R + 0.1, -FONDO], [norte - 0.4, -FONDO - 0.2]], 2.4, true)
      })
      yield
    },
  }
}
