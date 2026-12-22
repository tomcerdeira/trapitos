import { azar, entre, filtrar, golpeEnv, largo, mezclar, type Onda, rafaga, type Rng, SR, suave, sumar, terminar, vacia } from './dsp'

/** Song: a tone that follows a curve [second, Hz] with some harmonics. */
export function canto(o: Onda, t0: number, p: readonly (readonly [number, number])[], a: number, armonicos: readonly number[] = [1, 0.12], trino = 0) {
  const fin = p[p.length - 1][0], i0 = largo(t0), n = Math.min(o.length - i0, largo(fin))
  let fase = 0, k = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    while (k < p.length - 2 && t > p[k + 1][0]) k++
    fase += mezclar(p[k][1], p[k + 1][1], suave((t - p[k][0]) / (p[k + 1][0] - p[k][0]))) * (1 + trino * Math.sin(2 * Math.PI * 95 * t)) / SR
    const e = suave(t / Math.min(0.012, fin * 0.3)) * (1 - suave((t - fin * 0.65) / (fin * 0.35)))
    for (let h = 0; h < armonicos.length; h++) o[i0 + i] += Math.sin(2 * Math.PI * fase * (h + 1)) * armonicos[h] * e * a
  }
}
export function gorrion(i: number): Onda[] {
  const r = azar(1200 + i), o = vacia(1.7), notas = 3 + Math.floor(r() * 5)
  let t = 0.01
  for (let k = 0; k < notas && t < 1.55; k++) {
    const f = entre(r, 3300, 4600), d = entre(r, 0.055, 0.1)
    canto(o, t, [[0, f * 0.9], [d * 0.35, f * entre(r, 1.2, 1.4)], [d, f * entre(r, 0.75, 0.95)]], entre(r, 0.5, 1), [1, 0.2, 0.05])
    t += d + entre(r, 0.05, 0.22)
  }
  return terminar([o])
}
/** "Bien-te-veo" (kiskadee): starts hoarse, cuts in the middle and ends on the long note that rises and falls. */
export function benteveo(i: number): Onda[] {
  const k = [1, 0.95][i], o = vacia(1.1), nasal = [0.7, 1, 0.55, 0.28, 0.12] as const
  const f = 1420 * k
  canto(o, 0.01, [[0, f * 0.95], [0.1, f * 1.38], [0.21, f * 1.12]], 0.9, nasal, 0.03)
  canto(o, 0.29, [[0, f * 1.02], [0.05, f * 1.16], [0.1, f * 0.98]], 0.7, nasal, 0.03)
  canto(o, 0.45, [[0, f * 1.05], [0.12, f * 1.62], [0.24, f * 1.5], [0.42, f * 0.96]], 1, nasal, 0.035)
  return terminar([o])
}
/** Ovenbird: a duet of notes that speed up and slow down. */
export function hornero(): Onda[] {
  const o = vacia(3.1), r = azar(1230)
  let t = 0.02
  for (let k = 0; t < 2.9; k++) {
    const x = t / 2.9, f = mezclar(2700, 3500, Math.sin(Math.PI * x)) * (k % 2 ? 1.12 : 1)
    canto(o, t, [[0, f * 0.92], [0.02, f * 1.2], [0.055, f * 0.85]], (0.45 + 0.55 * Math.sin(Math.PI * x)) * entre(r, 0.8, 1), [1, 0.35, 0.1])
    t += mezclar(0.19, 0.075, Math.sin(Math.PI * x) ** 0.8)
  }
  return terminar([o], 0.002, 0.08)
}
function arrullo(o: Onda, t0: number, d: number, f: number, a: number) {
  canto(o, t0, [[0, f * 0.88], [d * 0.4, f * 1.1], [d, f * 0.86]], a, [1, 0.5, 0.18, 0.07], 0.02)
}
/** Pigeon taking off: wing beats with a feather whistle, and a coo before. */
export function paloma(i: number): Onda[] {
  const r: Rng = azar(1240 + i), o = vacia(1.75)
  arrullo(o, 0.01, 0.16, 330, 0.5)
  arrullo(o, 0.2, 0.34, 370, 0.6)
  let t = 0.62
  for (let k = 0; k < 12; k++) {
    const a = 0.9 * Math.exp(-k * 0.13)
    sumar(o, rafaga(r, 0.07, entre(r, 520, 800), 0.8, 0.005, 0.013), t, a * 1.6)
    sumar(o, rafaga(r, 0.05, entre(r, 2300, 3200), 1.4, 0.006, 0.01), t + 0.012, a * 0.8)
    t += 0.072 + k * 0.003 + r() * 0.008
  }
  return terminar([o], 0.004, 0.1)
}
/** Three crickets in the flower bed. Each sings for a while, stops and returns at another strength. */
export function grillos(): Onda[] {
  const dur = 14, r = azar(1250), canales = [vacia(dur), vacia(dur)]
  for (const [f, periodo, pulsos, pan, a] of [[4350, 0.52, 3, 0.25, 1], [4720, 0.67, 4, 0.8, 0.7], [5150, 0.39, 2, 0.55, 0.45]] as const) {
    let quedan = 5
    for (let t = r(); t < dur - 0.3; t += periodo * entre(r, 0.93, 1.09)) {
      if (quedan-- < 0) { quedan = 4 + Math.floor(r() * 9); t += entre(r, 0.6, 2.2); if (t > dur - 0.3) break }
      const fuerza = a * entre(r, 0.55, 1)
      for (let p = 0; p < pulsos; p++) chirrio(canales, t + p * 0.034, f, pan, fuerza * (0.7 + 0.3 * p / pulsos))
    }
  }
  return canales
}
function chirrio(canales: Onda[], t0: number, f: number, pan: number, a: number) {
  const i0 = largo(t0), m = largo(0.024)
  for (let i = 0; i < m; i++) {
    const t = i / SR, s = Math.sin(2 * Math.PI * f * (1 - t * 1.2) * t) * Math.sin(Math.PI * i / m) * a
    canales[0][i0 + i] += s * (1 - pan)
    canales[1][i0 + i] += s * pan
  }
}
/** Burnt transformer or a power cut: the barrio deflates. */
export function apagon(): Onda[] {
  const o = vacia(1.5), r = azar(1260)
  let fase = 0
  for (let i = 0; i < o.length; i++) { const t = i / SR; fase += 100 * Math.exp(-t * 1.5) / SR; o[i] = Math.tanh(3 * Math.sin(2 * Math.PI * fase)) * Math.exp(-t * 2.4) * suave(t / 0.005) * 0.6 }
  for (let k = 0; k < 9; k++) sumar(o, rafaga(r, 0.04, entre(r, 2500, 6000), 0.7, 0.0002, 0.004), r() * 0.16, r())
  const x = filtrar(o, 'lp', 2600)
  sumar(x, o, 0, 0.25)
  return terminar([multiplicarGolpe(x)], 0.001, 0.3)
}
const multiplicarGolpe = (x: Onda) => { for (let i = 0; i < x.length; i++) x[i] *= 1 + 2 * golpeEnv(i / SR, 0.0008, 0.03); return x }
