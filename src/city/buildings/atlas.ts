import * as THREE from 'three'
import { seeded, type Rng } from '../../rules'
import { DECALS, RAIL, SIGNS } from './kitplan'
import { ARTS, drawArt } from './murals'

const NAMES = [
  'KIOSCO EL TROMPA', 'PIZZERÍA LA GRASITA', 'FERRETERÍA TITO', 'EMPANADAS LA CUÑADA', 'CERRADO POR FÚTBOL', 'PANCHOS XXL', 'BAR EL ÚLTIMO Y NOS VAMOS', 'MILANESAS NORMA',
  'LAVADERO EL GUANTE', 'VERDULERÍA DON CACHO', 'PELUQUERÍA RAÚL Y ALGO', 'TODO X 2 PESOS*', 'FIAMBRERÍA EL PICADO', 'PANADERÍA LA BOLA DE FRAILE', 'GOMERÍA PINCHÓ', 'ÓPTICA NI TE VEO',
  'CERRAJERÍA ABRE YA', 'FARMACIA DEL SUSTO', 'CAFÉ CON PIERNAS CRUZADAS', 'LIBRERÍA EL MACHETE', 'PARRILLA LO DE CHICHE', 'HELADERÍA DOS GUSTOS', 'ROTISERÍA HOY HAY GUISO', 'INMOBILIARIA NO SE VENDE',
]
const BLADES = ['BAR', 'KIOSCO', 'HOTEL', 'PIZZA', 'CAFÉ', 'TANGO', 'FARMACIA', 'PARRILLA']
const PAIRS = [['#7d1a16', '#f3ead2'], ['#14213d', '#f2c14e'], ['#1b4636', '#f2efe4'], ['#e8dfc8', '#7a1712'], ['#1f2226', '#ffffff'], ['#c4922a', '#1b1b1b'], ['#f0ece0', '#1d3f6e'], ['#0f5a78', '#ffffff']]
const ADS = [['PINTURAS', 'EL OMBÚ', 'cubre todo, menos la humedad'], ['YERBA', 'LA SUEGRA', 'amarga como debe ser'], ['VERMÚ', 'DOMINGO', 'desde 1931'], ['SASTRERÍA', 'TRES BOTONES', 'crédito a sola firma'], ['JABÓN', 'LA PULCRA', 'lava hasta la conciencia'], ['CIGARROS', 'EL MALEVO', 'suave, pero no tanto']]
const TAGS = ['AGUANTE', 'tomi 10', 'NO ESTACIONAR', 'LUCHO TE AMO', 'EL BARRIO', 'ROCK Y BONDI', 'VOLVÉ FLOR', 'KAZE']
const POSTERS = [['MILONGA', 'viernes 22 hs'], ['FLETES', 'EL TORTUGA'], ['CUMBIA', 'en vivo'], ['SE BUSCA', 'gato gordo'], ['CLASES DE', 'BANDONEÓN'], ['COMPRO', 'heladeras'], ['CIRCO', 'última semana'], ['VOTE', 'LISTA 8']]

/** Recorte de cada dibujo: x, y, ancho, alto en fracciones, con y desde abajo. */
export type Rect = [number, number, number, number]
const SIZE = 2048
/** Alto de la hoja de pintadas: avisos, firmas y afiches arriba, murales cuadrados abajo. */
const DECAL_H = 3584
const rect = (x: number, y: number, w: number, h: number, tall = SIZE): Rect => [x / SIZE, 1 - (y + h) / tall, w / SIZE, h / tall]
const tile = (x: number, y: number, w: number, h: number) => rect(x, y, w, h, DECAL_H)
export const SIGN_RECTS: Rect[] = [
  ...Array.from({ length: SIGNS }, (_, i) => rect((i % 2) * 1024, Math.floor(i / 2) * 128, 1024, 128)),
  ...BLADES.map((_, i) => rect(i * 256, 1536, 256, 512)),
]
export const DECAL_RECTS: Rect[] = [
  ...Array.from({ length: DECALS.ads }, (_, i) => tile((i % 4) * 512, Math.floor(i / 4) * 640, 512, 640)),
  ...Array.from({ length: DECALS.tags }, (_, i) => tile((i % 4) * 512, 1280 + Math.floor(i / 4) * 256, 512, 256)),
  tile(1024, 640, 1024, 320), tile(1024, 960, 1024, 320),
  ...POSTERS.map((_, i) => tile(i * 256, 1792, 256, 256)),
  ...Array.from({ length: ARTS }, (_, i) => tile((i % 4) * 512, 2048 + (i >> 2) * 512, 512, 512)),
]

