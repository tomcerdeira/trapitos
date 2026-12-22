import { type Acorde, acordes, adornar, con, conducir, despejar, frase, grave, type Nota, type Tema, ubicarSeccion } from './armonia'
import type { Rng } from './dsp'

const RE_MENOR = [2, 4, 5, 7, 9, 10, 0, 1]
const A = frase(`A4.6 D5.2 F5.6 E5.2 | E5.4 D5.2 C5.2 D5.8 | D5.6 C5.2 Bb4.4 A4.2 Bb4.2 | ~C#5.6 Bb4.2 A4.8 |
  Bb4.6 D5.2 ~G5.6 F5.2 | F5.4 E5.2 D5.2 A4.8 | G4.2 Bb4.2 ~E5.4 D5.2 C#5.2 Bb4.2 G4.2 | A4.12 -.4`)
const ACORDES_A = acordes('Dm9 Dm/C Bbmaj7 A7b9 Gm6 Dm/F Em7b5 A7b9')
/** The Trapitos motif, in D minor and with air. */
const B = frase(`D4.2 F4.2 A4.3 A4.1 G4.2 F4.2 G4.2 A4.2 | G4.3 E4.5 -.2 C5.2 Bb4.2 G4.2 | A4.2 C5.2 F5.3 F5.1 E5.2 C5.2 D5.2 E5.2 | ~D5.10 -.2 D5.2 F5.2 |
  ~G5.4 F5.2 E5.2 D5.4 Bb4.4 | A4.4 C#5.4 E5.4 ~G5.4 | F5.6 E5.2 D5.8 | -.4 D5.2 C5.2 Bb4.2 A4.2 F#4.4`)
const ACORDES_B = acordes('Dm9 C7 Fmaj7 Bbmaj7 Em7b5 A7b9 Dm9 D7')
const PIANO = frase(`D5.2 A4.2 F4.2 A4.2 D5.2 E5.2 F5.4 | -.2 E5.2 D5.2 C5.2 A4.8 | D5.2 Bb4.2 F4.2 Bb4.2 D5.2 F5.2 A5.4 | G5.2 E5.2 C#5.2 Bb4.2 A4.8 |
  Bb4.2 D5.2 G5.4 -.2 F5.2 E5.2 D5.2 | F5.2 D5.2 A4.4 -.8 | E5.2 G5.2 Bb5.4 A5.2 G5.2 E5.2 D5.2 | C#5.8 -.8`)

interface Seccion { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; voz: 'bandoneon' | 'piano' | 'duo' | null; base: 'vacio' | 'camina' | 'tres' | 'marcato'; bateria: number; variacion?: boolean }
const S = (largo: number, ac: readonly Acorde[], canto: Nota[][] | null, voz: Seccion['voz'], base: Seccion['base'], bateria: number, variacion = false): Seccion => ({ largo, acordes: ac, canto, voz, base, bateria, variacion })
const FORMA: readonly Seccion[] = [
  S(4, ACORDES_A, null, null, 'vacio', 0), S(4, ACORDES_A, null, null, 'tres', 0.6),
  S(8, ACORDES_A, A, 'bandoneon', 'tres', 0.8), S(8, ACORDES_B, B, 'bandoneon', 'camina', 1), S(8, ACORDES_A, PIANO, 'piano', 'tres', 0.7),
  S(8, ACORDES_B, B, 'duo', 'marcato', 1), S(4, ACORDES_A, null, null, 'vacio', 0.4), S(8, ACORDES_A, A, 'bandoneon', 'tres', 1, true), S(8, ACORDES_A, A, 'duo', 'marcato', 1),
]

