import { azar, blanco, cuadrada, entre, filtrar, golpeEnv, hz, largo, modo, multiplicar, type Onda, rafaga, saturar, sierra, SR, suave, sumar, Svf, terminar, vacia } from './dsp'
import { bombazo } from './golpes'
import { ATAQUE, LAZO } from './instrumentos'

/** Instrumentos propios de cada barrio: se cocinan recién cuando el jugador llega. */
const lomo = (f: number, centro: number, ancho: number) => Math.exp(-(((f - centro) / ancho) ** 2))

/** Guitarra criolla: cuerda de nailon, uña y la caja que redondea los graves. */
export function guitarra(midi: number): Onda[] {
  const f0 = hz(midi), o = vacia(1.8), r = azar(1800 + midi), caida = 0.5 * (196 / f0) ** 0.4
  for (let k = 1; k <= 26; k++) {
    const f = k * f0 * Math.sqrt(1 + 0.00006 * k * k)
    if (f > 8000) break
    const a = Math.abs(Math.sin(Math.PI * k * 0.23)) / k ** 0.95 * (1 + 0.9 * lomo(f, 108, 40) + 0.8 * lomo(f, 215, 70) + 0.5 * lomo(f, 420, 130)) / (1 + (f / 3300) ** 2)
    modo(o, 0, f, caida / (1 + 0.14 * k), a, 0.0012, r() * 0.5)
    modo(o, 0, f * 1.0006, caida * 1.7 / (1 + 0.2 * k), a * 0.35, 0.0012, r() * 0.5)
  }
  sumar(o, rafaga(r, 0.02, 2600, 0.9, 0.0003, 0.0024), 0, 0.5)
  bombazo(o, 0, 135, 102, 0.045, 0.16)
  return terminar([o], 0.0008, 0.3)
}
/** Violín en lazo: el vibrato da 11 vueltas justas y el arco raspa solo al entrar. */
export function violin(midi: number): Onda[] {
  const o = vacia(ATAQUE + LAZO), r = azar(1840 + midi), f = Math.round(hz(midi) * LAZO) / LAZO
  const cuerpo = ([[290, 2.2, 0.8], [470, 2.4, 0.9], [1050, 1.6, 0.8], [2500, 1.2, 1.3], [3600, 1.8, 0.5]] as const).map(([c, q, a]) => ({ s: new Svf(c, q), a }))
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, p = f * (1 + 0.0065 * suave((t - 0.1) / 0.3) * Math.sin(2 * Math.PI * 5.5 * t) - 0.012 * Math.exp(-t / 0.02)) / SR
    fase = (fase + p) % 1
    const x = sierra(fase, p)
    let y = 0.22 * x
    for (const c of cuerpo) y += c.a * c.s.banda(x)
    o[i] = y * suave(t / 0.07)
  }
  const e = 0.42 / Math.sqrt(o.reduce((s, x) => s + x * x, 0) / o.length)
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * e)
  sumar(o, rafaga(r, 0.12, 2900, 0.8, 0.012, 0.022), 0, 0.3)
  return [o]
}
/** Cuerda pellizcada con el dedo: corta, redonda, con madera. */
export function pizz(midi: number): Onda[] {
  const f0 = hz(midi), o = vacia(0.75), r = azar(1870 + midi), caida = 0.14 * (262 / f0) ** 0.45
  for (let k = 1; k <= 14 && k * f0 < 7000; k++) modo(o, 0, k * f0, caida / (1 + 0.24 * k), Math.abs(Math.sin(Math.PI * k * 0.31)) / k * (1 + 0.8 * lomo(k * f0, 280, 120) + 0.5 * lomo(k * f0, 900, 400)), 0.0022, r() * 0.4)
  sumar(o, rafaga(r, 0.03, 900, 0.8, 0.0008, 0.005), 0, 0.5)
  return terminar([o], 0.001, 0.15)
}
/** Rhodes: barra que casi no tiene armónicos y una campanita que se apaga enseguida. */
export function rhodes(midi: number): Onda[] {
  const f = hz(midi), o = vacia(2.4), caida = 1.15 * (262 / f) ** 0.35, brillo = 1.3 / (1 + (f / 700) ** 1.2)
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, w = 2 * Math.PI * f * t
    o[i] = (Math.sin(w + brillo * (0.35 + 0.65 * Math.exp(-t / 0.22)) * Math.sin(w)) + 0.2 * Math.exp(-t / 0.05) * Math.sin(w * 7.02) * Math.min(1, 900 / f)) * suave(t / 0.003) * Math.exp(-t / caida) * (1 + 0.09 * Math.sin(2 * Math.PI * 4.6 * t))
  }
  return terminar([saturar(o, 1.3)], 0.001, 0.3)
}
/** Fila de bronces: tres por nota, el labio abre el filtro y la afinación llega de abajo. */
export function bronce(midi: number): Onda[] {
  const o = vacia(1.5), f = hz(midi), f1 = new Svf(), f2 = new Svf(), r = azar(1900 + midi), fases = [r(), r(), r()], desafina = [1, 1.0045, 0.9958]
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, sube = 1 - 0.03 * Math.exp(-t / 0.022) + 0.003 * suave((t - 0.25) / 0.3) * Math.sin(2 * Math.PI * 5.2 * t)
    if ((i & 15) === 0) { const c = Math.min(9000, f * 1.6 + (1300 + f * 4.6) * (0.45 * suave(t / 0.05) + 0.55 * golpeEnv(t, 0.018, 0.14))); f1.set(c, 0.65); f2.set(c, 0.9) }
    let x = 0
    for (let k = 0; k < 3; k++) { const p = f * desafina[k] * sube / SR; fases[k] = (fases[k] + p) % 1; x += sierra(fases[k], p) }
    o[i] = f2.run(f1.run(x * 0.33).lp).lp * suave(t / 0.016) * Math.exp(-t / 1.6)
  }
  sumar(o, rafaga(r, 0.05, 1800, 0.8, 0.006, 0.012), 0, 0.12)
  return terminar([saturar(o, 1.5)], 0.002, 0.2)
}
/** Vidrio frotado en lazo: parciales sin relación entera, cada uno con un gemelo que bate. */
export function vidrio(midi: number): Onda[] {
  const o = vacia(ATAQUE + LAZO), r = azar(1930 + midi), justa = (f: number) => Math.round(f * LAZO) / LAZO
  for (const [k, a] of [[1, 1], [2, 0.32], [2.98, 0.2], [4.1, 0.13], [5.43, 0.09], [7.2, 0.045]] as const) for (const [bate, g] of [[0, 1], [0.5, 0.6]] as const) {
    const w = 2 * Math.PI * (justa(hz(midi) * k) + bate) / SR, fase = r() * 6.28
    if (w > 1.2) continue
    for (let i = 0; i < o.length; i++) o[i] += Math.sin(w * i + fase) * a * g
  }
  return [multiplicar(o, (t) => 0.26 * suave(t / 0.42))]
}
/** Bajo hondo: seno con dientes. Los armónicos son lo único que oye un parlante de teléfono. */
export function hondo(midi: number): Onda[] {
  const o = vacia(2.3), f = hz(midi) / SR, s = new Svf(700, 0.7)
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR
    fase = (fase + f) % 1
    if ((i & 15) === 0) s.set(220 + 900 * golpeEnv(t, 0.004, 0.16), 0.9)
    o[i] = (Math.sin(2 * Math.PI * fase) + 0.55 * s.run(cuadrada(fase, f, 0.5)).lp) * suave(t / 0.006) * Math.exp(-t / 1.5)
  }
  return terminar([saturar(o, 1.9)], 0.003, 0.2)
}

