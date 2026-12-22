import { type Acorde, abajo, acordes, con, conducir, despejar, frase, grave, type Nota, type Tema, ubicarSeccion } from '../armonia'
import { LA_MENOR } from '../cumbia'

/** The motif stretched over two waltz bars. */
const A = frase(`A4.4 C5.4 E5.4 | E5.6 D5.2 C5.2 D5.2 | E5.2 F5.6 E5.4 | E5.10 -.2 | A5.8 G5.2 F5.2 | G5.4 E5.4 C5.4 | D5.4 C5.2 B4.2 G#4.2 B4.2 | A4.10 -.2`, 3)
const ACORDES_A = acordes('Am Am Dm Am F C E7 Am')
const B = frase(`G5.4 E5.2 G5.2 C5.4 | F5.4 D5.2 F5.2 B4.4 | E5.2 C5.2 A4.2 C5.2 E5.4 | G5.8 -.4 | A5.4 F5.2 A5.2 C5.4 | G5.4 E5.2 G5.2 C5.4 | F#5.4 A5.4 C5.4 | B4.4 D5.4 G#5.4`, 3)
const ACORDES_B = acordes('C G7/B Am Em7 F C/E D7 E7')
const C = frase(`A4.12 | B4.8 D5.4 | G5.8 E5.4 | C5.10 -.2 | ~F5.8 D5.4 | B4.8 F5.4 | ~E5.12 | G#4.4 B4.4 E5.4`, 3)
const ACORDES_C = acordes('Fmaj7 G6 Em7 Am Dm G7 Cmaj7 E7')

interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: 'violin' | 'pizz' | 'piano' | 'duo' | null; fondo: 'pizz' | 'cuerdas' }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, voz: Seccion['voz'], fondo: Seccion['fondo']): Seccion => ({ largo, acordes: a, canto, voz, fondo })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_A, null, null, 'pizz'), S(8, ACORDES_A, A, 'violin', 'pizz'), S(8, ACORDES_B, B, 'pizz', 'pizz'), S(8, ACORDES_A, A, 'duo', 'cuerdas'), S(8, ACORDES_C, C, 'violin', 'cuerdas'), S(8, ACORDES_B, B, 'piano', 'pizz'), S(8, ACORDES_A, A, 'duo', 'cuerdas'),
]
const FORMA_NOCHE: readonly Seccion[] = [S(4, ACORDES_A, null, null, 'cuerdas'), S(8, ACORDES_A, A, 'piano', 'cuerdas'), S(8, ACORDES_C, C, 'violin', 'cuerdas'), S(8, ACORDES_B, B, 'piano', 'cuerdas'), S(8, ACORDES_A, A, 'violin', 'cuerdas')]
/** The second eighth comes late: the waltz walks instead of marching. */
const vaiven = (notas: Nota[]) => notas.map((x) => (x.t % 1 === 0.5 ? { ...x, t: x.t + 0.09 } : x))

export function crearVals(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 108 : 136, negras: 3, swing: 0, nivel: noche ? 0.8 : 1,
    compas(n, r) {
      const { s, k } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = s.acordes[k % 8], f = grave(a.bajo, 36), c = s.canto?.[k % 8] ?? [], fondo: Nota[] = []
      voces = conducir(voces, a, 60, 3)
      if (noche) [f, ...voces, voces[1] + 12, voces[2]].forEach((m, j) => fondo.push({ i: 'piano', t: j / 2, m, d: 1.5, v: (j ? 0.3 : 0.44) + 0.05 * r() }))
      else for (const t of [1, 2]) for (const m of voces) fondo.push({ i: 'pizz', t, m, d: 0.6, v: t === 1 ? 0.52 : 0.44 })
      if (s.fondo === 'cuerdas') for (const m of voces) fondo.push({ i: 'cuerdas', t: 0, m, d: 2.95, v: 0.36 })
      const notas = [...despejar(fondo, c, 0.5), { i: noche ? 'contrabajo' : 'pizz', t: 0, m: f, d: 1.4, v: noche ? 0.5 : 1.05 } as Nota, ...(noche ? [] : [{ i: 'contrabajo', t: 0, m: f, d: 0.9, v: 0.62 } as Nota])]
      if (s.voz === 'duo') notas.push(...con(c, 'violin'), ...abajo(c, a, LA_MENOR, 'violin', 0.62))
      else if (s.voz) notas.push(...con(c, s.voz, s.voz === 'pizz' ? 1.1 : 0.9), ...(s.voz === 'pizz' ? con(c, 'piano', 0.5, 12) : []))
      if (!noche && s.voz === 'duo') notas.push({ i: 'escobilla0', t: 1, v: 0.3 }, { i: 'escobilla0', t: 2, v: 0.36 })
      return vaiven(notas)
    },
  }
}
