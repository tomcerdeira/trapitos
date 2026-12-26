import { azar, blanco, entre, filtrar, largo, mezclar, modo, multiplicar, type Onda, rafaga, sierra, SR, suave, sumar, terminar, vacia } from './dsp'
import { charco } from './camas'
import { chorrito } from './cosas'
import { bombazo, latigo, pasoCalle } from './golpes'
import { placer } from './voz'

export function cebar(): Onda[] {
  const r = azar(3300), o = vacia(1.5)
  chorrito(o, r, 0.01, 1.2, 480, 1500, 1)
  for (const f of [620, 1480]) modo(o, 1.3, f, 0.03, 0.4, 0.0005)
  return terminar([o], 0.004, 0.1)
}
export function mate(nivel: number): Onda[] {
  const r = azar(3310 + nivel), o = vacia(2.3), tragos = [1, 2, 2, 3][nivel - 1]
  const sorbo = (t0: number, d: number, seco: number, a: number) => {
    const x = blanco(largo(d), r)
    sumar(o, multiplicar(filtrar(x, 'banda', (t) => mezclar(1300, 2500, suave(t / d)), 1.6), (t) => suave(t / 0.05) * (1 - suave((t - d + 0.05) / 0.05)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (26 + 14 * seco) * t))), t0, a)
    for (let k = 0; k < d * mezclar(26, 90, seco); k++) sumar(o, charco(r), t0 + r() * (d - 0.05), entre(r, 0.2, 0.9) * a)
  }
  for (let k = 0; k < tragos; k++) sorbo(0.1 + k * 0.4, 0.3, 0, 0.8)
  if (nivel > 1) sorbo(0.1 + tragos * 0.4, [0, 0.4, 0.45, 0.32][nivel - 1], 1, 1)
  if (nivel > 2) sumar(o, placer(), 1.65, 0.5)
  return terminar([o], 0.004, 0.1)
}

function pito(o: Onda, t0: number, d: number, tonos: readonly number[], trino: number, hondo: number, aire: Onda) {
  let fase = 0
  for (let n = largo(t0); n < Math.min(o.length, largo(t0 + d)); n++) {
    const t = n / SR - t0, bola = Math.sin(2 * Math.PI * trino * t), e = suave(t / 0.012) * (1 - suave((t - d + 0.03) / 0.03))
    fase += (1 + 0.03 * hondo * bola - 0.05 * Math.exp(-t / 0.012)) / SR
    let s = 0
    for (const f of tonos) s += Math.sin(2 * Math.PI * fase * f)
    o[n] += (s / tonos.length * (1 - 0.35 * hondo + 0.35 * hondo * bola) + aire[n] * 0.3) * e
  }
}
export function silbato(nivel: number): Onda[] {
  const [dur, tonos, trino, hondo, toques] = ([
    [0.6, [3480], 58, 0.5, [[0, 0.13], [0.19, 0.3]]], [0.95, [2870], 38, 1, [[0, 0.17], [0.25, 0.62]]], [1.75, [2790, 3340, 3720], 31, 0.8, [[0, 0.18], [0.26, 0.18], [0.52, 1.1]]],
  ] as const)[nivel - 1]
  const o = vacia(dur), aire = filtrar(blanco(o.length, azar(3330 + nivel)), 'banda', tonos[0], 5)
  for (const [t, d] of toques) pito(o, t, d, tonos, trino, hondo, aire)
  return terminar([o], 0.002, 0.04)
}

export function trapazo(nivel: number, i: number): Onda[] {
  const r = azar(3350 + nivel * 7 + i), o = vacia(0.75), [base] = latigo(i), pega = 0.17
  sumar(o, nivel === 3 ? filtrar(base, 'lp', 2600) : base, 0, nivel === 3 ? 1.3 : 1)
  if (nivel === 2) { for (let k = 0; k < 9; k++) sumar(o, charco(r), pega + r() * 0.14, entre(r, 0.2, 0.5)); sumar(o, rafaga(r, 0.1, 2600, 0.7, 0.001, 0.02), pega, 0.7) }
  if (nivel === 3) { bombazo(o, pega, 180, 64, 0.06, 1); sumar(o, rafaga(r, 0.2, 520, 0.7, 0.001, 0.04), pega, 1.4) }
  if (nivel === 4) for (const [f, c] of [[2637, 0.13], [3951, 0.11], [5274, 0.08], [7040, 0.05]] as const) modo(o, pega + 0.01, f * entre(r, 0.996, 1.004), c, 0.2, 0.001)
  return terminar([o])
}

export function pasoCharco(i: number): Onda[] {
  const r = azar(3370 + i), o = vacia(0.34)
  sumar(o, pasoCalle(i)[0], 0, 0.6)
  sumar(o, rafaga(r, 0.14, entre(r, 1500, 2300), 0.6, 0.004, 0.028), 0.004, 1)
  for (let k = 0; k < 8; k++) sumar(o, charco(r), 0.02 + r() * 0.2, entre(r, 0.1, 0.4))
  return terminar([o])
}
export function fafafa(): Onda[] {
  const r = azar(3390), o = vacia(1.1)
  for (const [t0, d, a] of [[0.02, 0.17, 0.7], [0.27, 0.17, 0.8], [0.52, 0.42, 1]] as const) {
    sumar(o, multiplicar(filtrar(blanco(largo(d), r), 'banda', (t) => mezclar(1500, 4200, suave(t / d)), 0.9), (t) => suave(t / 0.03) * (1 - suave((t - d + 0.06) / 0.06))), t0, a)
  }
  return terminar([o], 0.004, 0.05)
}
export function mareo(): Onda[] {
  const d = 3.2
  return terminar([1, -1].map((lado) => {
    const o = vacia(d), fases = [0, 0, 0]
    for (let n = 0; n < o.length; n++) {
      const t = n / SR, baja = 2 ** (-t / 2.6 + lado * 0.035 * Math.sin(2 * Math.PI * 1.4 * t)), e = suave(t / 0.25) * (1 - suave((t - 1.2) / (d - 1.2)))
      ;[220, 277, 415].forEach((f, i) => { fases[i] += (f * baja) / SR; o[n] += Math.sin(2 * Math.PI * fases[i]) * e / (i + 1.5) })
    }
    return o
  }), 0.004, 0.1)
}
export function chillaSuela(i: number): Onda[] {
  const d = 0.13, o = vacia(d + 0.03), r = azar(3380 + i), f0 = [1150, 1320, 1010][i]
  let fase = 0
  for (let n = 0; n < largo(d); n++) { const t = n / SR; fase = (fase + f0 * (1 + 0.5 * t / d + 0.03 * (r() - 0.5)) / SR) % 1; o[n] = sierra(fase, 0.03) * Math.sin(Math.PI * t / d) }
  return terminar([filtrar(o, 'banda', 2400, 1.6)], 0.003, 0.03)
}
