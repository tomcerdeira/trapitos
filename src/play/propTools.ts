import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { type Cell, type Kind, Soup } from '../cars/soup'
import { shareUniforms } from '../core/uniforms'
import { seeded } from '../rules'

export const ink = '#1f2532', red = '#a3283a', cream = '#ece2cc', gold = '#c4983f', sky = '#79aed2'

export type P3 = readonly [number, number, number]
export type Place = readonly [x: number, y: number, z: number, rx?: number, ry?: number, rz?: number]
export type Sheet = (u: number, v: number) => P3
/** `see`: 0 solid, 1 invisible. `move`: how the wind or the heat moves the piece in the shader. */
export interface Stuff { color: string; rough: number; metal: number; see: number; move: Kind; picture?: Picture }
export const MOVE = { flag: 1, hem: 2, banner: 3, ember: 4 } as const

export const stuff = (color: string, rough = 0.75, metal = 0, more: Partial<Stuff> = {}): Stuff => ({ color, rough, metal, see: 0, move: 0, ...more })
export const printed = (picture: Picture, color = '#ffffff', rough = 0.8, more: Partial<Stuff> = {}): Stuff => stuff(color, rough, 0, { picture, ...more })
export const V = (p: P3) => new THREE.Vector3(...p)

type G = CanvasRenderingContext2D
type Drawing = readonly [x: number, y: number, w: number, h: number]
type Picture = keyof typeof PICTURES
const SHEET = [2048, 1024] as const
const PICTURES = {
  boca: [0, 0, 448, 352], argentina: [448, 0, 512, 320], pancarta: [960, 0, 1016, 176], bufanda: [960, 176, 768, 72],
  placa: [960, 248, 256, 72], soda: [1216, 248, 128, 72], vino: [1344, 248, 128, 72], canal: [1472, 248, 96, 72],
  cartelBache: [0, 352, 352, 256], cartelCalle: [352, 352, 352, 256], garage: [704, 352, 256, 288], planilla: [960, 352, 224, 288], pizarra: [1184, 352, 256, 320],
  reloj: [1440, 352, 160, 160], disco: [1600, 352, 160, 160], cuero: [1440, 512, 256, 256], ceniza: [1696, 512, 256, 128],
  madera: [0, 640, 256, 256], tela: [256, 640, 256, 256], cuadros: [512, 640, 256, 256], encaje: [768, 640, 256, 128], pan: [768, 768, 192, 128], carne: [1024, 672, 160, 160], paja: [1184, 672, 256, 256],
} as const satisfies Record<string, Drawing>

