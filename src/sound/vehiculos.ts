import { azar, blanco, entre, filtrar, filtrarLazo, golpeEnv, largo, modo, multiplicar, type Onda, rafaga, rosa, saturar, SR, suave, sumar, Svf, terminar, vacia } from './dsp'

/** Bocina de disco: armónicos con el pico del diafragma cerca de 2,4 kHz y un arranque que sube de tono. */
function disco(o: Onda, f: number, dur: number, a: number, pico: number, t0 = 0) {
  const i0 = largo(t0), n = Math.min(o.length - i0, largo(dur + 0.09))
  for (let k = 1; k * f < 9500; k++) {
    const nivel = (0.55 / k ** 0.55 + 0.85 * Math.exp(-(((k * f - pico) / (pico * 0.42)) ** 2))) / (1 + (k * f / 5200) ** 4)
    let fase = k * k * 0.7
    for (let i = 0; i < n; i++) {
      const t = i / SR
      fase += 2 * Math.PI * k * f * (1 - 0.05 * Math.exp(-t / 0.012)) / SR
      o[i0 + i] += Math.sin(fase) * nivel * a * suave(t / 0.012) * (1 - suave((t - dur) / 0.08))
    }
  }
}
export function bocina(i: number): Onda[] {
  const [a, b, toques] = ([[415, 520, [0.34]], [372, 468, [0.13, 0.42]], [492, 588, [0.62]]] as const)[i]
  const o = vacia(1.0)
  let t = 0
  for (const d of toques) { disco(o, a, d, 0.5, 2300, t); disco(o, b, d, 0.45, 2700, t); t += d + 0.1 }
  return terminar([saturar(o.slice(0, largo(t + 0.05)), 0.6)], 0.003, 0.03)
}
/** Bocina de aire del bondi: tres trompetas, soplo adelante. */
export function bocinaBondi(i: number): Onda[] {
  const dur = i ? 0.45 : 0.95, o = vacia(dur + 0.3), r = azar(1010 + i)
  for (const [f, a] of [[233, 0.5], [277.5, 0.45], [350, 0.4]] as const) disco(o, f, dur, a, 1500, 0.02)
  sumar(o, multiplicar(filtrar(blanco(o.length, r), 'banda', 2600, 0.7), (t) => 0.5 * golpeEnv(t, 0.01, 0.05) + 0.22 * golpeEnv(t - dur - 0.02, 0.01, 0.06)))
  return terminar([saturar(o, 0.7)], 0.004, 0.05)
}

/** Goma y pastilla: chillido con roce. `goma` = chirrido de patinada. */
function roce(semilla: number, dur: number, f: (t: number) => number, goma: boolean): Onda[] {
  const r = azar(semilla), o = vacia(dur), ruido = filtrar(blanco(o.length, r), 'lp', goma ? 90 : 40)
  const filtros = [new Svf(), new Svf(), new Svf()]
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, f0 = f(t)
    fase += f0 * (1 + ruido[i] * (goma ? 2.6 : 0.35)) / SR
    if ((i & 15) === 0) filtros.forEach((s, k) => s.set(f0 * [1, 2.02, 3.1][k], goma ? 7 : 14))
    const p = fase % 1, diente = Math.tanh(3 * Math.sin(2 * Math.PI * p)) + (r() - 0.5) * (goma ? 1.5 : 0.7)
    o[i] = filtros[0].banda(diente) + (goma ? 0.55 : 0.3) * filtros[1].banda(diente) + (goma ? 0.35 : 0.12) * filtros[2].banda(diente)
  }
  sumar(o, filtrar(rosa(o.length, r), 'banda', goma ? 1500 : 3000, 0.6), 0, goma ? 1.1 : 0.5)
  return [o]
}
export function freno(i: number): Onda[] {
  const dur = [0.85, 0.65][i], [o] = roce(1030 + i, dur, (t) => [2350, 2080][i] - 260 * (t / dur) ** 2, false)
  return terminar([multiplicar(o, (t) => suave(t / 0.16) * (1 - suave((t - dur + 0.28) / 0.28)))], 0.01, 0.05)
}
export function chirrido(i: number): Onda[] {
  const dur = [1.15, 0.8, 1.5][i], r = azar(1040 + i), tiembla = filtrar(blanco(largo(dur), r), 'lp', 9)
  const [o] = roce(1050 + i, dur, (t) => [980, 1120, 890][i] * (1 - 0.13 * t / dur + 3 * tiembla[Math.min(tiembla.length - 1, largo(t))]), true)
  return terminar([multiplicar(saturar(o, 1.1), (t) => suave(t / 0.05) * (1 - suave((t - dur + 0.35) / 0.35)))], 0.006, 0.05)
}
/** Descarga de aire de los frenos del bondi: el "pssshh" con chiflido. */
export function aire(): Onda[] {
  const dur = 0.95, r = azar(1060), n = blanco(largo(dur), r)
  const o = multiplicar(filtrar(n, 'hp', (t) => 1500 + 1300 * Math.min(1, t / 0.5)), (t) => golpeEnv(t, 0.004, 0.17) + 0.16 * golpeEnv(t - 0.1, 0.05, 0.3))
  sumar(o, multiplicar(filtrar(n, 'banda', (t) => 3400 - 1300 * t, 9), (t) => 0.6 * golpeEnv(t, 0.02, 0.2)))
  modo(o, 0.001, 140, 0.03, 0.5)
  return terminar([o], 0.002, 0.1)
}

