import { azar, blanco, entre, filtrar, largo, mezclar, type Onda, type Rng, saturar, SR, suave, sumar, sumarLazo, Svf, terminar, vacia } from './dsp'

interface Fono { d: number; f: readonly [number, number, number, number]; av: number; ah?: number; ruido?: readonly [number, number, number]; cruce?: number }
interface Timbre { semilla: number; escala: number; aspereza: number; aire: number }

const VOCAL = {
  a: [780, 1320, 2550, 3600], e: [470, 1950, 2650, 3650], i: [330, 2280, 3000, 3700], o: [500, 920, 2500, 3500], u: [340, 760, 2400, 3400],
} as const
type Vocal = keyof typeof VOCAL
const v = (k: Vocal, d: number, av = 1): Fono => ({ d, f: VOCAL[k], av, ah: 0.05 })
const D: Fono = { d: 0.045, f: [240, 1650, 2650, 3600], av: 0.22, cruce: 0.03 }
const L: Fono = { d: 0.05, f: [370, 1500, 2750, 3600], av: 0.55, cruce: 0.035 }
const B: Fono = { d: 0.05, f: [320, 900, 2300, 3400], av: 0.35, cruce: 0.035 }
const R: Fono = { d: 0.024, f: [420, 1450, 2300, 3500], av: 0.16, cruce: 0.016 }
const G: Fono = { d: 0.05, f: [260, 900, 2100, 3400], av: 0.25, ruido: [1300, 2, 0.1], cruce: 0.03 }
const M: Fono = { d: 0.06, f: [260, 1100, 2200, 3300], av: 0.4, cruce: 0.025 }
const S: Fono = { d: 0.07, f: [400, 1600, 2600, 3600], av: 0, ruido: [6200, 1.6, 0.16], cruce: 0.02 }
const QU: readonly Fono[] = [{ d: 0.012, f: [350, 2100, 2700, 3600], av: 0 }, { d: 0.028, f: [380, 2050, 2700, 3600], av: 0, ah: 0.35, ruido: [2300, 2.2, 0.75], cruce: 0.008 }]
const T: readonly Fono[] = [{ d: 0.05, f: [350, 1700, 2700, 3600], av: 0 }, { d: 0.014, f: [380, 1700, 2700, 3600], av: 0, ruido: [3600, 1.2, 0.5], cruce: 0.006 }]

const P: readonly Fono[] = [{ d: 0.05, f: [330, 900, 2300, 3400], av: 0 }, { d: 0.012, f: [380, 1000, 2400, 3400], av: 0, ruido: [900, 1, 0.45], cruce: 0.006 }]
const F: Fono = { d: 0.08, f: [380, 1200, 2500, 3500], av: 0, ruido: [4200, 0.7, 0.16], cruce: 0.02 }
const K: readonly Fono[] = [{ d: 0.03, f: [400, 1400, 2500, 3500], av: 0 }, { d: 0.026, f: [500, 1400, 2500, 3500], av: 0, ah: 0.3, ruido: [1700, 2, 0.6], cruce: 0.008 }]
const CH: readonly Fono[] = [{ d: 0.035, f: [350, 1900, 2700, 3600], av: 0 }, { d: 0.075, f: [350, 1900, 2700, 3600], av: 0, ruido: [3300, 1.5, 0.4], cruce: 0.012 }]
const N: Fono = { d: 0.055, f: [260, 1500, 2400, 3400], av: 0.4, cruce: 0.025 }

function mezclaFono(a: Fono, b: Fono, k: number) {
  const f = a.f.map((x, i) => mezclar(x, b.f[i], k))
  return { f, av: mezclar(a.av, b.av, k), ah: mezclar(a.ah ?? 0, b.ah ?? 0, k) }
}

function estado(seq: readonly Fono[], ini: readonly number[], t: number) {
  let i = seq.length - 1
  while (i > 0 && t < ini[i]) i--
  const p = seq[i], dt = t - ini[i], previo = seq[i - 1], proximo = seq[i + 1]
  const medio = (q: Fono) => Math.min(p.cruce ?? 0.06, q.cruce ?? 0.06, p.d, q.d) / 2
  if (previo && dt < medio(previo)) return { ...mezclaFono(previo, p, suave((dt / medio(previo) + 1) / 2)), ruido: p.ruido }
  if (proximo && p.d - dt < medio(proximo)) return { ...mezclaFono(p, proximo, suave((1 - (p.d - dt) / medio(proximo)) / 2)), ruido: p.ruido }
  return { f: p.f, av: p.av, ah: p.ah ?? 0, ruido: p.ruido }
}

