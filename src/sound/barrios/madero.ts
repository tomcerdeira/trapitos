import { type Acorde, acordes, con, conducir, despejar, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from '../armonia'

/** The motif at a slow pace, with leaps the bandoneon reaches by sliding. */
const FUELLE = frase(`A4.4 C5.4 E5.8 | E5.2 D5.4 C5.4 D5.2 E5.4 | ~F5.10 E5.2 D5.4 | E5.12 -.4 | A4.2 C5.2 ~A5.8 G5.4 | F5.6 E5.2 D5.4 A4.4 | ~G#5.6 F5.2 E5.4 D5.4 | C5.4 B4.4 A4.8`)
const PIANO = frase(`-.4 E5.2 A5.2 G5.8 | -.4 C5.2 E5.2 A5.8 | -.4 D5.2 F5.2 E5.8 | -.4 C5.2 D5.2 B4.8 | -.4 A4.2 C5.2 E5.8 | -.4 F5.2 E5.2 D5.8 | -.4 G#4.2 B4.2 F5.8 | E5.12 -.4`)
const ACORDES = acordes('Am9 Fmaj7 Dm9 Am9 Fmaj7 Dm9 E7b9 Am9')

interface Seccion { largo: number; canto: Nota[][] | null; voz: 'bandoneon' | 'piano' | null; pulso: 0 | 1 | 2 }
const S = (largo: number, canto: Nota[][] | null, voz: Seccion['voz'], pulso: Seccion['pulso']): Seccion => ({ largo, canto, voz, pulso })
const FORMA: readonly Seccion[] = [S(4, null, null, 1), S(8, FUELLE, 'bandoneon', 2), S(8, PIANO, 'piano', 1), S(8, FUELLE, 'bandoneon', 2), S(4, null, null, 2)]
const FORMA_NOCHE: readonly Seccion[] = [S(4, null, null, 0), S(8, PIANO, 'piano', 0), S(8, FUELLE, 'bandoneon', 1), S(4, null, null, 1)]
/** 3-3-2 in slow motion. */
const BAJO = [[0, 0, 1.4], [1.5, 0, 1.3], [3, 7, 0.9]] as const

function maquina(k: number, nivel: number, acordesK: Acorde): Nota[] {
  if (!nivel) return []
  const n: Nota[] = [{ i: 'patada', t: 0, v: 0.9 }, { i: 'patada', t: k % 2 ? 2.75 : 2.5, v: 0.6 }]
  // A tick that bounces and fades: the echo is written out, so no extra node is needed.
  for (const [t, v] of [[0.75, 0.6], [1.5, 0.4], [2.25, 0.26], [3, 0.16]] as const) n.push({ i: 'tic', t, v })
  if (nivel < 2) return n
  n.push({ i: 'aro', t: 1, v: 0.5 }, { i: 'aro', t: 3, v: 0.6 }, { i: 'escobilla1', t: 2.75, v: 0.4 })
  for (let j = 0; j < 16; j++) if (j % 4) n.push({ i: 'escobilla0', t: j / 4, v: j % 4 === 2 ? 0.5 : 0.22 })
  for (const j of [2, 5, 8, 11, 14]) n.push({ i: 'piano', t: j / 4, m: 72 + (acordesK.notas[j % acordesK.notas.length] % 12), d: 0.5, v: 0.2 })
  return n
}
export function crearElectrotango(noche: boolean): Tema {
  let voces: number[] = []
  return {
    bpm: noche ? 68 : 76, swing: 0.03, nivel: 1, pulso: 28,
    compas(n) {
      const { s, k } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), a = ACORDES[k % 8], f = grave(a.bajo, 29), c = s.canto?.[k % 8] ?? []
      voces = conducir(voces, a, 67, 4)
      const fondo = voces.map((m): Nota => ({ i: 'vidrio', t: 0, m, d: 3.97, v: s.voz ? 0.5 : 0.66 }))
      if (s.pulso === 2 && s.voz) for (const m of voces.slice(0, 3)) fondo.push({ i: 'cuerdas', t: 0, m: m - 12, d: 3.95, v: 0.3 })
      const notas = [...despejar(fondo, c, 0.5), ...maquina(k, s.pulso, a)]
      for (const [t, g, d] of s.pulso ? BAJO : ([[0, 0, 3.6]] as const)) notas.push({ i: 'hondo', t, m: f + g > 41 ? f + g - 12 : f + g, d, v: t ? 0.7 : 0.92 })
      if (s.voz) notas.push(...con(c, s.voz, s.voz === 'piano' ? 0.8 : 0.95))
      if (s.voz === 'piano') notas.push(...con(c.filter((x) => x.t < 3), 'piano', 0.35, 12).map((x) => ({ ...x, t: x.t + 0.75 })))
      return transportar(notas, -5)
    },
  }
}
