import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'

type G = CanvasRenderingContext2D
export const CELL = 512
const GRID = 4
/** Celda [columna, fila] de cada dibujo. */
export const ART = {
  platanoA: [0, 0], platanoB: [1, 0], tipaA: [2, 0], tipaB: [3, 0],
  jacaA: [0, 1], jacaB: [1, 1], borrachoA: [2, 1], borrachoB: [3, 1],
  cortezaPlatano: [0, 2], cortezaOscura: [1, 2], cortezaVerde: [2, 2], tierra: [3, 2],
  secas: [0, 3], petalosVioleta: [1, 3], petalosRosa: [2, 3], mata: [3, 3],
} as const
export type Art = keyof typeof ART

/** uv dentro de la celda, con margen para los mipmaps. */
export function artUv(art: Art, u: number, v: number): [number, number] {
  const [c, r] = ART[art]
  const m = 0.006
  return [(c + m + u * (1 - 2 * m)) / GRID, (r + m + (1 - v) * (1 - 2 * m)) / GRID]
}

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h},${s}%,${l}%,${a})`

function lobed(g: G, r: number) {
  g.beginPath()
  const tips = [[-0.92, 0.12], [-0.68, -0.62], [0, -1.05], [0.68, -0.62], [0.92, 0.12]]
  g.moveTo(0, r * 0.45)
  let prev = [-0.25, 0.42]
  for (const [x, y] of tips) {
    const dip = [(prev[0] + x) * 0.32, (prev[1] + y) * 0.32]
    g.quadraticCurveTo(dip[0] * r, dip[1] * r, x * r * 0.96, y * r)
    prev = [x, y]
  }
  g.quadraticCurveTo(0.3 * r, 0.24 * r, 0, r * 0.45)
  g.fill()
}
function oval(g: G, r: number, w = 0.42) {
  g.beginPath(); g.moveTo(0, r); g.quadraticCurveTo(-r * w * 2, 0, 0, -r); g.quadraticCurveTo(r * w * 2, 0, 0, r); g.fill()
}
function veins(g: G, r: number, color: string) {
  g.strokeStyle = color
  g.lineWidth = Math.max(1, r * 0.035)
  g.beginPath()
  for (const [x, y] of [[-0.6, -0.5], [0, -0.92], [0.6, -0.5], [-0.75, 0.08], [0.75, 0.08]]) { g.moveTo(0, r * 0.4); g.lineTo(x * r, y * r) }
  g.stroke()
}

interface Leafage { count: number; draw(g: G, rng: Rng, light: number): void }
/** Ramita con hojas: las de atrás más oscuras, las de adelante con luz. */
function cluster(g: G, rng: Rng, l: Leafage, twig: string) {
  const c = CELL / 2
  g.strokeStyle = twig
  g.lineCap = 'round'
  const tips: [number, number][] = []
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.5
    const d = CELL * (0.24 + rng() * 0.16)
    g.lineWidth = 2 + rng() * 3
    g.beginPath(); g.moveTo(c, c)
    g.quadraticCurveTo(c + Math.cos(a + 0.4) * d * 0.5, c + Math.sin(a + 0.4) * d * 0.5, c + Math.cos(a) * d, c + Math.sin(a) * d)
    g.stroke()
    for (let k = 0.3; k <= 1.05; k += 0.18) tips.push([c + Math.cos(a) * d * k, c + Math.sin(a) * d * k])
  }
  for (let i = 0; i < l.count; i++) {
    const t = tips[Math.floor(rng() * tips.length)]
    g.save()
    g.translate(t[0] + (rng() - 0.5) * CELL * 0.17, t[1] + (rng() - 0.5) * CELL * 0.17)
    g.rotate(rng() * Math.PI * 2)
    l.draw(g, rng, i / l.count)
    g.restore()
  }
}

const plane: Leafage['draw'] = (g, rng, k) => {
  const r = 27 + rng() * 17
  g.scale(1, 0.62 + rng() * 0.38)
  const h = 74 + rng() * 20
  const l = 13 + k * 15 + rng() * 6
  g.fillStyle = rng() < 0.05 ? hsl(48, 55, l + 13) : hsl(h, 27 + rng() * 12, l)
  lobed(g, r)
  veins(g, r, hsl(h - 8, 38, l + 9, 0.65))
}
const pinnate = (hue: number, sat: number, light: number): Leafage['draw'] => (g, rng, k) => {
  const len = 58 + rng() * 34
  const l = light + k * 13 + rng() * 6
  g.strokeStyle = hsl(hue - 12, sat * 0.8, l - 4)
  g.lineWidth = 1.6
  g.beginPath(); g.moveTo(0, len / 2); g.quadraticCurveTo(6, 0, 0, -len / 2); g.stroke()
  g.fillStyle = hsl(hue + rng() * 14 - 7, sat, l)
  for (let y = -len / 2; y < len / 2; y += 8.5) for (const s of [-1, 1]) {
    g.save(); g.translate(s * 9, y); g.rotate(s * (1.05 + rng() * 0.3)); oval(g, 9.5, 0.4); g.restore()
  }
}
const bells = (hue: number, sat: number, light: number): Leafage['draw'] => (g, rng, k) => {
  const n = 5 + Math.floor(rng() * 5)
  for (let i = 0; i < n; i++) {
    g.save()
    g.translate((rng() - 0.5) * 34, (rng() - 0.5) * 44)
    g.rotate(rng() * 6)
    const l = light + k * 15 + rng() * 10
    g.fillStyle = hsl(hue + rng() * 12 - 6, sat, l - 9)
    oval(g, 11 + rng() * 5, 0.4)
    g.fillStyle = hsl(hue + rng() * 10, sat - 6, l + 6)
    g.beginPath(); g.ellipse(0, -7, 6.5, 5, 0, 0, 7); g.fill()
    g.restore()
  }
}
const stars: Leafage['draw'] = (g, rng, k) => {
  const r = 19 + rng() * 11
  const l = 52 + k * 17 + rng() * 6
  for (let i = 0; i < 5; i++) { g.rotate((Math.PI * 2) / 5); g.save(); g.translate(0, -r * 0.55); g.fillStyle = hsl(332 + rng() * 10, 58, l); oval(g, r * 0.6, 0.36); g.restore() }
  g.fillStyle = hsl(50, 55, 76); g.beginPath(); g.arc(0, 0, r * 0.2, 0, 7); g.fill()
}

function bark(g: G, rng: Rng, base: string, blots: string[], cracks: string | null) {
  g.fillStyle = base
  g.fillRect(0, 0, CELL, CELL)
  for (let i = 0; i < 190; i++) {
    g.fillStyle = blots[Math.floor(rng() * blots.length)]
    g.globalAlpha = 0.45 + rng() * 0.5
    const [x, y, w, h] = [rng() * CELL, rng() * CELL, 8 + rng() * 42, 12 + rng() * 66]
    for (const ox of [-CELL, 0, CELL]) {
      g.beginPath()
      for (let a = 0; a < 9; a++) { const t = (a / 9) * Math.PI * 2; const q = 0.65 + ((i * 7 + a * 13) % 10) / 18; g.lineTo(x + ox + Math.cos(t) * w * q, y + Math.sin(t) * h * q) }
      g.fill()
    }
  }
  g.globalAlpha = 1
  if (cracks) for (let i = 0; i < 260; i++) {
    g.strokeStyle = rng() < 0.65 ? cracks : 'rgba(190,175,155,.28)'
    g.lineWidth = 1.5 + rng() * 5
    let [x, y] = [rng() * CELL, rng() * CELL]
    g.beginPath(); g.moveTo(x, y)
    for (let k = 0; k < 6; k++) { x += (rng() - 0.5) * 15; y += 10 + rng() * 22; g.lineTo(x, y) }
    g.stroke()
  }
  for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,250,235'},${rng() * 0.13})`; g.fillRect(rng() * CELL, rng() * CELL, 1 + rng() * 3, 1 + rng() * 5) }
}
function thorns(g: G, rng: Rng) {
  bark(g, rng, '#6f7558', ['#7f8768', '#5f684c', '#8b8c72', '#737a62'], 'rgba(50,55,35,.35)')
  for (let i = 0; i < 46; i++) {
    const [x, y] = [rng() * CELL, rng() * CELL]
    g.fillStyle = 'rgba(30,30,22,.55)'; g.beginPath(); g.ellipse(x + 3, y + 5, 11, 10, 0, 0, 7); g.fill()
    g.fillStyle = '#a49c88'; g.beginPath(); g.moveTo(x - 8, y + 5); g.lineTo(x, y - 13); g.lineTo(x + 8, y + 5); g.fill()
  }
}
function soil(g: G, rng: Rng) {
  g.fillStyle = '#4c3a2b'
  g.fillRect(0, 0, CELL, CELL)
  for (let i = 0; i < 9000; i++) { const l = 9 + rng() * 26; g.fillStyle = hsl(26 + rng() * 10, 26, l, 0.5); const r = 1 + rng() * 5; g.fillRect(rng() * CELL, rng() * CELL, r, r) }
  for (let i = 0; i < 420; i++) { g.strokeStyle = hsl(80 + rng() * 25, 34, 20 + rng() * 14, 0.8); g.lineWidth = 2; const [x, y] = [rng() * CELL, rng() * CELL]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 22, y + (rng() - 0.5) * 22); g.stroke() }
}
/** Suelo con hojas o flores caídas: más juntas al centro. */
function litter(g: G, rng: Rng, n: number, draw: (g: G, rng: Rng) => void) {
  for (let i = 0; i < n; i++) {
    const [a, d] = [rng() * 7, Math.pow(rng(), 0.72) * CELL * 0.48]
    g.save(); g.translate(CELL / 2 + Math.cos(a) * d, CELL / 2 + Math.sin(a) * d); g.rotate(rng() * 7); draw(g, rng); g.restore()
  }
}
function tuft(g: G, rng: Rng) {
  for (let i = 0; i < 130; i++) {
    const x = CELL * (0.12 + rng() * 0.76)
    const h = CELL * (0.35 + rng() * 0.6) * (1 - Math.abs(x / CELL - 0.5) * 0.9)
    const lean = (rng() - 0.5) * 170
    g.fillStyle = hsl(68 + rng() * 24, 34 + rng() * 14, 24 + (i / 130) * 20)
    g.beginPath(); g.moveTo(x - 5, CELL); g.quadraticCurveTo(x + lean * 0.2, CELL - h * 0.6, x + lean, CELL - h); g.quadraticCurveTo(x + lean * 0.3 + 6, CELL - h * 0.5, x + 5, CELL); g.fill()
  }
}

