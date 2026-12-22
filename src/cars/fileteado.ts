// Fileteado porteño dibujado en canvas: volutas con luz y sombra, hojas, flores y letras.

type G = CanvasRenderingContext2D
interface Ink { base: string; light: string; dark: string }
const GOLD: Ink = { base: '#e8b43a', light: '#fff0b0', dark: '#8a5a10' }
const RED: Ink = { base: '#d6342a', light: '#ffa58f', dark: '#6d110c' }
const GREEN: Ink = { base: '#2f9a55', light: '#b8f0b4', dark: '#0f4a26' }
const SKY: Ink = { base: '#4fa3dc', light: '#d8f2ff', dark: '#1a4a75' }
const PINK: Ink = { base: '#ef8fae', light: '#ffe3ea', dark: '#9a3355' }

/** Trazo de pincel: gordo al medio, fino en las puntas, con sombra abajo y brillo arriba. */
function brush(g: G, path: (t: number) => [number, number], w: number, ink: Ink, n = 46) {
  const pass = (color: string, dx: number, dy: number, k: number) => {
    g.fillStyle = color
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const [x, y] = path(t)
      g.beginPath()
      g.arc(x + dx, y + dy, Math.max(0.35, w * k * Math.sin(Math.PI * (0.06 + t * 0.94)) ** 0.7), 0, 7)
      g.fill()
    }
  }
  pass(ink.dark, w * 0.25, w * 0.35, 1.08)
  pass(ink.base, 0, 0, 1)
  pass(ink.light, -w * 0.25, -w * 0.3, 0.32)
}
/** Voluta: entra derecha y se enrosca. */
function scroll(g: G, x: number, y: number, r: number, dir: 1 | -1, up: 1 | -1, ink: Ink) {
  brush(g, (t) => {
    const a = t * Math.PI * 2.7
    const k = r * (1 - t * 0.82)
    return [x + dir * (r * 0.9 * t + Math.sin(a) * k), y - up * (r - Math.cos(a) * k)]
  }, r * 0.17, ink)
}
function leaf(g: G, x: number, y: number, r: number, a: number, ink: Ink) {
  for (const s of [-1, 0, 1]) brush(g, (t) => {
    const b = a + s * 0.55 * t
    return [x + Math.cos(b) * r * t, y + Math.sin(b) * r * t]
  }, r * 0.14, ink, 18)
}
function flower(g: G, x: number, y: number, r: number, ink: Ink) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    const [cx, cy] = [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55]
    for (const [c, k, d] of [[ink.dark, 0.5, 0.08], [ink.base, 0.45, 0], [ink.light, 0.2, -0.1]] as const) { g.fillStyle = c; g.beginPath(); g.arc(cx + d * r, cy + d * r, r * k, 0, 7); g.fill() }
  }
  for (const [c, k] of [[GOLD.dark, 0.3], [GOLD.base, 0.25], [GOLD.light, 0.1]] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill() }
}
const pearls = (g: G, x: number, y: number, dir: number, r: number, ink: Ink) => {
  for (let i = 0; i < 5; i++) { const k = r * (1 - i * 0.17); for (const [c, m, d] of [[ink.dark, 1.15, 0.2], [ink.base, 1, 0], [ink.light, 0.35, -0.3]] as const) { g.fillStyle = c; g.beginPath(); g.arc(x + dir * i * r * 2.4 + d * k, y + d * k, k * m, 0, 7); g.fill() } }
}

/** Guarda simétrica centrada en (x, y). */
export function garland(g: G, x: number, y: number, h: number) {
  for (const d of [1, -1] as const) {
    leaf(g, x + d * h * 0.55, y, h * 0.75, d > 0 ? 0 : Math.PI, GREEN)
    scroll(g, x + d * h * 0.75, y + h * 0.36, h * 0.36, d, 1, GOLD)
    scroll(g, x + d * h * 0.95, y - h * 0.36, h * 0.3, d, -1, RED)
    scroll(g, x + d * h * 1.7, y + h * 0.12, h * 0.25, d, 1, SKY)
    leaf(g, x + d * h * 1.75, y - h * 0.05, h * 0.55, d > 0 ? -0.3 : Math.PI + 0.3, GREEN)
    pearls(g, x + d * h * 2.45, y, d, h * 0.075, GOLD)
  }
  flower(g, x, y, h * 0.42, PINK)
}
/** Letra de filete: contorno oscuro, relleno en degradé y brillo. */
export function lettering(g: G, text: string, x: number, y: number, size: number, max: number, top = '#fff6cf', bottom = '#e39a1c') {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let px = size
  g.font = `italic 900 ${px}px "Archivo Variable", sans-serif`
  px *= Math.min(1, max / g.measureText(text).width)
  g.font = `italic 900 ${px}px "Archivo Variable", sans-serif`
  g.lineJoin = 'round'
  g.strokeStyle = '#1a0d08'
  g.lineWidth = px * 0.22
  g.strokeText(text, x + px * 0.05, y + px * 0.06)
  const f = g.createLinearGradient(0, y - px / 2, 0, y + px / 2)
  f.addColorStop(0, top)
  f.addColorStop(0.55, bottom)
  f.addColorStop(1, top)
  g.fillStyle = f
  g.fillText(text, x, y)
}

