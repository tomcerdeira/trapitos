import { abajo, type Acorde, acordes, adornar, con, conducir, escalaDe, frase, grave, type Nota, type Tema, transportar, ubicarSeccion } from './armonia'
import type { Rng } from './dsp'

export const LA_MENOR = [9, 11, 0, 2, 4, 5, 7, 8]
/** El motivo de Trapitos es el primer compás: la-do-mi, mi-re-do-re-mi. Aparece en todos los temas. */
export const ESTROFA = frase(`A4.2 C5.2 E5.3 E5.1 D5.2 C5.2 D5.2 E5.2 | C5.3 A4.5 -.4 E4.2 G4.2 | A4.2 D5.2 F5.3 F5.1 E5.2 D5.2 E5.2 F5.2 | ~E5.3 C5.5 -.4 A4.2 B4.2 |
  C5.2 F5.2 F5.1 E5.1 D5.2 C5.2 A4.2 C5.2 D5.2 | D5.3 B4.3 G4.2 -.2 G4.2 B4.2 D5.2 | E5.2 D5.1 E5.1 ~G#5.4 F5.2 E5.2 D5.2 B4.2 | A4.6 -.2 A5.1 -.1 A5.2 -.4`)
export const ACORDES_ESTROFA = acordes('Am Am Dm Am F G E7 Am')
export const ESTRIBILLO = frase(`C5.4 A4.2 C5.4 D5.2 C5.4 | B4.4 G4.2 B4.4 C5.2 D5.4 | ~E5.6 D5.2 C5.4 A4.4 | -.4 A4.2 C5.2 E5.2 E5.2 D5.2 C5.2 |
  A5.4 F5.2 A5.4 G5.2 F5.4 | G5.4 D5.2 G5.4 F5.2 D5.4 | E5.4 ~G#5.4 B5.4 ~G#5.4 | E5.2 -.2 E5.2 -.2 D5.1 C5.1 B4.2 G#4.4`)
export const ACORDES_ESTRIBILLO = acordes('F G Am Am F G E7 E7')
const RESPUESTA = frase(`E5.1 E5.1 -.2 E5.1 E5.1 -.2 C5.2 B4.2 A4.4 | -.8 E5.2 D5.2 C5.2 B4.2 | F5.1 F5.1 -.2 F5.1 F5.1 -.2 D5.2 C5.2 A4.4 | -.8 C5.2 B4.2 A4.2 G4.2 |
  A4.2 C5.2 F5.4 E5.2 C5.2 A4.4 | B4.2 D5.2 G5.4 F5.2 D5.2 B4.4 | G#4.2 B4.2 D5.2 E5.2 F5.2 E5.2 D5.2 B4.2 | A4.2 E5.2 A5.4 -.8`)
const PUENTE = frase(`D5.12 -.4 | C5.6 B4.2 A4.8 | G#4.4 B4.4 E5.8 | ~C5.12 -.4 | F5.6 E5.2 D5.4 F5.4 | E5.6 D5.2 C5.8 | B4.4 D5.4 G#4.4 B4.4 | A4.8 -.8`)
const ACORDES_PUENTE = acordes('Dm Am E7 Am Dm Am E7 Am')

type Melodia = 'keytar' | 'acordeon' | 'juntos' | 'organo' | 'solo' | null
interface Seccion { largo: number; tono: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: Melodia; ritmo: 'guira' | 'medio' | 'lleno' | 'corte'; adorno: number }
const S = (largo: number, acordesS: readonly Acorde[], canto: Nota[][] | null, voz: Melodia, ritmo: Seccion['ritmo'], tono = 0, adorno = 0.12): Seccion => ({ largo, acordes: acordesS, canto, voz, ritmo, tono, adorno })
const E = ACORDES_ESTROFA, C = ACORDES_ESTRIBILLO, P = ACORDES_PUENTE
const FORMA: readonly Seccion[] = [
  S(4, E, null, null, 'guira'), S(4, E, RESPUESTA, 'organo', 'medio'),
  S(8, E, ESTROFA, 'acordeon', 'lleno'), S(8, E, RESPUESTA, 'keytar', 'lleno'), S(8, C, ESTRIBILLO, 'juntos', 'lleno'),
  S(4, E, null, null, 'corte'), S(8, E, ESTROFA, 'keytar', 'lleno', 0, 0.35), S(8, P, PUENTE, 'acordeon', 'medio'),
  S(8, E, null, 'solo', 'lleno'), S(8, C, ESTRIBILLO, 'juntos', 'lleno', 2, 0.2), S(8, E, ESTROFA, 'keytar', 'lleno', 2, 0.4), S(4, E, RESPUESTA, 'organo', 'corte', 2),
]
/** De noche la cumbia se sienta en la vereda: acordeón, cuerdas y la güira casi al aire. */
const FORMA_NOCHE: readonly Seccion[] = [
  S(4, E, null, null, 'guira'), S(8, E, ESTROFA, 'acordeon', 'medio'), S(8, P, PUENTE, 'acordeon', 'medio'), S(8, C, ESTRIBILLO, 'organo', 'medio'), S(8, E, RESPUESTA, 'acordeon', 'medio', 0, 0.25), S(4, E, null, null, 'guira'), S(8, E, ESTROFA, 'organo', 'medio', 0, 0.3), S(8, C, ESTRIBILLO, 'acordeon', 'medio'),
]
const BAJOS = [
  [[0, 0, 1.4], [2, 2, 0.8], [3, 1, 0.8]], [[0, 0, 1.4], [2, 2, 0.45], [2.5, 2, 0.4], [3, 1, 0.8]], [[0, 0, 0.9], [1.5, 0, 0.4], [2, 2, 0.8], [3, 3, 0.45], [3.5, 2, 0.45]],
] as const

