import { abajo, type Acorde, acordes, con, conducir, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from '../armonia'
import { LA_MENOR } from '../cumbia'
import type { Rng } from '../dsp'

const A = frase(`A4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | F5.4 C5.2 F5.2 A5.6 -.2 | G5.2 F5.2 D5.3 D5.1 B4.2 D5.2 G5.2 F5.2 | ~E5.8 -.2 E5.2 D5.2 C5.2 |
  D5.3 D5.1 F5.2 A5.2 G5.2 F5.2 E5.2 D5.2 | C5.2 E5.2 A5.4 -.2 A5.2 G5.2 E5.2 | F5.2 E5.2 D5.2 B4.2 G#4.4 B4.4 | A4.4 -.4 A4.2 A4.2 A4.4`)
const ACORDES_A = acordes('Am F G C Dm Am E7 Am')
const C = frase(`A4.6 G4.2 F4.4 A4.4 | G4.6 E4.2 C5.8 | B4.6 A4.2 G4.4 D5.4 | C5.4 B4.4 A4.8 | C5.6 A4.2 F5.8 | E5.6 D5.2 C5.4 E5.4 | D5.4 B4.4 G#4.4 B4.4 | A4.12 -.4`)
const ACORDES_C = acordes('F C G Am F C E7 Am')

interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; modo: 'parche' | 'fila' | 'golpes' | 'ancho'; fuerza: number }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, modo: Seccion['modo'], fuerza: number): Seccion => ({ largo, acordes: a, canto, modo, fuerza })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_A, null, 'parche', 1), S(8, ACORDES_A, A, 'fila', 0.9), S(4, ACORDES_A, null, 'golpes', 1), S(8, ACORDES_C, C, 'ancho', 0.85), S(4, ACORDES_A, null, 'parche', 1.05), S(8, ACORDES_C, C, 'fila', 0.95), S(4, ACORDES_C, null, 'golpes', 1), S(8, ACORDES_A, A, 'ancho', 0.95),
]
const FORMA_NOCHE: readonly Seccion[] = [S(4, ACORDES_C, null, 'parche', 0.8), S(8, ACORDES_C, C, 'ancho', 0.45), S(8, ACORDES_A, A, 'fila', 0.5), S(4, ACORDES_A, null, 'parche', 0.75), S(8, ACORDES_C, C, 'ancho', 0.5)]

/** Bass drum with cymbal: the mallet hits low and the cymbal answers in the gap. */
const BOMBOS = [[[0, 1], [0.75, 0.7], [1.5, 0.75], [2, 0.9], [3, 0.8]], [[0, 1], [0.75, 0.7], [1.5, 0.75], [2.25, 0.7], [2.75, 0.75], [3.5, 0.85]]] as const
const PLATOS = [[[0.5, 1], [1, 1], [1.75, 1], [2.5, 1], [3.5, 0]], [[0.5, 1], [1, 1], [1.75, 1], [2.5, 1], [3, 0]]] as const
function parche(k: number, fuerza: number, noche: boolean, r: Rng): Nota[] {
  const p = k % 4 === 3 || (!noche && k % 2) ? 1 : 0
  const n: Nota[] = [...BOMBOS[p].map(([t, v]): Nota => ({ i: 'murguero', t, v: v * fuerza })), ...PLATOS[p].map(([t, seco]): Nota => ({ i: seco ? 'chapon1' : 'chapon0', t, v: (seco ? 0.62 : 0.7) * fuerza }))]
  for (let j = 0; j < 16; j++) { const fuerte = j === 4 || j === 12; if (fuerte || (!noche && j % 2 === 0 && r() < 0.55)) n.push({ i: 'redoblante', t: j / 4, v: (fuerte ? 0.75 : 0.26) * fuerza }) }
  if (k % 4 === 3 && !noche) for (let j = 0; j < 4; j++) n.push({ i: 'redoblante', t: 3 + j / 4, v: (0.35 + 0.12 * j) * fuerza })
  return n
}
const LLAMADO = [0, 0.75, 1.5] as const

export function crearMurga(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 98 : 118, swing: 0.03, nivel: noche ? 1.06 : 0.97, pulso: 38,
    compas(n, r) {
      const { s, k } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = s.acordes[k % 8], f = grave(a.bajo, 31), c = s.canto?.[k % 8] ?? [], notas = parche(k, s.fuerza, noche, r)
      voces = conducir(voces, a, 62, 3)
      if (s.modo !== 'parche') for (const [t, g, d] of [[0, 0, 0.7], [1.5, 0, 0.4], [2, 7, 0.7], [3, 0, 0.7]] as const) notas.push({ i: 'bajo', t, m: f + g > 45 ? f + g - 12 : f + g, d, v: t ? 0.75 : 0.95 })
      if (s.modo === 'golpes') for (const t of LLAMADO) for (const m of [voces[1], voces[2], voces[0] + 12]) notas.push({ i: 'bronce', t: t + (k % 2 ? 2 : 0), m, d: t === 1.5 ? 0.8 : 0.28, v: t === 1.5 ? 0.85 : 0.7 })
      if (s.modo === 'fila') { const fila = con(c, 'bronce', noche ? 0.75 : 1, -12); notas.push(...fila, ...(noche ? [] : abajo(fila, a, LA_MENOR, 'bronce', 0.62))) }
      if (s.modo === 'ancho') { notas.push(...con(c, 'bronce', noche ? 0.75 : 1), ...con(c, 'bandoneon', 0.6)); for (const m of voces) notas.push({ i: 'cuerdas', t: 0, m, d: 3.9, v: 0.34 }) }
      if (s.modo === 'parche' || s.modo === 'golpes') { if (!noche) notas.push({ i: 'palmas', t: 1, v: 0.6 }, { i: 'palmas', t: 3, v: 0.7 }) }
      if (!noche && s.modo === 'golpes' && k % 2) notas.push({ i: 'eh', t: 0.5, v: 0.5 })
      return transportar(notas, 5)
    },
  }
}