const fill = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
const disc = (g: G, c: string, x: number, y: number, r: number, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill() }
const stroke = (g: G, c: string, wide: number, points: readonly (readonly [number, number])[]) => {
  g.strokeStyle = c; g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'
  g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.stroke()
}
const print = (g: G, text: string, x: number, y: number, size: number, c: string, max: number, weight = 900) => {
  g.font = `${weight} ${size}px "Archivo Variable", sans-serif`
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c
  g.fillText(text, x, y, max)
}
function specks(g: G, w: number, h: number, colors: readonly string[], n: number, size: number, seed: number, alpha = 0.3) {
  const r = seeded(seed)
  g.save(); g.globalAlpha = alpha
  for (let i = 0; i < n; i++) disc(g, colors[i % colors.length], r() * w, r() * h, size * (0.3 + r()), size * (0.3 + r()))
  g.restore()
}
/** Letters by hand: each one leans, jumps and gets a second brush pass. */
function brushed(g: G, text: string, x: number, y: number, size: number, c: string, max: number) {
  const r = seeded(text.length * 31 + size)
  g.font = `800 ${size}px "Archivo Variable", sans-serif`
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const wide = [...text].map((q) => g.measureText(q).width * 1.03), total = wide.reduce((a, b) => a + b, 0), k = Math.min(1, max / total)
  let at = x - total * k / 2
  for (const [i, q] of [...text].entries()) {
    g.save()
    g.translate(at + wide[i] * k / 2, y + (r() - 0.5) * size * 0.1); g.rotate((r() - 0.5) * 0.12); g.scale(k, 1 + (r() - 0.5) * 0.1)
    g.fillStyle = g.strokeStyle = c; g.lineWidth = size * 0.045; g.lineJoin = 'round'
    g.fillText(q, 0, 0); g.globalAlpha = 0.75; g.strokeText(q, (r() - 0.5) * size * 0.05, size * 0.02)
    g.restore()
    at += wide[i] * k
  }
}
function cardboard(g: G, w: number, h: number, base: string, seed: number) {
  fill(g, base, 0, 0, w, h)
  for (let y = 0; y < h; y += 7) fill(g, 'rgba(90,60,30,.07)', 0, y, w, 2)
  specks(g, w, h, ['#6d4c2c', '#fff4dc'], 90, 14, seed, 0.09)
  stroke(g, 'rgba(70,45,20,.35)', 5, [[2, 2], [w - 2, 2], [w - 2, h - 2], [2, h - 2], [2, 2]])
}
function laBoca(g: G, w: number, h: number) {
  const s = g.createLinearGradient(0, 0, 0, h * 0.6); s.addColorStop(0, '#6f9fc0'); s.addColorStop(1, '#e6d5b4')
  g.fillStyle = s; g.fillRect(0, 0, w, h)
  specks(g, w, h * 0.3, ['#f7efdc', '#dfe7ea'], 60, 26, 4, 0.4)
  const houses = ['#c98a2b', '#a63d2c', '#2f7c78', '#d9b649', '#3d5f94', '#b85a34']
  houses.forEach((c, i) => {
    const x = i * w / 6 - 4, top = h * (0.27 + 0.07 * ((i * 5) % 3)), wide = w / 6 + 6
    fill(g, c, x, top, wide, h * 0.72 - top)
    for (let k = 0; k < 16; k++) fill(g, k % 2 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.12)', x + k * wide / 16, top, wide / 32, h * 0.72 - top)
    fill(g, '#5b3b2a', x, top - 6, wide, 8)
    for (const y of [top + 26, top + 78]) for (const d of [0.16, 0.58]) {
      fill(g, ['#e8dcc0', '#23484e', '#e2b13f'][(i + (d > 0.5 ? 1 : 0)) % 3], x + wide * d - 3, y - 3, 24, 36)
      fill(g, '#27303a', x + wide * d + 2, y + 2, 14, 26)
    }
    stroke(g, '#2d3138', 3, [[x + 5, top + 68], [x + wide - 8, top + 68]])
  })
  fill(g, '#b9a88c', 0, h * 0.72, w, h * 0.28)
  for (let i = 0; i < 40; i++) stroke(g, i % 2 ? 'rgba(90,75,60,.35)' : 'rgba(255,240,210,.4)', 4, [[(i * 83) % w, h * (0.74 + (i % 9) * 0.03)], [(i * 83) % w + 44, h * (0.745 + (i % 9) * 0.03)]])
  for (const [x, c] of [[0.42, '#1d2029'], [0.47, '#a02334']] as const) { disc(g, '#5a3a28', w * x, h * 0.63, 7); fill(g, c, w * x - 8, h * 0.65, 17, 44); stroke(g, c, 7, [[w * x, h * 0.76], [w * x + (x < 0.45 ? -12 : 14), h * 0.88]]) }
  specks(g, w, h, houses, 420, 7, 9, 0.28)
  specks(g, w, h, ['#fff6df', '#2a3340'], 260, 5, 12, 0.2)
}
function argentina(g: G, w: number, h: number) {
  for (const [i, c] of ['#79aed8', '#f3f1ea', '#79aed8'].entries()) fill(g, c, 0, i * h / 3, w, h / 3 + 1)
  const [x, y] = [w / 2, h / 2]
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, [c, s] = [Math.cos(a), Math.sin(a)], bend = i % 2 ? 3.5 : 0
    stroke(g, i % 2 ? '#d99f2b' : '#c98a1c', 3.4, [[x + c * 20, y + s * 20], [x + c * 32 - s * bend, y + s * 32 + c * bend], [x + c * 44, y + s * 44]])
  }
  disc(g, '#b77b1b', x, y, 23); disc(g, '#e5b03a', x, y, 21)
  for (const d of [-7, 7]) { disc(g, '#7d5212', x + d, y - 4, 2.6, 1.8); stroke(g, '#9a681a', 1.8, [[x + d - 4, y - 9], [x + d + 4, y - 9]]) }
  stroke(g, '#9a681a', 2, [[x, y - 5], [x - 2, y + 4], [x + 2, y + 4]]); stroke(g, '#7d5212', 2, [[x - 6, y + 10], [x + 6, y + 10]])
  threads(g, w, h, 0.05)
}
function threads(g: G, w: number, h: number, k: number) {
  for (let x = 0; x < w; x += 4) fill(g, `rgba(40,30,20,${k})`, x, 0, 1.5, h)
  for (let y = 0; y < h; y += 4) fill(g, `rgba(255,255,255,${k * 1.6})`, 0, y, w, 1.5)
}
function wood(g: G, w: number, h: number) {
  fill(g, '#e0d6c8', 0, 0, w, h)
  const r = seeded(21)
  for (let i = 0; i < 150; i++) {
    const y = r() * h, bend = 5 + r() * 9
    g.globalAlpha = 0.12 + r() * 0.3
    stroke(g, i % 3 ? '#7f6a55' : '#fffaf0', 0.6 + r() * 2, Array.from({ length: 9 }, (_, k): [number, number] => [k * w / 8, y + Math.sin(k * 0.8 + y * 0.03) * bend]))
  }
  g.globalAlpha = 1
}
function clockFace(g: G, w: number) {
  const c = w / 2
  fill(g, '#efe6d0', 0, 0, w, w)
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 66 : 61; stroke(g, '#2a231c', i % 5 ? 1.5 : 4, [[c + Math.cos(a) * r, c + Math.sin(a) * r], [c + Math.cos(a) * 71, c + Math.sin(a) * 71]]) }
  ;['XII', 'III', 'VI', 'IX'].forEach((n, i) => print(g, n, c + [0, 46, 0, -46][i], c + [-46, 0, 46, 0][i], 20, '#2a231c', 40, 600))
  stroke(g, '#1c1916', 6, [[c, c], [c - 24, c - 18]]); stroke(g, '#1c1916', 4, [[c, c], [c + 14, c - 48]]); disc(g, '#1c1916', c, c, 6)
}
function lace(g: G, w: number, h: number) {
  fill(g, '#f6f1e6', 0, 0, w, h)
  for (let i = 0; i < 8; i++) {
    const x = 16 + i * 32
    for (let k = 0; k < 8; k++) disc(g, '#d6cdbd', x + Math.cos(k * 0.785) * 10, h * 0.42 + Math.sin(k * 0.785) * 10, 3)
    disc(g, '#cfc5b3', x, h * 0.42, 3.4)
    for (let k = 0; k < 5; k++) disc(g, '#dcd4c5', x - 13 + k * 6.5, h * 0.82 + Math.sin(k * 0.78) * 9, 2.4)
    disc(g, '#d2c8b7', x + 16, h * 0.18, 4); disc(g, '#d2c8b7', x + 16, h * 0.64, 4)
  }
}
function form(g: G, w: number, h: number) {
  fill(g, '#f1eee4', 0, 0, w, h)
  print(g, 'ACTA DE INSPECCIÓN', w / 2, 24, 18, '#23282f', w - 20)
  stroke(g, '#23282f', 2, [[14, 40], [w - 14, 40]])
  for (let i = 0; i < 11; i++) { stroke(g, '#8f938f', 1.4, [[16, 66 + i * 18], [w - 16, 66 + i * 18]]); if (i < 7) stroke(g, '#2b4b8d', 2.2, Array.from({ length: 12 }, (_, k): [number, number] => [20 + k * (7 + i % 3 * 3), 60 + i * 18 + Math.sin(k * 2.3 + i) * 4])) }
}
function noParking(g: G, w: number, h: number) {
  fill(g, '#f0ede2', 0, 0, w, h)
  stroke(g, '#1c2230', 7, [[9, 9], [w - 9, 9], [w - 9, h - 9], [9, h - 9], [9, 9]])
  print(g, 'GARAGE', w / 2, 43, 48, '#1c2230', w - 40)
  g.lineWidth = 17; g.strokeStyle = '#b5222c'; g.beginPath(); g.arc(w / 2, 142, 56, 0, 7); g.stroke()
  print(g, 'E', w / 2, 146, 86, '#1c2230', 90)
  stroke(g, '#b5222c', 15, [[w / 2 - 38, 104], [w / 2 + 38, 180]])
  print(g, 'NO ESTACIONAR', w / 2, 230, 31, '#b5222c', w - 36)
  print(g, 'ENTRADA Y SALIDA DE VEHÍCULOS', w / 2, 260, 14, '#1c2230', w - 36, 700)
  specks(g, w, h, ['#7b5a3a', '#5d5a52'], 46, 9, 6, 0.12)
}
const DRAW: Record<Picture, (g: G, w: number, h: number) => void> = {
  boca: laBoca, argentina, garage: noParking, planilla: form, madera: wood, encaje: lace,
  pancarta(g, w, h) {
    fill(g, '#ece7db', 0, 0, w, h); threads(g, w, h, 0.04)
    brushed(g, 'EL BARRIO QUIERE EL SEMÁFORO', w / 2, h * 0.42, 74, '#23293a', w - 70)
    brushed(g, 'VECINOS DE LA CUADRA', w / 2, h * 0.8, 40, '#a3282f', w - 400)
    for (const x of [80, w - 80]) for (const [i, c] of ['#b3322f', '#d7a02d', '#3b8a52'].entries()) disc(g, c, x + (i - 1) * 30, h * 0.8, 12)
  },
  bufanda(g, w, h) {
    for (let i = 0; i < 12; i++) fill(g, i % 2 ? '#efe9de' : '#a92334', i * w / 12, 0, w / 12 + 1, h)
    fill(g, '#a92334', w * 0.2, 0, w * 0.6, h); print(g, 'DALE CAMPEÓN', w / 2, h / 2 + 3, 54, '#f2ece0', w * 0.56); threads(g, w, h, 0.11)
  },
  placa(g, w, h) { fill(g, '#d6c08a', 0, 0, w, h); stroke(g, '#5c4a22', 3, [[6, 6], [w - 6, 6], [w - 6, h - 6], [6, h - 6], [6, 6]]); print(g, 'CAMPEONES', w / 2, 26, 27, '#3b2f16', w - 30); print(g, 'DEL BARRIO', w / 2, 51, 18, '#3b2f16', w - 60, 700) },
  soda(g, w, h) { fill(g, '#ece4d0', 0, 0, w, h); fill(g, '#22557a', 0, 0, w, 13); fill(g, '#22557a', 0, h - 13, w, 13); print(g, 'SODA', w / 2, h / 2 + 1, 38, '#a3282f', w - 16) },
  vino(g, w, h) { fill(g, '#ece2c8', 0, 0, w, h); print(g, 'DON TITO', w / 2, 26, 24, '#5a1826', w - 14); print(g, 'TINTO', w / 2, 52, 16, '#3a332b', w - 30, 600) },
  canal(g, w, h) { fill(g, '#2a4f86', 0, 0, w, h); print(g, 'TV', w / 2, 25, 34, '#f4f0e6', w - 10); fill(g, '#c23b33', 0, 45, w, 27); print(g, 'CUADRA', w / 2, 60, 19, '#f4f0e6', w - 10) },
  cartelBache(g, w, h) { cardboard(g, w, h, '#c19a68', 3); brushed(g, 'BASTA', w / 2, h * 0.3, 92, '#1f2126', w - 40); brushed(g, 'DE BACHES', w / 2, h * 0.7, 66, '#9e2229', w - 34); stroke(g, '#9e2229', 7, [[50, h * 0.9], [w * 0.5, h * 0.88], [w - 46, h * 0.905]]) },
  cartelCalle(g, w, h) { cardboard(g, w, h, '#e4dcc8', 5); brushed(g, 'LA CALLE', w / 2, h * 0.25, 70, '#1d3f70', w - 40); brushed(g, 'ES DE', w / 2, h * 0.51, 54, '#1f2126', w - 120); brushed(g, 'TODOS', w / 2, h * 0.79, 78, '#a3282f', w - 40) },
  pizarra(g, w, h) {
    fill(g, '#262b29', 0, 0, w, h); specks(g, w, h, ['#59605c', '#1b1f1d'], 60, 30, 8, 0.14)
    brushed(g, 'PARRILLA', w / 2, 38, 44, '#efe9d8', w - 40)
    ;['CHORIPÁN', 'VACÍO', 'BONDIOLA', 'MORCIPÁN'].forEach((t, i) => brushed(g, t, w / 2, 106 + i * 44, 31, i % 2 ? '#e6c46a' : '#efe9d8', w - 60))
    brushed(g, 'CON CHIMI', w / 2, h - 34, 28, '#8fbf86', w - 80)
  },
  reloj: clockFace,
  disco(g, w) { const c = w / 2; fill(g, '#17171a', 0, 0, w, w); for (let r = 30; r < 78; r += 3) { g.strokeStyle = r % 2 ? '#2b2b30' : '#101013'; g.lineWidth = 1.3; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke() } disc(g, '#8f2a2c', c, c, 26); disc(g, '#d9c48c', c, c, 5); print(g, 'TANGO', c, c - 13, 11, '#e9d9ab', 44) },
  cuero(g, w, h) { fill(g, '#ded8d0', 0, 0, w, h); specks(g, w, h, ['#6d6157', '#ffffff'], 1500, 3, 14, 0.2) },
  ceniza(g, w, h) { fill(g, '#6d6863', 0, 0, w, h); specks(g, w, h, ['#c9c4bb', '#2b2724', '#8e8780', '#e2ded6'], 900, 6, 15, 0.5) },
  tela(g, w, h) { fill(g, '#efebe4', 0, 0, w, h); threads(g, w, h, 0.13); specks(g, w, h, ['#8b8274', '#ffffff'], 50, 30, 16, 0.08) },
  cuadros(g, w, h) { fill(g, '#efe8da', 0, 0, w, h); for (let i = 0; i < 8; i++) { fill(g, 'rgba(160,38,44,.55)', i * w / 8, 0, w / 16, h); fill(g, 'rgba(160,38,44,.55)', 0, i * h / 8, w, h / 16) } threads(g, w, h, 0.07) },
  pan(g, w, h) {
    const s = g.createLinearGradient(0, 0, 0, h); for (const [k, c] of [[0, '#a8692c'], [0.35, '#c88a43'], [0.55, '#d9a660'], [1, '#e8cf9f']] as const) s.addColorStop(k, c)
    g.fillStyle = s; g.fillRect(0, 0, w, h); specks(g, w, h, ['#7f4717', '#f3dcae', '#b9772f'], 420, 5, 17, 0.28)
  },
  carne(g, w, h) { fill(g, '#8a4128', 0, 0, w, h); specks(g, w, h, ['#5b2415', '#b9694a', '#d79a78', '#3b1a12'], 520, 6, 18, 0.4); for (let i = 0; i < 6; i++) stroke(g, 'rgba(30,14,10,.7)', 7, [[i * 30 - 10, 0], [i * 30 + 16, h]]) },
  paja(g, w, h) { fill(g, '#c9a566', 0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const on = (x + y) / 16 % 2; fill(g, on ? '#dcbb7e' : '#a98548', x + 1, y + 1, on ? 14 : 13, on ? 13 : 14); fill(g, 'rgba(70,45,15,.35)', x, y, 16, 1.5) } },
}
function drawSheet(g: G) {
  fill(g, '#fff', 0, 0, ...SHEET)
  for (const name of Object.keys(PICTURES) as Picture[]) {
    const [x, y, w, h] = PICTURES[name]
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y)
    DRAW[name](g, w, h)
    g.restore()
  }
}

