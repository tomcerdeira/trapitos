import { type Acorde, abajo, acordes, adornar, con, conducir, despejar, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from '../armonia'
import { LA_MENOR } from '../cumbia'
import type { Rng } from '../dsp'

const A = frase(`A4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | F5.3 E5.1 D5.2 E5.2 C5.4 A4.4 | B4.2 D5.2 F5.3 F5.1 E5.2 D5.2 E5.2 F5.2 | ~G#5.3 F5.1 E5.2 D5.2 E5.6 -.2 |
  A5.3 G5.1 F5.2 E5.2 F5.3 E5.1 D5.2 F5.2 | E5.3 D5.1 C5.2 B4.2 C5.4 E5.4 | D5.2 B4.2 G#4.2 B4.2 E5.3 D5.1 C5.2 B4.2 | A4.3 A4.1 A4.2 B4.2 A4.4 -.4`)
const ACORDES_A = acordes('Am6 Am E7b9 E7 Dm Am E7 Am')
/** La segunda parte pasa a mayor, como quien abre las persianas. */
const B = frase(`G4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | G5.4 E5.2 C5.2 G4.6 -.2 | F5.3 F5.1 E5.2 D5.2 B4.2 D5.2 G5.4 | ~E5.8 -.4 E5.2 F5.2 |
  A5.4 G5.2 F5.2 C5.4 F5.4 | E5.4 D5.2 C5.2 A4.4 C5.4 | B4.2 C5.2 D5.2 E5.2 F5.2 E5.2 D5.2 G#4.2 | A4.6 -.2 A4.2 B4.2 C5.2 D5.2`)
const ACORDES_B = acordes('C C G7 C F Am E7 Am')

interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: 'bandoneon' | 'piano' | 'violin' | 'duo' | null; lleno: boolean }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, voz: Seccion['voz'], lleno: boolean): Seccion => ({ largo, acordes: a, canto, voz, lleno })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_A, null, null, false), S(8, ACORDES_A, A, 'bandoneon', true), S(8, ACORDES_B, B, 'violin', true), S(8, ACORDES_A, A, 'piano', false), S(8, ACORDES_B, B, 'bandoneon', true), S(4, ACORDES_A, null, null, true), S(8, ACORDES_A, A, 'duo', true),
]
/** Habanera: larga, corta, larga, larga. Es el paso de la milonga. */
const PASO = [[0, 0, 0.7], [0.75, 1, 0.22], [1, 2, 0.45], [1.5, 1, 0.45]] as const

function bajos(a: Acorde, sigue: Acorde, r: Rng): Nota[] {
  const f = grave(a.bajo, 31), grados = [f, f + 7, grave(a.notas[1], f) + (r() < 0.3 ? 12 : 0)]
  return [0, 2].flatMap((mitad) => PASO.map(([t, g, d], j): Nota => {
    const llega = mitad === 2 && j === 3 && sigue.bajo !== a.bajo
    return { i: 'contrabajo', t: mitad + t, m: llega ? grave(sigue.bajo, 31) - 1 : grados[g], d, v: j ? 0.56 : 0.74 }
  }))
}
export function crearMilonga(): Tema {
  let voces: number[] = []
  return {
    bpm: 100, swing: 0.02, nivel: 1, pulso: 31,
    compas(n, r) {
      const { s, k, vuelta, proxima } = ubicarSeccion(FORMA, n), a = s.acordes[k % 8], sigue = k + 1 < s.largo ? s.acordes[(k + 1) % 8] : proxima.acordes[0]
      voces = conducir(voces, a, 60, 3)
      const c = s.canto ? adornar(s.canto[k % 8], r, LA_MENOR, 0.12 + 0.1 * (vuelta % 3)) : [], fondo: Nota[] = []
      for (const t of s.lleno ? [0.5, 1.5, 2.5, 3.5] : [0.75, 1.5, 2.75, 3.5]) for (const m of voces) fondo.push({ i: 'piano', t, m, d: 0.22, v: t % 2 === 1.5 ? 0.42 : 0.34 })
      if (s.voz === 'piano') for (const m of voces) fondo.push({ i: 'bandoneon', t: 0, m, d: 0.3, v: 0.4 }, { i: 'bandoneon', t: 1.5, m, d: 0.3, v: 0.32 })
      if (s.voz === 'duo' || s.voz === 'violin') for (const m of voces) fondo.push({ i: 'cuerdas', t: 0, m, d: 3.9, v: 0.3 })
      const notas = [...bajos(a, sigue, r), ...despejar(fondo, c)]
      if (s.voz === 'duo') notas.push(...con(c, 'bandoneon'), ...abajo(c, a, LA_MENOR, 'violin', 0.7))
      else if (s.voz) notas.push(...con(c, s.voz, s.voz === 'piano' ? 0.85 : 1), ...(s.voz === 'piano' ? con(c, 'piano', 0.5, 12) : []))
      if (s.lleno) { for (const t of [0, 1, 2, 3]) notas.push({ i: 'escobilla0', t: t + 0.5, v: 0.4 }, { i: 'escobilla0', t: t + 0.75, v: 0.25 }); notas.push({ i: 'aro', t: 1.5, v: 0.3 }, { i: 'aro', t: 3.5, v: 0.36 }) }
      return transportar(notas, -2)
    },
  }
}
