import { abajo, type Acorde, acordes, con, conducir, despejar, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from '../armonia'
import { ACORDES_ESTRIBILLO, ACORDES_ESTROFA, congas, ESTRIBILLO, ESTROFA, guira, LA_MENOR, linea, repique } from '../cumbia'
import type { Rng } from '../dsp'

/** You made it: the motif for the whole row, twice, higher each time. */
const FANFARRIA = frase(`A4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | F5.8 G5.8 | C5.2 E5.2 A5.3 A5.1 G5.2 E5.2 G5.2 A5.2 | B5.8 G#5.4 -.4`)
const ACORDES_FANFARRIA = acordes('Am F Am E7 Am F Am E7')
/** The memory of the tango before the last round. */
const RECUERDO = frase(`A4.4 C5.4 ~E5.8 | E5.2 D5.2 C5.2 D5.2 E5.8 | ~F5.8 E5.4 D5.4 | ~E5.12 -.4 | F5.6 E5.2 D5.4 C5.4 | D5.6 C5.2 B4.8 | G#4.4 B4.4 E5.4 ~G#5.4 | A5.12 -.4`)
const ACORDES_RECUERDO = acordes('Am9 Am Dm9 Am F G E7 Am')

type Modo = 'fanfarria' | 'cumbia' | 'tango' | 'todo' | 'corte'
interface Seccion { largo: number; tono: number; acordes: readonly Acorde[]; canto: Nota[][] | null; modo: Modo }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, modo: Modo, tono = 0): Seccion => ({ largo, acordes: a, canto, modo, tono })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_FANFARRIA, FANFARRIA, 'fanfarria'), S(8, ACORDES_ESTROFA, ESTROFA, 'cumbia'), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'todo'), S(8, ACORDES_RECUERDO, RECUERDO, 'tango'), S(4, ACORDES_ESTROFA, null, 'corte'),
  S(8, ACORDES_ESTROFA, ESTROFA, 'todo', 2), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'todo', 2), S(4, ACORDES_FANFARRIA, FANFARRIA, 'fanfarria', 2),
]
const FORMA_NOCHE: readonly Seccion[] = [S(8, ACORDES_RECUERDO, RECUERDO, 'tango'), S(8, ACORDES_ESTROFA, ESTROFA, 'cumbia'), S(8, ACORDES_ESTRIBILLO, ESTRIBILLO, 'cumbia'), S(8, ACORDES_RECUERDO, RECUERDO, 'tango')]

function bateria(s: Seccion, k: number, noche: boolean, r: Rng): Nota[] {
  if (s.modo === 'tango') return [{ i: 'bombo', t: 0, v: 0.7 }, { i: 'bombo', t: 1.5, v: 0.4 }, { i: 'aro', t: 3, v: 0.42 }, ...[0.5, 1, 2, 2.5, 3.5].map((t): Nota => ({ i: 'escobilla0', t, v: 0.36 }))]
  if (noche) return [...guira(r, 0.55), ...congas(r, 0.5), { i: 'bombo', t: 0, v: 0.6 }, { i: 'bombo', t: 2, v: 0.45 }]
  const n: Nota[] = [{ i: 'murguero', t: 0, v: 0.95 }, { i: 'murguero', t: 1.5, v: 0.6 }, { i: 'murguero', t: 2, v: 0.8 }, { i: 'redoblante', t: 1, v: 0.7 }, { i: 'redoblante', t: 3, v: 0.75 }]
  if (s.modo === 'fanfarria') return [...n, ...[0.5, 1.5, 2.5, 3.5].map((t): Nota => ({ i: 'chapon1', t, v: 0.6 })), ...(k % 2 ? [0, 1, 2, 3, 4, 5].map((j): Nota => ({ i: 'redoblante', t: 3 + j / 6, v: 0.35 + 0.08 * j })) : [])]
  n.push(...guira(r, 0.72).filter((x) => x.i === 'guiraLarga' || x.t % 1 === 0.75))
  if (s.modo === 'corte') return [...n, { i: 'palmas', t: 1, v: 0.7 }, { i: 'palmas', t: 3, v: 0.8 }, ...(k % 2 ? [{ i: 'eh', t: 3, v: 0.65 } as const, ...repique(k)] : [])]
  n.push({ i: 'conga', t: 3, v: 0.72 })
  return k === s.largo - 1 ? [...n, ...repique(k + s.tono)] : n
}
function canta(s: Seccion, c: readonly Nota[], a: Acorde, k: number, noche: boolean): Nota[] {
  if (noche) return s.modo === 'tango' ? con(c, 'bandoneon') : [...con(c, k < 4 ? 'bandoneon' : 'keytar', 0.8)]
  if (s.modo === 'tango') return [...con(c, 'bandoneon'), ...con(c, 'piano', 0.5, 12)]
  if (s.modo === 'cumbia') return [...con(c, 'keytar'), ...abajo(c, a, LA_MENOR, 'acordeon', 0.6)]
  return [...con(c, 'bronce'), ...con(c, 'keytar', 0.62), ...abajo(c, a, LA_MENOR, 'acordeon', 0.6)]
}
export function crearFinal(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 90 : 102, swing: 0.02, nivel: noche ? 0.79 : 0.87, pulso: 35,
    compas(n, r) {
      const { s, k, proxima } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = s.acordes[k % 8], sigue = k + 1 < s.largo ? s.acordes[(k + 1) % 8] : proxima.acordes[0], c = s.canto?.[k % 8] ?? [], fondo: Nota[] = []
      voces = conducir(voces, a, 62, 3)
      const notas = [...bateria(s, k, noche, r), ...canta(s, c, a, k, noche)]
      if (s.modo === 'tango') {
        for (const t of [0, 1.5, 3]) notas.push({ i: 'contrabajo', t, m: grave(a.bajo, 28) + (t === 1.5 ? 7 : 0), d: t === 3 ? 0.8 : 1.3, v: t ? 0.75 : 0.95 })
        for (const t of [0, 1.5, 3]) for (const m of voces) fondo.push({ i: 'piano', t, m, d: 0.5, v: 0.36 })
      } else notas.push(...linea(a, sigue, r, k % 4 === 3 ? 2 : k % 2))
      if (s.modo === 'tango' || noche) for (const m of voces) fondo.push({ i: 'cuerdas', t: 0, m, d: 3.9, v: 0.34 })
      if (s.modo === 'cumbia' && !noche) for (const t of [0.5, 1.5, 2.5, 3.5]) for (const m of voces) fondo.push({ i: 'organo', t, m, d: 0.2, v: 0.44 })
      if (s.modo === 'todo') for (const t of [1.5, 3.5]) for (const m of voces.slice(0, 2)) fondo.push({ i: 'bronce', t, m, d: 0.24, v: 0.5 })
      if (s.modo === 'corte') for (const t of [0, 0.75, 1.5]) for (const m of voces) fondo.push({ i: 'bronce', t, m, d: t === 1.5 ? 0.8 : 0.3, v: 0.72 })
      if (k === 0 && !noche && s.modo !== 'tango') notas.push({ i: 'platillo', t: 0, v: 0.45 })
      if (s.modo === 'tango' && k === 7 && !noche) notas.push({ i: 'subida', t: 4 - 1.85 * 102 / 60, v: 0.45 })
      return transportar([...notas, ...despejar(fondo, c, 0.5)], s.tono)
    },
  }
}
