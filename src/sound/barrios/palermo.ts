import { type Acorde, acordes, con, conducir, despejar, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from '../armonia'
import type { Rng } from '../dsp'

/** The motif, off the strong beat and with air so the echo can breathe. */
const A = frase(`-.2 A4.2 C5.2 E5.5 D5.2 C5.3 | D5.3 E5.9 -.4 | -.2 A4.2 C5.2 E5.5 D5.2 G5.3 | ~E5.12 -.4 |
  -.2 A4.2 C5.2 E5.5 D5.2 C5.3 | D5.3 B4.9 -.4 | C5.3 D5.3 C5.2 A4.8 | -.16`)
const ACORDES_A = acordes('Fmaj7 G6 Am9 Am9 Fmaj7 Em7 Am9 Am9')
const B = frase(`F5.3 E5.3 D5.2 C5.4 D5.4 | B4.3 D5.3 F5.6 -.4 | E5.3 D5.3 C5.2 B4.4 C5.4 | A4.3 C5.3 E5.6 -.4 |
  F5.3 E5.3 D5.2 F5.4 A5.4 | ~G#5.3 F5.3 E5.6 -.4 | A4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | A4.8 -.8`)
const ACORDES_B = acordes('Dm9 G7 Cmaj7 Fmaj7 Dm9 E7b9 Am9 Am9')

interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: 'rhodes' | 'piano' | null; ritmo: 'pies' | 'casa' | 'aire' }
const S = (largo: number, a: readonly Acorde[], canto: Nota[][] | null, voz: Seccion['voz'], ritmo: Seccion['ritmo']): Seccion => ({ largo, acordes: a, canto, voz, ritmo })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_A, null, null, 'casa'), S(8, ACORDES_A, A, 'rhodes', 'casa'), S(8, ACORDES_B, B, 'rhodes', 'casa'), S(8, ACORDES_A, A, 'piano', 'aire'), S(4, ACORDES_A, null, null, 'pies'), S(8, ACORDES_B, B, 'piano', 'casa'), S(8, ACORDES_A, A, 'rhodes', 'casa'),
]
const FORMA_NOCHE: readonly Seccion[] = [
  S(4, ACORDES_A, null, null, 'aire'), S(8, ACORDES_A, A, 'piano', 'pies'), S(8, ACORDES_B, B, 'rhodes', 'pies'), S(8, ACORDES_A, A, 'rhodes', 'aire'), S(8, ACORDES_B, B, 'piano', 'pies'),
]
const GOLPES = [[[0, 1.2], [1.75, 0.5], [2.75, 0.9]], [[0.75, 0.6], [2, 0.4], [3.5, 0.45]]] as const
const BAJO = [[[0, 0, 0.9], [1.75, 0, 0.4], [2.5, 7, 0.6], [3.5, 12, 0.3]], [[0, 0, 0.9], [1.5, 0, 0.35], [2.75, -5, 0.45], [3.25, 0, 0.5]]] as const

function bateria(s: Seccion, k: number, noche: boolean, r: Rng): Nota[] {
  const n: Nota[] = []
  if (s.ritmo === 'aire') return [0.5, 1.5, 2.5, 3.5].map((t) => ({ i: 'escobilla0', t, v: 0.4 }))
  if (noche) n.push({ i: 'patada', t: 0, v: 0.75 }, { i: 'patada', t: k % 2 ? 2.5 : 2.25, v: 0.6 }, { i: 'aro', t: 1, v: 0.42 }, { i: 'aro', t: 3, v: 0.5 })
  else for (const t of [0, 1, 2, 3]) n.push({ i: 'patada', t, v: t % 2 ? 0.78 : 0.88 }, ...(t % 2 ? [{ i: 'palmas', t, v: 0.3 } as const, { i: 'aro', t, v: 0.36 } as const] : []))
  for (let j = 0; j < 16; j++) if (j % 4 === 2 || (j % 2 === 0 && noche) || r() < 0.4) n.push({ i: 'escobilla0', t: j / 4, v: (j % 4 === 2 ? 0.7 : 0.26) * (noche ? 0.7 : 1) })
  if (!noche && k % 2) n.push({ i: 'escobilla1', t: 3.25, v: 0.3 })
  return n
}
/** Sidewalk house: Rhodes chords, felt kick and a bass that answers. */
export function crearCasa(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 88 : 112, swing: noche ? 0.07 : 0.045, nivel: noche ? 0.88 : 1, pulso: 36,
    compas(n, r) {
      const { s, k, vuelta } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = s.acordes[k % 8], f = grave(a.bajo, 26), c = s.canto?.[k % 8] ?? []
      voces = conducir(voces, a, 57, 4)
      const fondo = GOLPES[(k + vuelta) % 2].flatMap(([t, d], j) => voces.slice(j ? 1 : 0).map((m, v): Nota => ({ i: 'rhodes', t: t + 0.012 * v, m, d: noche ? d * 1.5 : d, v: j ? 0.3 : 0.38 })))
      if (s.ritmo === 'aire') for (const m of voces.slice(1)) fondo.push({ i: 'cuerdas', t: 0, m, d: 3.95, v: 0.34 })
      const notas = [...despejar(fondo, c, 0.5), ...bateria(s, k, noche, r)]
      if (s.ritmo !== 'pies' || noche) for (const [t, g, d] of BAJO[k % 2]) notas.push({ i: 'hondo', t, m: f + g > 40 ? f + g - 12 : f + g < 24 ? f + g + 12 : f + g, d, v: t ? 0.7 : 0.9 })
      if (s.voz) notas.push(...con(c, s.voz, s.voz === 'piano' ? 0.72 : 1))
      // The echo of the melody, three sixteenths later and at half voice.
      if (s.voz) notas.push(...con(c.filter((x) => x.t + 0.75 < 4), s.voz, 0.3).map((x) => ({ ...x, t: x.t + 0.75, d: 0.3, desde: undefined })))
      return transportar(notas, 3)
    },
  }
}
