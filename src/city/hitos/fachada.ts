import * as THREE from 'three'
import type { Rng } from '../../rules'
import { type Kit, type P2, type Pintura, V } from './kit'
import type { Clave } from './materiales'
import { HIERRO, MARCO, VIDRIO, vidrio } from './paleta'

/** Todo mira a +z y se apoya en el plano `z`. */
export interface Abertura { marco?: Pintura; vidrio?: Pintura; postigo?: Pintura; fronton?: 'recto' | 'arco' | 'triangulo'; reja?: Pintura; grueso?: number }

/** Ventana con marco saliente, hojas, umbral y remate. `y` es el umbral. */
export function ventana(k: Kit, x: number, y: number, z: number, w: number, h: number, o: Abertura = {}): void {
  const m = o.marco ?? MARCO
  const g = o.grueso ?? 0.16
  k.quad('liso', [x - w / 2, y, z + 0.02], [x + w / 2, y, z + 0.02], [x + w / 2, y + h, z + 0.02], [x - w / 2, y + h, z + 0.02], o.vidrio ?? VIDRIO)
  for (const s of [-1, 1]) k.caja('liso', x + s * (w / 2 + g / 2), y + h / 2, z + 0.06, g, h + g, 0.16, m, 'XxZ')
  k.caja('liso', x, y + h + g / 2, z + 0.07, w + g * 2, g, 0.18, m, 'XxZYy').caja('liso', x, y - 0.06, z + 0.1, w + g * 2.6, 0.12, 0.24, m, 'XxZYy')
  k.caja('liso', x, y + h / 2, z + 0.04, 0.06, h, 0.05, m, 'XxZ').caja('liso', x, y + h * 0.7, z + 0.04, w, 0.06, 0.05, m, 'ZYy')
  if (o.postigo) for (const s of [-1, 1]) k.caja('liso', x + s * (w * 0.76 + g), y + h / 2, z + 0.07, w * 0.5, h, 0.07, o.postigo, 'XxZY')
  if (o.fronton === 'recto') k.caja('liso', x, y + h + g + 0.16, z + 0.16, w + g * 3.4, 0.14, 0.36, m)
  if (o.fronton === 'triangulo') fronton(k, x, y + h + g + 0.1, z, w + g * 4, w * 0.3, 0.3, m)
  if (o.fronton === 'arco') k.recorte('liso', arco(w / 2 + g, 0.5), 0.26, x, y + h + g * 0.5, z, m, 8)
  if (o.reja) balcon(k, x, y - 0.1, z, w + 0.7, 0.55, 1, o.reja, m)
}

const arco = (r: number, aplastado: number) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.absellipse(0, 0, r, r * aplastado, Math.PI, 0, true); s.closePath(); return s }

export function fronton(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, p: Pintura, key: Clave = 'liso'): void {
  k.recorte(key, new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), d, x, y, z, p)
}

/** Balcón con losa, baranda y barrotes. */
export function balcon(k: Kit, x: number, y: number, z: number, w: number, fondo: number, alto: number, hierro: Pintura = HIERRO, losa: Pintura = MARCO, paso = 0.16): void {
  k.caja('liso', x, y - 0.08, z + fondo / 2, w, 0.16, fondo, losa)
  k.caja('liso', x, y + alto, z + fondo - 0.04, w, 0.05, 0.07, hierro).caja('liso', x, y + 0.1, z + fondo - 0.04, w, 0.03, 0.04, hierro)
  const n = Math.max(2, Math.round(w / paso))
  for (let i = 0; i <= n; i++) k.caja('liso', x - w / 2 + (w * i) / n, y + alto / 2, z + fondo - 0.04, 0.022, alto, 0.022, hierro, 'XxZz')
  for (const s of [-1, 1]) {
    k.caja('liso', x + (s * w) / 2, y + alto, z + fondo / 2, 0.05, 0.05, fondo, hierro)
    for (let i = 1; i < 4; i++) k.caja('liso', x + (s * w) / 2, y + alto / 2, z + (fondo * i) / 4, 0.022, alto, 0.022, hierro, 'XxZz')
  }
}

/** Cornisa de tres molduras, `y` es la base. */
export function cornisa(k: Kit, x0: number, x1: number, y: number, z: number, vuelo: number, alto: number, p: Pintura, key: Clave = 'liso'): void {
  for (const [a, b, v] of [[0, 0.34, 0.35], [0.34, 0.7, 0.72], [0.7, 1, 1]] as const) k.tramo(key, x0 - vuelo * v, x1 + vuelo * v, y + a * alto, y + b * alto, z - 0.3, z + vuelo * v, p)
}

