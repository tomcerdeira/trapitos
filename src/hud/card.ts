import { plata } from '../rules'
import { t } from './idioma'
import { INK, ball, curl, flower, leaf, smooth } from './filete'
import { LOGO, paintLogo } from './logo'

const W = 1200
const H = 675
type G = CanvasRenderingContext2D

export interface CardData {
  headline: string
  /** The number you can read from afar: "$148.300" or "9 cm". */
  big: string
  sub: string
  foot: string
  /** Daily challenge: centimetres per car, null if it crashed. */
  cms?: (number | null)[]
}

const face = (weight: number, stretch: string, size: number) => `${weight} ${stretch} ${size}px "Archivo Variable", sans-serif`

function fit(g: G, line: string, max: number, size: number, weight: number, stretch: string) {
  g.font = face(weight, stretch, size)
  const w = g.measureText(line).width
  if (w > max) g.font = face(weight, stretch, (size * max) / w)
}

async function cover(g: G, photo: Blob | ImageBitmap | null, W: number, H: number) {
  const back = g.createLinearGradient(0, 0, W, H)
  back.addColorStop(0, '#e39a5a'); back.addColorStop(0.5, '#8a4048'); back.addColorStop(1, '#1b1b38')
  g.fillStyle = back; g.fillRect(0, 0, W, H)
  if (photo) {
    const im = photo instanceof Blob ? await createImageBitmap(photo) : photo
    const k = Math.max(W / im.width, H / im.height)
    g.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k)
  }
}
function shade(g: G) {
  const side = g.createLinearGradient(0, H, W * 0.42, H * 0.12)
  side.addColorStop(0, 'rgba(10,9,18,.9)'); side.addColorStop(0.5, 'rgba(10,9,18,.5)'); side.addColorStop(1, 'rgba(10,9,18,0)')
  g.fillStyle = side; g.fillRect(0, 0, W, H)
}

/** City bus frame: double line and scrolls in the corners. */
function frame(g: G, W: number, H: number) {
  const m = 24
  for (const [w, c] of [[7, INK], [3.4, '#ffc944']] as const) { g.strokeStyle = c; g.lineWidth = w; g.strokeRect(m, m, W - m * 2, H - m * 2) }
  g.strokeStyle = 'rgba(255,250,235,.8)'; g.lineWidth = 1.2; g.strokeRect(m + 9, m + 9, W - m * 2 - 18, H - m * 2 - 18)
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    g.save()
    g.translate(x, y)
    g.scale(sx, sy)
    for (const swap of [false, true]) {
      g.save()
      if (swap) g.transform(0, 1, 1, 0, 0, 0)
      leaf(g, smooth([[14, 3], [60, 10], [104, 1], [156, 3]]), 9, '#eaa521', '#fff1bd')
      leaf(g, curl(52, 5, 0.35, 20, 1), 9, '#1f8a5b', '#b2efc6')
      leaf(g, curl(96, 3, 0.5, 13, 1), 6.5, '#c92c22', '#ffb09c')
      ;[[170, 3.4], [181, 2.6], [190, 1.9]].forEach(([d, r]) => ball(g, d, 0, r))
      g.restore()
    }
    flower(g, 8, 8, 20)
    g.restore()
  }
}

function squares(g: G, cms: (number | null)[], x: number, y: number) {
  g.textAlign = 'center'; g.textBaseline = 'middle'
  cms.forEach((c, i) => {
    const px = x + i * 66
    g.fillStyle = c === null ? '#26293a' : c <= 28 ? '#1c7a50' : c <= 80 ? '#ffc944' : '#b8201a'
    g.beginPath(); g.roundRect(px, y, 58, 58, 4); g.fill()
    g.fillStyle = c !== null && c > 28 && c <= 80 ? '#0e1019' : '#fff'
    g.font = face(900, 'extra-condensed', 32)
    g.fillText(c === null ? '×' : String(c), px + 29, y + 31)
  })
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'
}

