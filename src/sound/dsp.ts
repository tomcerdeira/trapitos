export const SR = 44100
export type Onda = Float32Array
export type Rng = () => number

export const largo = (s: number) => Math.max(1, Math.round(s * SR))
export const vacia = (s: number): Onda => new Float32Array(largo(s))
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const suave = (x: number) => { const k = x < 0 ? 0 : x > 1 ? 1 : x; return k * k * (3 - 2 * k) }
export const mezclar = (a: number, b: number, k: number) => a + (b - a) * k
export const entre = (r: Rng, a: number, b: number) => a + (b - a) * r()
export const golpeEnv = (t: number, ataque: number, caida: number) => (t < 0 ? 0 : (1 - Math.exp(-t / ataque)) * Math.exp(-t / caida))

export function azar(semilla: number): Rng {
  let a = (semilla * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function blanco(n: number, r: Rng): Onda {
  const o = new Float32Array(n)
  for (let i = 0; i < n; i++) o[i] = r() * 2 - 1
  return o
}

/** Ruido rosa de Kellet. */
export function rosa(n: number, r: Rng): Onda {
  const o = new Float32Array(n)
  let a = 0, b = 0, c = 0
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1
    a = 0.99765 * a + w * 0.099046
    b = 0.963 * b + w * 0.2965164
    c = 0.57 * c + w * 1.0526913
    o[i] = (a + b + c + w * 0.1848) * 0.25
  }
  return o
}

/** Filtro de estado variable (TPT): estable aunque se mueva la frecuencia en cada muestra. */
export class Svf {
  lp = 0
  bp = 0
  hp = 0
  private z1 = 0
  private z2 = 0
  private g = 0
  private k = 1
  private d = 1
  constructor(f = 1000, q = 0.707) { this.set(f, q) }
  set(f: number, q: number) {
    this.g = Math.tan(Math.PI * Math.min(f, SR * 0.46) / SR)
    this.k = 1 / q
    this.d = 1 / (1 + this.g * (this.g + this.k))
  }
  run(x: number) {
    this.hp = (x - (this.g + this.k) * this.z1 - this.z2) * this.d
    const v1 = this.g * this.hp
    this.bp = v1 + this.z1
    this.z1 = v1 + this.bp
    const v2 = this.g * this.bp
    this.lp = v2 + this.z2
    this.z2 = v2 + this.lp
    return this
  }
  /** Paso banda con ganancia 1 en el centro. */
  banda(x: number) { return this.run(x).bp * this.k }
}

type Tipo = 'lp' | 'hp' | 'banda'
export function filtrar(x: Onda, tipo: Tipo, f: number | ((s: number) => number), q = 0.707): Onda {
  const o = new Float32Array(x.length)
  const svf = new Svf(typeof f === 'number' ? f : f(0), q)
  for (let i = 0; i < x.length; i++) {
    if (typeof f !== 'number' && (i & 15) === 0) svf.set(f(i / SR), q)
    o[i] = tipo === 'banda' ? svf.banda(x[i]) : svf.run(x[i])[tipo]
  }
  return o
}

/** Filtra en círculo: la cola del filtro entra otra vez por el principio, así el lazo no tiene costura. */
export function filtrarLazo(x: Onda, tipo: Tipo, f: number | ((s: number) => number), q = 0.707): Onda {
  const doble = new Float32Array(x.length * 2)
  doble.set(x)
  doble.set(x, x.length)
  const n = x.length / SR
  return filtrar(doble, tipo, typeof f === 'number' ? f : (s) => f(s % n), q).slice(x.length)
}

/** Une las puntas con cruce de igual potencia. Devuelve `x.length - cruce` muestras. */
export function cerrarLazo(x: Onda, cruce = largo(0.4)): Onda {
  const n = x.length - cruce
  const o = x.slice(0, n)
  for (let i = 0; i < cruce; i++) {
    const k = (i / cruce) * Math.PI / 2
    o[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k)
  }
  return o
}

/** Suma un modo resonante: seno que decae. */
export function modo(o: Onda, t0: number, f: number, caida: number, amp: number, ataque = 0.0004, fase = 0) {
  if (f > SR * 0.45) return
  const i0 = largo(t0)
  const n = Math.min(o.length - i0, largo(caida * 7))
  const w = 2 * Math.PI * f / SR
  const c = 2 * Math.cos(w)
  let a = Math.sin(fase - w), b = Math.sin(fase - 2 * w)
  const baja = Math.exp(-1 / (caida * SR)), sube = Math.exp(-1 / (ataque * SR))
  let e = amp, s = 1
  for (let i = 0; i < n; i++) {
    const v = c * a - b
    b = a
    a = v
    e *= baja
    s *= sube
    o[i0 + i] += v * e * (1 - s)
  }
}

export function sumar(o: Onda, x: Onda, t0 = 0, amp = 1) {
  const i0 = Math.round(t0 * SR)
  const n = Math.min(x.length, o.length - i0)
  for (let i = Math.max(0, -i0); i < n; i++) o[i0 + i] += x[i] * amp
}
export function sumarLazo(o: Onda, x: Onda, t0: number, amp = 1) {
  const i0 = Math.round(t0 * SR)
  for (let i = 0; i < x.length; i++) o[(i0 + i) % o.length] += x[i] * amp
}
export function multiplicar(x: Onda, f: (s: number) => number): Onda {
  for (let i = 0; i < x.length; i++) x[i] *= f(i / SR)
  return x
}
export function saturar(x: Onda, k: number): Onda {
  const n = 1 / Math.tanh(k)
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * n
  return x
}

/** Ráfaga de ruido filtrado con envolvente percusiva. */
export function rafaga(r: Rng, dur: number, f: number, q: number, ataque: number, caida: number, tipo: Tipo = 'banda'): Onda {
  return multiplicar(filtrar(blanco(largo(dur), r), tipo, f, q), (t) => golpeEnv(t, ataque, caida))
}

export function pico(canales: readonly Onda[]) {
  let p = 0
  for (const c of canales) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]))
  return p
}
export function normalizar(canales: Onda[], a = 0.9): Onda[] {
  const k = a / (pico(canales) || 1)
  for (const c of canales) for (let i = 0; i < c.length; i++) c[i] *= k
  return canales
}
/** Sin continua, puntas en cero y pico conocido: así ningún disparo hace clic. */
export function terminar(canales: Onda[], entra = 0.0015, sale = 0.02): Onda[] {
  const limpios = canales.map((c) => filtrar(c, 'hp', 22, 0.6))
  for (const c of limpios) {
    const a = largo(entra), b = Math.min(largo(sale), c.length)
    for (let i = 0; i < a; i++) c[i] *= i / a
    for (let i = 0; i < b; i++) c[c.length - 1 - i] *= suave(i / b)
  }
  return normalizar(limpios)
}

/** Diente de sierra con escalón corregido (polyBLEP). `fase` y `paso` en vueltas. */
export function sierra(fase: number, paso: number) {
  let v = 2 * fase - 1
  if (fase < paso) { const t = fase / paso; v -= t + t - t * t - 1 } else if (fase > 1 - paso) { const t = (fase - 1) / paso; v -= t * t + t + t + 1 }
  return v
}
export function cuadrada(fase: number, paso: number, ancho = 0.5) {
  return sierra(fase, paso) - sierra((fase + 1 - ancho) % 1, paso) + 2 * ancho - 1
}

/** Mitad de frecuencia de muestreo. `lazo` si la onda completa se repite. */
export function decimar(x: Onda, lazo: boolean): Onda {
  const filtro = lazo ? filtrarLazo : filtrar
  const y = filtro(filtro(x, 'lp', 9000, 0.54), 'lp', 9000, 1.31)
  const o = new Float32Array(x.length >> 1)
  for (let i = 0; i < o.length; i++) o[i] = y[i * 2]
  return o
}