function curva(puntos: readonly (readonly [number, number])[], t: number) {
  let i = 0
  while (i < puntos.length - 2 && t > puntos[i + 1][0]) i++
  const [a, b] = [puntos[i], puntos[i + 1]]
  return mezclar(a[1], b[1], suave((t - a[0]) / (b[0] - a[0])))
}

const glotis = (p: number) => (p < 0.4 ? 0.5 * (1 - Math.cos(Math.PI * p / 0.4)) : p < 0.52 ? Math.cos(Math.PI / 2 * (p - 0.4) / 0.12) : 0)

type Melodia = readonly (readonly [number, number])[]
function hablar(seq: readonly Fono[], tono: Melodia, tm: Timbre): Onda {
  const r = azar(tm.semilla)
  const ini: number[] = []
  let dur = 0
  for (const s of seq) { ini.push(dur); dur += s.d }
  const cola = 0.06, o = vacia(dur + cola)
  const filtros = Array.from({ length: 5 }, () => new Svf()), cons = new Svf()
  let fase = 0, previa = 0, tiembla = 0, fuerza = 1, av = 0, ah = 0, af = 0, par = false
  let e = estado(seq, ini, 0)
  for (let i = 0; i < o.length; i++) {
    const t = i / SR
    if ((i & 31) === 0) {
      e = estado(seq, ini, Math.min(t, dur))
      e.f.forEach((f, k) => filtros[k].set(f * tm.escala, f * tm.escala / (65 + f * 0.032)))
      filtros[4].set(4500 * tm.escala, 14)
      if (e.ruido) cons.set(e.ruido[0], e.ruido[1])
    }
    const corte = t > dur ? 1 - (t - dur) / cola : 1
    av += (e.av * corte - av) * 0.004
    ah += (e.ah * corte - ah) * 0.008
    af += ((e.ruido?.[2] ?? 0) * corte - af) * 0.02
    fase += curva(tono, t / dur) * (1 + tiembla) / SR
    if (fase >= 1) {
      fase -= 1
      par = !par
      tiembla = (r() - 0.5) * 0.03 * tm.aspereza
      fuerza = 1 - (par ? 0.28 : 0) * tm.aspereza - r() * 0.12 * tm.aspereza
    }
    const g = glotis(fase) * fuerza, ruido = r() * 2 - 1
    let x = (g - previa) * 9 * av + ruido * (ah + tm.aire * av * 0.1) * (0.35 + g) * 0.35
    previa = g
    for (const f of filtros) x = f.run(x).lp
    o[i] = x + (af > 0.001 ? cons.banda(ruido) * af * 0.7 : 0)
  }
  return o
}

const NORMAL: Timbre = { semilla: 1, escala: 1, aspereza: 0.7, aire: 0.5 }
const gritar = (seq: readonly Fono[], tono: Melodia, tm: Partial<Timbre> = {}) => {
  const x = hablar(seq, tono, { ...NORMAL, ...tm })
  let p = 0
  for (const s of x) p = Math.max(p, Math.abs(s))
  for (let i = 0; i < x.length; i++) x[i] /= p || 1
  const agudos = filtrar(x, 'hp', 1500, 0.6), filo = filtrar(x, 'hp', 3000, 0.6)
  for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.8 + agudos[i] * 2.6 + filo[i] * 2.4
  return filtrar(saturar(parejar(x), 1.3), 'hp', 160)
}
function parejar(x: Onda): Onda {
  let e = 0.05
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i])
    e += (a - e) * (a > e ? 0.01 : 0.0006)
    x[i] *= 0.55 * (e + 0.03) ** -0.55
  }
  return x
}

const dale = (a: number, e: number, base: number, arriba: number, fin: number, semilla: number) =>
  gritar([D, v('a', a), L, v('e', e, 0.85)], [[0, base], [0.38, arriba], [0.62, mezclar(arriba, fin, 0.4)], [1, fin]], { semilla })

const DALES = [[0.12, 0.09, 160, 205, 150], [0.13, 0.1, 172, 222, 160], [0.11, 0.08, 158, 196, 168], [0.15, 0.13, 165, 236, 142], [0.1, 0.08, 176, 214, 172]] as const
export const daleSuelto = (i: number): Onda[] => { const p = DALES[i]; return terminar([dale(p[0], p[1], p[2], p[3], p[4], 11 + i)], 0.004, 0.04) }

