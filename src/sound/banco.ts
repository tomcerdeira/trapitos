import type { BarrioId } from '../rules'
import type { Hecho } from './catalogo'

export interface Muestra { buffer: AudioBuffer; lazo?: readonly [number, number] }
export interface Banco {
  get(id: string): Muestra | undefined
  variantes(nombre: string): readonly string[]
  alLlegar(id: string, f: (m: Muestra) => void): void
  readonly listo: Promise<void>
  pedir(b: BarrioId): Promise<void>
  tiene(b: BarrioId): boolean
  conservar(bs: readonly BarrioId[]): void
}
interface Pedido { ids: Set<string>; completo: boolean; listo: Promise<void>; frenar(): void }

export function crearBanco(): Banco {
  const mapa = new Map<string, Muestra | Hecho>(), grupos = new Map<string, string[]>(), esperan = new Map<string, ((m: Muestra) => void)[]>(), pedidos = new Map<BarrioId, Pedido>()
  const familia = (id: string) => id.replace(/\d+$/, '')
  const armar = ({ canales, pico, sr, lazo }: Hecho): Muestra => {
    const buffer = new AudioBuffer({ length: canales[0].length, numberOfChannels: canales.length, sampleRate: sr }), k = pico / 32767
    canales.forEach((c, i) => { const o = buffer.getChannelData(i); for (let j = 0; j < c.length; j++) o[j] = c[j] * k })
    return { buffer, lazo }
  }
  const sacar = (id: string): Muestra | undefined => {
    const m = mapa.get(id)
    if (!m || 'buffer' in m) return m
    const armada = armar(m)
    mapa.set(id, armada)
    return armada
  }
  const guardar = (hecho: Hecho) => {
    const { id } = hecho, nombre = familia(id), hermanos = grupos.get(nombre) ?? []
    mapa.set(id, hecho)
    for (const f of esperan.get(id) ?? []) f(sacar(id)!)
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
    w.onerror = (e) => { console.error(`Falló la síntesis de ${barrio}: ${e.message}`); fin() }
    w.postMessage({ barrio })
    pedidos.set(barrio, p)
    return promesa
  }
  return {
    get: sacar, variantes: (n) => grupos.get(n) ?? [], listo: Promise.all(partes).then(() => undefined), pedir,
    alLlegar(id, f) { const m = sacar(id); if (m) f(m); else esperan.set(id, [...(esperan.get(id) ?? []), f]) },
    tiene: (b) => pedidos.get(b)?.completo ?? false,
    conservar(bs) {
      const sobran = [...pedidos].filter(([b]) => !bs.includes(b))
      for (const [b, p] of sobran) { p.frenar(); pedidos.delete(b) }
      const quedan = [...pedidos.values()]
      for (const [, p] of sobran) for (const id of p.ids) if (!quedan.some((q) => q.ids.has(id))) tirar(id)
    },
  }
}
