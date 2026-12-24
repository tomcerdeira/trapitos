import { azar, blanco, entre, filtrar, golpeEnv, largo, mezclar, modo, multiplicar, type Onda, rafaga, type Rng, saturar, sierra, SR, suave, sumar, terminar, vacia } from './dsp'
import { charco } from './camas'
import { bombazo, material } from './golpes'
import { guitarra as cuerda } from './luthier'

export function arrugar(o: Onda, r: Rng, t0: number, dur: number, n: number, f0: number, f1: number, amp: number) {
  for (let k = 0; k < n; k++) sumar(o, rafaga(r, 0.012, entre(r, f0, f1), entre(r, 1.5, 5), 0.0003, entre(r, 0.0006, 0.0026)), t0 + r() * dur, amp * r() ** 2)
}
export function clic(o: Onda, r: Rng, t: number, f: number, amp: number) {
  modo(o, t, f, 0.006, amp, 0.0002)
  modo(o, t, f * 2.7, 0.003, amp * 0.6, 0.0002)
  sumar(o, rafaga(r, 0.012, f * 1.6, 0.9, 0.0002, 0.0014), t, amp)
}
const roce = (r: Rng, d: number, f: number, sube: number): Onda => multiplicar(filtrar(blanco(largo(d), r), 'banda', (t) => f + sube * Math.sin(Math.PI * t / d), 0.7), (t) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.6)

