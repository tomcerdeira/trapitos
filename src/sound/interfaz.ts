import { azar, entre, filtrar, golpeEnv, hz, largo, mezclar, modo, type Onda, rafaga, SR, suave, sumar, terminar, vacia } from './dsp'

/** Marimba con tubo: la voz propia de los avisos del juego. */
function marimba(o: Onda, t: number, midi: number, a = 1, caida = 0.24) {
  const f = hz(midi)
  modo(o, t, f, caida, a, 0.0012)
  modo(o, t, f * 3.93, caida * 0.22, a * 0.3, 0.0004)
  modo(o, t, f * 9.6, caida * 0.07, a * 0.12, 0.0002)
}
/** Bronce de sintetizador con ataque de filtro, para el "¡clavado!". */
function bronce(o: Onda, t0: number, midi: number, dur: number, a: number) {
  const f = hz(midi)
  for (const d of [-0.004, 0.005]) for (let k = 1; k * f < 9000; k++) {
    const i0 = largo(t0), n = Math.min(o.length - i0, largo(dur + 0.25)), w = 2 * Math.PI * f * k * (1 + d)
    for (let i = 0; i < n; i++) {
      const t = i / SR, brillo = 900 + 5200 * golpeEnv(t, 0.02, 0.28)
      o[i0 + i] += Math.sin(w * t) * a / k / (1 + (k * f / brillo) ** 3) * suave(t / 0.012) * (1 - suave((t - dur) / 0.22))
    }
  }
}

export function clavado(): Onda[] {
  const o = vacia(1.35)
  for (const m of [69, 73, 76]) bronce(o, 0, m, 0.07, 0.3)
  for (const m of [69, 74, 78]) bronce(o, 0.155, m, 0.07, 0.3)
  for (const m of [69, 73, 76, 81]) bronce(o, 0.31, m, 0.42, 0.34)
  ;[81, 85, 88, 93].forEach((m, k) => marimba(o, 0.31 + k * 0.05, m, 0.6, 0.35))
  const r = azar(903)
  for (const [t, d] of [[0, 0.02], [0.08, 0.012], [0.155, 0.02], [0.23, 0.012], [0.31, 0.06]] as const) sumar(o, rafaga(r, 0.2, 7200, 1, 0.001, d), t, 0.35)
  return terminar([o], 0.002, 0.15)
}
export function bien(): Onda[] {
  const o = vacia(0.8)
  marimba(o, 0, 76, 0.85)
  marimba(o, 0.095, 81, 1, 0.3)
  return terminar([o], 0.0008, 0.15)
}
/** Trombón con sordina que se desinfla. */
export function mal(): Onda[] {
  const o = vacia(0.95)
  let fase = 0
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, seg = t < 0.24 ? 0 : 1, u = seg ? t - 0.24 : t
    const f = seg ? hz(mezclar(55, 50.5, suave(u / 0.55))) * (1 + 0.02 * Math.sin(u * 38) * suave(u / 0.3)) : hz(57)
    fase = (fase + f / SR) % 1
    let s = 0
    for (let k = 1; k <= 14; k++) s += Math.sin(2 * Math.PI * fase * k) / k ** 0.8
    o[i] = s * (seg ? suave(u / 0.02) * (1 - suave((u - 0.3) / 0.38)) : suave(u / 0.015) * (1 - suave((u - 0.15) / 0.07)))
  }
  const wah = filtrar(o, 'banda', (t) => 420 + 780 * (t < 0.24 ? golpeEnv(t, 0.03, 0.12) : golpeEnv(t - 0.24, 0.05, 0.22)), 2.4)
  sumar(wah, filtrar(o, 'lp', 500), 0, 0.4)
  return terminar([wah], 0.003, 0.08)
}
/** Caja registradora: campana doble y cajón. */
export function compra(): Onda[] {
  const r = azar(911), o = vacia(1.1)
  for (const [t, a] of [[0, 0.5], [0.075, 1]] as const) for (const [f, c, g] of [[2093, 0.26, 1], [2099, 0.3, 0.6], [4350, 0.16, 0.5], [6700, 0.09, 0.35]] as const) modo(o, t, f, c, a * g * 0.6, 0.0003)
  for (const [t, f] of [[0.14, 300], [0.2, 340]] as const) {
    sumar(o, rafaga(r, 0.09, 1600, 0.8, 0.001, 0.012), t, 0.7)
    modo(o, t, f, 0.03, 0.7)
  }
  return terminar([o], 0.0006, 0.2)
}
export function uiTap(): Onda[] {
  const o = vacia(0.09), r = azar(921)
  modo(o, 0, 1350, 0.009, 1, 0.0004)
  modo(o, 0, 2480, 0.005, 0.4, 0.0003)
  sumar(o, rafaga(r, 0.01, 4200, 1, 0.0003, 0.0012), 0, 0.35)
  return terminar([o], 0.0006, 0.02)
}
function deslizar(sube: boolean): Onda[] {
  const o = vacia(0.32), r = azar(sube ? 931 : 932), orden = sube ? [69, 76] : [76, 69]
  marimba(o, 0.015, orden[0], 0.55, 0.09)
  marimba(o, 0.08, orden[1], 0.7, 0.11)
  sumar(o, filtrar(rafaga(r, 0.24, 1500, 0.4, 0.05, 0.06), 'banda', (t) => (sube ? 900 + 9000 * t : 3000 - 9000 * t), 1.4), 0, 0.35)
  return terminar([o], 0.002, 0.05)
}
export const uiAbrir = () => deslizar(true)
export const uiCerrar = () => deslizar(false)

