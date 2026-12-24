import { azar, blanco, cerrarLazo, entre, filtrar, filtrarLazo, golpeEnv, hz, largo, modo, multiplicar, type Onda, rafaga, sierra, SR, suave, sumar, sumarLazo, terminar, vacia } from './dsp'
import { arrugar, clic } from './cosas'
import { canto } from './fauna'
import { bombazo, material } from './golpes'
import { aplaudir, marimba } from './interfaz'
import { radiollamada } from './voz'

function trompa(o: Onda, t0: number, midi: number, dur: number, amp: number) {
  const f = hz(midi), x = vacia(dur + 0.25)
  for (const d of [0.996, 1.005]) { let fase = 0; const p = f * d / SR; for (let i = 0; i < x.length; i++) { fase = (fase + p) % 1; x[i] += sierra(fase, p) } }
  sumar(o, multiplicar(filtrar(x, 'lp', (t) => 900 + 5200 * golpeEnv(t, 0.02, 0.28), 0.8), (t) => suave(t / 0.012) * (1 - suave((t - dur) / 0.22))), t0, amp)
}
export function obturador(i: number): Onda[] {
  const r = azar(3400 + i), o = vacia(0.42)
  clic(o, r, 0.004, 1500, 1)
  sumar(o, rafaga(r, 0.03, 3200, 0.9, 0.001, 0.006), 0.012, 0.8)
  clic(o, r, 0.075, 1100, 0.85)
  for (let t = 0.12; t < 0.32; t += 0.0085) modo(o, t, 760 + 500 * t, 0.004, 0.16, 0.0003)
  return terminar([o], 0.0006, 0.05)
}
export function caja(): Onda[] {
  const r = azar(3410), o = vacia(1.5)
  for (const t of [0.004, 0.09]) { bombazo(o, t, 260, 130, 0.025, 0.7); material(o, r, t, 700, 3600, 6, 0.02, 0.9) }
  for (const [f, c, a] of [[2349, 0.4, 1], [2357, 0.44, 0.6], [4710, 0.22, 0.45], [7900, 0.1, 0.3]] as const) modo(o, 0.2, f, c, a * 0.75, 0.0003)
  sumar(o, rafaga(r, 0.22, 420, 0.8, 0.05, 0.06), 0.28, 1.1)
  material(o, r, 0.46, 1400, 5200, 14, 0.04, 1.2)
  return terminar([o], 0.0006, 0.25)
}
export function objetivo(): Onda[] {
  const o = vacia(1.3)
  ;[69, 73, 76, 81, 85].forEach((m, k) => marimba(o, k * 0.075, m, 0.7 + k * 0.07, 0.26))
  marimba(o, 0.46, 88, 1, 0.4)
  marimba(o, 0.46, 76, 0.6, 0.4)
  return terminar([o], 0.0008, 0.2)
}
export function conquista(): Onda[] {
  const o = vacia(2.5), r = azar(3420)
  for (const [t, d, notas] of [[0, 0.1, [57, 64]], [0.16, 0.1, [57, 64]], [0.32, 0.3, [61, 69]], [0.68, 0.14, [62, 66, 71]], [0.88, 1.1, [57, 64, 69, 73, 76]]] as const) for (const m of notas) trompa(o, t, m, d, 0.26)
  for (const [t, a] of [[0, 0.6], [0.32, 0.7], [0.88, 1]] as const) { bombazo(o, t, 130, 58, 0.12, a); sumar(o, rafaga(r, 0.5, 6200, 0.6, 0.001, 0.13), t, a * 0.4) }
  return terminar([o], 0.002, 0.35)
}
export function corneta(i: number): Onda[] {
  const o = vacia(1.7), r = azar(3430 + i), f = [233, 262][i]
  let fase = 0
  for (const [t0, d] of i ? [[0, 0.3], [0.38, 1.1]] : [[0, 0.16], [0.22, 0.16], [0.44, 1]]) for (let n = largo(t0); n < largo(t0 + d); n++) {
    const t = n / SR - t0, p = f * (1 - 0.05 * Math.exp(-t / 0.03) + 0.006 * (r() - 0.5)) / SR
    fase = (fase + p) % 1
    o[n] += sierra(fase, p) * suave(t / 0.03) * (1 - suave((t - d + 0.05) / 0.05))
  }
  const y = filtrar(o, 'banda', 900, 0.9)
  sumar(y, filtrar(o, 'banda', 2300, 1.4), 0, 0.6)
  return terminar([y], 0.004, 0.08)
}
export function bocinaLimo(): Onda[] {
  const o = vacia(1.9)
  for (const [t, d, m] of [[0, 0.13, 65], [0.16, 0.13, 69], [0.32, 0.13, 72], [0.48, 0.28, 77], [0.84, 0.13, 74], [1, 0.62, 72]] as const) { trompa(o, t, m, d, 0.4); trompa(o, t, m + 4, d, 0.22) }
  return terminar([filtrar(o, 'hp', 420)], 0.002, 0.12)
}
export function handy(): Onda[] {
  const r = azar(3440), o = vacia(1.7), forma = (t: number) => suave((t - 0.06) / 0.02) * (1 - suave((t - 1.42) / 0.05)), x = filtrar(blanco(o.length, r), 'banda', 2100, 0.8)
  clic(o, r, 0.01, 1300, 1)
  for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += x[i] * forma(t) * (t < 0.16 || t > 1.3 ? 0.8 : 0.14) }
  sumar(o, radiollamada(), 0.18, 0.8)
  modo(o, 1.45, 1050, 0.05, 0.6, 0.002)
  return terminar([filtrar(filtrar(o, 'hp', 420), 'lp', 3100)], 0.002, 0.06)
}
export function aplauso(i: number): Onda[] {
  const dur = 2.6, r = azar(3450 + i), golpes = [0, 1, 2, 3].map((k) => aplaudir(3460 + k + i * 4)[0])
  return terminar([0, 1].map(() => {
    const o = vacia(dur)
    for (let k = 0; k < 150; k++) { const t = r() ** 1.25 * (dur - 0.35); sumar(o, golpes[Math.floor(r() * 4)], t, entre(r, 0.2, 1) * (1 - suave((t - 1.1) / 1.4)) * suave(t / 0.12)) }
    return o
  }), 0.004, 0.3)
}
export function copas(i: number): Onda[] {
  const r = azar(3470 + i), o = vacia(1.3)
  for (const [t, k] of [[0.004, 1], [0.012, 1.09]] as const) for (const [f, c, a] of [[1870, 0.34, 0.9], [4130, 0.2, 0.6], [6900, 0.09, 0.35]] as const) modo(o, t, f * k * entre(r, 0.97, 1.03), c, a, 0.0002, r() * 6)
  return terminar([o], 0.0004, 0.25)
}
export function martillo(i: number): Onda[] {
  const r = azar(3480 + i), o = vacia(1.6)
  for (let k = 0; k < 4 - i; k++) { const t = 0.01 + k * entre(r, 0.36, 0.42); bombazo(o, t, 320, 190, 0.02, 0.8); for (const f of [1240, 2170, 3560, 5300]) modo(o, t, f, 0.045, 0.45, 0.0002); sumar(o, rafaga(r, 0.03, 2600, 0.7, 0.0003, 0.004), t, 1.2) }
  return terminar([o])
}
export function maullido(i: number): Onda[] {
  const o = vacia(0.95), f = [560, 660][i]
  canto(o, 0.01, [[0, f * 0.8], [0.2, f * 1.35], [0.5, f * 1.22], [0.8 - 0.15 * i, f * 0.72]], 1, [0.7, 1, 0.65, 0.4, 0.28, 0.14], 0.012)
  return terminar([multiplicar(o, (t) => suave(t / 0.09))], 0.006, 0.08)
}
export function mueble(i: number): Onda[] {
  const r = azar(3490 + i), o = vacia(1.1), x = vacia(0.7)
  let fase = 0
  for (let n = 0; n < x.length; n++) { const t = n / SR; fase = (fase + ([82, 118][i] + 40 * Math.sin(t * 6) + 30 * (r() - 0.5)) / SR) % 1; x[n] = sierra(fase, 0.003) * Math.sin(Math.PI * t / 0.7) }
  sumar(o, filtrar(x, 'banda', [620, 880][i], 3), 0, 1)
  bombazo(o, 0.76, 140, 58, 0.07, 1.2)
  sumar(o, rafaga(r, 0.2, 380, 0.7, 0.002, 0.04), 0.76, 1.6)
  return terminar([o], 0.004, 0.1)
}