const fonts = () => Promise.all(['900 extra-condensed 40px', '600 20px', 'italic 800 19px'].map((f) => document.fonts.load(`${f} "Archivo Variable"`)))

/** The picture with frame and signature: tall for stories if the phone is upright, wide if not. */
export async function drawShot(photo: Blob, title: string, place: string): Promise<HTMLCanvasElement> {
  await fonts()
  const im = await createImageBitmap(photo)
  const cv = document.createElement('canvas')
  const tall = im.height > im.width
  const [w, hgt] = tall ? [1080, 1920] : [1600, 900]
  cv.width = w
  cv.height = hgt
  const g = cv.getContext('2d')!
  await cover(g, im, w, hgt)
  const low = g.createLinearGradient(0, hgt, 0, hgt - 420)
  low.addColorStop(0, 'rgba(10,9,18,.75)'); low.addColorStop(1, 'rgba(10,9,18,0)')
  g.fillStyle = low; g.fillRect(0, hgt - 420, w, 420)
  frame(g, w, hgt)
  g.shadowColor = 'rgba(8,6,14,.7)'; g.shadowBlur = 16; g.shadowOffsetY = 3
  const base = hgt - 104
  fit(g, t(place), w * 0.52, 132, 900, 'extra-condensed')
  g.fillStyle = '#ffd25a'
  g.fillText(t(place), 70, base)
  g.font = face(700, 'normal', 34)
  g.fillStyle = '#fff'
  g.fillText(t(title), 74, base - 122)
  g.font = face(600, 'normal', 24)
  g.fillText(location.host, 74, base + 42)
  const logo = w * 0.3
  paintLogo(g, w - logo - 62, hgt - (logo * LOGO.h) / LOGO.w - 62, logo)
  return cv
}

/** 1200x675 poster to share. */
export async function drawCard(photo: Blob | null, d: CardData): Promise<HTMLCanvasElement> {
  await fonts()
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  await cover(g, photo, W, H)
  shade(g)
  frame(g, W, H)
  const logo = 380
  paintLogo(g, W - logo - 58, H - (logo * LOGO.h) / LOGO.w - 58, logo)
  const x = 74
  g.shadowColor = 'rgba(8,6,14,.7)'; g.shadowBlur = 16; g.shadowOffsetY = 3
  g.fillStyle = '#fff'
  const lift = d.cms ? 78 : 0
  const [headline, big, sub, foot] = [d.headline, d.big, d.sub, d.foot].map(t)
  fit(g, headline, 640, 34, 700, 'normal')
  g.fillText(headline, x, H - 304 - lift)
  fit(g, big, 640, 212, 900, 'extra-condensed')
  g.fillStyle = '#ffd25a'
  g.fillText(big, x - 5, H - 134 - lift)
  g.fillStyle = '#fff'
  if (d.cms) squares(g, d.cms, x, H - 186)
  fit(g, sub, 640, 26, 650, 'normal')
  g.fillText(sub, x, H - 88)
  fit(g, foot, 640, 20, 550, 'normal')
  g.fillText(foot, x, H - 58)
  return cv
}

export const challengeUrl = (cm: number | null) => `${location.origin}${location.pathname}${cm ? `?reto=${cm}` : ''}`

export const shiftText = (earned: number, best: number, barrio: string) =>
  `Hice ${plata(earned)} de trapito en ${barrio}${Number.isFinite(best) ? ` y dejé un auto a ${best} cm` : ''}.\n\n¿Lo estacionás más cerca?`

export const toPng = (cv: HTMLCanvasElement) => new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('No se pudo crear la imagen'))), 'image/png'))
export function download(blob: Blob): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'trapitos.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export async function shareNative(cv: HTMLCanvasElement, text: string, url: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await toPng(cv)
  const file = new File([blob], 'trapitos.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${t(text)}\n${url}` })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
      throw e
    }
  }
  download(blob)
  return 'saved'
}

export const tweetUrl = (text: string, url: string) => `https://x.com/intent/post?${new URLSearchParams({ text: t(text), url })}`