/** Dos timbrazos con vibrador contra la mesa. */
export function telefono(): Onda[] {
  const o = vacia(1.9), r = azar(941)
  const melodia = [[0, 88], [0.12, 86], [0.24, 81], [0.42, 83], [0.54, 88]] as const
  for (const vuelta of [0, 0.95]) {
    for (const [t, m] of melodia) marimba(o, vuelta + t, m, 0.8, 0.14)
    const zumbido = vacia(0.6)
    for (let i = 0; i < zumbido.length; i++) { const t = i / SR; zumbido[i] = Math.tanh(3 * Math.sin(2 * Math.PI * 172 * t)) * 0.16 * suave(t / 0.03) * (1 - suave((t - 0.5) / 0.1)) * (1 + 0.3 * r()) }
    sumar(o, filtrar(zumbido, 'lp', 900), vuelta)
  }
  return terminar([o], 0.001, 0.1)
}
export function sensor(): Onda[] {
  const o = vacia(0.09)
  for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = (Math.sin(2 * Math.PI * 1000 * t) + 0.28 * Math.sin(2 * Math.PI * 3000 * t)) * suave(t / 0.004) * (1 - suave((t - 0.055) / 0.025)) }
  return terminar([o], 0.001, 0.01)
}
/** Plato volador: theremin con campo magnético debajo. */
export function ovni(): Onda[] {
  const dur = 4.2
  return terminar([0, 1].map((lado) => {
    const o = vacia(dur)
    let a = 0, b = 0, c = 0
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, e = suave(t / 0.5) * (1 - suave((t - 3) / 1.2))
      const f = hz(74 + 7 * Math.sin(t * 1.9) + 5 * Math.sin(t * 0.83 + 1) + 0.35 * Math.sin(2 * Math.PI * 6.1 * t))
      a += f / SR
      b += (f * 1.502 + lado) / SR
      c += (58 + lado * 0.6) / SR
      const campo = Math.sin(2 * Math.PI * c + 2.6 * Math.sin(2 * Math.PI * c * 2.01)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (6 + 5 * suave(t / 3)) * t + lado * 1.6))
      o[i] = e * (0.5 * Math.sin(2 * Math.PI * a + 0.5 * Math.sin(2 * Math.PI * a)) + 0.16 * Math.sin(2 * Math.PI * b) + 0.42 * campo)
    }
    return o
  }), 0.01, 0.2)
}

/** Silbido con dos dedos: tono casi puro que resbala, con el aire pegado al tono. */
const SILBIDOS = [
  [[0, 2050], [0.09, 3150], [0.2, 3200], [0.235, 2700], [0.27, 2250], [0.38, 3380], [0.5, 3050], [0.68, 2120]],
  [[0, 2150], [0.12, 3320], [0.24, 3260], [0.28, 2800], [0.32, 2400], [0.4, 3300], [0.66, 3420], [0.8, 2300]],
  [[0, 2300], [0.07, 3050], [0.16, 2980], [0.2, 2500], [0.23, 2200], [0.33, 3250], [0.44, 2900], [0.55, 2050]],
] as const
const CORTES = [[0.235, 0.27], [0.28, 0.32], [0.2, 0.23]] as const
export function silbido(i: number): Onda[] {
  const p = SILBIDOS[i], corte = CORTES[i], fin = p[p.length - 1][0], r = azar(951 + i), o = vacia(fin + 0.05)
  let fase = 0, deriva = 0, k = 0, soplo = 0
  const aire = filtrar(rafaga(r, fin + 0.05, 2700, 0.9, 0.001, 9), 'banda', (t) => tonoEn(p, t), 7)
  for (let n = 0; n < o.length; n++) {
    const t = n / SR
    while (k < p.length - 2 && t > p[k + 1][0]) k++
    deriva += ((r() - 0.5) * 0.09 - deriva) * 0.004
    soplo += ((r() - 0.5) * 6 - soplo) * 0.003
    fase += tonoEn(p, t) * (1 + deriva + 0.004 * Math.sin(t * 44)) / SR
    const hueco = suave((t - corte[0] + 0.02) / 0.02) * (1 - suave((t - corte[1]) / 0.02))
    const e = suave(t / 0.028) * (1 - suave((t - fin + 0.09) / 0.12)) * (1 - 0.96 * hueco) * (0.9 + 0.35 * soplo)
    const s = 2 * Math.PI * fase
    o[n] = e * (Math.sin(s) + 0.045 * Math.sin(2 * s) + 0.02 * Math.sin(3 * s) + aire[n] * 0.35)
  }
  return terminar([o], 0.003, 0.03)
}
function tonoEn(p: readonly (readonly [number, number])[], t: number) {
  let k = 0
  while (k < p.length - 2 && t > p[k + 1][0]) k++
  return mezclar(p[k][1], p[k + 1][1], suave((t - p[k][0]) / (p[k + 1][0] - p[k][0])))
}
export const aplaudir = (semilla: number): Onda[] => {
  const o = vacia(0.3), r = azar(semilla)
  for (let k = 0; k < 6; k++) sumar(o, rafaga(r, 0.1, entre(r, 1000, 1700), 1.3, 0.0005, 0.012), r() * 0.022, entre(r, 0.4, 1))
  return terminar([o])
}