export function daleTriple(i: number): Onda[] {
  const k = i ? 1.08 : 1, o = vacia(1.35)
  sumar(o, dale(0.1, 0.07, 160 * k, 196 * k, 164 * k, 31 + i), 0, 0.85)
  sumar(o, dale(0.1, 0.07, 168 * k, 210 * k, 174 * k, 41 + i), 0.33, 0.92)
  sumar(o, dale(0.27, 0.18, 176 * k, 248 * k, 138 * k, 51 + i), 0.66)
  return terminar([o], 0.004, 0.05)
}

export function ahi(i: number): Onda[] {
  const largoI = [0.34, 0.26, 0.42][i], k = [1, 1.1, 0.94][i]
  return terminar([gritar([v('a', 0.1, 0.8), { ...v('i', largoI), cruce: 0.09 }], [[0, 168 * k], [0.2, 190 * k], [0.45, 275 * k], [0.72, 262 * k], [1, 190 * k]], { semilla: 61 + i })], 0.004, 0.06)
}
export function quebra(i: number): Onda[] {
  const k = [1, 1.08, 0.95][i]
  const seq = [...QU, v('e', 0.085, 0.8), B, R, v('a', [0.26, 0.2, 0.34][i])]
  return terminar([gritar(seq, [[0, 165 * k], [0.35, 172 * k], [0.62, 238 * k], [0.8, 220 * k], [1, 150 * k]], { semilla: 71 + i })], 0.002, 0.06)
}

const PREGONES: readonly (readonly [readonly Fono[], Melodia])[] = [
  [[v('a', 0.09), v('i', 0.05), ...K, v('a', 0.1), F, v('e', 0.5)], [[0, 165], [0.3, 172], [0.5, 236], [0.82, 228], [1, 158]]],
  [[...CH, v('u', 0.08), ...P, v('e', 0.09), ...T, v('i', 0.36), N, v('e', 0.11), S], [[0, 176], [0.32, 182], [0.52, 262], [0.78, 246], [1, 165]]],
  [[G, v('o', 0.1), M, v('i', 0.38), ...T, v('a', 0.13), S], [[0, 170], [0.2, 180], [0.42, 250], [0.74, 232], [1, 150]]],
  [[L, v('i', 0.09), M, ...P, v('i', 0.09), v('o', 0.05), L, v('o', 0.09), S, B, v('i', 0.3), D, R, v('i', 0.08), v('o', 0.12)], [[0, 172], [0.35, 190], [0.6, 256], [0.8, 226], [1, 160]]],
  [[...K, v('a', 0.09), F, v('e', 0.17), v('o', 0.01, 0), ...K, v('a', 0.09), F, v('e', 0.42)], [[0, 178], [0.24, 214], [0.4, 184], [0.62, 254], [0.85, 238], [1, 164]]],
]
export const pregon = (i: number): Onda[] => terminar([gritar(PREGONES[i][0], PREGONES[i][1], { semilla: 151 + i, escala: [1, 1.05, 0.96, 1.03, 0.98][i], aspereza: 0.9 })], 0.004, 0.08)

const ELLA: Partial<Timbre> = { escala: 1.17, aspereza: 0.55, aire: 0.7 }
export function reclamo(i: number): Onda[] {
  const r = azar(401 + i * 7), k = [1, 1.08, 0.95, 1.13, 1.03][i]
  return terminar([jerga(r, [6, 8, 5, 9, 7][i], 268 * k, 0.082, { ...ELLA, semilla: 401 + i })], 0.004, 0.07)
}
export function ternura(i: number): Onda[] {
  const r = azar(431 + i * 5)
  return terminar([filtrar(jerga(r, 5 + i, 214, 0.115, { ...ELLA, semilla: 431 + i, aspereza: 0.15, aire: 1.3 }), 'lp', 3400, 0.7)], 0.01, 0.1)
}

const goool = (dur: number, f0: number, tm: Partial<Timbre>) =>
  gritar([G, v('o', dur), { ...L, d: 0.16 }], [[0, f0 * 0.8], [0.12, f0], [0.55, f0 * 1.07], [0.85, f0 * 0.98], [1, f0 * 0.78]], tm)