const WOBBLE = /* glsl */ `
float propHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float propNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(propHash(i), propHash(i + vec3(1, 0, 0)), f.x), mix(propHash(i + vec3(0, 1, 0)), propHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(propHash(i + vec3(0, 0, 1)), propHash(i + vec3(1, 0, 1)), f.x), mix(propHash(i + vec3(0, 1, 1)), propHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`
const SWAY = /* glsl */ `
float propSlope = 0.0;
float propMove = floor(aMat.w * 10.0 + 0.5);
vec3 propShift = vec3(0.0);
if (propMove == 1.0) {
  float far = abs(position.x), phase = far * 6.2 - uTime * 6.5 + position.y * 1.3 + modelMatrix[3].x;
  propShift.z = 0.1 * far * sin(phase);
  propSlope = sign(position.x) * (0.1 * sin(phase) + 0.62 * far * cos(phase));
} else if (propMove == 2.0) {
  float low = clamp(0.95 - position.y, 0.0, 1.0);
  propShift = normal * 0.02 * low * sin(uTime * 1.9 + position.x * 5.0 + position.z * 4.0);
} else if (propMove == 3.0) {
  float free = max(0.0, 1.0 - position.x * position.x / 1.96), phase = position.x * 4.2 - uTime * 3.1 + position.y * 1.7;
  propShift.z = 0.055 * free * sin(phase);
  propSlope = 0.23 * free * cos(phase);
}`
const SKIN = /* glsl */ `
float propGrain = propNoise(vSpot * 9.0) * 0.6 + propNoise(vSpot * 47.0) * 0.4;
diffuseColor.rgb *= 0.87 + 0.26 * propGrain;`
const HEAT = /* glsl */ `
if (vMat.w > 0.35) totalEmissiveRadiance += vec3(1.0, 0.2, 0.03) * (0.25 + 2.6 * smoothstep(0.42, 0.75, propNoise(vSpot * 26.0 + vec3(0.0, uTime * 0.35, 0.0))));`