const BROWN = '#3b3024'
const PAINT: Record<Art, (g: G, rng: Rng) => void> = {
  platanoA: (g, r) => cluster(g, r, { count: 120, draw: plane }, BROWN),
  platanoB: (g, r) => cluster(g, r, { count: 92, draw: plane }, BROWN),
  tipaA: (g, r) => cluster(g, r, { count: 120, draw: pinnate(74, 34, 17) }, BROWN),
  tipaB: (g, r) => cluster(g, r, { count: 92, draw: pinnate(68, 36, 19) }, BROWN),
  jacaA: (g, r) => cluster(g, r, { count: 125, draw: bells(272, 40, 49) }, '#4a4038'),
  jacaB: (g, r) => { cluster(g, r, { count: 26, draw: pinnate(92, 34, 20) }, '#4a4038'); cluster(g, r, { count: 80, draw: bells(274, 38, 47) }, '#4a4038') },
  borrachoA: (g, r) => { cluster(g, r, { count: 34, draw: plane }, BROWN); cluster(g, r, { count: 85, draw: stars }, BROWN) },
  borrachoB: (g, r) => { cluster(g, r, { count: 80, draw: plane }, BROWN); cluster(g, r, { count: 24, draw: stars }, BROWN) },
  cortezaPlatano: (g, r) => bark(g, r, '#8d8a72', ['#a9a68c', '#6f6f58', '#b8b496', '#7b7a5e', '#5f5b48', '#97906f'], null),
  cortezaOscura: (g, r) => bark(g, r, '#54493f', ['#63574b', '#463c33', '#6d6154'], 'rgba(20,15,11,.6)'),
  cortezaVerde: thorns,
  tierra: soil,
  secas: (g, r) => litter(g, r, 80, (q, n) => { q.fillStyle = hsl(30 + n() * 16, 42, 22 + n() * 22); q.scale(1, 0.75); lobed(q, 9 + n() * 8) }),
  petalosVioleta: (g, r) => litter(g, r, 520, (q, n) => { q.fillStyle = hsl(270 + n() * 14, 38, 48 + n() * 20); oval(q, 6 + n() * 5, 0.4) }),
  petalosRosa: (g, r) => litter(g, r, 170, (q, n) => { q.fillStyle = hsl(332 + n() * 12, 48, 58 + n() * 18); oval(q, 9 + n() * 7, 0.34) }),
  mata: tuft,
}

