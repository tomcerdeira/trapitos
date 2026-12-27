import { azar, blanco, entre, filtrar, golpeEnv, largo, modo, multiplicar, type Onda, rafaga, type Rng, rosa, saturar, SR, suave, sumar, terminar, vacia } from './dsp'

export function bombazo(o: Onda, t0: number, desde: number, hasta: number, caida: number, amp: number, velocidad = 0.02) {
  let fase = 0
  const i0 = largo(t0), n = Math.min(o.length - i0, largo(caida * 7))
  for (let i = 0; i < n; i++) {
    const t = i / SR
    fase += (hasta + (desde - hasta) * Math.exp(-t / velocidad)) / SR
    o[i0 + i] += Math.sin(2 * Math.PI * fase) * golpeEnv(t, 0.0015, caida) * amp
  }
}
export function material(o: Onda, r: Rng, t0: number, f0: number, f1: number, modos: number, caida: number, amp: number) {
  for (let k = 0; k < modos; k++) {
    const f = f0 * (f1 / f0) ** r()
    modo(o, t0 + r() * 0.002, f, caida * entre(r, 0.5, 1.4) * (f0 / f) ** 0.35, amp * entre(r, 0.4, 1) / Math.sqrt(modos), 0.0003, r() * 6)
  }
}

export function pasoVereda(i: number): Onda[] {
  const r = azar(600 + i), o = vacia(0.24)
  bombazo(o, 0.002, 220 + r() * 50, 105, 0.014, 0.6)
  sumar(o, rafaga(r, 0.05, entre(r, 1500, 2200), 0.9, 0.0008, 0.009), 0.001, 1.9)
  sumar(o, rafaga(r, 0.12, entre(r, 3200, 4600), 0.8, 0.012, 0.026), entre(r, 0.05, 0.075), 0.75)
  material(o, r, 0.002, 420, 1500, 4, 0.012, 0.6)
  return terminar([o])
}
export function pasoCalle(i: number): Onda[] {
  const r = azar(620 + i), o = vacia(0.24)
  bombazo(o, 0.002, 190 + r() * 40, 88, 0.017, 0.6)
  sumar(o, rafaga(r, 0.07, entre(r, 800, 1200), 0.6, 0.001, 0.013), 0.001, 1.9)
  for (let k = 0; k < 14; k++) sumar(o, rafaga(r, 0.012, entre(r, 2500, 6500), 2.5, 0.0004, 0.0016), 0.01 + r() ** 1.4 * 0.11, entre(r, 0.3, 1.1))
  return terminar([o])
}
export function golpe(i: number): Onda[] {
  const r = azar(640 + i), o = vacia(0.36)
  bombazo(o, 0.004, 340, 92, 0.045, 0.9)
  sumar(o, rafaga(r, 0.12, 1500, 0.7, 0.0007, 0.02), 0.003, 2.4)
  sumar(o, rafaga(r, 0.2, 520, 1, 0.002, 0.045), 0.003, 1.5)
  return terminar([saturar(o, 1.8)])
}
export function latigo(i: number): Onda[] {
  const r = azar(660 + i), o = vacia(0.5), pega = 0.17
  const aire = filtrar(blanco(largo(pega + 0.03), r), 'banda', (t) => 380 + 2600 * (t / pega) ** 2.4, 2.6)
  sumar(o, multiplicar(aire, (t) => 0.75 * (t / pega) ** 2 * (1 - suave((t - pega) / 0.025))))
  sumar(o, rafaga(r, 0.05, 1900, 0.5, 0.00012, 0.0045, 'hp'), pega, 2.6)
  sumar(o, rafaga(r, 0.14, 950, 0.9, 0.0006, 0.018), pega, 1.1)
  bombazo(o, pega, 260, 110, 0.02, 0.5)
  return terminar([saturar(o, 1.3)])
}
export function moneda(i: number): Onda[] {
  const r = azar(680 + i), o = vacia(0.95), base = [4850, 5200, 4600][i]
  const rebote = (t: number, a: number) => {
    for (const [k, c, g] of [[1, 0.17, 1], [1.004, 0.2, 0.7], [1.58, 0.11, 0.55], [2.21, 0.07, 0.5], [2.97, 0.04, 0.3]] as const) modo(o, t, base * k, c, a * g * entre(r, 0.75, 1), 0.0002, r() * 6)
    sumar(o, rafaga(r, 0.01, 7500, 1, 0.0002, 0.0012), t, a * 0.6)
  }
  for (const [t, a] of [[0, 1], [0.105, 0.62], [0.182, 0.42], [0.235, 0.27], [0.27, 0.18]] as const) rebote(t, a)
  return terminar([o], 0.0004, 0.1)
}
export function billete(i: number): Onda[] {
  const r = azar(700 + i), o = vacia(0.52)
  for (const [ini, dur, n, a] of [[0, 0.13, 60, 0.7], [0.17, 0.09, 40, 1], [0.3, 0.17, 65, 0.6]] as const) {
    for (let k = 0; k < n; k++) sumar(o, rafaga(r, 0.012, entre(r, 1800, 7800), entre(r, 1.5, 5), 0.0003, entre(r, 0.0006, 0.0024)), ini + r() * dur, a * r() ** 2)
    sumar(o, multiplicar(rafaga(r, dur, 4200, 0.6, 0.02, 0.05), () => 0.3), ini, a)
  }
  return terminar([o])
}
export function toque(i: number): Onda[] {
  const r = azar(720 + i), o = vacia(0.5)
  bombazo(o, 0.002, 230, 98, 0.04, 0.8)
  sumar(o, rafaga(r, 0.1, 780, 0.7, 0.0008, 0.02), 0.002, 2.2)
  material(o, r, 0.003, 260, 2200, 12, 0.045, 1.5)
  for (let k = 0; k < 7; k++) material(o, r, 0.05 + k * 0.026 + r() * 0.012, 1100, 3400, 3, 0.016, 0.5 * (1 - k / 8))
  return terminar([saturar(o, 1.4)])
}
export function choque(i: number): Onda[] {
  const dur = 2.2, r = azar(740 + i), izq = vacia(dur), der = vacia(dur)
  for (const c of [izq, der]) {
    bombazo(c, 0.002, 240, 58, 0.09, 1.1, 0.03)
    sumar(c, rafaga(r, 0.5, 1300, 0.45, 0.0006, 0.07), 0.002, 3)
    material(c, r, 0.004, 230, 3800, 44, 0.13, 3)
    for (let k = 0; k < 9; k++) material(c, r, 0.03 + r() * 0.16, 300, 3200, 6, 0.07, 1.1 * r())
    for (let k = 0; k < 75; k++) { const t = 0.05 + r() ** 1.9 * 1.25; material(c, r, t, 2800, 11000, 3, 0.028, 1 * r() * Math.exp(-t * 1.6)) }
    for (let k = 0; k < 5; k++) material(c, r, 0.55 + k * 0.17 + r() * 0.08, 700, 2400, 5, 0.07, 0.4 / (k + 1))
  }
  return terminar([izq, der].map((c) => saturar(c, 1.15)), 0.0008, 0.3)
}
export function rayon(i: number): Onda[] {
  const dur = 0.42, r = azar(860 + i), o = vacia(dur), x = blanco(largo(dur), r)
  const forma = (t: number) => suave(t / 0.03) * (1 - suave((t - dur + 0.1) / 0.1)) * (0.55 + 0.45 * Math.sin(2 * Math.PI * (74 + 9 * i) * t + 3 * Math.sin(t * 40)))
  for (const [f, q, a] of [[3300, 9, 1.5], [5100, 12, 1.2], [7600, 8, 0.7], [1500, 2, 0.4]] as const) sumar(o, multiplicar(filtrar(x, 'banda', (t) => f * (1 + 0.05 * Math.sin(t * 23 + i)), q), forma), 0, a)
  return terminar([o], 0.004, 0.05)
}
export function vidrio(i: number): Onda[] {
  const r = azar(880 + i), o = vacia(0.5)
  bombazo(o, 0.002, 300, 120, 0.03, 0.9)
  sumar(o, rafaga(r, 0.06, 2600, 0.6, 0.0003, 0.008), 0.002, 2)
  material(o, r, 0.003, 1500, 8200, 16, 0.03, 1.8)
  for (let k = 0; k < 14; k++) material(o, r, 0.02 + r() ** 1.6 * 0.22, 3200, 10500, 2, 0.012, 0.6 * r())
  return terminar([saturar(o, 1.2)])
}
export function estallido(i: number): Onda[] {
  const dur = 1.7, r = azar(900 + i)
  return terminar([0, 1].map(() => {
    const c = vacia(dur)
    bombazo(c, 0.002, 260, 90, 0.04, 0.8)
    sumar(c, rafaga(r, 0.3, 5200, 0.5, 0.0004, 0.06), 0.002, 2.4)
    material(c, r, 0.003, 1800, 11000, 40, 0.06, 2.6)
    for (let k = 0; k < 130; k++) { const t = 0.03 + r() ** 1.7 * 1.2; material(c, r, t, 2600, 12500, 2, 0.03, 1.1 * r() * Math.exp(-t * 2)) }
    return saturar(c, 1.1)
  }), 0.0006, 0.2)
}
export function desinfla(i: number): Onda[] {
  const dur = 0.95, r = azar(920 + i)
  const o = multiplicar(filtrar(blanco(largo(dur), r), 'banda', (t) => 6800 - 3000 * (t / dur), 0.8), (t) => suave(t / 0.02) * Math.exp(-t * 2.1) * (0.85 + 0.15 * Math.sin(t * 210)))
  modo(o, 0, 2400, 0.006, 0.5, 0.0002)
  return terminar([o], 0.001, 0.12)
}
export function desplome(i: number): Onda[] {
  const r = azar(940 + i), o = vacia(0.7)
  for (const [t, a] of [[0.002, 1], [0.11, 0.55]] as const) { bombazo(o, t, 170, 52, 0.07, 1.1 * a, 0.03); sumar(o, rafaga(r, 0.2, 620, 0.6, 0.001, 0.035), t, 2 * a) }
  sumar(o, rafaga(r, 0.3, 2300, 0.7, 0.03, 0.07), 0.04, 0.6)
  return terminar([saturar(o, 1.5)])
}
export function puerta(i: number): Onda[] {
  const r = azar(760 + i), o = vacia(0.62)
  sumar(o, rafaga(r, 0.09, 420, 0.7, 0.03, 0.03), 0, 0.35)
  bombazo(o, 0.075, 190, 84, 0.05, 1)
  sumar(o, rafaga(r, 0.15, 640, 0.7, 0.0009, 0.026), 0.075, 2.2)
  material(o, r, 0.076, 180, 1300, 14, 0.05, 1.5)
  for (const [t, a] of [[0.071, 0.55], [0.092, 0.8]] as const) material(o, r, t, 1700, 5200, 6, 0.011, a * 1.7)
  return terminar([saturar(o, 1.3)])
}
export function reja(): Onda[] {
  const r = azar(790), o = vacia(2.2)
  bombazo(o, 0.004, 150, 58, 0.09, 1.1, 0.03)
  sumar(o, rafaga(r, 0.14, 900, 0.6, 0.0006, 0.03), 0.002, 2)
  material(o, r, 0.002, 210, 2600, 22, 0.34, 2.2)
  for (const t of [0.09, 0.16, 0.21]) material(o, r, t, 900, 4200, 7, 0.05, 0.6)
  return terminar([saturar(o, 1.4)])
}
export function carta(i: number): Onda[] {
  const r = azar(800 + i), o = vacia(0.24)
  sumar(o, rafaga(r, 0.07, entre(r, 3200, 4400), 0.7, 0.012, 0.02), 0, 0.5)
  sumar(o, rafaga(r, 0.04, entre(r, 1900, 2600), 0.7, 0.0004, 0.006), 0.055, 2.2)
  bombazo(o, 0.055, 230, 120, 0.014, 0.4)
  return terminar([o])
}
export function reparte(): Onda[] {
  const r = azar(806), o = vacia(1.2)
  for (let k = 0; k < 6; k++) { sumar(o, rafaga(r, 0.07, entre(r, 3000, 4800), 0.8, 0.014, 0.018), 0.04 + k * 0.12, 0.8); sumar(o, rafaga(r, 0.03, 2300, 0.7, 0.0004, 0.005), 0.11 + k * 0.12, 1) }
  return terminar([o])
}
export function mesazo(): Onda[] {
  const r = azar(808), o = vacia(0.6)
  bombazo(o, 0.002, 210, 74, 0.05, 1.1)
  sumar(o, rafaga(r, 0.12, 620, 0.7, 0.0008, 0.024), 0.002, 2)
  material(o, r, 0.003, 170, 1200, 12, 0.055, 1.6)
  return terminar([saturar(o, 1.4)])
}
export function esposas(): Onda[] {
  const r = azar(791), o = vacia(0.7)
  for (let k = 0; k < 14; k++) material(o, r, 0.01 + (k % 7) * 0.024 + (k > 6 ? 0.3 : 0), 2300, 6200, 5, 0.012, 0.9 + (k % 7 === 6 ? 0.8 : 0))
  return terminar([o])
}
export function persiana(i: number): Onda[] {
  const r = azar(780 + i), o = vacia(2.5), modos = Array.from({ length: 11 }, () => 210 * 16 ** r())
  let t = 0.02
  while (t < 1.72) {
    const k = t / 1.72, a = 0.3 + 0.7 * k
    for (const f of modos) modo(o, t + r() * 0.004, f * entre(r, 0.985, 1.015), entre(r, 0.012, 0.035), a * r() * 0.3)
    sumar(o, rafaga(r, 0.03, entre(r, 1500, 3800), 0.9, 0.0006, 0.005), t, a)
    t += (0.075 - 0.045 * suave(k)) * entre(r, 0.85, 1.15)
  }
  bombazo(o, 1.76, 130, 58, 0.08, 1.4)
  sumar(o, rafaga(r, 0.4, 800, 0.5, 0.0008, 0.05), 1.76, 1.3)
  material(o, r, 1.76, 180, 3600, 22, 0.14, 1.5)
  return terminar([saturar(o, 1.3)], 0.004, 0.2)
}