export function linea(a: Acorde, sigue: Acorde, r: Rng, patron: number): Nota[] {
  const f = grave(a.bajo, 31), quinta = f + 7 > 45 ? f - 5 : f + 7, tercera = grave(a.notas[1], f - 5 < 28 ? f : f - 5)
  const grados = [f, tercera, quinta, f + 12 > 47 ? f : f + 12]
  const notas: Nota[] = BAJOS[patron % BAJOS.length].map(([t, g, d]) => ({ i: 'bajo', t, m: grados[g], d, v: t ? 0.82 : 0.95 }))
  const destino = grave(sigue.bajo, 31)
  if (sigue.bajo !== a.bajo && r() < 0.6) notas.push({ i: 'bajo', t: 3.75, m: destino + (r() < 0.5 ? -1 : 2), d: 0.22, v: 0.62 })
  return notas
}
export function guira(r: Rng, fuerza: number): Nota[] {
  return [0, 1, 2, 3].flatMap((b): Nota[] => [
    { i: 'guiraLarga', t: b, v: fuerza * (b % 2 ? 1 : 0.85) }, { i: 'guiraCorta', t: b + 0.5, v: fuerza * 0.55 }, { i: 'guiraCorta', t: b + 0.75, v: fuerza * 0.75 },
    ...(r() < 0.1 ? [{ i: 'guiraCorta', t: b + 0.25, v: fuerza * 0.35 } as const] : []),
  ])
}
export function congas(r: Rng, fuerza: number): Nota[] {
  const notas: Nota[] = [[0, 'congaDedo', 0.5], [0.5, 'congaDedo', 0.3], [1, 'congaSlap', 0.75], [1.5, 'congaDedo', 0.35], [2, 'congaDedo', 0.45], [2.5, 'congaDedo', 0.3], [3, 'conga', 0.85], [3.5, 'conga', 0.8]].map(([t, i, v]) => ({ t, i, v: (v as number) * fuerza }) as Nota)
  if (r() < 0.35) notas.push({ i: 'tumba', t: 1.75, v: 0.7 * fuerza })
  if (r() < 0.25) notas.push({ i: 'congaSlap', t: 2.75, v: 0.5 * fuerza })
  return notas
}
/** Repique que cierra cada frase. Hay cinco y ninguno se repite dos veces seguidas. */
export function repique(n: number): Nota[] {
  const o = (t: number, i: Nota['i'], v = 0.85): Nota => ({ i, t, v })
  return [
    [o(3, 'octapad0'), o(3.25, 'octapad0', 0.7), o(3.5, 'octapad1'), o(3.75, 'octapad2')],
    [o(2.5, 'timbal0'), o(2.75, 'timbal0', 0.6), o(3, 'timbal1'), o(3.25, 'timbal0', 0.7), o(3.5, 'timbal1'), o(3.75, 'timbal1', 0.9)],
    [o(2, 'octapad0'), o(2.75, 'octapad1'), o(3.5, 'octapad2', 1)],
    [o(3, 'timbal0'), o(3 + 1 / 6, 'timbal0', 0.6), o(3 + 1 / 3, 'timbal0', 0.7), o(3.5, 'timbal1'), o(3 + 2 / 3, 'timbal1', 0.7), o(3 + 5 / 6, 'octapad2')],
    [o(2, 'octapad0', 0.7), o(2.25, 'octapad0', 0.6), o(2.5, 'octapad1', 0.8), o(3, 'timbal1'), o(3.5, 'congaSlap', 1)],
  ][n % 5]
}
/** Solo: salta por notas del acorde en los tiempos fuertes y camina por la escala entre medio. */
function solo(a: Acorde, r: Rng, desde: { m: number }): Nota[] {
  const notas: Nota[] = [], ritmo = ([[2, 2, 1, 1, 2, 2, 2, 4], [3, 3, 2, 3, 3, 2], [1, 1, 1, 1, 4, 2, 2, 4], [4, 2, 2, 2, 1, 1, 4]] as const)[Math.floor(r() * 4)]
  let t = 0
  for (const s of ritmo) {
    const paso = (t % 1 === 0 ? a.notas : escalaDe(a, LA_MENOR)), sentido = desde.m > 84 ? -1 : desde.m < 70 ? 1 : r() < 0.5 ? -1 : 1
    let m = desde.m + sentido * (r() < 0.2 ? 4 : 1)
    while (!paso.includes(((m % 12) + 12) % 12)) m += sentido
    if (r() > 0.13) notas.push({ i: 'keytar', t, m, d: s / 4 * 0.92, v: t % 1 ? 0.76 : 0.95, desde: s >= 3 && r() < 0.6 ? m - 2 : undefined })
    desde.m = m
    t += s / 4
  }
  return notas
}
function melodia(s: Seccion, k: number, r: Rng, mano: { m: number }, cambia: boolean): Nota[] {
  if (s.voz === 'solo') return solo(s.acordes[k % 8], r, mano)
  if (!s.canto || !s.voz) return []
  const c = adornar(s.canto[k % s.canto.length], r, escalaDe(s.acordes[k % 8], LA_MENOR), s.adorno), v = cambia ? ({ keytar: 'acordeon', acordeon: 'keytar', juntos: 'juntos', organo: 'organo' } as const)[s.voz] : s.voz
  if (v === 'juntos') return [...con(c, 'keytar'), ...abajo(c, s.acordes[k % 8], LA_MENOR, 'acordeon', 0.75)]
  return v === 'organo' ? con(c, 'organo', 0.9, 0) : con(c, v)
}