/** Color parejo detrás de lo transparente: sin halo oscuro en los mipmaps. */
function bleed(px: Uint8ClampedArray) {
  let [r, g, b, n] = [0, 0, 0, 0]
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++ }
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > 200) continue
    const k = px[i + 3] / 255
    px[i] = px[i] * k + (r / n) * (1 - k); px[i + 1] = px[i + 1] * k + (g / n) * (1 - k); px[i + 2] = px[i + 2] * k + (b / n) * (1 - k)
  }
}

let tex: THREE.DataTexture | null = null
export function treeAtlas(): THREE.DataTexture {
  if (tex) return tex
  const size = CELL * GRID
  const data = new Uint8Array(size * size * 4)
  const c = document.createElement('canvas')
  c.width = c.height = CELL
  const g = c.getContext('2d', { willReadFrequently: true })!
  for (const [i, art] of (Object.keys(ART) as Art[]).entries()) {
    g.clearRect(0, 0, CELL, CELL)
    g.save()
    PAINT[art](g, seeded(400 + i * 17))
    g.restore()
    const px = g.getImageData(0, 0, CELL, CELL).data
    bleed(px)
    const [col, row] = ART[art]
    for (let y = 0; y < CELL; y++) data.set(px.subarray(y * CELL * 4, (y + 1) * CELL * 4), ((row * CELL + y) * size + col * CELL) * 4)
  }
  tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}