/** Sizzle and fire of a grill. */
export function brasa(): Onda[] {
  const dur = 6, r = azar(3500), x = cerrarLazo(blanco(largo(dur + 0.4), r)), onda = (t: number) => 0.6 + 0.4 * Math.sin(2 * Math.PI * 2 * t / dur) * Math.sin(2 * Math.PI * 5 * t / dur)
  const o = multiplicar(filtrarLazo(x, 'banda', 4800, 0.5), (t) => 0.4 * onda(t))
  sumar(o, filtrarLazo(x, 'lp', 210), 0, 0.8)
  for (let k = 0; k < 420; k++) sumarLazo(o, rafaga(r, 0.012, entre(r, 1500, 8000), entre(r, 1.5, 5), 0.0003, entre(r, 0.0008, 0.003)), r() * dur, 2.4 * r() ** 3)
  return [o]
}
export function jadeo(): Onda[] {
  const dur = 7, r = azar(3510), o = vacia(dur)
  for (let t = 0.1, k = 0; t < 4.4; k++, t += entre(r, 0.14, 0.17)) sumarLazo(o, multiplicar(filtrar(blanco(largo(0.13), r), 'banda', k % 2 ? 1500 : 2300, 1.3), (s) => Math.sin(Math.PI * Math.min(1, s / 0.13)) ** 1.4), t, (k % 2 ? 0.7 : 1) * Math.sin(Math.PI * Math.min(1, t / 4.4)) ** 0.6)
  for (const t of [5, 5.16, 5.34, 5.9, 6.05]) sumarLazo(o, rafaga(r, 0.09, 3400, 1, 0.012, 0.018), t, 0.8)
  return [o]
}
/** Engine that turns over and does not start. */
export function noArranca(): Onda[] {
  const dur = 2.6, r = azar(3520), o = vacia(dur)
  for (let t = 0.05, k = 0; t < 1.6; k++, t += 0.115 + 0.002 * k) { bombazo(o, t, 105, 62, 0.04, 0.9); sumar(o, rafaga(r, 0.1, 720, 1, 0.012, 0.024), t, 1.3) }
  sumar(o, multiplicar(filtrar(blanco(largo(0.9), r), 'banda', (t) => 3800 - 1900 * t, 0.7), (t) => golpeEnv(t, 0.02, 0.24)), 1.65, 1.1)
  return terminar([o], 0.004, 0.15)
}
export function aviso(): Onda[] {
  const o = vacia(1.6), r = azar(3530)
  for (const [t, m] of [[0, 81], [0.13, 88], [0.26, 93], [0.42, 97]] as const) { const f = hz(m); modo(o, t, f, 0.3, 0.6, 0.002); modo(o, t, f * 2.76, 0.1, 0.18, 0.001) }
  arrugar(o, r, 0.1, 0.9, 40, 6000, 11000, 0.5)
  return terminar([o], 0.001, 0.3)
}