function bocinaChica(o: Onda): Onda {
  const caja = filtrar(filtrar(saturar(o, 1.6), 'hp', 620, 0.9), 'lp', 5200)
  sumar(caja, filtrar(caja, 'banda', 1650, 2.5), 0, 0.9)
  return caja
}
/** Alarma de auto: cuatro de los cantos clásicos, uno atrás del otro. */
export function alarma(): Onda[] {
  const dur = 4.4, o = vacia(dur)
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, tramo = Math.floor(t / 1.1), u = t % 1.1
    const f = [760 + 700 * Math.abs(((u * 3.6) % 1) * 2 - 1), 700 + 900 * ((u * 7.3) % 1), (u * 3.7) % 1 < 0.5 ? 1050 : 800, 1500 - 850 * ((u * 1.82) % 1)][Math.min(3, tramo)]
    fase += f / SR
    const borde = suave(u / 0.012) * (1 - suave((u - 1.03) / 0.05))
    o[i] = Math.tanh(4 * Math.sin(2 * Math.PI * fase)) * borde
  }
  return terminar([bocinaChica(o)], 0.004, 0.05)
}
/** Patrullero: aullido lento y después el "yelp". */
export function sirena(): Onda[] {
  const dur = 5.6, o = vacia(dur)
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, k = t < 3.6 ? 0.5 - 0.5 * Math.cos(2 * Math.PI * t / 1.8) : 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - 3.6) * 3.5)
    fase += (610 + 780 * k ** 0.8) / SR
    o[i] = (Math.tanh(2.6 * Math.sin(2 * Math.PI * fase)) + 0.25 * Math.sin(4 * Math.PI * fase + 0.6)) * suave(t / 0.05) * (1 - suave((t - dur + 0.7) / 0.7))
  }
  return terminar([bocinaChica(o)], 0.01, 0.1)
}

export interface Motor { cilindros: number; tiempos: 2 | 4; rpm: number; pulso: number; modos: readonly (readonly [number, number, number])[]; aspira: number; golpeteo: number; brillo: number; semilla: number }
/** Caño de escape y bloque: [Hz, q, nivel]. */
const NAFTA = [[82, 1.6, 0.6], [160, 2.2, 0.75], [300, 2.4, 0.75], [560, 2.2, 0.55], [1150, 1.8, 0.34], [2400, 1.3, 0.2]] as const
const GASOIL = [[52, 1.8, 1], [104, 2.4, 0.9], [210, 3, 0.65], [430, 2.6, 0.45], [980, 2, 0.3], [1900, 1.8, 0.2]] as const
const ESCAPE_2T = [[165, 2, 0.7], [330, 3, 1], [690, 4, 0.8], [1380, 3.5, 0.5], [2700, 2.5, 0.28], [4300, 2, 0.12]] as const

