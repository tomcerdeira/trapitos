import { type Rng, seeded } from '../../rules'

type Pen = CanvasRenderingContext2D
/** Dibujos cuadrados que se pintan sobre cortinas metálicas y paredones. */
export const ARTS = 12
const TAU = Math.PI * 2
const TITULO = "'Archivo Variable', sans-serif"
const ARCHIVO = "'Archivo Variable', sans-serif"

const disc = (g: Pen, x: number, y: number, r: number, color: string | CanvasGradient) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const shape = (g: Pen, color: string, pts: number[]) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.fill() }
const fade = (g: Pen, a: string, b: string) => { const f = g.createLinearGradient(0, 0, 0, 1); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, 1, 1) }
/** Letras con sombra corrida y filo claro, como en un colectivo viejo. */
function lettering(g: Pen, text: string, y: number, size: number, color: string, shade: string, font = TITULO, max = 0.82) {
  g.save()
  g.translate(0.5, y)
  g.scale(1 / 512, 1 / 512) // las tipografías fallan con cuerpos menores a un píxel
  g.font = `800 ${size * 512}px ${font}`
  const k = Math.min(1, (max * 512) / g.measureText(text).width)
  g.scale(k, 1)
  g.lineJoin = 'round'
  for (let i = 7; i > 0; i--) { g.fillStyle = shade; g.fillText(text, i, i) }
  g.lineWidth = 5; g.strokeStyle = '#fff6dc'; g.strokeText(text, 0, 0)
  g.fillStyle = color; g.fillText(text, 0, 0)
  g.restore()
}
/** Voluta del fileteado: hoja que se enrosca, con filo claro. */
function scroll(g: Pen, x: number, y: number, r: number, turn: number, flip: number, color: string) {
  g.save()
  g.translate(x, y); g.rotate(turn); g.scale(r * flip, r)
  const curl = (w: number, ink: string) => {
    g.strokeStyle = ink; g.lineCap = 'round'
    for (let i = 0; i < 22; i++) { const [a, b] = [i / 22, (i + 1) / 22]; const p = (t: number) => [Math.cos(t * 5.2) * (1 - t * 0.78), Math.sin(t * 5.2) * (1 - t * 0.78)]; g.lineWidth = w * (0.35 + Math.sin(a * 3) * 0.65); g.beginPath(); g.moveTo(...(p(a) as [number, number])); g.lineTo(...(p(b) as [number, number])); g.stroke() }
  }
  curl(0.42, '#17130f'); curl(0.32, color); curl(0.09, '#fff3cf')
  g.restore()
}
function flower(g: Pen, x: number, y: number, r: number, color: string, heart: string, petals = 6) {
  for (let ring = 2; ring > 0; ring--) for (let i = 0; i < petals; i++) {
    const a = ((i + ring * 0.5) / petals) * TAU
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.globalAlpha = ring === 2 ? 0.8 : 1; g.beginPath(); g.ellipse(r * 0.42 * ring * 0.72, 0, r * 0.36 * ring * 0.72, r * 0.2 * ring, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,245,220,.55)'; g.lineWidth = r * 0.03; g.stroke(); g.restore()
  }
  disc(g, x, y, r * 0.2, heart)
}
function filete(g: Pen, bg: string, a: string, b: string, top: string, main: string, foot: string) {
  g.fillStyle = bg; g.fillRect(0, 0, 1, 1)
  g.strokeStyle = '#f0c654'; g.lineWidth = 0.012; g.strokeRect(0.04, 0.04, 0.92, 0.92)
  g.lineWidth = 0.004; g.strokeRect(0.065, 0.065, 0.87, 0.87)
  for (const s of [-1, 1]) for (const v of [-1, 1]) {
    scroll(g, 0.5 + s * 0.33, 0.5 + v * 0.33, 0.085, v > 0 ? 0.6 : -0.6, s, a)
    scroll(g, 0.5 + s * 0.2, 0.5 + v * 0.37, 0.062, v > 0 ? 2.4 : -2.4, s, b)
    scroll(g, 0.5 + s * 0.4, 0.5 + v * 0.18, 0.045, v > 0 ? 1.4 : -1.4, s, b)
  }
  flower(g, 0.5, 0.86, 0.09, '#d8443a', '#f5cf57', 5)
  flower(g, 0.5, 0.14, 0.07, '#f3efe2', '#e2a52c', 5)
  lettering(g, top, 0.31, 0.09, '#f3e7c4', '#17130f', ARCHIVO, 0.6)
  lettering(g, main, 0.49, 0.19, '#f2b632', '#7c1d14')
  lettering(g, foot, 0.66, 0.08, '#f3e7c4', '#17130f', ARCHIVO, 0.6)
}
function tango(g: Pen) {
  fade(g, '#e5532d', '#f4b13d')
  for (let i = 0; i < 18; i++) shape(g, i % 2 ? 'rgba(250,215,110,.5)' : 'rgba(180,40,40,.35)', [0.55, 0.42, 0.55 + Math.cos((i / 18) * TAU) * 1.2, 0.42 + Math.sin((i / 18) * TAU) * 1.2, 0.55 + Math.cos(((i + 1) / 18) * TAU) * 1.2, 0.42 + Math.sin(((i + 1) / 18) * TAU) * 1.2])
  disc(g, 0.55, 0.42, 0.28, '#f8e3a2')
  const ink = '#17151c'
  disc(g, 0.44, 0.24, 0.05, ink); shape(g, ink, [0.36, 0.205, 0.53, 0.19, 0.5, 0.215, 0.38, 0.235]); shape(g, ink, [0.4, 0.17, 0.48, 0.16, 0.49, 0.2, 0.4, 0.21])
  shape(g, ink, [0.38, 0.3, 0.51, 0.3, 0.52, 0.58, 0.47, 0.95, 0.4, 0.95, 0.42, 0.6, 0.33, 0.95, 0.25, 0.95, 0.36, 0.56])
  disc(g, 0.6, 0.27, 0.045, ink); disc(g, 0.645, 0.25, 0.025, ink)
  shape(g, '#b3172b', [0.55, 0.33, 0.65, 0.32, 0.63, 0.47, 0.76, 0.72, 0.6, 0.78, 0.52, 0.62, 0.55, 0.46])
  shape(g, ink, [0.6, 0.74, 0.65, 0.73, 0.67, 0.95, 0.62, 0.95]); shape(g, ink, [0.68, 0.7, 0.73, 0.68, 0.9, 0.84, 0.87, 0.88])
  g.strokeStyle = ink; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.4, 0.33); g.lineTo(0.27, 0.42); g.lineTo(0.2, 0.31); g.moveTo(0.62, 0.35); g.lineTo(0.48, 0.38); g.stroke()
}
function port(g: Pen) {
  fade(g, '#f6c766', '#e77b45')
  disc(g, 0.7, 0.3, 0.12, '#fff0bd')
  ;['#c23b2e', '#2c6ea6', '#e8b63a', '#2f8b63', '#d8683a', '#5b4a92'].forEach((c, i) => { const [x, h] = [i * 0.17, 0.2 + ((i * 7) % 4) * 0.045]; shape(g, c, [x, 0.62, x, 0.62 - h, x + 0.085, 0.57 - h, x + 0.17, 0.62 - h, x + 0.17, 0.62]); for (let k = 0; k < 4; k++) { g.fillStyle = '#1f2430'; g.fillRect(x + 0.03 + (k % 2) * 0.07, 0.6 - h + 0.03 + (k >> 1) * 0.09, 0.035, 0.05) } })
  g.fillStyle = '#1d4e77'; g.fillRect(0, 0.62, 1, 0.38)
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? 'rgba(240,190,90,.55)' : 'rgba(200,235,235,.5)'; g.fillRect(((i * 37) % 100) / 100 - 0.06, 0.65 + ((i * 13) % 33) / 100, 0.16, 0.008) }
  shape(g, '#f1ead6', [0.12, 0.7, 0.86, 0.7, 0.76, 0.86, 0.2, 0.86]); shape(g, '#c23b2e', [0.155, 0.76, 0.825, 0.76, 0.76, 0.86, 0.2, 0.86])
  shape(g, '#e9b43a', [0.3, 0.7, 0.3, 0.56, 0.52, 0.56, 0.52, 0.7]); shape(g, '#1c2430', [0.4, 0.56, 0.4, 0.42, 0.47, 0.42, 0.47, 0.56]); g.fillStyle = '#c23b2e'; g.fillRect(0.4, 0.45, 0.07, 0.035)
}
function garden(g: Pen, rng: Rng) {
  fade(g, '#123a4a', '#1f6a5f')
  for (let i = 0; i < 34; i++) { g.save(); g.translate(rng(), rng()); g.rotate(rng() * TAU); g.fillStyle = ['#2f8b63', '#8fb84a', '#0f4f44', '#48a07a'][i % 4]; g.beginPath(); g.ellipse(0.1, 0, 0.13, 0.035, 0, 0, TAU); g.fill(); g.restore() }
  ;[[0.35, 0.4, 0.3, '#e8447a'], [0.74, 0.66, 0.24, '#f0a02f'], [0.78, 0.22, 0.16, '#f4efe2'], [0.2, 0.82, 0.16, '#8a5bc4']].forEach(([x, y, r, c]) => flower(g, x as number, y as number, r as number, c as string, '#f7d451', 8))
}
function graffiti(g: Pen, text: string, a: string, b: string, back: string) {
  g.fillStyle = back; g.fillRect(0, 0, 1, 1)
  const rng = seeded(text.length * 91)
  for (let i = 0; i < 9; i++) disc(g, rng(), 0.3 + rng() * 0.45, 0.08 + rng() * 0.12, i % 2 ? 'rgba(255,255,255,.75)' : b)
  g.save(); g.translate(0.5, 0.52); g.rotate(-0.09); g.scale(1 / 512, 2.1 / 512); g.lineJoin = 'round'
  g.font = `900 190px ${TITULO}`
  g.scale(Math.min(1.4, 450 / g.measureText(text).width), 1)
  g.lineWidth = 40; g.strokeStyle = '#14151b'; g.strokeText(text, 7, 5)
  g.lineWidth = 14; g.strokeStyle = '#fbf7ea'; g.strokeText(text, 0, 0)
  const f = g.createLinearGradient(0, -70, 0, 70); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillText(text, 0, 0)
  g.restore()
  for (let i = 0; i < 7; i++) { g.fillStyle = b; g.fillRect(0.12 + rng() * 0.76, 0.62, 0.008, 0.08 + rng() * 0.24) }
}
function bandoneon(g: Pen) {
  fade(g, '#1c2b52', '#7a2b4c')
  for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(245,205,110,.7)'; g.lineWidth = 0.006; g.beginPath(); for (let x = 0; x <= 1; x += 0.05) g.lineTo(x, 0.17 + i * 0.03 + Math.sin(x * 7) * 0.05); g.stroke() }
  for (let i = 0; i < 15; i++) { const [t, x] = [i / 14, 0.27 + (i / 14) * 0.46]; const y = 0.47 - Math.sin(t * Math.PI) * 0.09; shape(g, i % 2 ? '#d9cba4' : '#a3262c', [x, y, x + 0.036, y, x + 0.036, y + 0.33, x, y + 0.33]) }
  for (const s of [0, 1]) { g.save(); g.translate(s ? 0.82 : 0.18, 0.63); g.rotate(s ? 0.2 : -0.2); g.fillStyle = '#19130f'; g.fillRect(-0.1, -0.21, 0.2, 0.42); g.strokeStyle = '#e9b84a'; g.lineWidth = 0.01; g.strokeRect(-0.08, -0.19, 0.16, 0.38); for (let k = 0; k < 15; k++) disc(g, -0.045 + (k % 3) * 0.045, -0.13 + Math.floor(k / 3) * 0.065, 0.016, '#f4ecd8'); g.restore() }
}
function mate(g: Pen) {
  fade(g, '#f3dfae', '#e79b52')
  for (let i = 0; i < 7; i++) shape(g, i % 2 ? '#d5532f' : '#2b8a86', [0, i * 0.17 - 0.1, 1, i * 0.17 - 0.32, 1, i * 0.17 - 0.24, 0, i * 0.17 - 0.02])
  g.fillStyle = '#5a2f1c'; g.beginPath(); g.ellipse(0.42, 0.64, 0.2, 0.24, 0, 0, TAU); g.fill(); g.fillStyle = '#8b4c2b'; g.beginPath(); g.ellipse(0.36, 0.6, 0.08, 0.15, 0.2, 0, TAU); g.fill()
  g.fillStyle = '#d6d9d8'; g.fillRect(0.27, 0.4, 0.3, 0.06); g.fillStyle = '#6f9a3c'; g.beginPath(); g.ellipse(0.42, 0.4, 0.14, 0.035, 0, 0, TAU); g.fill()
  g.strokeStyle = '#e9ecea'; g.lineWidth = 0.03; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.44, 0.42); g.lineTo(0.56, 0.16); g.lineTo(0.64, 0.13); g.stroke()
  g.fillStyle = '#1f5a86'; g.fillRect(0.72, 0.34, 0.16, 0.52); g.fillStyle = '#e8e6da'; g.fillRect(0.74, 0.24, 0.12, 0.1); g.fillStyle = '#f0b532'; g.fillRect(0.72, 0.52, 0.16, 0.09)
}
function cat(g: Pen) {
  fade(g, '#1a2458', '#55418f')
  disc(g, 0.66, 0.32, 0.22, '#f7e6a4')
  for (let i = 0; i < 40; i++) disc(g, ((i * 61) % 100) / 100, ((i * 29) % 60) / 100, 0.004 + (i % 3) * 0.002, '#fdf6d8')
  const ink = '#0d0e18'
  g.fillStyle = ink; g.beginPath(); g.ellipse(0.55, 0.6, 0.12, 0.2, 0, 0, TAU); g.fill(); disc(g, 0.55, 0.37, 0.085, ink); shape(g, ink, [0.47, 0.35, 0.47, 0.24, 0.54, 0.3]); shape(g, ink, [0.56, 0.3, 0.63, 0.24, 0.63, 0.35])
  g.strokeStyle = ink; g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.63, 0.74); g.bezierCurveTo(0.86, 0.8, 0.76, 0.52, 0.9, 0.5); g.stroke()
  disc(g, 0.52, 0.365, 0.014, '#ffd84d'); disc(g, 0.58, 0.365, 0.014, '#ffd84d')
  shape(g, '#b3432f', [0, 0.82, 0.5, 0.74, 1, 0.82, 1, 1, 0, 1]); for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(40,10,20,.35)'; g.fillRect(i / 12, 0.78, 0.012, 0.22) }
}
function waves(g: Pen) {
  g.fillStyle = '#f2ead6'; g.fillRect(0, 0, 1, 1)
  ;['#e2562f', '#f0b13a', '#2b8d8a', '#21466f', '#d9447a'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 0.075; g.beginPath(); for (let x = -0.1; x <= 1.1; x += 0.04) g.lineTo(x, 0.2 + i * 0.13 + Math.sin(x * 6 + i * 0.5) * 0.11); g.stroke() })
  disc(g, 0.2, 0.16, 0.09, '#e2562f'); disc(g, 0.85, 0.86, 0.11, '#21466f')
}
function bus(g: Pen) {
  g.fillStyle = '#efe3c3'; g.fillRect(0, 0, 1, 1)
  g.fillStyle = '#c3202c'; g.beginPath(); g.roundRect(0.1, 0.1, 0.8, 0.76, 0.1); g.fill()
  g.fillStyle = '#f3ede0'; g.fillRect(0.1, 0.52, 0.8, 0.1); g.fillStyle = '#23323d'; g.beginPath(); g.roundRect(0.16, 0.25, 0.68, 0.25, 0.04); g.fill(); shape(g, 'rgba(255,255,255,.25)', [0.25, 0.25, 0.4, 0.25, 0.3, 0.5, 0.18, 0.5])
  g.fillStyle = '#111'; g.fillRect(0.28, 0.13, 0.44, 0.1); lettering(g, 'AL FONDO', 0.182, 0.075, '#ffd24a', '#111', ARCHIVO, 0.4)
  for (const s of [-1, 1]) { disc(g, 0.5 + s * 0.29, 0.71, 0.06, '#fff2c0'); scroll(g, 0.5 + s * 0.13, 0.71, 0.05, 0, s, '#f0c654'); g.fillStyle = '#16171a'; g.fillRect(0.5 + s * 0.27 - 0.07, 0.86, 0.14, 0.09) }
  lettering(g, 'HAY LUGAR', 0.572, 0.08, '#c3202c', '#e7d9b5', ARCHIVO, 0.6)
}
function ball(g: Pen) {
  g.fillStyle = '#7db6dc'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#f7f4ea'; g.fillRect(0, 0.33, 1, 0.34)
  disc(g, 0.5, 0.42, 0.24, '#fbfaf4')
  g.strokeStyle = '#1d2026'; g.lineWidth = 0.012; g.beginPath(); g.arc(0.5, 0.42, 0.24, 0, TAU); g.stroke()
  const penta = (x: number, y: number, r: number, t: number) => shape(g, '#1d2026', Array.from({ length: 10 }, (_, i) => (i % 2 ? y + Math.sin(t + ((i >> 1) / 5) * TAU) * r : x + Math.cos(t + ((i >> 1) / 5) * TAU) * r)))
  penta(0.5, 0.42, 0.08, -Math.PI / 2)
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU; penta(0.5 + Math.cos(a) * 0.19, 0.42 + Math.sin(a) * 0.19, 0.045, a); g.beginPath(); g.moveTo(0.5 + Math.cos(a) * 0.08, 0.42 + Math.sin(a) * 0.08); g.lineTo(0.5 + Math.cos(a) * 0.15, 0.42 + Math.sin(a) * 0.15); g.stroke() }
  lettering(g, 'EL POTRERO', 0.82, 0.15, '#f2b632', '#1d2026')
}