const sheet: { texture: THREE.CanvasTexture | null; material: THREE.MeshStandardMaterial | null } = { texture: null, material: null }

function texture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = SHEET[0]
  canvas.height = SHEET[1]
  const g = canvas.getContext('2d')!
  drawSheet(g)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  void document.fonts.load('900 20px "Archivo Variable"').then(() => { drawSheet(g); t.needsUpdate = true })
  return t
}

/** One material for every prop: it outlives each scene, so a second visit compiles nothing. */
export function propMaterial(): THREE.MeshStandardMaterial {
  if (sheet.material) return sheet.material
  const m = new THREE.MeshStandardMaterial({ map: sheet.texture ??= texture(), vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec3 vSpot; uniform float uTime;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${SWAY}\nobjectNormal = normalize(objectNormal - vec3(propSlope * sign(objectNormal.z), 0.0, 0.0));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += propShift; vMat = aMat; vSpot = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vMat; varying vec3 vSpot; uniform float uTime;\n${WOBBLE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.y + (propGrain - 0.5) * 0.14, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', HEAT)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a *= 1.0 - vMat.x;')
  }
  m.customProgramCacheKey = () => 'escenas-objetos'
  return sheet.material = m
}

const cellOf = ([x, y, w, h]: Drawing): Cell => [(x + 1) / SHEET[0], 1 - (y + h - 1) / SHEET[1], (w - 2) / SHEET[0], (h - 2) / SHEET[1]]
const curve = (points: readonly P3[], closed = false) => new THREE.CatmullRomCurve3(points.map(V), closed)

/** Flattens the outline into its own box, so a picture fills it once. */
function fit(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y))
  return g
}