export function whoosh(i: number): Onda[] {
  const dur = 0.55, r = azar(800 + i), base = rosa(largo(dur), r)
  const lado = (corre: number) => multiplicar(filtrar(base, 'banda', (t) => 320 + 2300 * Math.sin(Math.PI * Math.min(1, t / dur)) ** 2, 1.1), (t) => Math.sin(Math.PI * Math.min(1, t / dur)) ** 2.2 * (1 + corre * (t / dur - 0.5)))
  return terminar([lado(-1.2), lado(1.2)], 0.01, 0.05)
}
export function vuelo(): Onda[] {
  const dur = 3.4, r = azar(820), base = rosa(largo(dur), r)
  return terminar([0, 1].map((lado) => {
    const forma = (t: number) => suave(t / 1.5) * (1 - suave((t - 2) / 1.4))
    const c = multiplicar(filtrar(base, 'banda', (t) => 170 + 1500 * forma(t) * (1 + 0.16 * Math.sin(t * 5 + lado * 2)), 0.8), (t) => forma(t) * (1 + 0.2 * Math.sin(t * 9 + lado * 3)))
    sumar(c, multiplicar(filtrar(blanco(largo(dur), r), 'banda', (t) => 900 + 2400 * forma(t), 9), (t) => forma(t) ** 2 * 0.22))
    sumar(c, multiplicar(filtrar(base, 'lp', 120), (t) => forma(t) * 1.1))
    return c
  }), 0.05, 0.4)
}
export function trueno(lejos: boolean, semilla: number): Onda[] {
  const dur = lejos ? 7 : 6, r = azar(840 + semilla), frentes = Array.from({ length: lejos ? 7 : 11 }, (_, k) => [k ? r() ** 1.3 * (lejos ? 3.6 : 2.4) : 0.02, entre(r, 0.35, 1) * (k ? 0.7 : 1.3)] as const)
  const canal = () => {
    const grave = filtrar(filtrar(blanco(largo(dur), r), 'lp', lejos ? 95 : 150, 0.6), 'lp', lejos ? 120 : 260, 0.6)
    const o = multiplicar(grave, (t) => { let e = 0; for (const [t0, a] of frentes) e += a * golpeEnv(t - t0, 0.05, 0.75); return e * 7 })
    if (!lejos) {
      for (const [t0, a] of frentes) sumar(o, rafaga(r, 2.4, 700, 0.4, 0.004, 0.22), t0, a * 1.5)
      for (let k = 0; k < 60; k++) sumar(o, rafaga(r, 0.02, entre(r, 1200, 5000), 0.8, 0.0002, 0.004), 0.01 + r() ** 2 * 0.9, r() * 1.6)
    }
    return saturar(o, 0.9)
  }
  return terminar([canal(), canal()], 0.004, 1.2)
}
