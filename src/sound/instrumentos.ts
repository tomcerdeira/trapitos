import { azar, blanco, cuadrada, entre, filtrar, golpeEnv, hz, largo, modo, multiplicar, type Onda, rafaga, saturar, sierra, SR, suave, sumar, Svf, terminar, vacia } from './dsp'
import { bombazo } from './golpes'

/** Cumbia villera keytar: two saws and a square, a closing filter and a vibrato that comes in late. */
export function keytar(midi: number): Onda[] {
  const o = vacia(1.9), f = hz(midi), f1 = new Svf(), f2 = new Svf()
  let a = 0, b = 0.33, c = 0.7
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, p = f * (1 + 0.006 * suave((t - 0.22) / 0.3) * Math.sin(2 * Math.PI * 5.7 * t) - 0.02 * Math.exp(-t / 0.012)) / SR
    a = (a + p * 1.0035) % 1
    b = (b + p * 0.9965) % 1
    c = (c + p) % 1
    if ((i & 15) === 0) { const corte = Math.min(15000, 1500 + f * 2.2 + 5600 * golpeEnv(t, 0.004, 0.16)); f1.set(corte, 0.6); f2.set(corte, 1.5) }
    const x = 0.36 * sierra(a, p) + 0.36 * sierra(b, p) + 0.34 * cuadrada(c, p, 0.38)
    o[i] = f2.run(f1.run(x).lp).lp * suave(t / 0.004) * Math.exp(-t / 2.6)
  }
  return terminar([saturar(o, 1.2)], 0.002, 0.1)
}

/** Attack and loop length of sustained notes. Both must be a whole number of samples at 22 kHz, or each loop skips half a sample. */
export const ATAQUE = 0.44
export const LAZO = 2
/** Free reed. All partials fit exactly in the loop, so it sustains with no seam. */
export function lengueta(midi: number, batido: number, octava: number): Onda {
  const o = vacia(ATAQUE + LAZO), r = azar(1400 + midi), justa = (f: number) => Math.round(f * LAZO) / LAZO
  const capas = batido ? [[hz(midi), 1], [hz(midi) * (1 + batido), 0.8]] : [[hz(midi), 1], [hz(midi) * 2, octava]]
  for (const [base, nivel] of capas) for (let k = 1; k * base < 9500; k++) {
    const f = justa(base * k), caja = 1 + 1.3 * Math.exp(-(((f - 900) / 480) ** 2)) + 0.9 * Math.exp(-(((f - 2600) / 900) ** 2))
    const a = nivel * caja * k ** -0.95 / (1 + (f / 5200) ** 3) * entre(r, 0.75, 1.15), w = 2 * Math.PI * f / SR, c = 2 * Math.cos(w), fase = r() * 6.28, demora = 0.018 + 0.05 * k / 20
    let y1 = Math.sin(fase - w), y2 = Math.sin(fase - 2 * w)
    for (let i = 0; i < o.length; i++) {
      const y = c * y1 - y2
      y2 = y1
      y1 = y
      const t = i / SR
      o[i] += y * a * (t > 0.44 ? 1 : 1 - Math.exp(-t / demora))
    }
  }
  const n = 0.5 / Math.sqrt(o.reduce((s, x) => s + x * x, 0) / o.length)
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * n * 0.9) * suave(i / SR / 0.006)
  const tecla = rafaga(r, 0.03, 1300, 1.2, 0.0004, 0.003)
  sumar(o, tecla, 0, 0.22)
  return o
}
export const bandoneon = (midi: number): Onda[] => [lengueta(midi, 0, 0.62)]
export const acordeon = (midi: number): Onda[] => [lengueta(midi, 0.0055, 1)]

/** Synth strings: seven bows per note, barely detuned, looped. */
export function cuerdas(midi: number): Onda[] {
  const r = azar(1450 + midi)
  return [0, 1].map(() => {
    const o = vacia(ATAQUE + LAZO)
    for (let v = 0; v < 5; v++) {
      const base = hz(midi) * (1 + entre(r, -0.006, 0.006))
      for (let k = 1; k * base < 5200; k++) {
        const f = Math.round(base * k * LAZO) / LAZO, w = 2 * Math.PI * f / SR, c = 2 * Math.cos(w), fase = r() * 6.28, a = k ** -1.1 / (1 + (f / 1900) ** 2)
        let y1 = Math.sin(fase - w), y2 = Math.sin(fase - 2 * w)
        for (let i = 0; i < o.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; o[i] += y * a }
      }
    }
    return multiplicar(o, (t) => 0.16 * suave(t / 0.4))
  })
}

