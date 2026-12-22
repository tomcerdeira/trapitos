/** Empaqueta color, rugosidad y normal de cada superficie en un canal cada uno: una sola textura para todo.
 *  R = luminancia con promedio 0.5, G = rugosidad, B y A = normal xy.
 *  Los dibujos van al final, a color y multiplicados por su cobertura para que el filtrado no deje borde. */
export function packSurfaces(images: ImageBitmap[], art: ImageBitmap[], size: number): Uint8Array<ArrayBuffer> {
  const layers = images.length / 3
  const px = size * size
  const out = new Uint8Array((layers + art.length) * px * 4)
  const g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Sin lienzo para las superficies')
  const read = (img: ImageBitmap) => { g.clearRect(0, 0, size, size); g.drawImage(img, 0, 0, size, size); img.close(); return g.getImageData(0, 0, size, size).data }
  for (let l = 0; l < layers; l++) {
    const o = l * px * 4
    const d = read(images[l * 3])
    const lum = new Float32Array(px)
    let sum = 0
    for (let i = 0; i < px; i++) { const v = ((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255) ** 2.2; lum[i] = v; sum += v }
    const k = 127.5 / (sum / px)
    for (let i = 0; i < px; i++) out[o + i * 4] = Math.min(255, lum[i] * k)
    const n = read(images[l * 3 + 1])
    for (let i = 0; i < px; i++) { out[o + i * 4 + 2] = n[i * 4]; out[o + i * 4 + 3] = n[i * 4 + 1] }
    const r = read(images[l * 3 + 2])
    for (let i = 0; i < px; i++) out[o + i * 4 + 1] = r[i * 4 + 1]
  }
  art.forEach((img, l) => {
    const [o, d] = [(layers + l) * px * 4, read(img)]
    for (let i = 0; i < px * 4; i += 4) { const a = d[i + 3] / 255; out[o + i] = d[i] * a; out[o + i + 1] = d[i + 1] * a; out[o + i + 2] = d[i + 2] * a; out[o + i + 3] = d[i + 3] }
  })
  return out
}
