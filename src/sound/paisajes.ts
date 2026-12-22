import { azar, blanco, entre, filtrar, filtrarLazo, golpeEnv, largo, mezclar, modo, multiplicar, type Onda, rafaga, type Rng, SR, suave, sumar, sumarLazo, terminar, vacia } from './dsp'
import { charco, ruidoLazo, vaiven } from './camas'
import { canto } from './fauna'
import { bombazo } from './golpes'
import { lengueta } from './instrumentos'
import { chapon, murguero } from './luthier'

const ESTEREO = [0, 1] as const

/** Water against the sea wall: `calma` 1 is a dock, 0 is the Riachuelo with small waves. */
export function agua(semilla: number, calma: number): Onda[] {
  const dur = 11, r = azar(semilla)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), o = multiplicar(filtrarLazo(x, 'banda', (t) => 260 + 260 * vaiven(t, dur, lado), 0.6), (t) => 0.35 + 0.8 * vaiven(t, dur, 1 + lado * 1.4) ** 2)
    for (let k = 0; k < mezclar(26, 12, calma); k++) {
      const d = entre(r, 0.25, 0.6), golpe = multiplicar(filtrar(blanco(largo(d), r), 'banda', (t) => mezclar(900, 380, t / d), 1.1), (t) => Math.sin(Math.PI * t / d) ** 2)
      sumarLazo(o, golpe, r() * dur, entre(r, 0.1, mezclar(0.45, 0.2, calma)))
    }
    for (let k = 0; k < mezclar(90, 45, calma); k++) sumarLazo(o, charco(r), r() * dur, entre(r, 0.02, 0.12))
    return o
  })
}
/** Ship's horn: two low pipes that take time to fill with air. */
export function barco(): Onda[] {
  const dur = 4.4, o = vacia(dur), r = azar(2210), forma = (t: number) => suave(t / 0.45) * (1 - suave((t - 3) / 1.2))
  for (const [f, a] of [[92.5, 1], [123.6, 0.7]] as const) for (let k = 1; k <= 12; k++) {
    const w = 2 * Math.PI * f * k * entre(r, 0.9995, 1.0005), n = a / k ** 0.7 * (1 + 1.1 * Math.exp(-(((f * k - 380) / 170) ** 2)))
    for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += Math.sin(w * t * (1 - 0.006 * Math.exp(-t / 0.3))) * n * forma(t - 0.012 * k) }
  }
  sumar(o, multiplicar(filtrar(blanco(largo(dur), r), 'banda', 420, 1), (t) => forma(t) * 0.6))
  return terminar([filtrar(o, 'lp', 1300)], 0.02, 0.4)
}
export function gaviota(i: number): Onda[] {
  const r = azar(2220 + i), o = vacia(2.3), n = [3, 6, 4][i], timbre = [1, 0.75, 0.5, 0.32, 0.16] as const
  let t = 0.02
  for (let k = 0; k < n && t < 1.95; k++) {
    const d = i === 1 ? entre(r, 0.12, 0.17) : entre(r, 0.26, 0.42), f = entre(r, 880, 1050)
    canto(o, t, [[0, f * 0.85], [d * 0.3, f * 1.5], [d * 0.6, f * 1.32], [d, f * 0.8]], entre(r, 0.6, 1) * (1 - 0.08 * k), timbre, 0.018)
    t += d + (i === 1 ? 0.05 : entre(r, 0.09, 0.22))
  }
  return terminar([o], 0.004, 0.06)
}
/** Corrugated metal expanding in the sun: unhurried ticks. */
export function dilata(i: number): Onda[] {
  const r = azar(2230 + i), o = vacia(2.2), modos = Array.from({ length: 7 }, () => 420 * 8 ** r())
  for (let t = 0.01; t < 1.9; t += entre(r, 0.12, 0.6)) { const a = entre(r, 0.25, 1); for (const f of modos) modo(o, t, f * entre(r, 0.99, 1.01), entre(r, 0.012, 0.05), a * r() * 0.6, 0.0003) }
  return terminar([o])
}
/** A murga bass drum rehearsing several blocks away. */
export function bomboLejos(i: number): Onda[] {
  const o = vacia(5), [golpe] = murguero(), [plato] = chapon(1), paso = [0.142, 0.155][i], base = [[0, 3, 6, 8, 12], [0, 3, 4, 8, 11, 12]][i], r = azar(2240 + i)
  for (let c = 0; c < 2; c++) for (const p of base) { sumar(o, golpe, (c * 16 + p) * paso + r() * 0.008, p % 8 ? 0.65 : 1); if (p % 2 === 0) sumar(o, plato, (c * 16 + p + 2) * paso, 0.35) }
  return terminar([filtrar(o, 'lp', 900)], 0.002, 0.3)
}
/** Horse walking or trotting on asphalt. */
export function cascos(i: number): Onda[] {
  const r = azar(2250 + i), dur = 3.6, o = vacia(dur), ritmo = i ? [0, 0.3] : [0, 0.21, 0.5, 0.7], ciclo = i ? 0.6 : 1
  for (let c = 0; c * ciclo < dur - 0.4; c++) ritmo.forEach((d, k) => {
    const t = 0.02 + c * ciclo + d + r() * 0.018, a = Math.sin(Math.PI * (t / dur)) ** 0.6 * entre(r, 0.7, 1), f = [760, 930, 700, 860][k]
    modo(o, t, f, 0.017, a, 0.0004)
    modo(o, t, f * 2.3, 0.009, a * 0.5, 0.0003)
    sumar(o, rafaga(r, 0.04, 1700, 0.8, 0.0004, 0.005), t, a * 0.8)
    bombazo(o, t, 210, 120, 0.02, a * 0.35)
  })
  return terminar([o], 0.002, 0.1)
}
/** A car crossing the cobblestones: the wheels count the stones. */
export function adoquin(i: number): Onda[] {
  const r = azar(2260 + i), dur = 4.2, o = vacia(dur), pase = (t: number) => Math.exp(-(((t - 2) / 0.95) ** 2)), por = [15, 11][i]
  for (let t = 0.02; t < dur - 0.2; t += entre(r, 0.75, 1.25) / por / 2) { const a = pase(t) * entre(r, 0.4, 1); bombazo(o, t, 130, entre(r, 62, 88), 0.028, a * 0.8); sumar(o, rafaga(r, 0.07, entre(r, 260, 620), 1, 0.002, 0.014), t, a * 1.3) }
  sumar(o, multiplicar(filtrar(blanco(largo(dur), r), 'lp', 480), (t) => pase(t) * 0.5))
  return terminar([o], 0.01, 0.3)
}
/** Church bell: the strike, the note you hear and the one that hums an octave below. */
export function campanario(i: number): Onda[] {
  const [f, veces, cada, dur] = ([[311, 3, 2.3, 9.5], [494, 4, 1.25, 7.5]] as const)[i], o = vacia(dur), r = azar(2270 + i)
  for (let k = 0; k < veces; k++) for (const [n, c, a] of [[0.5, 2.6, 0.5], [1, 1.7, 0.8], [1.19, 1.3, 0.7], [1.5, 0.8, 0.35], [2, 1.1, 0.9], [2.66, 0.5, 0.35], [3.01, 0.4, 0.3], [4.17, 0.22, 0.22], [5.4, 0.12, 0.16]] as const) modo(o, 0.01 + k * cada + r() * 0.03, f * n, c * (i ? 0.75 : 1), a * entre(r, 0.8, 1), 0.002, r() * 6)
  return terminar([o], 0.002, 1.4)
}
/** Someone practises the bandoneon with the window open: starts, hesitates and repeats. */
export function bandoneonLejos(i: number): Onda[] {
  const o = vacia(7.4), r = azar(2280 + i), frase = ([[[57, 0.5], [60, 0.5], [64, 1.1], [62, 0.35], [60, 0.35], [59, 0.9], [0, 0.6], [57, 0.4], [60, 0.4], [64, 0.4], [65, 1.3]], [[69, 0.3], [67, 0.3], [65, 0.3], [64, 0.9], [0, 0.5], [69, 0.25], [67, 0.25], [65, 0.25], [64, 0.25], [62, 0.8], [59, 0.7], [57, 1.4]]] as const)[i]
  let t = 0.02
  for (const [m, d] of frase) { if (m) sumar(o, multiplicar(lengueta(m, 0, 0.62).slice(0, largo(Math.min(d + 0.05, 2.4))), (s) => 1 - suave((s - d + 0.05) / 0.09)), t, entre(r, 0.6, 0.9)); t += d * entre(r, 0.96, 1.1) }
  return terminar([filtrar(o, 'lp', 1900)], 0.01, 0.3)
}
/** Café china: cup against saucer and the little spoon. */
export function taza(i: number): Onda[] {
  const r = azar(2290 + i), o = vacia(0.9)
  for (const [t, a] of [[0.005, 1], [entre(r, 0.06, 0.11), 0.6], [entre(r, 0.2, 0.42), 0.5]] as const) { const f = entre(r, 2100, 3100); for (const [k, c, n] of [[1, 0.05, 1], [1.73, 0.035, 0.7], [2.61, 0.022, 0.5], [3.4, 0.012, 0.35]] as const) modo(o, t, f * k, c * entre(r, 0.8, 1.6), a * n, 0.0002, r() * 6) }
  return terminar([o])
}
/** Bicycle: 0 bell, 1 freewheel passing by. */
export function bici(i: number): Onda[] {
  const r = azar(2300 + i), o = vacia(i ? 2.6 : 1.1)
  if (!i) for (const t0 of [0.005, 0.24]) for (let k = 0; k < 7; k++) for (const [f, c, a] of [[2450, 0.12, 1], [3920, 0.08, 0.6], [6100, 0.04, 0.35]] as const) modo(o, t0 + k * 0.021, f, c, a * (1 - k * 0.09), 0.0002)
  else for (let t = 0.02; t < 2.5; t += mezclar(0.03, 0.042, t / 2.5)) modo(o, t, entre(r, 3300, 3700), 0.003, Math.exp(-(((t - 1.2) / 0.6) ** 2)), 0.0002)
  return terminar([o], 0.001, 0.1)
}
/** Parakeets: harsh cries, all at once and none of them listens. */
export function cotorra(i: number): Onda[] {
  const r = azar(2310 + i), o = vacia(1.9), n = [7, 10, 5][i]
  for (let k = 0; k < n; k++) { const f = entre(r, 1500, 2100), d = entre(r, 0.09, 0.19); canto(o, r() ** 0.8 * 1.6, [[0, f * 0.9], [d * 0.3, f * 1.3], [d, f * 0.95]], entre(r, 0.3, 1), [0.6, 1, 0.8, 0.4], 0.07) }
  return terminar([o])
}
function tribunaCruda(r: Rng, dur: number, lazo: boolean): Onda {
  const x = lazo ? ruidoLazo(dur, r) : blanco(largo(dur), r), pasa = lazo ? filtrarLazo : filtrar, o = vacia(dur)
  for (const [f, q, a] of [[480, 1.8, 1], [900, 2.2, 0.75], [1700, 1.6, 0.3]] as const) sumar(o, pasa(x, 'banda', f, q), 0, a)
  return o
}
/** The stadium in the background: thousands of voices you can't tell apart. */
export function tribuna(): Onda[] {
  const dur = 13, r = azar(2320)
  return ESTEREO.map((lado) => multiplicar(tribunaCruda(r, dur, true), (t) => 0.3 + 1.1 * vaiven(t, dur, 0.7 + lado * 0.4) ** 2))
}
/** Wave of the crowd: rises with the play and deflates. */
export function oleada(i: number): Onda[] {
  const dur = 5.4, r = azar(2330 + i), sube = [1.9, 0.8][i]
  return terminar(ESTEREO.map(() => multiplicar(tribunaCruda(r, dur, false), (t) => suave(t / sube) ** 1.6 * (1 - suave((t - sube - 0.5) / (dur - sube - 0.6))) * (1 + 0.12 * Math.sin(t * 23)))), 0.05, 0.4)
}
export function silbato(i: number): Onda[] {
  const o = vacia([0.9, 1.5][i]), toques = [[[0, 0.62]], [[0, 0.16], [0.24, 0.16], [0.48, 0.75]]][i], r = azar(2340 + i), aire = filtrar(blanco(o.length, r), 'banda', 2900, 5)
  for (const [t0, d] of toques) { let fase = 0; for (let n = largo(t0); n < Math.min(o.length, largo(t0 + d)); n++) { const t = n / SR - t0, tri = Math.sin(2 * Math.PI * 38 * t); fase += (2870 + 90 * tri) / SR; o[n] += (Math.sin(2 * Math.PI * fase) * (0.65 + 0.35 * tri) + aire[n] * 0.35) * suave(t / 0.012) * (1 - suave((t - d + 0.04) / 0.04)) } }
  return terminar([o], 0.002, 0.04)
}
/** Plane landing at Aeroparque. It goes from one side to the other and the pitch falls. */
export function avion(): Onda[] {
  const dur = 9.5, r = azar(2350), x = blanco(largo(dur), r), pase = (t: number) => Math.exp(-(((t - 4.4) / 2.1) ** 2)), cae = (t: number) => 1.16 - 0.32 * suave((t - 3.4) / 2.2)
  const cuerpo = multiplicar(filtrar(x, 'banda', (t) => 360 * cae(t) + 700 * pase(t), 0.6), pase)
  sumar(cuerpo, multiplicar(filtrar(x, 'lp', 170), (t) => 1.6 * pase(t - 0.5)))
  sumar(cuerpo, multiplicar(filtrar(x, 'banda', (t) => 2300 * cae(t), 22), (t) => 0.9 * pase(t + 0.5)))
  return terminar(ESTEREO.map((lado) => multiplicar(cuerpo.slice(), (t) => { const k = suave((t - 1.5) / 6); return lado ? 0.35 + 0.65 * k : 1 - 0.65 * k })), 0.1, 0.8)
}
/** Square fountain: a steady jet and drops falling on the pool. */
export function fuente(): Onda[] {
  const dur = 8, r = azar(2360)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), o = multiplicar(filtrarLazo(x, 'banda', 1700, 0.5), (t) => 0.7 + 0.4 * vaiven(t, dur, lado))
    sumar(o, filtrarLazo(x, 'hp', 4200, 0.6), 0, 0.3)
    for (let k = 0; k < 420; k++) sumarLazo(o, charco(r), r() * dur, entre(r, 0.05, 0.4))
    return o
  })
}
/** Heels on a marble sidewalk. */
export function tacos(i: number): Onda[] {
  const r = azar(2370 + i), dur = 3.4, o = vacia(dur), paso = [0.46, 0.39][i]
  for (let t = 0.02, k = 0; t < dur - 0.25; t += paso * entre(r, 0.97, 1.03), k++) {
    const a = Math.sin(Math.PI * Math.min(1, (t + 0.3) / (dur + 0.3))) * (k % 2 ? 0.85 : 1), f = k % 2 ? 1240 : 1330
    for (const [q, c, n] of [[1, 0.013, 1], [2.2, 0.007, 0.6], [0.42, 0.02, 0.5]] as const) modo(o, t, f * q, c, a * n, 0.0002)
    sumar(o, rafaga(r, 0.02, 3000, 0.8, 0.0002, 0.0018), t, a * 0.6)
    sumar(o, rafaga(r, 0.04, 1500, 0.8, 0.002, 0.008), t + 0.07, a * 0.25)
  }
  return terminar([o])
}
/** Thrush: a long, clean whistle, with air between phrases. */
export function zorzal(i: number): Onda[] {
  const r = azar(2380 + i), o = vacia(3), notas = [[2050, 0.24], [2450, 0.2], [1830, 0.34], [2280, 0.18], [2280, 0.18], [1640, 0.4]]
  let t = 0.02
  for (let k = 0; k < notas.length && t < 2.5; k++) { const [f, d] = notas[(k + i * 2) % 6], g = f * entre(r, 0.97, 1.03); canto(o, t, [[0, g * 0.96], [d * 0.4, g * 1.05], [d, g * 0.92]], entre(r, 0.6, 1), [1, 0.07]); t += d + entre(r, 0.06, 0.26) }
  return terminar([o], 0.004, 0.08)
}
/** Halyards against the masts: the wind plays them with no beat. */
export function driza(i: number): Onda[] {
  const r = azar(2390 + i), dur = 3.2, o = vacia(dur), f = [1180, 1390][i]
  for (let t = 0.02; t < dur - 0.4; t += entre(r, 0.09, 0.24) * (r() < 0.16 ? 2.4 : 1)) { const a = entre(r, 0.25, 1) * Math.sin(Math.PI * Math.min(1, (t + 0.2) / dur)); for (const [k, c, n] of [[1, 0.1, 1], [2.41, 0.06, 0.6], [4.3, 0.03, 0.35]] as const) modo(o, t, f * k * entre(r, 0.996, 1.004), c, a * n, 0.0003) }
  return terminar([o], 0.001, 0.2)
}
export function tranvia(): Onda[] {
  const o = vacia(1.9)
  for (const [t, a] of [[0.005, 1], [0.27, 0.9]] as const) for (const [f, c, n] of [[1480, 0.3, 1], [1487, 0.34, 0.6], [3610, 0.14, 0.45], [5900, 0.06, 0.3]] as const) modo(o, t, f, c, a * n, 0.0003)
  return terminar([o], 0.0006, 0.3)
}
/** Ten lanes each way: a wall of rubber and engine that breathes with the traffic light. */
export function avenida(): Onda[] {
  const dur = 13, r = azar(2400)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), onda = (t: number) => vaiven(t, dur, 4 + lado * 1.1), o = multiplicar(filtrarLazo(x, 'banda', (t) => 520 + 500 * onda(t), 0.5), (t) => 0.4 + 0.9 * onda(t))
    sumar(o, multiplicar(filtrarLazo(x, 'lp', 160), (t) => 0.8 + 0.6 * vaiven(t, dur, 1 + lado)))
    sumar(o, multiplicar(filtrarLazo(x, 'hp', 2600, 0.6), (t) => 0.16 * onda(t) ** 2))
    return o
  })
}
/** The subway passes below and blows through the grate. */
export function subte(): Onda[] {
  const dur = 7, r = azar(2410), x = blanco(largo(dur), r), pase = (t: number) => suave(t / 2.4) * (1 - suave((t - 4) / 2.8)), o = multiplicar(filtrar(x, 'lp', 130), (t) => 3 * pase(t))
  sumar(o, multiplicar(filtrar(x, 'banda', (t) => 300 + 420 * pase(t), 1.4), (t) => 0.5 * pase(t) ** 1.5))
  for (let t = 0.8, k = 0; t < 5.6; k++, t += k % 2 ? 0.13 : 0.52) { bombazo(o, t, 120, 66, 0.04, 0.9 * pase(t)); sumar(o, rafaga(r, 0.08, 480, 1, 0.002, 0.02), t, 0.8 * pase(t)) }
  return terminar([multiplicar(o, (t) => 1 + 0.2 * golpeEnv(t, 1, 3))], 0.1, 0.6)
}