/** Piano: stretched partials, two beating strings and the hammer knock. */
export function piano(midi: number): Onda[] {
  const f0 = hz(midi), dur = Math.min(3.2, 1.4 + 260 / f0), o = vacia(dur), r = azar(1500 + midi), B = 0.00022 * 2 ** ((midi - 60) / 14), caida = 1.9 * (262 / f0) ** 0.55
  for (let k = 1; k <= 28; k++) {
    const f = k * f0 * Math.sqrt(1 + B * k * k)
    if (f > 11000) break
    const a = Math.abs(Math.sin(Math.PI * k / 7.3)) * k ** -0.75 / (1 + (f / 2600) ** 1.7), d = caida / (1 + 0.16 * k)
    modo(o, 0, f, d * 0.32, a * 0.7, 0.0009, r() * 6)
    modo(o, 0, f * 1.0005, d, a * 0.5, 0.0009, r() * 6)
    modo(o, 0, f * 0.9994, d * 1.15, a * 0.3, 0.0009, r() * 6)
  }
  sumar(o, rafaga(r, 0.06, 500, 0.8, 0.0008, 0.009), 0, 0.5)
  return terminar([o], 0.0008, 0.35)
}
/** Plucked double bass: finger, growling string and the body. */
export function contrabajo(midi: number): Onda[] {
  const f0 = hz(midi), o = vacia(1.7), r = azar(1550 + midi)
  for (let k = 1; k <= 22; k++) {
    const f = k * f0 * Math.sqrt(1 + 0.00009 * k * k), caja = 1 + 1.2 * Math.exp(-(((f - 105) / 45) ** 2)) + 0.8 * Math.exp(-(((f - 620) / 260) ** 2))
    modo(o, 0, f, 0.62 / (1 + 0.22 * k), Math.abs(Math.sin(Math.PI * k * 0.21)) / k * caja, 0.004, r() * 0.6)
  }
  sumar(o, rafaga(r, 0.05, 1100, 0.7, 0.001, 0.006), 0, 0.45)
  bombazo(o, 0, 120, 74, 0.05, 0.3)
  return terminar([saturar(o, 1.6)], 0.002, 0.3)
}
/** Cumbia electric bass: round, with just a touch of pick. */
export function bajo(midi: number): Onda[] {
  const o = vacia(1.1), f = hz(midi) / SR, s1 = new Svf(), s2 = new Svf()
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR
    fase = (fase + f) % 1
    if ((i & 15) === 0) { const c = 260 + 1500 * golpeEnv(t, 0.003, 0.07); s1.set(c, 0.6); s2.set(c, 1.1) }
    o[i] = (s2.run(s1.run(cuadrada(fase, f, 0.42) * 0.6 + sierra(fase, f) * 0.4).lp).lp + 0.7 * Math.sin(2 * Math.PI * fase)) * suave(t / 0.004) * Math.exp(-t / 0.75)
  }
  return terminar([saturar(o, 1.5)], 0.002, 0.1)
}
/** Accompaniment organ, short and with a click. */
export function organo(midi: number): Onda[] {
  const o = vacia(0.55), r = azar(1600 + midi), f = hz(midi)
  for (const [k, a] of [[0.5, 0.35], [1, 1], [2, 0.7], [3, 0.42], [4, 0.36], [6, 0.18], [8, 0.16]] as const) for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += a * Math.sin(2 * Math.PI * (f * k * t + 0.0012 * k * Math.sin(2 * Math.PI * 6.4 * t))) }
  multiplicar(o, (t) => suave(t / 0.004) * (0.45 + 0.55 * Math.exp(-t / 0.09)))
  sumar(o, rafaga(r, 0.012, 2600, 1, 0.0003, 0.0018), 0, 1.2)
  return terminar([saturar(o.map((x) => x / 3), 1.4)], 0.001, 0.03)
}
/** Low pulse of the tension layer. */
export function sub(midi: number): Onda[] {
  const o = vacia(0.5)
  for (let i = 0; i < o.length; i++) { const t = i / SR, x = Math.sin(2 * Math.PI * hz(midi) * t); o[i] = Math.tanh(2.4 * x) * golpeEnv(t, 0.004, 0.13) }
  return terminar([filtrar(o, 'lp', 420)], 0.003, 0.1)
}

/** Güira: the comb scrapes metal teeth. Each tooth is an impulse. */
function guira(semilla: number, dur: number, dientes: number, acento: number): Onda[] {
  const r = azar(semilla), o = vacia(dur + 0.05), pulso = blanco(largo(0.0032), r)
  multiplicar(pulso, (t) => Math.exp(-t / 0.0009))
  for (let k = 0; k < dientes; k++) { const x = k / dientes; sumar(o, pulso, x ** 0.86 * dur + r() * 0.0009, (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, x + acento)) ** 0.7) * entre(r, 0.6, 1)) }
  const y = filtrar(o, 'hp', 3600)
  for (const f of [5300, 7100, 9400]) sumar(y, filtrar(o, 'banda', f, 5), 0, 0.8)
  return terminar([y], 0.0008, 0.03)
}
export const guiraLarga = (i: number) => guira(1650 + i, 0.19, 34, 0.12)
export const guiraCorta = (i: number) => guira(1660 + i, 0.055, 10, 0.3)

