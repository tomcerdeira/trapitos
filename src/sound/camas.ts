import { azar, blanco, cerrarLazo, entre, filtrar, filtrarLazo, golpeEnv, largo, mezclar, modo, multiplicar, type Onda, rafaga, type Rng, rosa, SR, suave, sumarLazo, sumar, vacia } from './dsp'
import { bajo, congaAbierta, guiraCorta, guiraLarga, lengueta } from './instrumentos'

const ESTEREO = [0, 1] as const
/** Vaivén que se repite justo con el lazo: suma de senos de período entero. */
export const vaiven = (t: number, dur: number, fase: number) => 0.5 + 0.25 * Math.sin(2 * Math.PI * t / dur * 2 + fase) + 0.15 * Math.sin(2 * Math.PI * t / dur * 5 + fase * 2.3) + 0.1 * Math.sin(2 * Math.PI * t / dur * 9 + fase * 4.1)
export const ruidoLazo = (dur: number, r: Rng) => cerrarLazo(rosa(largo(dur + 0.5), r), largo(0.5))

/** Lluvia sobre asfalto: siseo parejo más miles de gotas sueltas y algún charco. */
export function lluvia(): Onda[] {
  const dur = 9, r = azar(1310)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), o = filtrarLazo(x, 'hp', 2100, 0.6)
    sumar(o, filtrarLazo(x, 'banda', 900, 0.6), 0, 0.42)
    multiplicar(o, (t) => 0.75 + 0.35 * vaiven(t, dur, lado))
    for (let k = 0; k < 6500; k++) { const g = vacia(0.02), f = entre(r, 2200, 8500); modo(g, 0, f, entre(r, 0.0008, 0.003), r() ** 3 * 0.9, 0.0002); sumarLazo(o, g, r() * dur) }
    for (let k = 0; k < 170; k++) sumarLazo(o, charco(r), r() * dur, entre(r, 0.05, 0.3))
    return o
  })
}
/** Burbuja: el tono sube porque se achica. */
export function charco(r: Rng): Onda {
  const o = vacia(0.05), f = entre(r, 700, 1900)
  let fase = 0
  for (let i = 0; i < o.length; i++) { const t = i / SR; fase += f * (1 + t * 14) / SR; o[i] = Math.sin(2 * Math.PI * fase) * golpeEnv(t, 0.001, 0.011) }
  return o
}
/** Lluvia sobre el techo de chapa del kiosco. */
export function lluviaChapa(): Onda[] {
  const dur = 7, r = azar(1320), modos = Array.from({ length: 16 }, () => 380 * 11 ** r())
  const gotas = Array.from({ length: 22 }, () => { const g = vacia(0.16); for (let k = 0; k < 5; k++) modo(g, 0, modos[Math.floor(r() * 16)] * entre(r, 0.99, 1.01), entre(r, 0.006, 0.026), entre(r, 0.2, 1), 0.0003); sumar(g, rafaga(r, 0.01, 3000, 0.8, 0.0002, 0.0012), 0, 0.8); return g })
  return ESTEREO.map(() => {
    const o = filtrarLazo(ruidoLazo(dur, r), 'banda', 1500, 0.5).map((s) => s * 0.35)
    for (let k = 0; k < 2100; k++) sumarLazo(o, gotas[Math.floor(r() * gotas.length)], r() * dur, r() ** 2.2 * 0.85)
    return o
  })
}
export function viento(): Onda[] {
  const dur = 12, r = azar(1330)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), o = multiplicar(filtrarLazo(x, 'banda', (t) => 190 + 480 * vaiven(t, dur, 1 + lado * 0.6), 0.9), (t) => 0.35 + 0.9 * vaiven(t, dur, 1 + lado * 0.6))
    sumar(o, multiplicar(filtrarLazo(x, 'banda', (t) => 520 + 420 * vaiven(t, dur, 1.2 + lado * 0.5), 14), (t) => 1.3 * vaiven(t, dur, 1.2 + lado * 0.5) ** 3))
    sumar(o, filtrarLazo(x, 'lp', 130), 0, 0.8)
    return o
  })
}
/** Zumbido de la ciudad: miles de autos lejos, algún caño de escape y transformadores. */
export function ciudad(): Onda[] {
  const dur = 14, r = azar(1340)
  return ESTEREO.map((lado) => {
    const x = ruidoLazo(dur, r), o = filtrarLazo(filtrarLazo(x, 'lp', 210), 'hp', 42).map((s) => s * 2)
    sumar(o, multiplicar(filtrarLazo(x, 'banda', (t) => 380 + 170 * vaiven(t, dur, 2 + lado), 0.8), (t) => 0.3 + 0.5 * vaiven(t, dur, 3 + lado * 2)))
    for (const [f, a] of [[100, 0.012], [150, 0.007], [87, 0.018], [116.5, 0.012]] as const) multiplicarSuma(o, Math.round(f * dur) / dur, a, dur, lado)
    return o
  })
}
function multiplicarSuma(o: Onda, f: number, a: number, dur: number, lado: number) {
  for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += Math.sin(2 * Math.PI * f * t) * a * vaiven(t, dur, f + lado) }
}