export function crearCumbia(noche: boolean): Tema {
  let voces: number[] = []
  const mano = { m: 76 }
  return {
    bpm: noche ? 86 : 94, swing: 0.018, nivel: 1,
    compas(n, r) {
      const { s, k, vuelta, proxima } = ubicarSeccion(noche ? FORMA_NOCHE : FORMA, n), sube = s.tono + (vuelta % 3 === 2 ? -2 : 0)
      const a = s.acordes[k % 8], sigue = k + 1 < s.largo ? s.acordes[(k + 1) % 8] : proxima.acordes[0], ultimo = k === s.largo - 1
      voces = conducir(voces, a, 62, 3)
      const notas = melodia(s, k, r, mano, vuelta % 2 === 1)
      if (s.ritmo !== 'corte' || k % 2 === 0) notas.push(...guira(r, (s.ritmo === 'guira' && k < 2 ? 0.65 + 0.15 * k : 0.85) * (noche ? 0.6 : 1)))
      if (s.ritmo !== 'guira' || k >= 1) notas.push(...congas(r, noche ? 0.55 : 0.8))
      // El fuelle solo, con la quinta vacía: el puerto antes de que arranque la banda.
      if (!s.canto && s.ritmo === 'guira') for (const x of [grave(a.bajo, 57), grave(a.bajo, 57) + 7]) notas.push({ i: 'acordeon', t: 0, m: x, d: 3.7, v: 0.36 })
      if (s.ritmo !== 'guira' || k >= 2) notas.push(...linea(a, sigue, r, k % 4 === 3 ? 2 : k % 2))
      if (s.ritmo === 'lleno') {
        for (const t of [0.5, 1.5, 2.5, 3.5]) for (const m of voces) notas.push({ i: 'organo', t, m, d: 0.2, v: t % 2 === 0.5 ? 0.52 : 0.44 })
        notas.push({ i: 'bombo', t: 0, v: 0.85 }, { i: 'bombo', t: 2, v: 0.7 })
      } else if (s.ritmo === 'medio') for (const m of voces) notas.push({ i: 'cuerdas', t: 0, m, d: 3.9, v: 0.34 })
      if (s.voz === 'juntos') for (const t of [0, 1, 2, 3]) notas.push({ i: 'campana', t, v: t % 2 ? 0.4 : 0.55 })
      if (s.ritmo === 'corte') { notas.push({ i: 'palmas', t: 1, v: 0.7 }, { i: 'palmas', t: 3, v: 0.8 }); if (k % 2) notas.push({ i: 'eh', t: 3, v: 0.65 }, ...repique(k)) }
      if (ultimo && !noche) notas.push(...repique(Math.floor(n / 4) + vuelta))
      if (k === 0 && n > 0 && s.ritmo === 'lleno') notas.push({ i: 'platillo', t: 0, v: 0.5 })
      return transportar(notas, sube)
    },
  }
}
