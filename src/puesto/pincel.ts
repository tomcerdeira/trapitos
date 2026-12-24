import * as THREE from 'three'
import type { P2 } from '../city/hitos/kit'
import { type Rng } from '../rules'

export type G = CanvasRenderingContext2D
const TAU = Math.PI * 2

export function motas(g: G, r: Rng, w: number, h: number, n: number, colores: readonly string[], alfa: number, chico: number, grande: number) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alfa * (0.3 + r() * 0.7)
    g.fillStyle = colores[Math.floor(r() * colores.length)]
    const s = chico + r() * r() * (grande - chico)
    g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.4 + r() * 0.6), r() * 3, 0, TAU); g.fill()
  }
  g.globalAlpha = 1
}
export function rayas(g: G, r: Rng, w: number, h: number, n: number, colores: readonly string[], alfa: number, largo: number, ancho: number, angulo = 0, desvio = 0.1) {
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const [x, y, a, l] = [r() * w, r() * h, angulo + (r() - 0.5) * 2 * desvio, largo * (0.3 + r())]
    g.globalAlpha = alfa * (0.3 + r() * 0.7)
    g.strokeStyle = colores[Math.floor(r() * colores.length)]
    g.lineWidth = ancho * (0.4 + r())
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * l * 0.1, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * l * 0.1, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  g.globalAlpha = 1
}
export function borde(g: G, w: number, h: number, color: string, alfa: number, ancho: number) {
  g.globalAlpha = alfa
  for (const [x0, y0, x1, y1, a, b, c, d] of [[0, 0, ancho, 0, 0, 0, ancho, h], [w, 0, w - ancho, 0, w - ancho, 0, ancho, h], [0, 0, 0, ancho, 0, 0, w, ancho], [0, h, 0, h - ancho, 0, h - ancho, w, ancho]]) {
    const k = g.createLinearGradient(x0, y0, x1, y1)
    k.addColorStop(0, color); k.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = k; g.fillRect(a, b, c, d)
  }
  g.globalAlpha = 1
}

function pincelada(g: G, pts: readonly (readonly [number, number])[], ancho: number, color: string) {
  const n = pts.length
  for (const [tinta, k, dx, dy] of [['rgba(10,6,4,.85)', 1.5, 0.12, 0.16], [color, 1, 0, 0], ['rgba(255,255,255,.75)', 0.28, -0.16, -0.2]] as const) {
    g.fillStyle = tinta
    g.beginPath()
    const lado = (s: number) => (i: number) => {
      const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const e = (ancho * k * Math.sin(Math.PI * Math.min(1, 0.12 + (i / (n - 1)) * 0.88)) * s) / 2
      g.lineTo(pts[i][0] - ((q[1] - p[1]) / l) * e + dx * ancho, pts[i][1] + ((q[0] - p[0]) / l) * e + dy * ancho)
    }
    for (let i = 0; i < n; i++) lado(1)(i)
    for (let i = n - 1; i >= 0; i--) lado(-1)(i)
    g.fill()
  }
}
export function voluta(g: G, x: number, y: number, r: number, a: number, giro: 1 | -1, color: string, hoja: string) {
  const pts: [number, number][] = []
  const [cx, cy] = [x + Math.cos(a) * r * 1.5 - Math.sin(a) * r * giro, y + Math.sin(a) * r * 1.5 + Math.cos(a) * r * giro]
  pts.push([x, y])
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    const q = a - (Math.PI / 2) * giro + t * Math.PI * 2.7 * giro
    const s = r * (1 - t * 0.78)
    pts.push([cx + Math.cos(q) * s, cy + Math.sin(q) * s])
  }
  for (const [i, l] of [[3, 0.9], [7, 1], [11, 0.75], [15, 0.5]] as const) {
    const [p, d] = [pts[i], Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])]
    const b = d - 0.75 * giro
    pincelada(g, Array.from({ length: 9 }, (_, k) => { const t = k / 8; const c = b - t * 0.9 * giro; return [p[0] + Math.cos(c) * r * l * t, p[1] + Math.sin(c) * r * l * t] as const }), r * 0.34 * l, hoja)
  }
  pincelada(g, pts, r * 0.36, color)
}
export function flor(g: G, x: number, y: number, r: number, color: string, centro = '#f4c542') {
  for (const [k, tinta] of [[1.14, 'rgba(10,6,4,.8)'], [1, color], [0.62, 'rgba(255,255,255,.35)']] as const) for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 - 1.57
    g.fillStyle = tinta
    g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.52 * k, r * 0.42 * k, a, 0, TAU); g.fill()
  }
  g.fillStyle = '#5a2a10'; g.beginPath(); g.arc(x, y, r * 0.3, 0, TAU); g.fill()
  g.fillStyle = centro; g.beginPath(); g.arc(x - r * 0.04, y - r * 0.05, r * 0.22, 0, TAU); g.fill()
}
export function letrero(g: G, texto: string, x: number, y: number, alto: number, max: number, claro: string, oscuro: string, bloque: string) {
  g.save()
  g.font = `italic 900 ${alto}px "Archivo Variable", sans-serif`
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'
  const k = Math.min(1, max / g.measureText(texto).width)
  g.translate(x, y); g.scale(k, 1)
  const hondo = alto * 0.11
  for (let i = Math.ceil(hondo); i > 0; i--) { g.fillStyle = i > hondo * 0.8 ? '#0d0705' : bloque; g.fillText(texto, i, i * 0.9) }
  g.strokeStyle = '#120a07'; g.lineWidth = alto * 0.075; g.strokeText(texto, 0, 0)
  const d = g.createLinearGradient(0, -alto * 0.75, 0, 0)
  d.addColorStop(0, claro); d.addColorStop(0.52, claro); d.addColorStop(0.54, oscuro); d.addColorStop(1, claro)
  g.fillStyle = d; g.fillText(texto, 0, 0)
  g.restore()
}
export function marco(g: G, w: number, h: number, m: number, color: string, fino: string) {
  for (const [q, l, c] of [[m, m * 0.34, color], [m * 1.75, m * 0.13, fino]] as const) {
    const r = m * 1.5
    g.strokeStyle = c; g.lineWidth = l
    g.beginPath(); g.moveTo(q + r, q)
    for (const [ax, ay, bx, by, ex, ey] of [[w - q - r, q, w - q - r, q + r, w - q, q + r], [w - q, h - q - r, w - q - r, h - q - r, w - q - r, h - q], [q + r, h - q, q + r, h - q - r, q, h - q - r], [q, q + r, q + r, q + r, q + r, q]]) { g.lineTo(ax, ay); g.quadraticCurveTo(bx, by, ex, ey) }
    g.closePath(); g.stroke()
  }
}