function rugido(r: Rng, dur: number): Onda {
  const base = blanco(largo(dur), r), o = vacia(dur)
  for (const [f, q, a] of [[520, 2.2, 1], [950, 2.6, 0.7], [2500, 1.5, 0.22]] as const) sumar(o, filtrar(base, 'banda', f, q), 0, a)
  return o
}
export function golMultitud(): Onda[] {
  const dur = 4.6, izq = vacia(dur), der = vacia(dur), r = azar(83)
  for (let i = 0; i < 30; i++) {
    const mujer = r() < 0.35, x = goool(entre(r, 1.6, 2.9), entre(r, 150, 260) * (mujer ? 1.55 : 1), { semilla: 100 + i, escala: mujer ? 1.16 : entre(r, 0.94, 1.06), aspereza: entre(r, 0.4, 1.2) })
    const t = r() ** 1.7 * 0.9, pan = r(), a = entre(r, 0.35, 1)
    sumar(izq, x, t, a * Math.cos(pan * 1.57))
    sumar(der, x, t + (pan - 0.5) * 0.0006, a * Math.sin(pan * 1.57))
  }
  for (const c of [izq, der]) sumar(c, rugido(r, dur).map((s, i) => s * 3.4 * suave(i / SR / 0.7) * (1 - suave((i / SR - 2.2) / 2.3))))
  return terminar([izq, der], 0.01, 0.5)
}
export function ehGrupo(): Onda[] {
  const o = vacia(0.5), r = azar(91)
  for (let i = 0; i < 9; i++) sumar(o, gritar([v('e', entre(r, 0.12, 0.2))], [[0, 210], [0.4, 260], [1, 170]].map(([t, f]) => [t, f * entre(r, 0.8, 1.25)] as const), { semilla: 130 + i, escala: entre(r, 0.95, 1.15) }), r() * 0.025, 0.3)
  return terminar([o], 0.004, 0.1)
}

const CONSONANTES: readonly (readonly Fono[])[] = [[D], [L], [B], [R], [M], [S], QU, T, [G]]
const VOCALES: readonly Vocal[] = ['a', 'a', 'e', 'e', 'o', 'i', 'u']
function jerga(r: Rng, silabas: number, f0: number, ritmo: number, tm: Partial<Timbre>): Onda {
  const seq: Fono[] = []
  for (let i = 0; i < silabas; i++) {
    seq.push(...CONSONANTES[Math.floor(r() * CONSONANTES.length)])
    seq.push(v(VOCALES[Math.floor(r() * VOCALES.length)], ritmo * entre(r, 0.7, 1.25) * (i === silabas - 2 ? 1.7 : 1)))
  }
  return gritar(seq, [[0, f0], [0.3, f0 * entre(r, 1.05, 1.25)], [0.6, f0 * 0.98], [0.82, f0 * entre(r, 1.2, 1.45)], [1, f0 * 0.75]], tm)
}

export function murmullo(): Onda[] {
  const dur = 13, izq = vacia(dur), der = vacia(dur), r = azar(211)
  for (let i = 0; i < 11; i++) {
    const mujer = i % 2 === 0, f0 = mujer ? entre(r, 180, 235) : entre(r, 95, 140), pan = r(), a = entre(r, 0.4, 1)
    const tm = { semilla: 300 + i, escala: mujer ? 1.15 : 0.98, aspereza: 0.4, aire: 1 }
    for (let t = r() * 3; t < dur;) {
      const x = jerga(r, 3 + Math.floor(r() * 8), f0, 0.075, tm)
      sumarLazo(izq, x, t, a * Math.cos(pan * 1.57))
      sumarLazo(der, x, t + 0.0004, a * Math.sin(pan * 1.57))
      t += x.length / SR + entre(r, 0.3, 2.6)
    }
  }
  return [izq, der].map((c) => filtrar(c, 'lp', 2600, 0.6))
}
export function relator(): Onda {
  const dur = 15, o = vacia(dur), r = azar(223)
  for (let t = 0; t < dur - 0.2;) {
    const sube = r() < 0.3, x = jerga(r, 7 + Math.floor(r() * 9), sube ? 205 : 150, 0.052, { semilla: 400 + Math.floor(t * 10), aspereza: 0.8 })
    sumarLazo(o, x, t, sube ? 1 : 0.7)
    t += x.length / SR + entre(r, 0.06, 0.4)
  }
  return o
}
export function ladrido(i: number): Onda[] {
  const chico = i === 1, k = chico ? 1.75 : [1, 0, 0.8][i], o = vacia(0.75)
  const guau = (t: number, a: number, s: number) => sumar(o, gritar([{ d: 0.03, f: [380, 900, 2300, 3500], av: 0.5, ah: 0.5 }, { d: 0.09, f: [820, 1500, 2700, 3700], av: 1, ah: 0.6 }, { d: 0.05, f: [450, 1000, 2400, 3500], av: 0.4, ah: 0.4 }],
    [[0, 260 * k], [0.35, 440 * k], [1, 190 * k]], { semilla: s, escala: chico ? 1.4 : 0.95, aspereza: 1.7, aire: 2.4 }), t, a)
  guau(0, 1, 501 + i)
  guau(chico ? 0.21 : 0.29, 0.85, 511 + i)
  if (chico) guau(0.4, 0.95, 521)
  return terminar([o], 0.003, 0.05)
}