/** Columna con basa, éntasis, collarino y ábaco. */
export function columna(k: Kit, x: number, y: number, z: number, r: number, h: number, p: Pintura, seg = 14, key: Clave = 'liso'): void {
  k.caja('liso', x, y + r * 0.2, z, r * 2.7, r * 0.4, r * 2.7, p).caja('liso', x, y + h - r * 0.18, z, r * 2.7, r * 0.36, r * 2.7, p)
  k.torno(key, [[r * 1.3, r * 0.4], [r * 1.28, r * 0.62], [r * 1.02, r * 0.85], [r, r * 1.1], [r * 0.99, h * 0.4], [r * 0.84, h - r * 1.7], [r * 0.95, h - r * 1.6], [r * 0.86, h - r * 1.45], [r * 1.25, h - r * 0.36]], x, y, z, p, seg)
}

export function balaustrada(k: Kit, x0: number, x1: number, y: number, z: number, p: Pintura, alto = 1): void {
  k.tramo('liso', x0, x1, y, y + 0.16, z - 0.18, z + 0.18, p).tramo('liso', x0, x1, y + alto - 0.15, y + alto, z - 0.2, z + 0.2, p)
  const n = Math.max(1, Math.round((x1 - x0) / 0.42))
  for (let i = 0; i < n; i++) k.caja('liso', x0 + ((x1 - x0) * (i + 0.5)) / n, y + alto / 2, z, 0.17, alto - 0.3, 0.17, p, 'XxZz')
  const m = Math.max(1, Math.round((x1 - x0) / 5))
  for (let i = 0; i <= m; i++) k.caja('liso', x0 + ((x1 - x0) * i) / m, y + alto / 2 + 0.05, z, 0.5, alto + 0.1, 0.5, p)
}

/** Muro con arcos de medio punto calados, centrado en x. Devuelve los centros. */
export function arqueria(k: Kit, key: Clave, x: number, y: number, z: number, n: number, paso: number, alto: number, luz: number, fondo: number, p: Pintura, arranque = alto - luz / 2 - 0.8): number[] {
  const w = n * paso
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, alto], [-w / 2, alto]].map(([a, b]) => new THREE.Vector2(a, b)))
  const centros = Array.from({ length: n }, (_, i) => -w / 2 + paso * (i + 0.5))
  for (const c of centros) {
    const h = new THREE.Path()
    h.moveTo(c - luz / 2, 0.01).lineTo(c - luz / 2, arranque).absarc(c, arranque, luz / 2, Math.PI, 0, true).lineTo(c + luz / 2, 0.01).closePath()
    s.holes.push(h)
  }
  k.recorte(key, s, fondo, x, y, z - fondo, p, 10)
  return centros.map((c) => c + x)
}

/** Cúpula nervada con linterna y aguja. Devuelve la altura del remate. */
export function cupula(k: Kit, x: number, y: number, z: number, r: number, h: number, piel: Pintura, nervio: Pintura, nervios = 16, seg = 40, key: Clave = 'liso'): number {
  const perfil = Array.from({ length: 13 }, (_, i): P2 => { const t = (i / 12) * 0.455 * Math.PI; return [r * Math.cos(t), h * Math.sin(t)] })
  k.torno(key, perfil, x, y, z, piel, seg, true)
  for (let i = 0; i < nervios; i++) {
    const a = (i / nervios) * Math.PI * 2
    for (let j = 0; j < 12; j++) {
      const at = ([q, e]: P2) => V(x + Math.sin(a) * (q + r * 0.012), y + e, z + Math.cos(a) * (q + r * 0.012))
      k.barra('liso', at(perfil[j]), at(perfil[j + 1]), r * 0.045, nervio)
    }
  }
  return y + h * Math.sin(0.455 * Math.PI)
}

/** Paño de ventanas repetidas. */
export function paneles(k: Kit, x0: number, x1: number, z: number, filas: readonly number[], w: number, h: number, paso: number, rng: Rng, o: Abertura = {}, prendidas = 0.45): void {
  const n = Math.floor((x1 - x0) / paso)
  const ini = (x0 + x1) / 2 - (n * paso) / 2
  for (const y of filas) for (let i = 0; i < n; i++) ventana(k, ini + paso * (i + 0.5), y, z, w, h, { ...o, vidrio: vidrio(rng, prendidas) })
}

export interface Lado { x: number; z: number; giro: number; largo: number }
/** Cada lado del polígono como un frente que mira hacia afuera. */
export const lados = (pts: readonly P2[]): Lado[] => pts.map((a, i) => {
  const b = pts[(i + 1) % pts.length]
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, giro: Math.atan2(dz, -dx), largo: Math.hypot(dx, dz) }
})

/** Polígono corrido hacia adentro `d` metros (positivo). */
export function encoger(pts: readonly P2[], d: number): P2[] {
  const n = pts.length
  return pts.map((p, i): P2 => {
    const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]]
    const u = nor(a, p); const v = nor(p, b)
    const l = Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1])
    return [p[0] - ((u[0] + v[0]) / l) * d, p[1] - ((u[1] + v[1]) / l) * d]
  })
}
const nor = (a: P2, b: P2): P2 => { const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l] }
