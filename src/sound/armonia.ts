import type { Rng } from './dsp'

export type Instrumento = 'keytar' | 'acordeon' | 'bandoneon' | 'cuerdas' | 'piano' | 'organo' | 'bajo' | 'contrabajo' | 'sub'
  | 'guiraLarga' | 'guiraCorta' | 'conga' | 'tumba' | 'congaDedo' | 'congaSlap' | 'campana' | 'octapad0' | 'octapad1' | 'octapad2' | 'timbal0' | 'timbal1'
  | 'guitarra' | 'violin' | 'pizz' | 'rhodes' | 'bronce' | 'vidrio' | 'hondo' | 'leguero' | 'legueroAro' | 'redoblante' | 'murguero' | 'chapon0' | 'chapon1' | 'patada'
  | 'bombo' | 'escobilla0' | 'escobilla1' | 'aro' | 'tic' | 'palmas' | 'eh' | 'subida' | 'platillo'
/** `t` and `d` in quarter notes from the start of the bar. */
export interface Nota { i: Instrumento; t: number; v: number; m?: number; d?: number; /** Note it slides from. */ desde?: number }
export interface Tema {
  bpm: number
  /** Quarter notes per bar. */
  negras?: number
  /** Volume that levels it with the other tunes. */
  nivel?: number
  /** Note of the tension pulse added on top. */
  pulso?: number
  /** Delay of the second sixteenth of each pair, in quarter notes. */
  swing: number
  compas(n: number, r: Rng): Nota[]
}

const LETRAS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** "A4.2 C#5.4 -.2": note and duration in sixteenths. `-` is a rest, a leading `~` slides from the previous one. */
export function frase(texto: string, negras = 4): Nota[][] {
  return texto.split('|').map((compas) => {
    let t = 0, previa = 0
    const notas: Nota[] = []
    for (const s of compas.trim().split(/\s+/)) {
      const [nombre, dur] = s.split('.'), d = Number(dur) / 4, x = /^(~?)([A-G])([#b]?)(\d)$/.exec(nombre)
      if (x) {
        const m = LETRAS[x[2]] + (x[3] === '#' ? 1 : x[3] === 'b' ? -1 : 0) + 12 * (Number(x[4]) + 1)
        notas.push({ i: 'keytar', t, d, m, v: t % 1 === 0 ? 0.95 : 0.8, desde: x[1] ? previa : undefined })
        previa = m
      }
      t += d
    }
    if (Math.abs(t - negras) > 1e-6) throw new Error(`Compás de ${t} negras: ${compas}`)
    return notas
  })
}

const TIPOS: Record<string, readonly number[]> = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], '7b9': [0, 4, 7, 10, 13], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10], dim: [0, 3, 6, 9] }
export interface Acorde { raiz: number; bajo: number; notas: readonly number[] }
export function acorde(nombre: string): Acorde {
  const [cuerpo, bajo] = nombre.split('/'), x = /^([A-G])([#b]?)(.*)$/.exec(cuerpo)!
  const clase = (l: string, a: string) => (LETRAS[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12
  const raiz = clase(x[1], x[2])
  return { raiz, bajo: bajo ? clase(bajo[0], bajo[1] ?? '') : raiz, notas: TIPOS[x[3]].map((i) => (raiz + i) % 12) }
}
export const acordes = (texto: string) => texto.trim().split(/\s+/).map(acorde)

/** Voice leading: each chord note goes to the place closest to the previous chord. */
export function conducir(previo: readonly number[], a: Acorde, centro: number, voces: number): number[] {
  const clases = a.notas.length > voces ? a.notas.filter((_, i) => i !== 0).slice(0, voces) : a.notas
  const ref = previo.length ? previo : [centro - 5, centro, centro + 4, centro + 8]
  const sale = clases.map((c, i) => {
    const meta = ref[Math.min(i, ref.length - 1)] * 0.8 + centro * 0.2
    let m = c + 12 * Math.round((meta - c) / 12)
    while (m > centro + 10) m -= 12
    while (m < centro - 10) m += 12
    return m
  })
  const orden = [...new Set(sale)].sort((x, y) => x - y)
  for (let i = 1; i < orden.length; i++) if (orden[i] - orden[i - 1] < 2) orden[i - 1] += 12
  return orden.sort((x, y) => x - y)
}
/** The accompaniment stays off the melody: drops the notes a semitone away from a long note sounding at the same time. */
export function despejar(fondo: readonly Nota[], canto: readonly Nota[], larga = 0.75): Nota[] {
  const largas = canto.filter((c) => c.m && (c.d ?? 0) >= larga)
  return fondo.filter((n) => !largas.some((c) => { const x = Math.abs(n.m! - c.m!) % 12; return (x === 1 || x === 11) && n.t < c.t + c.d! && c.t < n.t + (n.d ?? 0.5) }))
}
/** Root in the bass register. */
export const grave = (clase: number, piso: number) => piso + ((clase - piso) % 12 + 12) % 12

export const con = (notas: readonly Nota[], i: Instrumento, v = 1, sube = 0): Nota[] => notas.map((n) => ({ ...n, i, v: n.v * v, m: n.m! + sube, desde: n.desde && n.desde + sube }))
/** A minor with the leading note only when the chord asks for it: G and G sharp never sound together. */
export const escalaDe = (a: Acorde, escala: readonly number[]) => escala.filter((n) => n !== (a.notas.includes(8) ? 7 : 8))
/** Second voice a third or fourth below: from the chord on the beats, from the scale in between. */
export function abajo(notas: readonly Nota[], a: Acorde, escala: readonly number[], i: Instrumento, v: number): Nota[] {
  return notas.map((n) => {
    const vale = n.t % 1 === 0 ? a.notas : escalaDe(a, escala)
    let m = n.m! - 3
    while (!vale.includes(m % 12)) m--
    return { ...n, i, m, v: n.v * v, desde: undefined }
  })
}
/** Ornaments: grace note from the semitone, repeated note or neighbour note. Never touches the first beat. */
export function adornar(notas: readonly Nota[], r: Rng, escala: readonly number[], cuanto: number): Nota[] {
  return notas.flatMap((n) => {
    const d = n.d ?? 0.5
    if (n.t === 0 || r() > cuanto) return [n]
    const k = r()
    if (k < 0.45) return [{ ...n, desde: n.m! - 1 }]
    if (d < 0.5 || k > 0.75) return [n]
    let alta = n.m! + 1
    while (!escala.includes(alta % 12)) alta++
    return d >= 0.75 ? [{ ...n, d: 0.25 }, { ...n, m: alta, t: n.t + 0.25, d: 0.25, v: n.v * 0.8 }, { ...n, t: n.t + 0.5, d: d - 0.5 }] : [{ ...n, d: 0.25 }, { ...n, t: n.t + 0.25, d: 0.25, v: n.v * 0.75 }]
  })
}
/** The whole bar at another pitch. */
export const transportar = (notas: Nota[], sube: number): Nota[] => (sube ? notas.map((x) => (x.m ? { ...x, m: x.m + sube, desde: x.desde && x.desde + sube } : x)) : notas)
/** Finds which section bar `n` falls in and how many times the form has gone round. */
export function ubicarSeccion<T extends { largo: number }>(forma: readonly T[], n: number) {
  const total = forma.reduce((s, x) => s + x.largo, 0)
  let k = n % total, i = 0
  while (k >= forma[i].largo) k -= forma[i++].largo
  return { s: forma[i], k, vuelta: Math.floor(n / total), proxima: forma[(i + 1) % forma.length] }
}