export function chupetines(): Onda[] {
  const r = azar(3010), o = vacia(1.05)
  for (let k = 0; k < 9; k++) material(o, r, 0.01 + k * 0.035 + r() * 0.02, 1900, 5200, 3, 0.02, entre(r, 0.4, 1))
  arrugar(o, r, 0.4, 0.3, 60, 2600, 8600, 1.1)
  const pop = vacia(0.1)
  let fase = 0
  for (let i = 0; i < pop.length; i++) { const t = i / SR; fase += (420 + 5200 * t) / SR; pop[i] = Math.sin(2 * Math.PI * fase) * golpeEnv(t, 0.001, 0.022) }
  sumar(o, pop, 0.8, 1.5)
  return terminar([o])
}
export function gomitas(): Onda[] {
  const r = azar(3020), o = vacia(0.95)
  arrugar(o, r, 0, 0.42, 110, 1900, 7800, 1)
  arrugar(o, r, 0.56, 0.25, 70, 2400, 9200, 1.2)
  for (let k = 0; k < 5; k++) bombazo(o, 0.5 + k * 0.055 + r() * 0.02, 240, 150, 0.014, 0.5)
  return terminar([o])
}
export function panuelos(): Onda[] {
  const r = azar(3030), o = vacia(0.95)
  for (const [t, a] of [[0, 0.8], [0.24, 0.9], [0.5, 1]] as const) { sumar(o, roce(r, 0.17, 2300, 2600), t, a); sumar(o, rafaga(r, 0.05, 5200, 0.8, 0.001, 0.008), t + 0.15, a * 0.7) }
  return terminar([o], 0.004, 0.08)
}
export function cargador(): Onda[] {
  const r = azar(3040), o = vacia(1.1)
  clic(o, r, 0.01, 900, 0.8)
  sumar(o, rafaga(r, 0.06, 1800, 0.9, 0.01, 0.018), 0.06, 0.4)
  clic(o, r, 0.17, 1500, 1)
  for (const [t, f] of [[0.38, 987.8], [0.5, 1480]] as const) { modo(o, t, f, 0.16, 0.75, 0.003); modo(o, t, f * 2, 0.07, 0.2, 0.003) }
  return terminar([o], 0.001, 0.15)
}
export function flores(): Onda[] {
  const r = azar(3050), o = vacia(1.15)
  arrugar(o, r, 0, 0.55, 95, 3200, 9800, 0.9)
  sumar(o, roce(r, 0.4, 1500, 1700), 0.08, 0.5)
  sumar(o, roce(r, 0.32, 2100, 1500), 0.58, 0.55)
  arrugar(o, r, 0.62, 0.35, 45, 3600, 9200, 0.7)
  return terminar([o], 0.004, 0.1)
}
export function paraguas(): Onda[] {
  const r = azar(3060), o = vacia(1.05)
  clic(o, r, 0.01, 1700, 1)
  sumar(o, multiplicar(filtrar(blanco(largo(0.24), r), 'banda', (t) => 500 + 6500 * t, 1), (t) => suave(t / 0.24) * (1 - suave((t - 0.2) / 0.04))), 0.05, 1.1)
  bombazo(o, 0.28, 210, 92, 0.05, 1.2)
  sumar(o, rafaga(r, 0.2, 900, 0.6, 0.001, 0.035), 0.28, 2)
  clic(o, r, 0.31, 2300, 0.8)
  for (let k = 0; k < 6; k++) sumar(o, rafaga(r, 0.07, 700, 0.8, 0.006, 0.014), 0.4 + k * 0.07, 0.7 * (1 - k / 7))
  return terminar([o])
}
export function estereo(): Onda[] {
  const dur = 1.45, r = azar(3070), o = vacia(dur), x = blanco(largo(dur), r)
  clic(o, r, 0.01, 800, 1)
  sumar(o, multiplicar(filtrar(x, 'banda', (t) => 1700 + 1100 * Math.sin(t * 7), 0.8), (t) => 0.55 * suave((t - 0.05) / 0.04) * (0.5 + 0.5 * Math.sin(t * 19) ** 2) * (1 - suave((t - 1.2) / 0.2))))
  let fase = 0
  for (let i = 0; i < o.length; i++) { const t = i / SR, silba = 900 + 1500 * Math.sin(t * 5.3) ** 2; fase += silba / SR; o[i] += 0.17 * Math.sin(2 * Math.PI * fase) * suave((t - 0.12) / 0.1) * (1 - suave((t - 0.75) / 0.15)) }
  ;[74, 77, 81, 77].forEach((m, k) => modo(o, 0.8 + k * 0.12, 440 * 2 ** ((m - 69) / 12), 0.09, 0.5, 0.004))
  return terminar([filtrar(o, 'hp', 300)], 0.001, 0.15)
}
export function celu(): Onda[] {
  const r = azar(3080), o = vacia(1.4)
  for (const t0 of [0.01, 0.62]) {
    for (let i = largo(t0); i < largo(t0 + 0.4); i++) { const t = i / SR - t0; o[i] += 0.3 * Math.tanh(4 * Math.sin(2 * Math.PI * 158 * t)) * suave(t / 0.03) * (1 - suave((t - 0.34) / 0.06)) * (0.8 + 0.2 * r()) }
    ;[91, 88, 91, 95].forEach((m, k) => modo(o, t0 + k * 0.095, 440 * 2 ** ((m - 69) / 12), 0.08, 0.6, 0.002))
  }
  return terminar([o], 0.002, 0.08)
}
export function campera(): Onda[] {
  const r = azar(3090), o = vacia(1.15)
  for (const [t0, d, f] of [[0, 0.3, 46], [0.34, 0.24, 61]] as const) {
    let fase = 0
    const x = vacia(d)
    for (let i = 0; i < x.length; i++) { const t = i / SR; fase += f * (1 + 0.6 * t / d + 0.25 * (r() - 0.5)) / SR; x[i] = (fase % 1 < 0.06 ? 1 : 0) * Math.sin(Math.PI * t / d) }
    sumar(o, filtrar(x, 'banda', 1250, 2.4), t0, 1.5)
    sumar(o, roce(r, d, 800, 700), t0, 0.5)
  }
  for (let t = 0.66, k = 0; t < 1; k++, t += mezclar(0.012, 0.006, k / 40)) { modo(o, t, 1300 + 30 * k, 0.004, 0.5, 0.0002); sumar(o, rafaga(r, 0.006, 4200, 1.4, 0.0002, 0.0012), t, 0.5) }
  return terminar([o], 0.004, 0.06)
}
export function chorrito(o: Onda, r: Rng, t0: number, dur: number, desde: number, hasta: number, amp: number) {
  const forma = (t: number) => suave(t / 0.07) * (1 - suave((t - dur + 0.12) / 0.12)), x = blanco(largo(dur), r)
  const agua = multiplicar(filtrar(x, 'banda', (t) => mezclar(desde, hasta, suave(t / dur)), 5), (t) => 1.5 * forma(t))
  sumar(agua, multiplicar(filtrar(x, 'banda', 2900, 0.7), (t) => 0.2 * forma(t)))
  for (let k = 0; k < dur * 55; k++) { const t = r() * (dur - 0.05); sumar(agua, charco(r), t, entre(r, 0.1, 0.5) * forma(t)) }
  sumar(o, agua, t0, amp)
}
export function termo(): Onda[] {
  const r = azar(3100), o = vacia(1.6)
  for (let k = 0; k < 3; k++) sumar(o, roce(r, 0.12, 2600, 1400), k * 0.15, 0.6)
  for (const f of [410, 1130, 2380]) modo(o, 0.47, f, 0.09, 0.5, 0.0004)
  chorrito(o, r, 0.6, 0.85, 520, 1050, 1)
  return terminar([o], 0.003, 0.1)
}
export function guitarra(): Onda[] {
  const o = vacia(1.9)
  ;[40, 45.25, 50, 54.7, 59.2, 64].forEach((m, k) => sumar(o, cuerda(m)[0], 0.01 + k * 0.045, 0.5))
  return terminar([o], 0.001, 0.5)
}
export function herramientas(): Onda[] {
  const r = azar(3120), o = vacia(1.05)
  bombazo(o, 0.004, 210, 110, 0.04, 0.8)
  for (let k = 0; k < 13; k++) material(o, r, 0.005 + r() ** 1.4 * 0.62, 900, 6400, 5, entre(r, 0.03, 0.1), entre(r, 0.4, 1.1))
  clic(o, r, 0.8, 1900, 1)
  return terminar([o], 0.0008, 0.15)
}
export function pelota(): Onda[] {
  const r = azar(3130), o = vacia(1.5)
  let t = 0.01, a = 1, paso = 0.42
  for (let k = 0; k < 6; k++) { bombazo(o, t, 190, 96, 0.045, a); modo(o, t, 236, 0.07, a * 0.5, 0.001); sumar(o, rafaga(r, 0.05, 950, 0.7, 0.0008, 0.01), t, a * 1.4); t += paso; paso *= 0.72; a *= 0.76 }
  return terminar([o], 0.001, 0.1)
}
export function matafuego(): Onda[] {
  const r = azar(3140), o = vacia(1.25)
  clic(o, r, 0.01, 2100, 1)
  modo(o, 0.02, 1240, 0.1, 0.5)
  sumar(o, multiplicar(filtrar(blanco(largo(0.95), r), 'banda', (t) => 4600 - 1700 * t, 0.5), (t) => suave(t / 0.03) * (1 - suave((t - 0.6) / 0.33)) * (0.85 + 0.15 * Math.sin(t * 130))), 0.18, 1.4)
  return terminar([o], 0.001, 0.1)
}
export function empanada(): Onda[] {
  const r = azar(3150), o = vacia(1.15)
  for (const [t, n, a] of [[0.01, 34, 1], [0.38, 14, 0.5], [0.6, 14, 0.45], [0.82, 12, 0.4]] as const) { arrugar(o, r, t, n > 20 ? 0.17 : 0.1, n * 2, 700, 4200, a * 1.6); sumar(o, rafaga(r, 0.09, 480, 0.9, 0.01, 0.02), t, a * 3) }
  return terminar([saturar(o, 3)])
}

