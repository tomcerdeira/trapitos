import type { Hecho } from './catalogo'

export interface Muestra { buffer: AudioBuffer; lazo?: readonly [number, number] }
export interface Banco {
  get(id: string): Muestra | undefined
  /** Los `n` ids `nombre0`, `nombre1`... que ya llegaron. */
  variantes(nombre: string): readonly string[]
  /** Llama a `f` cuando la muestra llega del taller, o ya mismo si está. */
  alLlegar(id: string, f: (m: Muestra) => void): void
  readonly listo: Promise<void>
}

/** Todo se sintetiza en hilos aparte: el cuadro nunca espera al sonido. */
export function crearBanco(): Banco {
  const mapa = new Map<string, Muestra>(), grupos = new Map<string, string[]>(), esperan = new Map<string, ((m: Muestra) => void)[]>()
  const guardar = ({ id, canales, sr, lazo }: Hecho) => {
    const buffer = new AudioBuffer({ length: canales[0].length, numberOfChannels: canales.length, sampleRate: sr })
    canales.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i))
    const m = { buffer, lazo }
    mapa.set(id, m)
    for (const f of esperan.get(id) ?? []) f(m)
    esperan.delete(id)
    const nombre = id.replace(/\d+$/, '')
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), id])
  }
  const de = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1))
  const partes = Array.from({ length: de }, (_, parte) => new Promise<void>((fin, falla) => {
    const w = new Worker(new URL('./taller.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<Hecho | null>) => { if (e.data) guardar(e.data); else { w.terminate(); fin() } }
    w.onerror = (e) => { w.terminate(); falla(new Error(`Falló la síntesis de sonido: ${e.message}`)) }
    w.postMessage({ parte, de })
  }))
  const listo = Promise.all(partes).then(() => undefined)
  const alLlegar = (id: string, f: (m: Muestra) => void) => { const m = mapa.get(id); if (m) f(m); else esperan.set(id, [...(esperan.get(id) ?? []), f]) }
  return { alLlegar, get: (id) => mapa.get(id), variantes: (n) => grupos.get(n) ?? [], listo }
}
