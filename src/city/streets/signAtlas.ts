import * as THREE from 'three'
import { sent } from '../../core/drawn'
import { seeded } from '../../rules'

type G = CanvasRenderingContext2D
const SIZE = 1024
const SHEETS = {
  blanco: [0, 0, 16, 16], revistas: [0, 300, 512, 256], diarios: [512, 300, 512, 256], afiche1: [0, 560, 256, 384], afiche2: [256, 560, 256, 384], afiche3: [512, 560, 256, 384],
  parada: [768, 560, 128, 256], chapa: [896, 560, 128, 128], toldo: [768, 820, 256, 64], tapa: [896, 690, 128, 128], flores: [0, 952, 512, 60],
} as const
export type Sheet = keyof typeof SHEETS
export function sheetUv(s: Sheet, u: number, v: number): [number, number] {
  const [x, y, w, h] = SHEETS[s]
  return [(x + 1 + u * (w - 2)) / SIZE, 1 - (y + 1 + (1 - v) * (h - 2)) / SIZE]
}

const GLYPHS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚÜ0123456789.-/ '
const EM = 60
const COLS = 17
const GX = 32
interface Glyph { u0: number; u1: number; v0: number; v1: number; w: number }
const glyphs = new Map<string, Glyph>()
export const glyph = (c: string): Glyph => glyphs.get(c) ?? glyphs.get(' ')!

function letters(g: G) {
  g.font = `600 ${EM * 0.8}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  ;[...GLYPHS].forEach((c, i) => {
    const [x, y] = [GX + (i % COLS) * 58, 24 + Math.floor(i / COLS) * 66]
    const w = Math.min(54, g.measureText(c).width)
    g.fillText(c, x, y + EM / 2 + 2, 54)
    glyphs.set(c, { u0: (x - 1) / SIZE, u1: (x + w + 1) / SIZE, v0: 1 - (y + EM) / SIZE, v1: 1 - y / SIZE, w: (w + 3) / EM })
  })
}

const INK = ['#c8102e', '#0a5ea8', '#f2b705', '#1d1d1f', '#0f7a4f', '#e86a17', '#7b2d8b', '#f4f0e6']
function covers(g: G, x: number, y: number, w: number, h: number, seed: number, cw: number, ch: number) {
  const rng = seeded(seed)
  g.fillStyle = '#1a2a22'
  g.fillRect(x, y, w, h)
  for (let j = 0; j * ch < h; j++) for (let i = 0; i * cw < w; i++) {
    const [px, py] = [x + i * cw + 2, y + j * ch + 2]
    const news = rng() < 0.3
    g.fillStyle = news ? '#e4dfd2' : INK[Math.floor(rng() * INK.length)]
    g.fillRect(px, py, cw - 4, ch - 5)
    g.fillStyle = `hsl(${rng() * 40 + 10},${20 + rng() * 40}%,${35 + rng() * 35}%)`
    g.beginPath(); g.ellipse(px + cw * 0.5, py + ch * 0.6, cw * 0.24, ch * 0.28, 0, 0, 7); g.fill()
    g.fillStyle = news ? '#222' : '#fff'
    g.fillRect(px + 3, py + 3, (cw - 10) * (0.6 + rng() * 0.4), ch * 0.14)
    for (let k = 0; k < 3; k++) g.fillRect(px + 3, py + ch * (0.3 + k * 0.09), (cw - 10) * rng() * 0.6, 2)
  }
}
function poster(g: G, x: number, y: number, bg: [string, string], big: string, small: string, ink: string) {
  const [w, h] = [256, 384]
  const s = g.createLinearGradient(x, y, x + w, y + h)
  s.addColorStop(0, bg[0]); s.addColorStop(1, bg[1])
  g.fillStyle = s
  g.fillRect(x, y, w, h)
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + w * 0.72, y + h * 0.36, 92, 0, 7); g.fill()
  g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  big.split('|').forEach((l, i) => { g.font = '800 50px "Helvetica Neue", Arial'; g.fillText(l, x + w / 2, y + 210 + i * 54, w - 22) })
  g.font = '500 21px "Helvetica Neue", Arial'; g.fillText(small, x + w / 2, y + 352, w - 24)
  g.restore()
}
function busStop(g: G) {
  g.fillStyle = '#0c4f94'; g.fillRect(768, 560, 128, 256)
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.font = '700 22px Arial'; g.fillText('PARADA', 832, 590)
  g.fillStyle = '#ffd200'; g.fillRect(780, 604, 104, 100)
  g.fillStyle = '#111'; g.font = '800 44px Arial'; g.fillText('152', 832, 646); g.fillText('29', 832, 692)
  g.fillStyle = '#fff'; g.font = '600 16px Arial'; g.fillText('RETIRO', 832, 736); g.fillText('LA BOCA', 832, 758); g.fillText('OLIVOS', 832, 780)
}
function plates(g: G) {
  g.fillStyle = '#d8d8d4'; g.fillRect(896, 560, 128, 128)
  g.fillStyle = '#c01820'; g.beginPath(); g.arc(960, 624, 54, 0, 7); g.fill()
  g.fillStyle = '#fff'; g.beginPath(); g.arc(960, 624, 42, 0, 7); g.fill()
  g.fillStyle = '#111'; g.font = '800 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E', 960, 628)
  g.strokeStyle = '#c01820'; g.lineWidth = 9; g.beginPath(); g.moveTo(930, 594); g.lineTo(990, 654); g.stroke()
  g.fillStyle = '#17553a'; g.fillRect(768, 820, 256, 64)
  g.fillStyle = '#f1e9d2'; g.font = '700 34px Arial'; g.fillText('KIOSCO 24 HS', 896, 854, 240)
  g.fillStyle = '#1f6b46'; g.fillRect(896, 690, 128, 128)
  g.fillStyle = '#e9efe9'; g.font = '700 22px Arial'; g.fillText('RECICLÁ', 960, 740); g.fillText('BA', 960, 772)
}

function flowersSign(g: G) {
  g.fillStyle = '#17442e'; g.fillRect(0, 952, 512, 60)
  g.fillStyle = '#f1e9d2'; g.font = 'italic 700 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Flores y plantas', 256, 983, 470)
}

let tex: THREE.CanvasTexture | null = null
export function signAtlas(): THREE.Texture {
  if (tex) return tex
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, SIZE, SIZE)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 16, 16)
  letters(g)
  covers(g, 0, 300, 512, 256, 5, 51, 64)
  covers(g, 512, 300, 512, 256, 9, 73, 85)
  poster(g, 0, 560, ['#2b1055', '#d53369'], 'TANGO|DE NOCHE', 'Todos los viernes, San Telmo', '#fff')
  poster(g, 256, 560, ['#74c0fc', '#f8f9fa'], 'VAMOS|TODAVÍA', 'La pasión no se explica', '#12355b')
  poster(g, 512, 560, ['#f59f00', '#b4430c'], 'FUGAZZETA|2 X 1', 'Lunes a jueves, con faina', '#2b0f04')
  busStop(g)
  plates(g)
  flowersSign(g)
  tex = sent(new THREE.CanvasTexture(c))
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