/** Bombo legüero: cuero con pelo, madera ahuecada. */
export function leguero(i: number): Onda[] {
  const o = vacia(0.65), r = azar(1960 + i), f = [82, 78][i]
  bombazo(o, 0, f * 1.8, f, 0.13, 1, 0.018)
  for (const [k, c, a] of [[1.6, 0.09, 0.6], [2.3, 0.06, 0.45], [3.1, 0.04, 0.3]] as const) modo(o, 0, f * k, c, a, 0.001)
  sumar(o, rafaga(r, 0.09, 520, 0.6, 0.0012, 0.014), 0, 1.9)
  return terminar([saturar(o, 1.4)], 0.001, 0.1)
}
export function legueroAro(i: number): Onda[] {
  const o = vacia(0.16), r = azar(1970 + i), k = [1, 1.04][i]
  for (const [f, c, a] of [[540, 0.02, 0.7], [1130, 0.014, 1], [1980, 0.009, 0.6], [3300, 0.005, 0.35]] as const) modo(o, 0, f * k, c, a, 0.0002)
  sumar(o, rafaga(r, 0.02, 2600, 0.8, 0.0002, 0.002), 0, 0.5)
  return terminar([o])
}
export function redoblante(i: number): Onda[] {
  const o = vacia(0.32), r = azar(1980 + i), f = [205, 214][i]
  bombazo(o, 0, f * 1.2, f, 0.045, 0.8, 0.01)
  modo(o, 0, f * 1.6, 0.03, 0.4)
  sumar(o, rafaga(r, 0.3, 2300, 0.5, 0.0005, 0.05, 'hp'), 0, 0.75)
  sumar(o, rafaga(r, 0.06, 1200, 0.7, 0.0003, 0.008), 0, 0.9)
  return terminar([saturar(o, 1.3)])
}
/** El bombo de murga, con maza de paño. */
export function murguero(): Onda[] {
  const o = vacia(0.52), r = azar(1990)
  bombazo(o, 0, 140, 69, 0.11, 1, 0.025)
  modo(o, 0, 112, 0.09, 0.55, 0.001)
  modo(o, 0, 174, 0.06, 0.45, 0.001)
  sumar(o, rafaga(r, 0.06, 850, 0.6, 0.0008, 0.011), 0, 1.7)
  return terminar([saturar(o, 1.7)], 0.001, 0.1)
}
/** El platillo atornillado al bombo: 0 abierto, 1 ahogado con la mano. */
export function chapon(i: number): Onda[] {
  const r = azar(1995 + i), o = vacia(i ? 0.18 : 0.5)
  for (let k = 0; k < 34; k++) modo(o, 0, 1500 * 6 ** r(), i ? entre(r, 0.015, 0.04) : entre(r, 0.08, 0.24), entre(r, 0.1, 0.4), 0.0006, r() * 6)
  sumar(o, rafaga(r, i ? 0.18 : 0.5, 4600, 0.5, 0.0008, i ? 0.02 : 0.12, 'hp'), 0, 0.8)
  return terminar([o], 0.0008, 0.08)
}
/** Bombo electrónico de fieltro: sin filo, para no tapar nada. */
export function patada(): Onda[] {
  const o = vacia(0.36)
  bombazo(o, 0, 135, 52, 0.09, 1, 0.026)
  sumar(o, filtrar(blanco(largo(0.02), azar(1999)), 'lp', 1500), 0, 0.07)
  return terminar([saturar(o, 1.5)], 0.0015, 0.08)
}