/** A curved surface from u and v. The normals come from the function itself, so closed shapes show no seam. */
function surface(at: Sheet, nu: number, nv: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = []
  const e = 1e-3
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv
    const du = V(at(u + e, v)).sub(V(at(u - e, v))), dv = V(at(u, Math.min(1, v + e))).sub(V(at(u, Math.max(0, v - e))))
    pos.push(...at(u, v))
    nor.push(...du.cross(dv).normalize().toArray())
    uv.push(u, v)
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; index.push(a, a + 1, b, a + 1, b + 1, b) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g.setIndex(index)
}

export class Parts {
  readonly soup = new Soup()
  private base = new THREE.Matrix4()

  /** `detail` scales the sides and steps of every round shape: 1 for things seen up close. */
  constructor(private detail: number) {}
  private sides(n: number, least = 3) { return n <= least ? n : Math.max(least, Math.round(n * this.detail)) }

  put(s: Stuff, g: THREE.BufferGeometry, [x, y, z, rx = 0, ry = 0, rz = 0]: Place = [0, 0, 0]): this {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.base)
    const look = { color: s.color, rough: s.rough, metal: s.metal, paint: s.see, kind: s.move }
    this.soup.add(g, look, m, s.picture ? cellOf(PICTURES[s.picture]) : undefined)
    g.dispose()
    return this
  }
  /** Everything built inside `build` moves and turns together. */
  at([x, y, z, rx = 0, ry = 0, rz = 0]: Place, build: () => void, scale = 1): this {
    const before = this.base.clone()
    this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3().setScalar(scale)))
    build()
    this.base.copy(before)
    return this
  }
  box(s: Stuff, w: number, h: number, d: number, at?: Place, round = Math.min(w, h, d) * 0.12, steps = 1): this {
    if (this.detail <= 0.5 && Math.max(w, h, d) < 0.2 || round < 0.0025) return this.put(s, new THREE.BoxGeometry(w, h, d), at)
    return this.put(s, new RoundedBoxGeometry(w, h, d, this.detail < 1 ? 1 : steps, Math.min(round, Math.min(w, h, d) * 0.499)), at)
  }
  bar(s: Stuff, a: P3, b: P3, r: number, r2 = r, sides = 10): this {
    const from = V(a), way = V(b).sub(from), l = way.length()
    const g = new THREE.CylinderGeometry(r2, r, l, this.sides(sides, 5), 1, r < 0.004).translate(0, l / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(l)))
    return this.put(s, g, [...a])
  }
  /** `profile`: radius and height, bottom to top. Repeat a point to keep a hard edge. */
  lathe(s: Stuff, profile: readonly (readonly [number, number])[], at?: Place, sides = 24): this {
    return this.put(s, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), this.sides(sides, 8)), at)
  }
  tube(s: Stuff, points: readonly P3[], r: number, at?: Place, steps = points.length * 5, sides = 8, closed = false): this {
    return this.put(s, new THREE.TubeGeometry(curve(points, closed), this.sides(steps, points.length), r, this.sides(sides, 5), closed), at)
  }
  ring(s: Stuff, radius: number, r: number, at?: Place, sides = 28): this {
    return this.put(s, new THREE.TorusGeometry(radius, r, this.sides(7, 4), this.sides(sides, 10)), at)
  }
  ball(s: Stuff, rx: number, ry = rx, rz = rx, at?: Place, sides = 16): this {
    return this.put(s, new THREE.SphereGeometry(1, this.sides(sides, 7), Math.ceil(this.sides(sides, 7) * 0.65)).scale(rx, ry, rz), at)
  }
  cut(s: Stuff, outline: THREE.Shape, depth: number, bevel: number, at?: Place, detail = 10): this {
    const g = new THREE.ExtrudeGeometry(outline, { depth: Math.max(1e-4, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: this.detail < 1 ? 1 : 2, curveSegments: detail })
    return this.put(s, fit(g.translate(0, 0, bevel - depth / 2)), at)
  }
  sheet(s: Stuff, form: Sheet, nu: number, nv: number, at?: Place): this { return this.put(s, surface(form, this.sides(nu), this.sides(nv)), at) }
  /** A flat picture that looks to +z. */
  card(s: Stuff, w: number, h: number, at?: Place): this { return this.put(s, new THREE.PlaneGeometry(w, h), at) }
  /** A flat strap along a path, `w` wide, with its flat side to `face`. */
  strap(s: Stuff, points: readonly P3[], w: number, face: P3, at?: Place, steps = points.length * 5): this {
    const path = curve(points), out = V(face), side = new THREE.Vector3()
    return this.sheet(s, (u, v) => {
      const k = Math.min(1, Math.max(0, v)), p = path.getPoint(k)
      side.crossVectors(path.getTangent(k), out).normalize().multiplyScalar((u - 0.5) * w)
      return [p.x + side.x, p.y + side.y, p.z + side.z]
    }, 1, steps, at)
  }
}

