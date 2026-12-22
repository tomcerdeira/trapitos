import { abajo, type Acorde, acordes, con, conducir, frase, grave, type Nota, type Tema, ubicarSeccion } from '../armonia'
import { LA_MENOR } from '../cumbia'
import type { Rng } from '../dsp'

/** The motif in 6/8: A-C-E, E-D-C, D-E. */
const COPLA = frase(`A4.2 C5.2 E5.2 E5.2 D5.2 C5.2 | D5.4 E5.6 -.2 | A4.2 D5.2 F5.2 F5.2 E5.2 D5.2 | ~E5.10 -.2 |
  G5.2 F5.2 E5.2 F5.2 E5.2 D5.2 | E5.4 C5.6 -.2 | D5.2 C5.2 B4.2 G#4.4 B4.2 | A4.10 -.2`, 3)
const ACORDES_COPLA = acordes('Am Am Dm Am G C E7 Am')
const ESTRIBILLO = frase(`A5.4 A5.2 G5.2 F5.2 E5.2 | F5.4 A5.6 -.2 | G5.4 G5.2 F5.2 E5.2 D5.2 | E5.4 ~G5.6 -.2 |
  F5.4 F5.2 E5.2 D5.2 C5.2 | B4.4 D5.4 F5.4 | E5.2 D5.2 C5.2 B4.2 C5.2 D5.2 | A4.10 -.2`, 3)
const ACORDES_ESTRIBILLO = acordes('F F C C Dm G7 E7 Am')
const PUNTEO = frase(`E5.2 A4.2 C5.2 E5.2 A4.2 C5.2 | D5.2 C5.2 B4.2 C5.6 | D5.2 G4.2 B4.2 D5.2 G4.2 B4.2 | D5.2 C5.2 B4.2 C5.2 G4.4 |
  C5.2 A4.2 F4.2 C5.2 A4.2 F4.2 | C5.2 B4.2 A4.2 G4.6 | B4.2 G#4.2 E4.2 D5.2 B4.2 G#4.2 | A4.10 -.2`, 3)
const ACORDES_PUNTEO = acordes('Am Am G C F C E7 Am')

type Voz = 'guitarras' | 'violin' | 'bandoneon' | 'todos' | null
interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: Voz; fuerza: number }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, voz: Voz, fuerza: number): Seccion => ({ largo, acordes: a, canto, voz, fuerza })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_COPLA, null, null, 0.7), S(8, ACORDES_PUNTEO, PUNTEO, 'guitarras', 0.8), S(8, ACORDES_COPLA, COPLA, 'violin', 0.9), S(8, ACORDES_COPLA, COPLA, 'bandoneon', 0.9), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'todos', 1),
  S(8, ACORDES_PUNTEO, PUNTEO, 'guitarras', 0.8), S(8, ACORDES_COPLA, COPLA, 'guitarras', 0.9), S(4, ACORDES_COPLA, null, null, 1.1), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'violin', 1), S(8, ACORDES_COPLA, COPLA, 'todos', 1),
]
const FORMA_NOCHE: readonly Seccion[] = [
  S(4, ACORDES_COPLA, null, null, 0), S(8, ACORDES_PUNTEO, PUNTEO, 'guitarras', 0), S(8, ACORDES_COPLA, COPLA, 'violin', 0.5), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'guitarras', 0.5), S(8, ACORDES_PUNTEO, PUNTEO, 'bandoneon', 0.5), S(8, ACORDES_COPLA, COPLA, 'guitarras', 0.5),
]

/** Melody in 6/8 against bass and drum in 3/4: the first beat hangs in the air, and that is the charm. */
function bombo(k: number, fuerza: number, r: Rng): Nota[] {
  const n: Nota[] = [{ i: 'leguero', t: 1, v: 0.75 * fuerza }, { i: 'leguero', t: 2, v: fuerza }, { i: 'legueroAro', t: 0, v: 0.75 * fuerza }, { i: 'legueroAro', t: 0.5, v: 0.45 * fuerza }, { i: 'legueroAro', t: 1.5, v: 0.7 * fuerza }]
  if (k % 4 === 3) n.push({ i: 'leguero', t: 2.5, v: 0.6 * fuerza }, { i: 'legueroAro', t: 2.75, v: 0.35 * fuerza })
  else if (r() < 0.3) n.push({ i: 'legueroAro', t: 2.5, v: 0.4 * fuerza })
  return n
}
/** Strum: the thumb goes down, the fingers come up, and the strings don't all sound at once. */
function rasguido(voces: readonly number[], v: number, golpes: number): Nota[] {
  return ([[0, 0.7, 1], [1.5, 0.8, 1], [2.5, 0.5, -1], [1, 0.45, -1]] as const).slice(0, golpes).flatMap(([t, a, sentido]) => voces.map((m, j): Nota => ({ i: 'guitarra', t: t + 0.03 * (sentido > 0 ? j : voces.length - 1 - j), m, d: 0.42, v: a * v })))
}
function melodia(s: Seccion, c: readonly Nota[], a: Acorde): Nota[] {
  if (s.voz === 'violin' || s.voz === 'bandoneon') return con(c, s.voz)
  const duo = [...con(c, 'guitarra', 1.05), ...abajo(c, a, LA_MENOR, 'guitarra', 0.75)]
  return s.voz === 'todos' ? [...con(c, 'violin'), ...abajo(c, a, LA_MENOR, 'bandoneon', 0.7)] : duo
}

export function crearChacarera(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 138 : 160, negras: 3, swing: 0, nivel: noche ? 0.7 : 0.79,
    compas(n, r) {
      const { s, k } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = s.acordes[k % 8], f = grave(a.bajo, 31), c = s.canto?.[k % 8] ?? []
      voces = conducir(voces, a, 57, 3)
      const notas = s.canto ? melodia(s, c, a) : []
      if (s.fuerza) notas.push(...bombo(k, s.fuerza, r))
      if (noche) [f + 12, ...voces, voces[1], voces[2]].forEach((m, j) => notas.push({ i: 'guitarra', t: j / 2, m, d: 1.4, v: j ? 0.42 : 0.62 }))
      else notas.push(...rasguido(voces, s.canto ? 0.62 : 0.85, s.voz === 'guitarras' ? 2 : s.canto ? 3 : 4))
      if (k % 4 === 0) notas.push({ i: 'contrabajo', t: 0, m: f, d: 0.9, v: 0.7 })
      notas.push({ i: 'contrabajo', t: 1, m: f + 7 > 43 ? f - 5 : f + 7, d: 0.7, v: 0.56 }, { i: 'contrabajo', t: 2, m: f, d: 0.7, v: 0.68 })
      if (!noche && (s.voz === 'todos' || !s.canto)) notas.push({ i: 'palmas', t: 1, v: 0.4 }, { i: 'palmas', t: 2, v: 0.5 })
      return notas
    },
  }
}