export function chamuyo(nivel: number): Onda[] {
  const r = azar(601 + nivel * 3)
  return terminar([filtrar(jerga(r, 3 + nivel * 2, [128, 122, 116, 108][nivel - 1], 0.075, { semilla: 601 + nivel, aspereza: 0.35, aire: 0.9, escala: 0.97 }), 'lp', 3600, 0.7)], 0.006, 0.08)
}
export const placer = (): Onda => filtrar(hablar([v('a', 0.42, 0.55)], [[0, 150], [0.25, 138], [1, 98]], { semilla: 631, escala: 0.98, aspereza: 0.3, aire: 2.6 }), 'lp', 2600)
export const radiollamada = (): Onda => jerga(azar(641), 9, 132, 0.062, { semilla: 641, aspereza: 0.8 })

const coro = (voces: number, dur: number, semilla: number, cantar: (r: Rng, tm: Partial<Timbre>, sube: number) => Onda): Onda[] => {
  const r = azar(semilla), izq = vacia(dur), der = vacia(dur)
  for (let i = 0; i < voces; i++) {
    const mujer = i % 3 === 0, pan = r(), x = cantar(r, { semilla: semilla + i + 1, escala: mujer ? 1.16 : entre(r, 0.93, 1.05), aspereza: entre(r, 0.4, 1) }, mujer ? 2 : 1), t = r() * 0.07, a = entre(r, 0.5, 1)
    sumar(izq, x, t, a * Math.cos(pan * 1.57))
    sumar(der, x, t, a * Math.sin(pan * 1.57))
  }
  return terminar([izq, der], 0.01, 0.12)
}
const CANTITOS = [[[57, 0.3], [57, 0.15], [60, 0.3], [62, 0.45], [60, 0.3], [57, 0.75]], [[62, 0.3], [62, 0.15], [60, 0.3], [57, 0.45], [55, 0.3], [57, 0.8]]] as const
export const cantito = (i: number): Onda[] => coro(7, 2.6, 651 + i * 20, (r, tm, sube) => {
  const o = vacia(2.5)
  let t = 0
  for (const [m, d] of CANTITOS[i]) { const f = 440 * 2 ** ((m - 69) / 12) * sube * entre(r, 0.985, 1.015); sumar(o, gritar([L, v('o', d - 0.09)], [[0, f * 0.95], [0.2, f], [1, f * 0.98]], tm), t, 0.8); t += d }
  return o
})
export const risas = (i: number): Onda[] => coro(5, 1.9, 701 + i * 20, (r, tm, sube) => {
  const o = vacia(1.8), f = entre(r, 150, 200) * (sube > 1 ? 1.6 : 1)
  for (let k = 0, t = 0; k < 7 + i; k++, t += entre(r, 0.15, 0.2)) sumar(o, hablar([{ d: 0.04, f: VOCAL.a, av: 0.1, ah: 0.6 }, v('a', 0.07)], [[0, f * 1.25], [1, f * (1 - 0.035 * k)]], { ...NORMAL, ...tm, aire: 1.6 }), t, 1 - k * 0.09)
  return o
})
export const esfuerzo = (i: number): Onda[] => terminar([gritar([v('u', [0.16, 0.24][i]), { d: 0.09, f: VOCAL.o, av: 0, ah: 0.6 }], [[0, 128], [0.4, 156], [1, 104]], { semilla: 741 + i, aspereza: 1.4, aire: 1.2 })], 0.006, 0.05)
