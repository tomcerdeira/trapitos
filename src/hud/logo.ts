import { type P, type Shape, INK, ball, brush, curl, flower, leaf, smooth, toPath, trace } from './filete'

// Logotipo dibujado a mano: letras de 100 de alto con remates en cola de pez, deformadas en arco.

const stem = (x: number, w: number, f = 8) =>
  `M ${x - f},0 Q ${x + w / 2},8 ${x + w + f},0 C ${x + w},9 ${x + w},22 ${x + w},50 C ${x + w},78 ${x + w},91 ${x + w + f},100 Q ${x + w / 2},92 ${x - f},100 C ${x},91 ${x},78 ${x},50 C ${x},22 ${x},9 ${x - f},0 Z `

/** Asta que nace adentro de otra pieza: solo tiene remate abajo, y arriba a la izquierda si `f0` > 0. */
const post = (x: number, w: number, f0: number, y0: number, f = 8) =>
  `M ${x - f0},${y0} Q ${x + w / 2},${y0 + 4} ${x + w},2 L ${x + w},50 C ${x + w},78 ${x + w},91 ${x + w + f},100 Q ${x + w / 2},92 ${x - f},100 C ${x},91 ${x},78 ${x},50 C ${x},22 ${x},9 ${x - f0},${y0} Z `

const S_LINE: P[] = [[66, 30], [60, 13], [40, 8], [20, 16], [17, 32], [32, 45], [50, 56], [61, 71], [54, 88], [35, 93], [15, 86], [8, 68]]
const sWidth = (t: number) => 12 + 21 * Math.sin(Math.PI * t) ** 1.6 + 13 * Math.max(0, 1 - Math.min(t, 1 - t) * 11)

const GLYPHS: Record<string, { w: number; shape: () => Shape }> = {
  T: { w: 84, shape: () => trace(`M -1,0 Q 42,7 85,0 C 82,15 83,28 88,43 C 78,29 70,26 55,26 L 29,26 C 14,26 6,29 -4,43 C 1,28 2,15 -1,0 Z ${post(28, 28, 0, 8)}`) },
  R: { w: 85, shape: () => trace(`${post(8, 28, 8, 0)} M 22,2 L 50,2 C 86,0 87,59 50,58 L 22,58 Z M 36,20 L 36,41 L 46,41 C 57,41 57,20 46,20 Z M 33,54 L 57,51 C 70,61 63,80 74,87 C 80,91 85,88 88,82 C 90,96 80,103 68,102 C 46,100 50,72 33,58 Z`) },
  A: { w: 90, shape: () => trace('M 31,0 Q 45,7 59,0 C 63,42 72,82 95,100 Q 76,92 55,100 C 59,92 58,85 56,78 L 33,78 C 31,85 30,92 34,100 Q 14,92 -5,100 C 18,82 27,42 31,0 Z M 44.5,28 L 37,61 L 52,61 Z') },
  P: { w: 80, shape: () => trace(`${post(8, 28, 8, 0)} M 22,2 L 48,2 C 88,0 88,65 48,64 L 22,64 Z M 36,20 L 36,46 L 45,46 C 58,46 58,20 45,20 Z`) },
  I: { w: 46, shape: () => trace(stem(8, 30)) },
  O: { w: 88, shape: () => trace('M 44,-3 C 100,-3 100,103 44,103 C -12,103 -12,-3 44,-3 Z M 47,21 C 27,17 25,80 41,80 C 61,83 63,20 47,21 Z') },
  S: { w: 76, shape: () => [brush(smooth(S_LINE), sWidth)] },
}
const KERN = [0, -3, 0, 3, 3, 3, -4, 4]

/** Centro alto y puntas bajas; la base sube apenas hacia el medio. */
const warp = ([x, y]: P, total: number): P => {
  const u = x / total
  const arc = Math.sin(Math.PI * u)
  const [top, bottom] = [30 - arc * 40, 128 - arc * 10]
  return [x + (y - 50) * -0.06, top + ((bottom - top) * y) / 100]
}

function letters(): { glyphs: Path2D[]; width: number } {
  const raw: Shape[] = []
  let x = 0
  ;[...'TRAPITOS'].forEach((c, i) => {
    x += KERN[i]
    raw.push(GLYPHS[c].shape().map((contour) => contour.map(([a, b]) => [a + x, b])))
    x += GLYPHS[c].w + 5
  })
  const width = x - 5
  return { glyphs: raw.map((s) => toPath(s.map((c) => c.map((p) => warp(p, width))))), width }
}

type G = CanvasRenderingContext2D
export const LOGO = { w: 760, h: 262 }

/** Filo de luz o sombra: la letra menos ella misma corrida. Se compone aparte porque las piezas se superponen. */
function rim(g: G, layer: G, path: Path2D, dx: number, dy: number, color: string, alpha: number) {
  layer.setTransform(1, 0, 0, 1, 0, 0)
  layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height)
  layer.setTransform(g.getTransform())
  layer.globalCompositeOperation = 'source-over'
  layer.fillStyle = color
  layer.fill(path)
  layer.globalCompositeOperation = 'destination-out'
  layer.translate(dx, dy)
  layer.fill(path)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = alpha
  g.drawImage(layer.canvas, 0, 0)
  g.restore()
}