type Pen = CanvasRenderingContext2D
function sheet(w: number, h: number, draw: (g: Pen) => void): { texture: THREE.CanvasTexture; redraw(): void } {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('Sin lienzo para los carteles')
  draw(g)
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { texture, redraw: () => { g.clearRect(0, 0, w, h); draw(g); texture.needsUpdate = true } }
}
function fitText(g: Pen, text: string, x: number, y: number, max: number, px: number, font: string) {
  g.font = `800 ${px}px ${font}`
  const w = g.measureText(text).width
  if (w > max) g.font = `800 ${(px * max) / w}px ${font}`
  g.fillText(text, x, y)
}
const at = (r: Rect, tall = SIZE) => ({ x: r[0] * SIZE, y: (1 - r[1] - r[3]) * tall, w: r[2] * SIZE, h: r[3] * tall })
const onWall = (i: number) => at(DECAL_RECTS[i], DECAL_H)
const wear = (g: Pen, rng: Rng, x: number, y: number, w: number, h: number, n: number, color: string) => { g.fillStyle = color; for (let i = 0; i < n; i++) g.fillRect(x + rng() * w, y + rng() * h, 1 + rng() * 5, 1 + rng() * 24) }

function drawSigns(g: Pen) {
  const rng = seeded(41)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  SIGN_RECTS.forEach((r, i) => {
    const { x, y, w, h } = at(r)
    const board = i < SIGNS
    const [bg, fg] = PAIRS[(i * 5 + (i >> 3)) % PAIRS.length]
    g.fillStyle = bg
    g.fillRect(x, y, w, h)
    g.strokeStyle = fg
    g.lineWidth = 3
    if (i % 3 === 0) g.strokeRect(x + 9, y + 9, w - 18, h - 18)
    g.fillStyle = fg
    const font = i % 3 === 1 ? "'Archivo Variable', sans-serif" : "'Archivo Variable', sans-serif"
    if (board) fitText(g, NAMES[i], x + w / 2, y + h / 2 + 4, w - 70, i % 3 === 1 ? 62 : 74, font)
    else { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-Math.PI / 2); fitText(g, BLADES[i - SIGNS], 0, 6, h - 60, 150, font); g.restore() }
    wear(g, rng, x, y, w, h, 60, 'rgba(60,50,40,.14)')
  })
}