export interface Line { number: string; route: string; company: string; roof: string; low: string; belt: string; trim: string }
export const LINES: Line[] = [
  { number: '29', route: 'BOCA · OLIVOS', company: 'La Porteña del Sur', roof: '#f1ead6', low: '#a81d18', belt: '#13213f', trim: '#e8b43a' },
  { number: '60', route: 'CONSTITUCIÓN · TIGRE', company: 'El Halcón de Barracas', roof: '#e9c22e', low: '#17181c', belt: '#b3201b', trim: '#f4ead0' },
  { number: '152', route: 'RETIRO · LA BOCA', company: 'Flor de Riachuelo', roof: '#e8edf0', low: '#12407f', belt: '#c3261f', trim: '#e8b43a' },
  { number: '0', route: 'POR LAS DUDAS', company: 'Transportes Ya Fue', roof: '#efe6cc', low: '#14603c', belt: '#e0a91f', trim: '#f4ead0' },
]
export const SHEET = { w: 2048, row: 512, side: 1400, front: 366, rear: 282 }
/** Metros a píxeles: 3 metros de alto entran en una fila. */
const PX = SHEET.row / 3

function bands(g: G, l: Line, x: number, w: number, y0: number) {
  const at = (m: number) => y0 + SHEET.row - m * PX
  g.fillStyle = l.roof
  g.fillRect(x, y0, w, SHEET.row)
  g.fillStyle = l.low
  g.fillRect(x, at(1.18), w, SHEET.row)
  g.fillStyle = l.belt
  g.fillRect(x, at(1.44), w, 0.24 * PX)
  g.fillRect(x, at(2.44), w, 0.1 * PX)
  g.fillStyle = l.trim
  for (const m of [1.47, 1.2, 2.47, 2.35, 0.55]) g.fillRect(x, at(m), w, 0.028 * PX)
}

/** Los cuatro ramales en una sola lámina, una fila cada uno. */
export function liverySheet(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = SHEET.w
  c.height = SHEET.row * 4
  const g = c.getContext('2d', { willReadFrequently: true })!
  LINES.forEach((l, i) => {
    const y0 = i * SHEET.row
    const at = (m: number) => y0 + SHEET.row - m * PX
    g.save()
    g.beginPath()
    g.rect(0, y0, SHEET.w, SHEET.row)
    g.clip()
    bands(g, l, 0, SHEET.w, y0)
    const mid = SHEET.side / 2
    garland(g, mid, at(0.86), 0.3 * PX)
    lettering(g, l.company, mid, at(1.32), 0.2 * PX, 420)
    for (const s of [-1, 1]) {
      lettering(g, l.number, mid + s * 154, at(0.87), 0.34 * PX, 62)
      for (const x of [300, 420, 560]) garland(g, mid + s * x, at(1.32), 0.15 * PX)
      garland(g, mid + s * 515, at(0.87), 0.36 * PX)
    }
    lettering(g, l.route, mid, at(2.4), 0.085 * PX, 500, '#ffffff', '#f3e3b0')
    const front = SHEET.side + SHEET.front / 2
    garland(g, front, at(1.32), 0.2 * PX)
    lettering(g, l.number, front + 128, at(1.02), 0.24 * PX, 60)
    const rear = SHEET.side + SHEET.front + SHEET.rear / 2
    garland(g, rear, at(0.98), 0.3 * PX)
    lettering(g, 'Lo mejor que hice fue mi vieja', rear, at(1.32), 0.12 * PX, 240)
    g.fillStyle = 'rgba(0,0,0,.35)'
    for (let x = 60; x < SHEET.side; x += 137) g.fillRect(x, at(1.18), 1, 0.7 * PX)
    g.restore()
  })
  g.fillStyle = '#fff'
  g.fillRect(SHEET.w - 6, c.height - 6, 6, 6)
  return c
}
/** Cartel iluminado de adelante: número y ramal, una fila por línea. */
export function drawSign(g: G, l: Line, x: number, y: number, w: number, h: number) {
  g.fillStyle = '#14120e'
  g.fillRect(x, y, w, h)
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillStyle = '#ffe9a8'
  g.font = `900 ${h * 0.8}px "Archivo Variable", sans-serif`
  g.fillText(l.number, x + w * 0.16, y + h * 0.54, w * 0.28)
  g.font = `700 ${h * 0.42}px "Archivo Variable", sans-serif`
  g.fillText(l.route, x + w * 0.65, y + h * 0.54, w * 0.64)
}
