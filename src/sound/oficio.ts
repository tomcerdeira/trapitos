import { azar, blanco, entre, filtrar, largo, mezclar, modo, multiplicar, type Onda, rafaga, SR, suave, sumar, terminar, vacia } from './dsp'
import { charco } from './camas'
import { billete, moneda } from './golpes'

/** Sprayer: plastic trigger and two fan-shaped jets. */
export function rociador(i: number): Onda[] {
  const r = azar(2100 + i), o = vacia(0.62)
  for (const [t, a] of [[0.01, 1], [0.27 + 0.03 * i, 0.85]] as const) {
    modo(o, t, 1900, 0.004, 0.35, 0.0002)
    sumar(o, multiplicar(filtrar(blanco(largo(0.17), r), 'banda', (s) => 6800 - 9000 * s, 0.7), (s) => suave(s / 0.012) * (1 - suave((s - 0.07) / 0.1))), t + 0.014, a)
    sumar(o, rafaga(r, 0.05, 1500, 1.2, 0.004, 0.01), t + 0.02, a * 0.6)
    modo(o, t + 0.19, 1300, 0.005, 0.22, 0.0002)
  }
  return terminar([o], 0.001, 0.05)
}
/** A stream against the wall and the puddle under it. */
export function pis(i: number): Onda[] {
  const dur = 0.62, r = azar(2150 + i), forma = (t: number) => suave(t / 0.09) * (1 - suave((t - dur + 0.12) / 0.12))
  const o = multiplicar(filtrar(blanco(largo(dur), r), 'banda', (t) => 2300 + 500 * Math.sin(t * 17 + i), 0.7), (t) => 0.5 * forma(t) * (0.8 + 0.2 * Math.sin(t * 90)))
  for (let k = 0; k < 46; k++) { const t = r() * (dur - 0.06); sumar(o, charco(r), t, 0.5 * r() * forma(t)) }
  return terminar([o], 0.004, 0.05)
}
/** Squeegee: the rubber squeals because it sticks and slips, and the water runs ahead. */
export function limpiavidrios(i: number): Onda[] {
  const dur = 0.95, r = azar(2110 + i), o = vacia(dur), base = [620, 540, 700][i]
  let fase = 0, tiembla = 0
  for (let n = 0; n < o.length; n++) {
    const t = n / SR, x = t / dur, forma = Math.sin(Math.PI * Math.min(1, x * 1.05)) ** 0.7
    tiembla += ((r() - 0.5) * 0.5 - tiembla) * 0.003
    fase += base * (1 + 0.55 * suave(x) + 0.1 * Math.sin(t * 21) + tiembla) / SR
    let s = 0
    for (let k = 1; k <= 6; k++) s += Math.sin(2 * Math.PI * fase * k) / k ** 0.9
    o[n] = s * 0.24 * forma * suave((x - 0.08) / 0.2) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 31 * t))
  }
  const y = filtrar(o, 'banda', 1500, 0.7)
  sumar(y, multiplicar(filtrar(blanco(largo(dur), r), 'banda', (t) => 1700 + 2600 * t / dur, 0.8), (t) => 0.42 * Math.sin(Math.PI * Math.min(1, t / dur)) ** 1.2))
  sumar(y, rafaga(r, 0.05, 900, 0.9, 0.001, 0.01), dur - 0.13, 0.9)
  return terminar([y], 0.006, 0.05)
}
/** "Look what I have": three little wooden notes going up, the last one left floating. */
export function ofrecer(): Onda[] {
  const o = vacia(0.6)
  for (const [t, f, a, c] of [[0, 659.3, 0.6, 0.07], [0.075, 880, 0.7, 0.08], [0.15, 1174.7, 0.9, 0.17]] as const) { modo(o, t, f, c, a, 0.0014); modo(o, t, f * 3.93, c * 0.22, a * 0.24, 0.0004) }
  return terminar([o], 0.001, 0.12)
}
/** Small sale: the wrapper that crackles and two coins in the hand. */
export function venta(i: number): Onda[] {
  const o = vacia(1), papel = filtrar(billete(i % 3)[0], 'hp', 2600)
  sumar(o, papel, 0, 0.6)
  sumar(o, moneda(i % 3)[0], 0.2, 0.75)
  sumar(o, moneda((i + 1) % 3)[0], 0.36, 0.5)
  return terminar([o], 0.001, 0.2)
}
/** Thermos: open, pour, and the cup fills, which is why the pitch rises. */
export function cafe(): Onda[] {
  const dur = 1.7, r = azar(2130), o = vacia(dur)
  modo(o, 0.01, 640, 0.018, 0.7, 0.0004)
  sumar(o, rafaga(r, 0.05, 1700, 1, 0.0008, 0.006), 0.01, 0.6)
  const forma = (t: number) => suave((t - 0.12) / 0.1) * (1 - suave((t - 1.35) / 0.16)), chorro = blanco(largo(dur), r)
  sumar(o, multiplicar(filtrar(chorro, 'banda', (t) => 420 + 700 * suave((t - 0.12) / 1.2), 5), (t) => 1.5 * forma(t)))
  sumar(o, multiplicar(filtrar(chorro, 'banda', 2700, 0.7), (t) => 0.2 * forma(t)))
  for (let k = 0; k < 70; k++) { const t = entre(r, 0.16, 1.45); sumar(o, charco(r), t, entre(r, 0.1, 0.5) * forma(t)) }
  return terminar([o], 0.002, 0.15)
}
/** Clothes: two shakes of cloth and the zip going up. */
export function ropa(i: number): Onda[] {
  const r = azar(2140 + i), o = vacia(0.95)
  for (const [t, d, a] of [[0, 0.2, 0.8], [0.19, 0.24, 1]] as const) sumar(o, multiplicar(filtrar(blanco(largo(d), r), 'banda', (s) => 700 + 1900 * Math.sin(Math.PI * s / d), 0.7), (s) => Math.sin(Math.PI * Math.min(1, s / d)) ** 1.6), t, a)
  for (let t = 0.47, k = 0; t < 0.8; k++, t += mezclar(0.011, 0.0055, k / 45)) { modo(o, t, 1500 + 34 * k, 0.0035, 0.5, 0.0002); sumar(o, rafaga(r, 0.006, 4600 + 30 * k, 1.4, 0.0002, 0.0012), t, 0.5) }
  modo(o, 0.82, 2300, 0.008, 0.7, 0.0002)
  return terminar([o], 0.004, 0.06)
}
