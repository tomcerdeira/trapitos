import type { City } from '../city'
import { manzanaEn } from '../terrain/lugares'
import { coche, trazar } from '../terrain/vias'
import { tira } from './bomboneraBarrio'
import { anillo, vano } from './clasico'
import { type Kit, type P2, type P3, type Pintura, pintura } from './kit'
import { HIERRO, MADERA, VIDRIO } from './paleta'

// Parts that the big railway stations share: slate roofs, platforms, and rails that join the ones of the yard.
const LOSA = pintura('#a8a49b', 1)
const CANTO = pintura('#7d7a73', 1)
const AMARILLO = pintura('#d8b23a', 0.8)
const BALASTO = pintura('#6d6355', 1)
const PLAYA = pintura('#857a6a', 1)
const RIEL = pintura('#9b8f86', 0.35, 0.85)
const CHAPA = pintura('#e9ecec', 0.4, 0.1)
const TECHO = pintura('#8d9294', 0.7)
const ANDEN = 1.15
export const COCHE_L = 25.4

type Rect = readonly [x0: number, x1: number, z0: number, z1: number]
/** Four steep slopes with a flat top. */
export function mansarda(k: Kit, [x0, x1, z0, z1]: Rect, y: number, alto: number, mete: number, p: Pintura, tapa: Pintura): void {
  const [u, a, b, c, d] = [y + alto, x0 + mete, x1 - mete, z0 + mete, z1 - mete]
  k.quad('liso', [x0, y, z1], [x1, y, z1], [b, u, d], [a, u, d], p).quad('liso', [x1, y, z1], [x1, y, z0], [b, u, c], [b, u, d], p)
  k.quad('liso', [x1, y, z0], [x0, y, z0], [a, u, c], [b, u, c], p).quad('liso', [x0, y, z0], [x0, y, z1], [a, u, d], [a, u, c], p)
  k.tramo('liso', a - 0.25, b + 0.25, u - 0.1, u + 0.35, c - 0.25, d + 0.25, tapa, 'XxZzY')
}

/** Attic window that stands out of a sloped roof; z is its front. */
export function buhardilla(k: Kit, x: number, y: number, z: number, w: number, h: number, fondo: number, p: Pintura, fino: boolean): void {
  k.tramo('liso', x - w / 2, x + w / 2, y, y + h, z - fondo, z, p, 'XxZY')
  k.quad('liso', [x - w * 0.62, y + h, z + 0.12], [x + w * 0.62, y + h, z + 0.12], [x, y + h + w * 0.42, z + 0.12], [x, y + h + w * 0.42, z + 0.12], p)
  for (const s of [-1, 1]) { const q: P3[] = [[x + s * w * 0.62, y + h, z + 0.12], [x + s * w * 0.62, y + h, z - fondo], [x, y + h + w * 0.42, z - fondo], [x, y + h + w * 0.42, z + 0.12]]; if (s < 0) q.reverse(); k.quad('liso', q[0], q[1], q[2], q[3], p) }
  if (fino) vano(k, x, y + 0.3, z, w * 0.42, h * 0.78, { arco: true, hoja: HIERRO, piedra: p, marco: 0.14 })
  else k.caja('liso', x, y + h * 0.5, z + 0.03, w * 0.42, h * 0.7, 0.04, VIDRIO, 'Z')
}
export const ojo = (k: Kit, x: number, y: number, z: number, r: number, p: Pintura, seg = 14): void => { anillo(k, x, y, z, 0.001, r, 0.04, VIDRIO, seg, 0, Math.PI * 2); anillo(k, x, y, z, r, r * 1.35, 0.12, p, seg, 0, Math.PI * 2) }

/** Platform along z, with yellow edges. */
export function anden(k: Kit, x: number, ancho: number, z0: number, z1: number, fino: boolean): void {
  k.tramo('liso', x - ancho / 2, x + ancho / 2, 0.15, ANDEN, z0, z1, CANTO, 'XxZz').tramo('liso', x - ancho / 2, x + ancho / 2, ANDEN - 0.02, ANDEN, z0, z1, LOSA, 'Y')
  if (fino) for (const s of [-1, 1]) k.tramo('liso', x + s * (ancho / 2 - 0.55) - 0.12, x + s * (ancho / 2 - 0.55) + 0.12, ANDEN, ANDEN + 0.015, z0, z1, AMARILLO, 'Y')
}