function parche(semilla: number, f: number, caida: number, golpeSeco: number): Onda[] {
  const o = vacia(caida * 5 + 0.05), r = azar(semilla)
  bombazo(o, 0, f * 1.12, f, caida, 1, 0.014)
  for (const [k, c, a] of [[1.59, 0.45, 0.34], [2.14, 0.32, 0.24], [2.65, 0.25, 0.15], [3.6, 0.16, 0.1]] as const) modo(o, 0, f * k, caida * c, a, 0.0006)
  sumar(o, rafaga(r, 0.05, 1500, 0.8, 0.0004, 0.004), 0, golpeSeco)
  return terminar([o], 0.0008, 0.05)
}
export const congaAbierta = (i: number) => parche(1670 + i, [224, 168][i], 0.17, 0.5)
export const congaDedo = (i: number) => parche(1680 + i, 236, 0.022, 0.4)
export function congaSlap(): Onda[] {
  const o = vacia(0.2), r = azar(1690)
  for (const [f, c, a] of [[310, 0.03, 0.6], [890, 0.03, 0.6], [1460, 0.024, 0.55], [2250, 0.016, 0.4]] as const) modo(o, 0, f, c, a, 0.0003)
  sumar(o, rafaga(r, 0.08, 2600, 0.6, 0.0003, 0.011), 0, 1.2)
  return terminar([o])
}
export function campana(): Onda[] {
  const o = vacia(0.4)
  for (const [f, c, a] of [[587, 0.09, 1], [845, 0.075, 0.85], [1370, 0.04, 0.4], [2130, 0.025, 0.35], [3480, 0.012, 0.3]] as const) modo(o, 0, f, c, a, 0.0003)
  return terminar([saturar(o, 1.6)])
}
/** The octapad "pium": trademark of cumbia villera. */
export function octapad(i: number): Onda[] {
  const o = vacia(0.5), [desde, hasta] = ([[1250, 260], [900, 185], [640, 130]] as const)[i]
  bombazo(o, 0, desde, hasta, 0.13, 1, 0.075)
  sumar(o, rafaga(azar(1700 + i), 0.05, 3000, 0.7, 0.0004, 0.006), 0, 0.35)
  return terminar([saturar(o, 1.8)])
}
export function timbal(i: number): Onda[] {
  const o = vacia(0.35), r = azar(1710 + i), f = [330, 262][i]
  bombazo(o, 0, f * 1.15, f, 0.075, 1)
  for (const [k, a] of [[1.6, 0.5], [2.3, 0.4], [3.4, 0.25]] as const) modo(o, 0, f * k, 0.04, a)
  sumar(o, rafaga(r, 0.12, 3800, 0.6, 0.0004, 0.02), 0, 0.7)
  return terminar([o])
}
export function bombo(): Onda[] {
  const o = vacia(0.5)
  bombazo(o, 0, 170, 49, 0.12, 1, 0.022)
  sumar(o, rafaga(azar(1720), 0.02, 2600, 0.8, 0.0003, 0.002), 0, 0.35)
  return terminar([saturar(o, 1.5)])
}
export function escobilla(i: number): Onda[] {
  const largoS = i ? 0.3 : 0.07, r = azar(1730 + i)
  return terminar([multiplicar(filtrar(blanco(largo(largoS), r), 'hp', i ? 3800 : 6500), (t) => (i ? Math.sin(Math.PI * t / largoS) ** 2 : golpeEnv(t, 0.0008, 0.014)))])
}
export function aro(): Onda[] {
  const o = vacia(0.12)
  for (const [f, c, a] of [[1720, 0.012, 1], [830, 0.014, 0.7], [3100, 0.006, 0.4]] as const) modo(o, 0, f, c, a, 0.0002)
  return terminar([o])
}
export function tic(): Onda[] {
  const o = vacia(0.06)
  modo(o, 0, 3900, 0.004, 1, 0.0002)
  modo(o, 0, 6100, 0.003, 0.6, 0.0002)
  return terminar([o])
}
/** Reversed cymbal that pushes into the next bar. */
export function subida(): Onda[] {
  const dur = 1.9, r = azar(1740)
  return terminar([0, 1].map(() => multiplicar(filtrar(blanco(largo(dur), r), 'banda', (t) => 1200 + 5200 * (t / dur) ** 2, 0.8), (t) => (t / dur) ** 2.6)), 0.01, 0.015)
}
export function platillo(): Onda[] {
  const r = azar(1750)
  return terminar([0, 1].map(() => {
    const o = vacia(1.7)
    for (let k = 0; k < 40; k++) modo(o, 0, 2400 * 4.6 ** r(), entre(r, 0.12, 0.5), entre(r, 0.1, 0.35), 0.001, r() * 6)
    sumar(o, rafaga(r, 1.6, 5200, 0.5, 0.002, 0.28, 'hp'), 0, 1.1)
    return o
  }), 0.001, 0.3)
}
