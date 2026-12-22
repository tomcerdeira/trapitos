import { cocinar, RECETAS } from './catalogo'

onmessage = (e: MessageEvent<{ parte: number; de: number }>) => {
  const { parte, de } = e.data
  RECETAS.forEach((r, i) => {
    if (i % de !== parte) return
    const h = cocinar(r)
    postMessage(h, { transfer: h.canales.map((c) => c.buffer) })
  })
  postMessage(null)
}