export function cono(i: number): Onda[] {
  const r = azar(3200 + i), o = vacia(0.7)
  for (const [t, a] of [[0.004, 1], [0.17, 0.5], [0.27, 0.28]] as const) { bombazo(o, t, 330, 172, 0.045, a); modo(o, t, 412, 0.05, a * 0.55, 0.0008); modo(o, t, 655, 0.03, a * 0.35, 0.0008); sumar(o, rafaga(r, 0.05, 1100, 0.8, 0.0008, 0.009), t, a * 1.4) }
  return terminar([o])
}
export function parlante(): Onda[] {
  const r = azar(3210), o = vacia(1.25)
  bombazo(o, 0.004, 140, 48, 0.08, 1.2)
  clic(o, r, 0.004, 700, 0.8)
  for (const [f, a] of [[100, 0.2], [200, 0.12], [300, 0.09], [500, 0.05]] as const) for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += a * Math.sin(2 * Math.PI * f * t) * suave(t / 0.05) * (1 - suave((t - 0.7) / 0.45)) }
  arrugar(o, r, 0.25, 0.2, 14, 600, 5200, 2)
  clic(o, r, 0.52, 1200, 0.9)
  return terminar([o], 0.001, 0.2)
}
export function vueltaChori(i: number): Onda[] {
  const dur = 1.7, r = azar(3220 + i), o = multiplicar(filtrar(blanco(largo(dur), r), 'banda', 5200, 0.5), (t) => 0.55 * suave(t / 0.03) * Math.exp(-t / 0.5) * (0.8 + 0.2 * Math.sin(t * 57)))
  arrugar(o, r, 0.01, 1.2, 120, 1800, 9000, 1)
  for (const t of [0, 0.13]) for (const f of [1720, 2900, 4650]) modo(o, t, f, 0.05, 0.22, 0.0003)
  return terminar([o], 0.002, 0.25)
}
export function fuego(): Onda[] {
  const r = azar(3230), o = vacia(1.8)
  sumar(o, multiplicar(filtrar(blanco(largo(0.3), r), 'banda', 3900, 0.8), (t) => suave(t / 0.02) * Math.exp(-t / 0.07)), 0, 1)
  sumar(o, multiplicar(filtrar(blanco(largo(1.3), r), 'banda', (t) => 210 + 320 * Math.exp(-t / 0.3), 0.7), (t) => suave(t / 0.16) * Math.exp(-t / 0.38) * (0.85 + 0.15 * Math.sin(t * 43))), 0.28, 3)
  arrugar(o, r, 0.5, 1.1, 34, 700, 5200, 1.6)
  return terminar([o], 0.002, 0.25)
}
export function silla(i: number): Onda[] {
  const r = azar(3240 + i), o = vacia(0.8), x = vacia(0.4)
  let fase = 0
  for (let n = 0; n < x.length; n++) { const t = n / SR; fase = (fase + (105 + 90 * t + 24 * (r() - 0.5)) / SR) % 1; x[n] = sierra(fase, 0.003) * Math.sin(Math.PI * t / 0.4) ** 1.5 }
  bombazo(o, 0.004, 150, 72, 0.05, 1)
  sumar(o, rafaga(r, 0.12, 520, 0.7, 0.002, 0.03), 0.004, 1.5)
  sumar(o, filtrar(x, 'banda', 980, 3.2), 0.16, 1.1)
  return terminar([o], 0.001, 0.08)
}