/** Gravel under the platforms and the first rails. */
export const playa = (k: Kit, x0: number, x1: number, z0: number, z1: number): Kit => k.tramo('liso', x0, x1, 0.17, 0.19, z0, z1, PLAYA, 'Y')

export function via(k: Kit, pts: readonly P2[], fino: boolean): void {
  tira(k, pts, 3, 0.2, BALASTO)
  for (const c of [-0.84, 0.84]) tira(k, pts, fino ? 0.09 : 0.2, fino ? 0.38 : 0.3, RIEL, c)
  if (!fino) return
  for (let i = 1; i < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]]
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1))
    for (let j = 0; j < n; j++) k.en(ax + ((bx - ax) * (j + 0.5)) / n, 0, az + ((bz - az) * (j + 0.5)) / n, Math.atan2(bx - ax, bz - az), () => k.caja('liso', 0, 0.22, 0, 2.5, 0.1, 0.26, MADERA, 'Y'))
  }
}

export function tren(k: Kit, x: number, z: number, coches: number, fino: boolean, franja: Pintura, chapa: Pintura = CHAPA): void {
  for (let i = 0; i < coches; i++) k.en(x, 0.36, z - COCHE_L * (i + 0.5), 0, () => {
    if (fino) coche(k, franja, chapa)
    else k.tramo('liso', -1.44, 1.44, 0.7, 3.6, -12.3, 12.3, chapa, 'XxZz').tramo('liso', -1.46, 1.46, 1.1, 1.7, -12.3, 12.3, franja, 'Xx').tramo('liso', -1.3, 1.3, 3.6, 3.9, -12.3, 12.3, TECHO, 'XxY')
  })
}

export interface Salida { x: number; z: number; giro: number }
interface Marco { x: number; z: number; giro: number }
export const aLocal = (o: Marco, x: number, z: number): P2 => {
  const [c, s, dx, dz] = [Math.cos(o.giro), Math.sin(o.giro), x - o.x, z - o.z]
  return [c * dx - s * dz, s * dx + c * dz]
}
/** One curve from each exit (local place, turn against -z) to a rail of the yard. Order is kept, so no curve crosses another. */
export function enlaces(city: City, lon: number, lat: number, o: Marco, salidas: readonly Salida[]): P2[][] {
  const { giro, vias } = trazar(city, manzanaEn(city, lon, lat))
  const rumbo = giro - o.giro
  // The yard axis has two senses: use the one that leaves the station.
  const signo = Math.cos(rumbo) < 0 ? 1 : -1
  const [ux, uz] = [Math.sin(rumbo) * signo, Math.cos(rumbo) * signo]
  const puntas = vias.map((v) => { const t = signo > 0 ? v.a : v.b; return aLocal(o, v.x + Math.sin(giro) * t, v.z + Math.cos(giro) * t) }).sort((a, b) => a[0] - b[0])
  const filas = [...salidas].sort((a, b) => a.x - b.x)
  let libre = 0
  return filas.flatMap((q, i) => {
    const [dx, dz] = [-Math.sin(q.giro), -Math.cos(q.giro)]
    // Where the exit points to at the depth of the yard rails.
    let mejor = -1
    for (let j = libre; j < puntas.length - (filas.length - 1 - i); j++) {
      const lado = (n: number) => Math.abs(puntas[n][0] - q.x - ((puntas[n][1] - q.z) * dx) / dz)
      if (mejor < 0 || lado(j) < lado(mejor)) mejor = j
    }
    if (mejor < 0) return []
    libre = mejor + 1
    const [px, pz] = puntas[mejor]
    const L = Math.hypot(px - q.x, pz - q.z)
    return [Array.from({ length: 13 }, (_, n): P2 => {
      const t = n / 12
      const [a, b, c, d] = [2 * t ** 3 - 3 * t * t + 1, (t ** 3 - 2 * t * t + t) * L, 3 * t * t - 2 * t ** 3, (t ** 3 - t * t) * L]
      return [a * q.x + b * dx + c * px + d * ux, a * q.z + b * dz + c * pz + d * uz]
    })]
  })
}