const TRAZO = 64
const letras = new Map<string, { ancho: number; puntos: P2[]; caras: number[][] }>()
function recta(q: readonly P2[], i: number, j: number, tolera: number): P2[] {
  const [a, b] = [q[i], q[j]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let [peor, lejos] = [0, tolera]
  for (let n = i + 1; n < j; n++) { const d = Math.abs((q[n][0] - a[0]) * (b[1] - a[1]) - (q[n][1] - a[1]) * (b[0] - a[0])) / l; if (d > lejos) [peor, lejos] = [n, d] }
  return peor ? [...recta(q, i, peor, tolera), ...recta(q, peor, j, tolera)] : [a]
}
function bordes(alfa: (x: number, y: number) => number, w: number, h: number): P2[][] {
  const sigue = new Map<string, { punto: P2; hasta: string }>()
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const v = [alfa(x, y), alfa(x + 1, y), alfa(x + 1, y + 1), alfa(x, y + 1)]
    const cruce = (i: number): { punto: P2; clave: string } => {
      const j = (i + 1) % 4
      const t = (0.5 - v[i]) / (v[j] - v[i])
      return [{ punto: [x + t, y] as const, clave: `h${x},${y}` }, { punto: [x + 1, y + t] as const, clave: `v${x + 1},${y}` }, { punto: [x + 1 - t, y + 1] as const, clave: `h${x},${y + 1}` }, { punto: [x, y + 1 - t] as const, clave: `v${x},${y}` }][i]
    }
    for (let i = 0; i < 4; i++) {
      if (v[i] <= 0.5 || v[(i + 1) % 4] > 0.5) continue
      let j = (i + 1) % 4
      while (!(v[j] <= 0.5 && v[(j + 1) % 4] > 0.5)) j = (j + 1) % 4
      const de = cruce(i)
      sigue.set(de.clave, { punto: de.punto, hasta: cruce(j).clave })
    }
  }
  const lazos: P2[][] = []
  while (sigue.size) {
    let clave = sigue.keys().next().value!
    const lazo: P2[] = []
    for (let paso = sigue.get(clave); paso; paso = sigue.get(clave)) { lazo.push(paso.punto); sigue.delete(clave); clave = paso.hasta }
    if (lazo.length > 8) lazos.push(lazo)
  }
  return lazos
}
/** Outline of a letter of the game font, traced once from a canvas. Height 1 is one capital letter. */
export function letra(l: string) {
  const hecha = letras.get(l)
  if (hecha) return hecha
  const c = document.createElement('canvas')
  c.width = c.height = TRAZO * 2
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.font = `800 ${TRAZO}px "Archivo Variable", sans-serif`
  const mayuscula = g.measureText('H').actualBoundingBoxAscent
  g.fillText(l, 20, TRAZO * 1.4)
  const px = g.getImageData(0, 0, c.width, c.height).data
  const lazos = bordes((x, y) => px[(y * c.width + x) * 4 + 3] / 255, c.width, c.height).map((q) => [...recta(q, 0, q.length >> 1, 0.42), ...recta([...q.slice(q.length >> 1), q[0]], 0, q.length - (q.length >> 1), 0.42)].map(([x, y]) => new THREE.Vector2((x - 20) / mayuscula, (TRAZO * 1.4 - y) / mayuscula)))
  const area = lazos.map((q) => THREE.ShapeUtils.area(q))
  const mayor = area.reduce((m, q) => (Math.abs(q) > Math.abs(m) ? q : m), 0)
  const puntos: P2[] = []
  const caras: number[][] = []
  for (const [i, q] of lazos.entries()) {
    if (area[i] * mayor < 0) continue
    const huecos = lazos.filter((_, j) => area[j] * mayor < 0)
    const base = puntos.length
    caras.push(...THREE.ShapeUtils.triangulateShape(q, huecos).map((t) => t.map((n) => n + base)))
    puntos.push(...[q, ...huecos].flat().map((v): P2 => [v.x, v.y]))
  }
  const nueva = { ancho: g.measureText(l).width / mayuscula, puntos, caras }
  letras.set(l, nueva)
  return nueva
}
