import { type Acorde, acordes, con, conducir, despejar, frase, grave, type Instrumento, type Nota, type Tema } from './armonia'
import { congas, guira, repique } from './cumbia'
import type { Rng } from './dsp'

interface Momento { a: Acorde; voces: readonly number[]; k: number; vuelta: number; r: Rng }
interface Pieza { bpm: number; swing?: number; nivel: number; acordes: readonly Acorde[]; canto: Nota[][]; voces: readonly (Instrumento | null)[]; fuerza?: number; base: (m: Momento) => Nota[] }
/** One tune over a loop of chords. Each time round, another instrument takes the tune, or nobody does. */
const pieza = (p: Pieza) => (): Tema => {
  let voces: number[] = []
  return {
    bpm: p.bpm, swing: p.swing ?? 0, nivel: p.nivel,
    compas(n, r) {
      const k = n % p.acordes.length, vuelta = Math.floor(n / p.acordes.length), a = p.acordes[k], quien = p.voces[vuelta % p.voces.length]
      voces = conducir(voces, a, 62, 3)
      const canto = quien ? con(p.canto[k % p.canto.length], quien, p.fuerza ?? 0.9) : []
      const base = p.base({ a, voces, k, vuelta, r })
      return [...canto, ...despejar(base.filter((x) => x.m), canto), ...base.filter((x) => !x.m)]
    },
  }
}
const golpe = (i: Instrumento, v: number, ...ts: number[]): Nota[] => ts.map((t) => ({ i, t, v }))
const bloque = (i: Instrumento, voces: readonly number[], v: number, d: number, ...ts: number[]): Nota[] => ts.flatMap((t) => voces.map((m): Nota => ({ i, t, m, d, v })))
const quinta = (a: Acorde, piso: number) => { const f = grave(a.bajo, piso); return f + 7 > piso + 14 ? f - 5 : f + 7 }

