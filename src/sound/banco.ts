import type { BarrioId } from '../rules'
import type { Hecho } from './catalogo'

export interface Muestra { buffer: AudioBuffer; lazo?: readonly [number, number] }
export interface Banco {
  get(id: string): Muestra | undefined
  /** Los `n` ids `nombre0`, `nombre1`... que ya llegaron. */
  variantes(nombre: string): readonly string[]
  /** Llama a `f` cuando la muestra llega del taller, o ya mismo si está. */
  alLlegar(id: string, f: (m: Muestra) => void): void
  readonly listo: Promise<void>
  /** Cocina en otro hilo lo propio de un barrio. Pedirlo dos veces no hace nada. */
  pedir(b: BarrioId): Promise<void>
  /** Si ya está todo lo del barrio: con medio instrumento las notas salen muy corridas de tono. */
  tiene(b: BarrioId): boolean
  /** Suelta las muestras de los barrios que no figuran, y frena lo que se estaba cocinando para ellos. */
  conservar(bs: readonly BarrioId[]): void
}
interface Pedido { ids: Set<string>; completo: boolean; listo: Promise<void>; frenar(): void }

/** Todo se sintetiza en hilos aparte: el cuadro nunca espera al sonido. */
export function crearBanco(): Banco {
  const mapa = new Map<string, Muestra>(), grupos = new Map<string, string[]>(), esperan = new Map<string, ((m: Muestra) => void)[]>(), pedidos = new Map<BarrioId, Pedido>()
  const familia = (id: string) => id.replace(/\d+$/, '')
  const guardar = ({ id, canales, sr, lazo }: Hecho) => {
    const buffer = new AudioBuffer({ length: canales[0].length, numberOfChannels: canales.length, sampleRate: sr })
    canales.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i))
    const m = { buffer, lazo }, nombre = familia(id), hermanos = grupos.get(nombre) ?? []
    mapa.set(id, m)
    for (const f of esperan.get(id) ?? []) f(m)
    esperan.delete(id)
    if (!hermanos.includes(id)) grupos.set(nombre, [...hermanos, id])
  }
  const tirar = (id: string) => { mapa.delete(id); const nombre = familia(id), quedan = (grupos.get(nombre) ?? []).filter((x) => x !== id); if (quedan.length) grupos.set(nombre, quedan); else grupos.delete(nombre) }
  const taller = () => new Worker(new URL('./taller.ts', import.meta.url), { type: 'module' })
  const de = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1))
  const partes = Array.from({ length: de }, (_, parte) => new Promise<void>((fin, falla) => {
    const w = taller()
    w.onmessage = (e: MessageEvent<Hecho | null>) => { if (e.data) guardar(e.data); else { w.terminate(); fin() } }
    w.onerror = (e) => { w.terminate(); falla(new Error(`Falló la síntesis de sonido: ${e.message}`)) }
    w.postMessage({ parte, de })
  }))
  const pedir = (barrio: BarrioId) => {
    const ya = pedidos.get(barrio)
    if (ya) return ya.listo
    let resolver = () => {}
    const w = taller(), ids = new Set<string>(), promesa = new Promise<void>((r) => { resolver = r })
    const p: Pedido = { ids, completo: false, listo: promesa, frenar() { w.terminate(); resolver() } }
    const fin = () => { p.completo = true; p.frenar() }
    w.onmessage = (e: MessageEvent<Hecho | null>) => { if (e.data) { ids.add(e.data.id); guardar(e.data) } else fin() }
    // El barrio suena igual con lo que haya llegado: peor es quedarse sin música.
    w.onerror = (e) => { console.error(`Falló la síntesis de ${barrio}: ${e.message}`); fin() }
    w.postMessage({ barrio })
    pedidos.set(barrio, p)
    return promesa
  }
  return {
    get: (id) => mapa.get(id), variantes: (n) => grupos.get(n) ?? [], listo: Promise.all(partes).then(() => undefined), pedir,
    alLlegar(id, f) { const m = mapa.get(id); if (m) f(m); else esperan.set(id, [...(esperan.get(id) ?? []), f]) },
    tiene: (b) => pedidos.get(b)?.completo ?? false,
    conservar(bs) {
      const sobran = [...pedidos].filter(([b]) => !bs.includes(b))
      for (const [b, p] of sobran) { p.frenar(); pedidos.delete(b) }
      const quedan = [...pedidos.values()]
      for (const [, p] of sobran) for (const id of p.ids) if (!quedan.some((q) => q.ids.has(id))) tirar(id)
    },
  }
}