function drawAd(g: Pen, i: number) {
  const { x, y, w, h } = onWall(i)
  const rng = seeded(i + 90)
  const [bg, fg] = PAIRS[(i * 3 + 1) % PAIRS.length]
  g.fillStyle = bg
  g.globalAlpha = 0.82
  g.fillRect(x + 6, y + 6, w - 12, h - 12)
  g.fillStyle = fg
  g.beginPath()
  g.arc(x + w / 2, y + h * 0.47, w * 0.24, 0, 7)
  g.fill()
  g.fillStyle = bg
  fitText(g, String.fromCharCode(65 + i * 3), x + w / 2, y + h * 0.48, 200, 190, "'Archivo Variable', sans-serif")
  g.fillStyle = fg
  fitText(g, ADS[i][0], x + w / 2, y + 76, w - 60, 88, "'Archivo Variable', sans-serif")
  fitText(g, ADS[i][1], x + w / 2, y + h * 0.77, w - 50, 104, "'Archivo Variable', sans-serif")
  fitText(g, ADS[i][2], x + w / 2, y + h * 0.91, w - 60, 40, "'Archivo Variable', sans-serif")
  g.globalAlpha = 1
  g.globalCompositeOperation = 'destination-out'
  wear(g, rng, x, y, w, h, 1500, 'rgba(0,0,0,.35)')
  for (let k = 0; k < 26; k++) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + rng() * w, y + rng() * h, 10 + rng() * 50, 8 + rng() * 30, rng() * 3, 0, 7); g.fill() }
  g.globalCompositeOperation = 'source-over'
}
function drawTag(g: Pen, i: number) {
  const { x, y, w, h } = onWall(DECALS.ads + i)
  const hue = [205, 350, 45, 320, 150, 25, 265, 185][i]
  g.save()
  g.translate(x + w / 2, y + h / 2)
  g.rotate(-0.06 + (i % 3) * 0.04)
  g.transform(1, 0, -0.18, 1, 0, 0)
  g.lineJoin = 'round'
  const px = i % 2 ? 84 : 110
  g.font = `900 ${px}px 'Archivo Variable', sans-serif`
  const k = Math.min(1, (w - 80) / g.measureText(TAGS[i]).width)
  g.scale(k, k * (i % 2 ? 1.2 : 1.6))
  if (i % 2 === 0) {
    g.lineWidth = 26; g.strokeStyle = '#111418'; g.strokeText(TAGS[i], 0, 0)
    g.lineWidth = 12; g.strokeStyle = '#ece8dc'; g.strokeText(TAGS[i], 0, 0)
    const f = g.createLinearGradient(0, -60, 0, 60)
    f.addColorStop(0, `hsl(${hue} 70% 58%)`); f.addColorStop(1, `hsl(${hue + 40} 65% 38%)`)
    g.fillStyle = f
  } else g.fillStyle = `hsl(${hue} 45% 22%)`
  g.fillText(TAGS[i], 0, 0)
  g.restore()
}
/** Afiches pegados de a cuatro, con puntas arrancadas. */
function drawPosters(g: Pen, i: number) {
  const { x, y, w, h } = onWall(DECALS.ads + DECALS.tags + DECALS.murals + i)
  const rng = seeded(i * 31 + 8)
  const [bg, fg] = PAIRS[(i * 3 + 2) % PAIRS.length]
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  for (let k = 0; k < 4; k++) {
    const [px, py] = [x + (k % 2) * (w / 2) + 5 + rng() * 5, y + (k >> 1) * (h / 2) + 4 + rng() * 6]
    g.save(); g.translate(px, py); g.rotate((rng() - 0.5) * 0.05)
    g.fillStyle = k === 2 ? fg : bg; g.fillRect(0, 0, 114, 118)
    g.fillStyle = k === 2 ? bg : fg; fitText(g, POSTERS[i][0], 57, 26, 100, 34, "'Archivo Variable', sans-serif"); fitText(g, POSTERS[i][1], 57, 100, 96, 20, "'Archivo Variable', sans-serif")
    g.beginPath(); g.arc(57, 62, 21, 0, 7); g.fill(); g.fillStyle = k === 2 ? fg : bg; g.fillRect(44, 54, 26, 5); g.fillRect(44, 65, 26, 5)
    g.restore()
  }
  g.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 16; k++) { g.fillStyle = '#000'; g.beginPath(); const [a, b, s] = [x + rng() * w, y + rng() * h, 4 + rng() * 17]; for (let j = 0; j < 6; j++) g.lineTo(a + Math.cos(j) * s * (0.4 + rng()), b + Math.sin(j) * s * (0.4 + rng())); g.fill() }
  wear(g, rng, x, y, w, h, 90, 'rgba(0,0,0,.3)')
  g.restore()
}
/** Mural: franjas, sol y siluetas de bailarines. */
function drawMural(g: Pen, i: number) {
  const { x, y, w, h } = onWall(DECALS.ads + DECALS.tags + i)
  const rng = seeded(i + 700)
  g.save()
  g.beginPath(); g.rect(x, y, w, h); g.clip()
  const colors = i ? ['#1c5d7d', '#e2b13c', '#c8452f', '#efe6cf', '#2d7a62'] : ['#c9563a', '#f0d9a0', '#244a66', '#d98a34', '#7b2f3d']
  g.fillStyle = colors[0]; g.fillRect(x, y, w, h)
  for (let k = 0; k < 16; k++) { g.fillStyle = colors[1 + (k % 4)]; g.globalAlpha = 0.85; g.beginPath(); const [a, b] = [x + (k / 15) * w * 1.1 - 40, y + h]; g.moveTo(a, b); g.lineTo(a + 60 + rng() * 60, b); g.lineTo(a + 180 * (rng() - 0.3), y + rng() * h * 0.4); g.fill() }
  g.globalAlpha = 1
  g.fillStyle = colors[1]; g.beginPath(); g.arc(x + w * 0.72, y + h * 0.4, h * 0.27, 0, 7); g.fill()
  g.fillStyle = '#16181d'
  for (const [s, o] of [[1, 0], [-1, 70]]) { const c = x + w * 0.33 + o; g.beginPath(); g.arc(c, y + 78, 24, 0, 7); g.fill(); g.beginPath(); g.moveTo(c - 26, y + 105); g.lineTo(c + 28, y + 105); g.lineTo(c + 34 * s, y + 200); g.lineTo(c + 70 * s, y + h); g.lineTo(c + 38 * s, y + h); g.lineTo(c, y + 215); g.lineTo(c - 30 * s, y + h); g.lineTo(c - 58 * s, y + h); g.fill() }
  g.restore()
}
function drawDecals(g: Pen) {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let i = 0; i < DECALS.ads; i++) drawAd(g, i)
  for (let i = 0; i < DECALS.tags; i++) drawTag(g, i)
  for (let i = 0; i < DECALS.murals; i++) drawMural(g, i)
  for (let i = 0; i < DECALS.posters; i++) drawPosters(g, i)
  for (let i = 0; i < ARTS; i++) { const { x, y, w } = onWall(DECAL_RECTS.length - ARTS + i); drawArt(g, i, x, y, w) }
}