const DRAW: ((g: Pen, rng: Rng) => void)[] = [
  (g) => filete(g, '#14233f', '#c9352b', '#3f9a6c', 'ALMACÉN', 'EL RAYO', 'desde siempre'), tango, port, (g) => graffiti(g, 'AGUANTE', '#ffd84d', '#e2562f', '#2b6f8f'),
  (g) => filete(g, '#6d1518', '#2f8fb0', '#e6a62f', 'TALLER', 'LA FLOR', 'se arregla todo'), garden, bandoneon, mate,
  cat, (g) => graffiti(g, 'BARRIO', '#8be0d2', '#7b3fa0', '#e9b43a'), bus, (g, rng) => (rng() < 0.5 ? waves(g) : ball(g)),
]
/** Dibuja el motivo `i` en un cuadrado de lado `s`, gastado por el sol y los roces. */
export function drawArt(g: Pen, i: number, x: number, y: number, s: number) {
  const rng = seeded(i * 77 + 5)
  g.save()
  g.beginPath(); g.rect(x, y, s, s); g.clip()
  g.translate(x, y); g.scale(s, s)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  DRAW[i](g, rng)
  g.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 420; k++) { g.fillStyle = `rgba(0,0,0,${0.12 + rng() * 0.4})`; const low = rng() ** 0.5; g.fillRect(rng(), low, 0.002 + rng() * 0.012, 0.002 + rng() * 0.02) }
  g.restore()
}
/** Hojas de cuatro motivos para la textura de superficies. */
export async function artSheets(size: number, count: number): Promise<ImageBitmap[]> {
  await Promise.all(['Archivo Variable'].map((f) => document.fonts.load(`20px '${f}'`)))
  return Promise.all(Array.from({ length: count }, (_, l) => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d')
    if (!g) throw new Error('Sin lienzo para los murales')
    for (let k = 0; k < 4; k++) drawArt(g, l * 4 + k, (k % 2) * size * 0.5, (k >> 1) * size * 0.5, size * 0.5)
    return createImageBitmap(c)
  }))
}