/** 3-3-2: the pulse of all new tango. */
const TRES = [0, 1.5, 3]
function bajos(s: Seccion, a: Acorde, sigue: Acorde, r: Rng): Nota[] {
  const f = grave(a.bajo, 28), q = f + 7, meta = grave(sigue.bajo, 28), i = 'contrabajo'
  if (s.base === 'vacio') return [{ i, t: 0, m: f, d: 3.5, v: 0.7 }]
  if (s.base === 'camina') return [{ i, t: 0, m: f, d: 0.95, v: 0.9 }, { i, t: 1, m: grave(a.notas[1], f), d: 0.95, v: 0.72 }, { i, t: 2, m: q, d: 0.95, v: 0.82 }, { i, t: 3, m: meta + (r() < 0.6 ? -1 : 1), d: 0.95, v: 0.75 }]
  if (s.base === 'marcato') return [0, 1, 2, 3].map((t): Nota => ({ i, t, m: t % 2 ? q : f, d: 0.6, v: t % 2 ? 0.7 : 0.95 }))
  // Drag: the last note slides into the next bar.
  return [{ i, t: 0, m: f, d: 1.3, v: 0.95 }, { i, t: 1.5, m: q, d: 1.2, v: 0.8 }, { i, t: 3, m: f, d: 0.55, v: 0.75 }, ...(r() < 0.7 ? [{ i, t: 3.55, m: meta, d: 0.42, v: 0.6, desde: meta - 4 } as Nota] : [])]
}
function acompanar(s: Seccion, voces: readonly number[], k: number, r: Rng): Nota[] {
  const n: Nota[] = []
  if (s.base === 'vacio' || s.voz === 'piano') { const arpa = [...voces, voces[0] + 12, voces[1] + 12]; for (let j = 0; j < 8; j++) if (s.base === 'vacio') n.push({ i: 'piano', t: j / 2, m: arpa[[0, 2, 4, 3, 1, 3, 4, 2][(j + k) % 8] % arpa.length], d: 1.6, v: 0.36 + 0.12 * r() }) }
  else for (const t of s.base === 'marcato' ? [0, 1, 2, 3] : TRES) for (const m of t % 2 ? voces.slice(1) : voces) n.push({ i: 'piano', t, m, d: s.base === 'camina' ? 1.2 : 0.4, v: (t ? 0.32 : 0.42) * (s.base === 'marcato' ? 1.15 : 1) })
  if (s.voz !== 'bandoneon' || s.base === 'marcato') for (const m of voces.slice(1)) n.push({ i: 'cuerdas', t: 0, m: m + (s.voz === 'duo' ? 0 : 12) - 12, d: 3.9, v: 0.36 })
  if (s.voz === 'piano') for (const m of voces) n.push({ i: 'bandoneon', t: 1.5, m, d: 0.35, v: 0.24 }, { i: 'bandoneon', t: 3, m, d: 0.35, v: 0.2 })
  return n
}
function bateria(k: number, nivel: number, r: Rng): Nota[] {
  if (!nivel) return []
  const n: Nota[] = [{ i: 'bombo', t: 0, v: 0.8 * nivel }, { i: 'aro', t: 2, v: 0.5 * nivel }, { i: 'escobilla1', t: 1.75, v: 0.35 * nivel }]
  if (nivel > 0.7) n.push({ i: 'bombo', t: 2.5 + (k % 4 === 3 ? 0.25 : 0), v: 0.55 * nivel }, { i: 'aro', t: 3.5, v: 0.22 * nivel })
  for (let j = 0; j < 16; j++) if (j % 2 === 0 || r() < 0.28 * nivel) n.push({ i: 'escobilla0', t: j / 4, v: (j % 4 === 2 ? 0.42 : 0.22) * nivel })
  return n
}
/** Variation: running sixteenths that wrap the melody, as at the end of a tango. */
function variar(canto: readonly Nota[], a: Acorde): Nota[] {
  const notas: Nota[] = []
  for (let j = 0; j < 16; j++) {
    const guia = canto.filter((n) => n.t <= j / 4).at(-1)?.m ?? 74, giro = [0, -1, 0, 1][j % 4], tonos = giro ? RE_MENOR : a.notas
    let m = guia + giro * 2 - (j % 8 >= 4 ? 5 : 0)
    while (!tonos.includes(((m % 12) + 12) % 12)) m += giro || -1
    notas.push({ i: 'bandoneon', t: j / 4, m, d: 0.23, v: j % 4 ? 0.6 : 0.85 })
  }
  return notas
}
function melodia(s: Seccion, k: number, a: Acorde, r: Rng, vuelta: number): Nota[] {
  if (!s.canto || !s.voz) return []
  const c = s.canto[k % 8]
  if (s.variacion && k % 4 !== 3) return variar(c, a)
  const x = adornar(c, r, RE_MENOR, 0.15 + 0.12 * (vuelta % 3))
  if (s.voz === 'duo') return [...con(x, 'bandoneon'), ...con(x, 'piano', 0.6, 12)]
  return vuelta % 2 && s.voz === 'piano' ? con(x, 'bandoneon', 0.85) : con(x, s.voz, s.voz === 'piano' ? 0.8 : 1)
}

export function crearTango(): Tema {
  let voces: number[] = []
  return {
    bpm: 88, swing: 0.03, nivel: 0.77, pulso: 26,
    compas(n, r) {
      const { s, k, vuelta, proxima } = ubicarSeccion(FORMA, n), a = s.acordes[k % 8], sigue = k + 1 < s.largo ? s.acordes[(k + 1) % 8] : proxima.acordes[0]
      voces = conducir(voces, a, 60, 4)
      const canto = melodia(s, k, a, r, vuelta), notas = [...canto, ...bajos(s, a, sigue, r), ...despejar(acompanar(s, voces, k, r), canto), ...bateria(k, s.bateria, r)]
      if (k === s.largo - 1 && proxima.bateria > s.bateria) notas.push({ i: 'subida', t: 4 - 1.85 * 88 / 60, v: 0.4 })
      return notas
    },
  }
}