export const crearPersecucion = pieza({
  bpm: 156, nivel: 1.05, acordes: acordes('Em Em Am Em C D B7 Em'), voces: ['keytar', 'acordeon', null, 'keytar'],
  canto: frase(`E5.1 E5.1 G5.2 E5.2 B4.2 E5.1 E5.1 G5.2 A5.2 G5.2 | F#5.2 E5.2 D5.2 B4.2 E5.4 -.4 | C5.1 C5.1 E5.2 C5.2 A4.2 C5.2 E5.2 A5.4 | G5.2 F#5.2 E5.2 D5.2 B4.4 -.4 |
    G5.2 G5.2 E5.2 C5.2 G5.2 A5.2 G5.2 E5.2 | F#5.2 F#5.2 D5.2 A4.2 F#5.2 G5.2 F#5.2 D5.2 | ~D#5.4 F#5.4 A5.4 ~B5.4 | E5.2 -.2 E5.2 -.2 E5.4 -.4`),
  base: ({ a, voces, k, vuelta, r }) => {
    const f = grave(a.bajo, 28)
    return [
      ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t): Nota => ({ i: 'bajo', t, m: t % 2 === 1.5 ? f + 12 : t === 3 ? quinta(a, 28) : f, d: 0.36, v: t % 1 ? 0.62 : 0.85 })),
      ...bloque('organo', voces, 0.5, 0.18, 0.5, 1.5, 2.5, 3.5), ...guira(r, 0.8), ...golpe('bombo', 0.85, 0, 2), ...golpe('congaSlap', 0.7, 1, 3), ...golpe('conga', 0.65, 1.5, 3.5), ...golpe('campana', 0.4, 0, 1, 2, 3),
      ...(vuelta % 4 === 2 ? bloque('bandoneon', voces.map((m) => m + 12), 0.8, 0.25, 0, 1.5, 3) : []), ...(k % 4 === 3 ? repique(k + vuelta) : []), ...(k === 0 ? golpe('platillo', 0.4, 0) : []),
    ]
  },
})
export const crearBolero = pieza({
  bpm: 84, swing: 0.02, nivel: 0.95, acordes: acordes('Cmaj7 Am7 Dm7 G7 Em7 Am7 Dm7 G7b9'), voces: ['bandoneon', 'cuerdas', 'piano'],
  canto: frase(`E5.6 D5.2 C5.4 G4.4 | ~C5.10 -.2 B4.2 C5.2 | D5.6 C5.2 A4.4 F4.4 | ~B4.10 -.6 | G5.6 E5.2 D5.4 B4.4 | ~C5.8 E5.4 A4.4 | F5.4 E5.4 D5.4 C5.4 | ~B4.6 G#4.2 G4.4 -.4`),
  base: ({ a, voces, k, r }) => [
    { i: 'contrabajo', t: 0, m: grave(a.bajo, 28), d: 1.8, v: 0.8 }, { i: 'contrabajo', t: 2, m: quinta(a, 28), d: 0.9, v: 0.65 }, { i: 'contrabajo', t: 3, m: grave(a.notas[1], 28), d: 0.9, v: 0.6 },
    ...[0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t, j): Nota => ({ i: 'piano', t, m: [...voces, voces[0] + 12][(j + k) % 4], d: 0.8, v: 0.36 })),
    ...congas(r, 0.42), ...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t): Nota => ({ i: 'escobilla0', t, v: t % 1 ? 0.24 : 0.36 })), ...golpe('aro', 0.32, 1, 3),
  ],
})
export const crearMapa = pieza({
  bpm: 74, nivel: 1, acordes: acordes('Dm9 Bbmaj7 Fmaj7 C6 Gm7 Dm9 Bbmaj7 A7'), voces: [null, 'piano', 'bandoneon'], fuerza: 0.6,
  canto: frase(`A5.8 F5.4 E5.4 | D5.12 -.4 | C5.6 D5.2 E5.4 A5.4 | ~G5.12 -.4 | Bb5.8 A5.4 G5.4 | F5.12 -.4 | D5.4 F5.4 ~A5.8 | ~E5.12 -.4`),
  base: ({ a, voces, k, r }) => [
    ...bloque('cuerdas', voces, 0.4, 3.95, 0), { i: 'contrabajo', t: 0, m: grave(a.bajo, 28), d: 3.4, v: 0.55 },
    ...Array.from({ length: 8 }, (_, j): Nota => ({ i: 'piano', t: j / 2, m: [...voces, ...voces.map((m) => m + 12)][[0, 3, 1, 4, 2, 5, 1, 3][(j + k) % 8]], d: 1.6, v: 0.26 + 0.1 * r() })), ...golpe('aro', 0.2, 2),
  ],
})
export const crearCierre = pieza({
  bpm: 112, swing: 0.03, nivel: 0.95, acordes: acordes('Fmaj7 Gm7 Am7 D7 Gm7 C7 Fmaj7 C7'), voces: ['acordeon', 'piano', null], fuerza: 0.85,
  canto: frase(`A4.3 C5.3 E5.6 -.4 | D5.3 Bb4.3 F5.4 D5.6 | E5.3 C5.3 G5.6 -.4 | F#5.3 E5.3 D5.4 C5.6 | Bb4.3 D5.3 F5.4 A5.6 | G5.3 E5.3 Bb4.4 C5.6 | ~A4.10 -.6 | -.8 C5.2 D5.2 E5.2 G5.2`),
  base: ({ a, voces, k }) => [
    { i: 'contrabajo', t: 0, m: grave(a.bajo, 28), d: 1.3, v: 0.85 }, { i: 'contrabajo', t: 1.5, m: quinta(a, 28), d: 0.45, v: 0.6 }, { i: 'contrabajo', t: 2, m: quinta(a, 28), d: 1.3, v: 0.8 }, { i: 'contrabajo', t: 3.5, m: grave(a.bajo, 28), d: 0.45, v: 0.6 },
    ...bloque('piano', voces, 0.4, 0.35, ...(k % 2 ? [0.5, 1.5, 3] : [0, 1, 2.5])), ...golpe('aro', 0.5, ...(k % 2 ? [1, 2.5] : [0, 1.5, 3])), ...Array.from({ length: 8 }, (_, j): Nota => ({ i: 'escobilla0', t: j / 2, v: j % 2 ? 0.42 : 0.28 })), ...golpe('bombo', 0.4, 0, 2),
  ],
})
export const crearManejo = pieza({
  bpm: 118, swing: 0.04, nivel: 1, acordes: acordes('Am7 D7 Am7 D7 Fmaj7 G7 Am7 E7'), voces: [null, 'keytar', 'organo'], fuerza: 0.8,
  canto: frase(`A4.3 C5.1 -.2 D5.2 E5.4 -.4 | -.2 F#5.2 E5.2 D5.2 C5.2 A4.2 -.4 | A4.3 C5.1 -.2 D5.2 G5.4 E5.4 | ~F#5.6 -.10 | A5.3 G5.1 E5.4 C5.4 -.4 | B4.3 D5.1 G5.4 F5.4 D5.4 | E5.2 D5.2 C5.2 A4.2 -.8 | G#4.2 B4.2 D5.2 E5.2 -.8`),
  base: ({ a, voces, k }) => {
    const f = grave(a.bajo, 28)
    return [
      ...([[0, f, 0.4], [0.75, f, 0.2], [1.5, f + 12, 0.3], [2, f, 0.4], [2.75, f + 10, 0.2], [3.25, f + 7, 0.5]] as const).map(([t, m, d]): Nota => ({ i: 'bajo', t, m, d, v: t % 1 ? 0.7 : 0.92 })),
      ...bloque('organo', voces, 0.5, 0.2, 0.5, 1.75, 2.5), ...golpe('bombo', 0.85, 0, 1.75, 2.5), ...golpe('timbal1', 0.55, 1, 3), ...Array.from({ length: 8 }, (_, j): Nota => ({ i: 'tic', t: j / 2, v: j % 2 ? 0.5 : 0.3 })), ...golpe('congaDedo', 0.4, 1.25, 2.25, 3.75), ...(k === 7 ? repique(2) : []),
    ]
  },
})
export const crearSigilo = pieza({
  bpm: 100, swing: 0.1, nivel: 1.05, acordes: acordes('Dm Dm Gm A7 Dm Bb Em7b5 A7'), voces: ['piano', null, 'bandoneon'], fuerza: 0.75,
  canto: frase(`D5.1 -.1 F5.1 -.1 A5.1 -.3 G#5.1 -.1 A5.1 -.5 | -.8 F5.1 -.1 E5.1 -.1 D5.1 -.3 | G4.1 -.1 Bb4.1 -.1 D5.1 -.3 C#5.1 -.1 D5.1 -.5 | -.8 E5.2 ~C#5.6 |
    D5.1 -.1 F5.1 -.1 A5.1 -.3 G#5.1 -.1 A5.1 -.5 | Bb5.1 -.1 A5.1 -.1 F5.1 -.3 D5.1 -.7 | G5.1 -.1 E5.1 -.1 Bb4.1 -.3 G4.1 -.7 | -.4 A4.1 -.1 C#5.1 -.1 E5.1 -.7`),
  base: ({ a, voces, k }) => [
    ...[0, 1, 2, 3].map((t): Nota => ({ i: 'contrabajo', t, m: t % 2 ? quinta(a, 28) : grave(a.bajo, 28), d: 0.22, v: t % 2 ? 0.7 : 0.9 })), ...bloque('piano', voces, 0.3, 0.14, 1.5, 3.5),
    ...golpe('aro', 0.4, 1, 3), ...golpe('tic', 0.5, 0.5, 1.5, 2.5, 3.5), ...golpe('congaDedo', 0.35, 2.75), ...(k % 4 === 3 ? golpe('campana', 0.35, 3.5) : []),
  ],
})
export const crearFiesta = pieza({
  bpm: 142, nivel: 1, acordes: acordes('C G Am F C G F G'), voces: ['acordeon', 'keytar', null], fuerza: 1,
  canto: frase(`G5.2 E5.2 C5.2 E5.2 G5.4 A5.4 | G5.2 D5.2 B4.2 D5.2 G5.6 -.2 | A5.2 E5.2 C5.2 E5.2 A5.4 B5.4 | ~C5.6 A4.2 F5.4 E5.4 |
    E5.2 G5.2 G5.2 E5.2 C5.4 E5.4 | D5.2 G5.2 G5.2 D5.2 B4.4 D5.4 | A5.4 G5.2 F5.2 A5.4 F5.4 | G5.2 G5.2 A5.2 B5.2 G5.4 -.4`),
  base: ({ a, voces, k, vuelta, r }) => [
    ...[0, 1, 2, 3].map((t): Nota => ({ i: 'bajo', t, m: t % 2 ? quinta(a, 28) : grave(a.bajo, 28), d: 0.5, v: t % 2 ? 0.8 : 0.98 })), ...bloque('piano', voces.map((m) => m + 12), 0.55, 0.2, 0.5, 1.5, 2.5, 3.5),
    ...guira(r, 0.85), ...golpe('bombo', 0.8, 0, 2), ...golpe('timbal1', 0.5, 1, 3), ...(vuelta % 3 === 2 ? [...golpe('palmas', 0.8, 1, 3), ...(k % 2 ? golpe('eh', 0.7, 3) : [])] : []), ...(k % 4 === 3 ? repique(k) : []),
  ],
})
export const crearComparsa = pieza({
  bpm: 122, nivel: 1.05, acordes: acordes('Am Am Am Am'), voces: [null], canto: [[]],
  base: ({ k, vuelta }) => [
    ...golpe('bombo', 1, 0, 1.5, 2, 3), ...golpe('bombo', 0.55, 3.5), ...Array.from({ length: 16 }, (_, j): Nota => ({ i: j % 4 === 2 ? 'timbal1' : 'timbal0', t: j / 4, v: [0.75, 0.28, 0.5, 0.28][j % 4] })),
    ...golpe('platillo', 0.4, 0, 2), ...golpe('campana', 0.55, 0, 0.75, 1.5, 2.5, 3), ...golpe('congaSlap', 0.7, 1, 3), ...(vuelta % 2 ? golpe('palmas', 0.8, 1, 2, 3) : []), ...(k === 3 ? [...golpe('eh', 0.9, 2.5, 3), ...repique(vuelta)] : []),
  ],
})
