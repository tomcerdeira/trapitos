import type { BarrioId } from '../rules'
import { cocinar, RECETAS, type Receta } from './catalogo'
import { DE_BARRIO } from './materiales'

const entregar = (r: Receta) => { const h = cocinar(r); postMessage(h, { transfer: h.canales.map((c) => c.buffer) }) }
onmessage = (e: MessageEvent<{ parte: number; de: number } | { barrio: BarrioId }>) => {
  if ('barrio' in e.data) DE_BARRIO[e.data.barrio].forEach(entregar)
  else { const { parte, de } = e.data; RECETAS.filter((_, i) => i % de === parte).forEach(entregar) }
  postMessage(null)
}