export const MOTORES = {
  autoBajo: { cilindros: 4, tiempos: 4, rpm: 850, pulso: 0.0024, modos: NAFTA, aspira: 0.12, golpeteo: 0.1, brillo: 2200, semilla: 1 },
  autoMedio: { cilindros: 4, tiempos: 4, rpm: 2300, pulso: 0.0014, modos: NAFTA, aspira: 0.42, golpeteo: 0.05, brillo: 3800, semilla: 2 },
  autoAlto: { cilindros: 4, tiempos: 4, rpm: 4600, pulso: 0.0008, modos: NAFTA, aspira: 0.7, golpeteo: 0.04, brillo: 6000, semilla: 3 },
  bondiBajo: { cilindros: 6, tiempos: 4, rpm: 620, pulso: 0.0026, modos: GASOIL, aspira: 0.12, golpeteo: 0.42, brillo: 2600, semilla: 4 },
  bondiAlto: { cilindros: 6, tiempos: 4, rpm: 1600, pulso: 0.0015, modos: GASOIL, aspira: 0.3, golpeteo: 0.26, brillo: 3400, semilla: 5 },
  motoBajo: { cilindros: 1, tiempos: 2, rpm: 1700, pulso: 0.0011, modos: ESCAPE_2T, aspira: 0.14, golpeteo: 0.12, brillo: 4500, semilla: 6 },
  motoAlto: { cilindros: 1, tiempos: 2, rpm: 6200, pulso: 0.0005, modos: ESCAPE_2T, aspira: 0.24, golpeteo: 0.06, brillo: 7000, semilla: 7 },
} as const satisfies Record<string, Motor>

/** Lazo de unos 3 s con explosiones reales: cada cilindro tiene su atraso y su fuerza, por eso el ralentí "cojea". */
export function lazoMotor(m: Motor): Onda {
  const r = azar(1100 + m.semilla), ciclo = (m.tiempos === 4 ? 120 : 60) / m.rpm, ciclos = Math.round(3 / ciclo), n = largo(ciclos * ciclo)
  const explosion = new Float32Array(n), aspira = new Float32Array(n), golpes = new Float32Array(n)
  const cil = Array.from({ length: m.cilindros }, () => ({ atraso: (r() - 0.5) * 0.07, fuerza: entre(r, 0.62, 1.25) }))
  const irregular = Math.min(1, 900 / m.rpm)
  const sumaPulso = (t0: number, a: number) => {
    const i0 = Math.round(t0 * SR), dura = largo(m.pulso * 9), roce = rafaga(r, 0.012, 2100, 1, 0.0002, 0.0018)
    for (let i = 0; i < dura; i++) { const x = i / SR / m.pulso; explosion[(i0 + i + n) % n] += a * (1 - x) * Math.exp(1 - x) }
    const abre = largo((ciclo / m.cilindros) * 0.7)
    for (let i = 0; i < abre; i++) aspira[(i0 + i + n) % n] += a * Math.sin(Math.PI * i / abre)
    for (let i = 0; i < roce.length; i++) golpes[(i0 + i + n) % n] += roce[i] * a * entre(r, 0.6, 1)
  }
  for (let c = 0; c < ciclos; c++) cil.forEach((k, j) => sumaPulso((c + (j + k.atraso + (r() - 0.5) * 0.03 * irregular) / m.cilindros) * ciclo, k.fuerza * (1 + (r() - 0.5) * 0.3 * irregular)))
  const o = new Float32Array(n), ruido = blanco(n, r)
  for (let i = 0; i < n; i++) aspira[i] *= ruido[i]
  for (const [f, q, a] of m.modos) sumar(o, filtrarLazo(explosion, 'banda', f, q), 0, a)
  sumar(o, explosion, 0, 0.22)
  sumar(o, filtrarLazo(aspira, 'banda', 820, 0.8), 0, m.aspira * 2.2)
  sumar(o, golpes, 0, m.golpeteo * 2.4)
  return saturar(filtrarLazo(filtrarLazo(o, 'lp', m.brillo, 0.6), 'hp', 38), 1.3)
}
/** Rodadura de goma sobre asfalto. */
export const lazoRodadura = (): Onda => {
  const r = azar(1130), x = rosa(largo(4), r), o = filtrarLazo(x, 'banda', 780, 0.6)
  sumar(o, filtrarLazo(x, 'banda', 2600, 0.7), 0, 0.3)
  sumar(o, filtrarLazo(x, 'lp', 170), 0, 0.8)
  return o
}