const RAIL_PX = 512
/** Barandas de un metro de paso, blancas para teñirlas por instancia. */
function drawRails(g: Pen) {
  g.strokeStyle = g.fillStyle = '#fff'
  const row = (r: number, f: () => void) => { g.save(); g.beginPath(); g.rect(0, r * RAIL_PX, RAIL_PX, RAIL_PX); g.clip(); g.translate(0, r * RAIL_PX); f(); g.restore() }
  const bars = (n: number, w: number, y0 = 20, y1 = 500) => { for (let i = 0; i <= n; i++) g.fillRect((i / n) * RAIL_PX - w / 2, y0, w, y1 - y0) }
  row(RAIL.iron, () => {
    bars(8, 11)
    for (const y of [16, 104, 420, 486]) g.fillRect(0, y, RAIL_PX, 14)
    g.lineWidth = 9
    for (let i = 0; i < 8; i++) {
      const x = 32 + i * 64
      g.beginPath(); g.arc(x, 68, 22, 0, 7); g.stroke()
      if (i % 2) continue
      for (const s of [-1, 1]) { g.beginPath(); g.arc(x + 32, 262 + s * 58, 44, s > 0 ? 0 : Math.PI, s > 0 ? 5.2 : Math.PI + 5.2); g.stroke() }
      g.beginPath(); g.arc(x + 32, 262, 15, 0, 7); g.fill()
    }
  })
  row(RAIL.bars, () => { bars(9, 12); for (const y of [14, 470]) g.fillRect(0, y, RAIL_PX, 20) })
  row(RAIL.glass, () => { g.fillStyle = '#b4c6c4'; g.fillRect(0, 40, RAIL_PX, 440); g.fillStyle = '#eef4f2'; g.fillRect(0, 40, RAIL_PX, 10); g.fillStyle = '#70777a'; g.fillRect(0, 0, 20, RAIL_PX); g.fillRect(0, 14, RAIL_PX, 22) })
  row(RAIL.wood, () => { bars(6, 44); g.fillStyle = '#d8d8d8'; for (const y of [10, 250, 460]) g.fillRect(0, y, RAIL_PX, 38) })
}

export interface Atlas { signs: THREE.Texture; decals: THREE.Texture; rails: THREE.Texture }
/** Los textos se redibujan cuando llegan las tipografías del juego. */
export function makeAtlas(): Atlas {
  const signs = sheet(SIZE, SIZE, drawSigns)
  const decals = sheet(SIZE, DECAL_H, drawDecals)
  const rails = sheet(RAIL_PX, RAIL_PX * 4, drawRails)
  rails.texture.wrapS = THREE.RepeatWrapping
  void Promise.all(['Archivo Variable'].map((f) => document.fonts.load(`20px '${f}'`))).then(() => { signs.redraw(); decals.redraw() })
  return { signs: signs.texture, decals: decals.texture, rails: rails.texture }
}