function relief(g: G, all: Path2D) {
  g.save()
  g.shadowColor = 'rgba(8,6,14,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10
  g.fillStyle = INK
  g.fill(all)
  g.restore()
  const depth = 13
  for (let i = depth; i > 0; i -= 0.5) {
    g.save()
    g.translate(-i * 0.72, i)
    if (i === depth) { g.strokeStyle = INK; g.lineWidth = 4; g.stroke(all) }
    g.fillStyle = i > depth - 1.5 ? '#5e0f14' : i > 4 ? '#a51d1b' : '#c92c22'
    g.fill(all)
    g.restore()
  }
}

const FACE = [[0, '#fffbe9'], [0.42, '#ffe9a6'], [0.52, '#ffd25a'], [0.56, '#f9b02c'], [1, '#ec7a1e']] as const

function paintLetters(g: G, glyphs: Path2D[]) {
  const all = new Path2D()
  for (const p of glyphs) all.addPath(p)
  g.lineJoin = 'round'
  relief(g, all)
  const face = g.createLinearGradient(0, -8, 0, 128)
  for (const [s, c] of FACE) face.addColorStop(s, c)
  const layer = document.createElement('canvas')
  layer.width = g.canvas.width; layer.height = g.canvas.height
  const l = layer.getContext('2d')!
  for (const p of [...glyphs].reverse()) {
    g.strokeStyle = INK; g.lineWidth = 4.2; g.stroke(p)
    g.fillStyle = face; g.fill(p)
    rim(g, l, p, -2.6, -3, '#b23a14', 0.6)
    rim(g, l, p, 1.7, 1.9, '#fffdf4', 1)
  }
}

const wave = (u: number) => Math.sin(u * Math.PI * 2 + 0.5) * 6

function ribbon(g: G, x0: number, x1: number, y: number, label: string) {
  const line = (a: number, b: number, dy = 0): P[] => Array.from({ length: 41 }, (_, i) => {
    const u = a + ((b - a) * i) / 40
    return [x0 + (x1 - x0) * u, y + dy + wave(u)]
  })
  const band = (a: number, b: number, h: number, dy = 0) => [...line(a, b, dy - h / 2), ...line(a, b, dy + h / 2).reverse()]
  const tail = (k: 1 | -1) => {
    const e = k > 0 ? 1 : 0
    const [ex, ey] = [x0 + (x1 - x0) * e, y + wave(e)]
    const s: P[] = [[ex - k * 34, ey - 6], [ex + k * 40, ey - 10], [ex + k * 26, ey + 8], [ex + k * 44, ey + 25], [ex - k * 34, ey + 27]]
    return toPath([s])
  }
  g.lineJoin = 'round'
  for (const k of [1, -1] as const) { g.strokeStyle = INK; g.lineWidth = 4; g.stroke(tail(k)); g.fillStyle = '#3f8cc4'; g.fill(tail(k)) }
  const body = toPath([band(0, 1, 36)])
  g.strokeStyle = INK; g.lineWidth = 4; g.stroke(body)
  g.fillStyle = '#86cdf3'; g.fill(body)
  g.fillStyle = '#fffaf0'; g.fill(toPath([band(0, 1, 21)]))
  g.save()
  g.fillStyle = '#17264f'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = 'italic 800 19px "Archivo Variable", sans-serif'
  const gap = 2.6
  const widths = [...label].map((c) => g.measureText(c).width + gap)
  let x = (x0 + x1) / 2 - widths.reduce((a, b) => a + b, 0) / 2
  ;[...label].forEach((c, i) => {
    const mid = x + widths[i] / 2
    const u = (mid - x0) / (x1 - x0)
    g.save(); g.translate(mid, y + wave(u) + 1); g.rotate((wave(u + 0.01) - wave(u)) / ((x1 - x0) * 0.01)); g.fillText(c, 0, 0); g.restore()
    x += widths[i]
  })
  g.restore()
}

function scrolls(g: G, cx: number, y: number, reach: number) {
  const [green, mint] = ['#1f8a5b', '#b2efc6']
  for (const k of [1, -1] as const) {
    g.save()
    g.translate(cx, y)
    g.scale(k, 1)
    leaf(g, smooth([[reach - 146, 6], [reach - 96, -6], [reach - 44, 2], [reach + 6, -14]]), 9, '#eaa521', '#fff1bd')
    leaf(g, curl(reach - 104, -6, 0.7, 30, 1), 12, green, mint)
    leaf(g, curl(reach - 70, -4, -0.75, 25, -1), 11, green, mint)
    leaf(g, curl(reach - 40, 0, 0.6, 20, 1), 9, '#c92c22', '#ffb09c')
    ;[[14, -21, 3.4], [22, -27, 2.6], [29, -34, 1.9]].forEach(([a, b, r]) => ball(g, reach + a, b, r))
    g.restore()
  }
  flower(g, cx - reach + 128, y + 2, 17)
  flower(g, cx + reach - 128, y + 2, 17)
}

/** Pinta el logotipo con la esquina superior izquierda en (x, y) y `w` de ancho. */
export function paintLogo(g: G, x: number, y: number, w: number, label = 'DALE, DALE... ¡AHÍ!') {
  const { glyphs, width } = letters()
  const k = (LOGO.w - 60) / width
  g.save()
  g.translate(x, y)
  g.scale(w / LOGO.w, w / LOGO.w)
  scrolls(g, LOGO.w / 2, 205, 330)
  ribbon(g, 230, 530, 207, label)
  g.translate(36, 24)
  g.scale(k, k)
  paintLetters(g, glyphs)
  g.restore()
}