/** Parlante chico: sin graves, sin brillo, con la caja que resuena. */
export function porParlante(x: Onda): Onda {
  const o = filtrarLazo(filtrarLazo(x, 'hp', 330, 0.8), 'lp', 3300, 0.8)
  sumar(o, filtrarLazo(o, 'banda', 1150, 1.8), 0, 0.8)
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.5)
  return o
}
/** Cumbia vieja que sale de una ventana. Ocho compases a 90, otra canción que la del juego. */
export function radioCumbia(): Onda {
  const negra = 60 / 90, o = vacia(negra * 32), r = azar(1350)
  const canto = [67, 71, 74, 71, 72, 0, 69, 0, 66, 69, 72, 69, 71, 0, 67, 0, 64, 67, 71, 74, 72, 71, 69, 0, 66, 69, 72, 74, 71, 0, 0, 0]
  const raiz = [43, 43, 38, 43, 40, 45, 38, 43]
  const fuelle = new Map<number, Onda>()
  const nota = (m: number) => fuelle.get(m) ?? fuelle.set(m, lengueta(m, 0.004, 1.2)).get(m)!
  canto.forEach((m, k) => { if (m) sumarLazo(o, multiplicar(nota(m + 5).slice(0, largo(negra * 0.95)), (t) => 1 - suave((t - negra * 0.7) / (negra * 0.2))), k * negra, 0.5) })
  const [larga, corta, conga] = [guiraLarga(0)[0], guiraCorta(0)[0], congaAbierta(0)[0]]
  for (let b = 0; b < 32; b++) {
    sumarLazo(o, larga, b * negra, 0.3)
    sumarLazo(o, corta, (b + 0.5) * negra, 0.22)
    sumarLazo(o, corta, (b + 0.75) * negra, 0.26)
    if (b % 4 === 3) { sumarLazo(o, conga, b * negra, 0.5); sumarLazo(o, conga, (b + 0.5) * negra, 0.5) }
    if (b % 4 !== 1) sumarLazo(o, bajo(raiz[b >> 2] + 5 + (b % 4 === 3 ? 7 : 0))[0].slice(0, largo(negra * 0.8)), b * negra + r() * 0.01, 0.8)
  }
  return porParlante(o)
}

/** Respuesta al impulso: ecos tempranos marcados + cola difusa que se oscurece. */
function impulso(semilla: number, dur: number, t60: number, ecos: readonly (readonly [number, number])[], brillo: number, cuerpo: number): Onda[] {
  const r = azar(semilla)
  return ESTEREO.map((lado) => {
    const cola = blanco(largo(dur), r), o = vacia(dur), oscuro = filtrar(cola, 'lp', (t) => mezclar(brillo, 500, suave(t / dur)), 0.6)
    const nace = ecos[0][0]
    for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = t < nace ? 0 : oscuro[i] * cuerpo * suave((t - nace) / 0.05) * 10 ** (-3 * (t - nace) / t60) }
    ecos.forEach(([t, a], k) => { const i0 = largo(t * (1 + (lado ? 0.045 : 0) * (k % 2 ? 1 : -1))); for (let j = 0; j < 40 && i0 + j < o.length; j++) o[i0 + j] += (r() * 2 - 1) * a * Math.exp(-j / 9) })
    return multiplicar(filtrar(o, 'hp', 140), (t) => 1 - suave((t - dur * 0.85) / (dur * 0.15)))
  })
}
/** Calle de 17 m entre medianeras: el sonido va y viene cada 50 ms. */
export const impulsoCalle = () => impulso(1360, 1.5, 1.15, [[0.021, 0.9], [0.034, 0.7], [0.052, 0.75], [0.071, 0.5], [0.1, 0.5], [0.123, 0.33], [0.151, 0.32], [0.2, 0.2], [0.252, 0.13]], 5200, 0.16)
export const impulsoAbierto = () => impulso(1370, 2.6, 2.4, [[0.083, 0.4], [0.17, 0.3], [0.31, 0.24], [0.47, 0.15]], 2300, 0.1)
export const impulsoSala = () => impulso(1380, 1.8, 1.7, [[0.009, 0.5], [0.014, 0.45], [0.023, 0.4], [0.031, 0.35], [0.043, 0.28]], 7500, 0.22)