export const shape = (points: readonly (readonly number[])[], smooth = false) => {
  const list = points.map(([x, y]) => new THREE.Vector2(x, y))
  if (!smooth) return new THREE.Shape(list)
  const round = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true)
  return new THREE.Shape(round.getPoints(points.length * 5).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)))
}

const built = new Map<string, THREE.BufferGeometry>()

/** One mesh per prop. The shape is built the first time and kept: closing a scene only frees its copy in the graphics card. */
export function prop(parent: THREE.Object3D, key: string, paint: (p: Parts) => void, { at = [0, 0, 0], shadow = false, detail = 1 }: { at?: P3; shadow?: boolean; detail?: number } = {}) {
  let g = built.get(key)
  if (!g) {
    const parts = new Parts(detail)
    paint(parts)
    g = parts.soup.build()
    g.setAttribute('color', g.getAttribute('aCol'))
    g.deleteAttribute('aCol')
    built.set(key, g)
  }
  const mesh = new THREE.Mesh(g, propMaterial())
  mesh.position.set(...at)
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

const puffs: { map: THREE.CanvasTexture | null } = { map: null }
function cloud(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), r = seeded(9)
  c.width = c.height = 128
  const g = c.getContext('2d')!
  for (let i = 0; i < 46; i++) {
    const [a, d, s] = [r() * 6.28, r() * 30, 14 + r() * 20], [x, y] = [64 + Math.cos(a) * d, 64 + Math.sin(a) * d]
    const k = g.createRadialGradient(x, y, 0, x, y, s)
    k.addColorStop(0, 'rgba(255,255,255,.13)'); k.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = k; g.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(c)
}
/** A soft puff that always faces the camera. The picture is shared, the material is not: each puff fades alone. */
export function smoke(parent: THREE.Object3D, color: string) {
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs.map ??= cloud(), color, transparent: true, depthWrite: false }))
  parent.add(puff)
  return puff
}
