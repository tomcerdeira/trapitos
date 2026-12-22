// Trazos del fileteado: todo son contornos de puntos, para poder deformarlos y pintarlos en capas.

export type P = [number, number]
export type Shape = P[][]

const nums = (s: string) => (s.match(/-?[\d.]+/g) ?? []).map(Number)

/** Camino SVG absoluto con M L Q C Z a contornos de puntos. */
export function trace(d: string, step = 14): Shape {
  const out: Shape = []
  let cur: P[] = []
  for (const [, op, args] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = nums(args)
    if (op === 'Z') { out.push(cur); continue }
    if (op === 'M') { cur = [[n[0], n[1]]]; continue }
    const size = op === 'L' ? 2 : op === 'Q' ? 4 : 6
    for (let i = 0; i < n.length; i += size) {
      const a = cur[cur.length - 1]
      const c = op === 'Q'
        ? [a[0] + (n[i] - a[0]) * 2 / 3, a[1] + (n[i + 1] - a[1]) * 2 / 3, n[i + 2] + (n[i] - n[i + 2]) * 2 / 3, n[i + 3] + (n[i + 1] - n[i + 3]) * 2 / 3, n[i + 2], n[i + 3]]
        : op === 'C' ? n.slice(i, i + 6) : [a[0], a[1], n[i], n[i + 1], n[i], n[i + 1]]
      for (let k = 1; k <= step; k++) cur.push(bezier(a, c, k / step))
    }
  }
  return out
}
function bezier(a: P, c: number[], t: number): P {
  const u = 1 - t
  const [q, w, e, r] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [q * a[0] + w * c[0] + e * c[2] + r * c[4], q * a[1] + w * c[1] + e * c[3] + r * c[5]]
}

/** Pincelada de ancho variable sobre una línea. */
export function brush(line: P[], width: (t: number) => number): P[] {
  const left: P[] = []
  const right: P[] = []
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)]
    const b = line[Math.min(line.length - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const w = width(i / (line.length - 1)) / 2
    const [nx, ny] = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w]
    left.push([p[0] - nx, p[1] - ny])
    right.push([p[0] + nx, p[1] + ny])
  })
  return [...left, ...right.reverse()]
}

/** Curva suave (Catmull-Rom) que pasa por los puntos. */
export function smooth(pts: P[], step = 12): P[] {
  const out: P[] = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]
    for (let k = 1; k <= step; k++) {
      out.push(bezier(b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]], k / step))
    }
  }
  return out
}

/** Voluta: arranca en (x, y) con rumbo `dir` y se enrosca hacia `turn` (1 o -1). */
export function curl(x: number, y: number, dir: number, size: number, turn: 1 | -1, turns = 1.35): P[] {
  const out: P[] = []
  const n = 60
  let [a, px, py] = [dir, x, y]
  for (let i = 0; i <= n; i++) {
    out.push([px, py])
    const f = i / n
    const r = size * (1 - f) ** 1.5 + size * 0.09
    const da = (turns * Math.PI * 2) / n * (0.35 + f * 1.3)
    a += da * turn
    px += Math.cos(a) * r * da
    py += Math.sin(a) * r * da
  }
  return out
}

export function toPath(s: Shape): Path2D {
  const p = new Path2D()
  for (const c of s) {
    c.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
    p.closePath()
  }
  return p
}

export const INK = '#140d16'
type G = CanvasRenderingContext2D

/** Hoja o voluta con filo, cuerpo y brillo de una sola pincelada. */
export function leaf(g: G, line: P[], w: number, body: string, light: string) {
  const taper = (t: number) => w * (0.16 + Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8 * 0.84)
  const shape = toPath([brush(line, taper)])
  g.lineJoin = 'round'
  g.strokeStyle = INK
  g.lineWidth = Math.max(1.2, w * 0.3)
  g.stroke(shape)
  g.fillStyle = body
  g.fill(shape)
  g.save()
  g.clip(shape)
  g.translate(-w * 0.16, -w * 0.2)
  g.fillStyle = light
  g.fill(toPath([brush(line, (t) => taper(t) * 0.36)]))
  g.restore()
}

export function ball(g: G, x: number, y: number, r: number, body = '#fff3d2') {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = body
  g.strokeStyle = INK; g.lineWidth = r * 0.55; g.stroke(); g.fill()
}

/** Flor de cinco pétalos, la firma del filete. */
export function flower(g: G, x: number, y: number, r: number, body = '#d6322a', light = '#ff9d86') {
  g.save()
  g.translate(x, y)
  const petal = toPath(trace(`M 0,0 C ${-r * 0.75},${-r * 0.4} ${-r * 0.6},${-r * 1.15} 0,${-r} C ${r * 0.6},${-r * 1.15} ${r * 0.75},${-r * 0.4} 0,0 Z`))
  const gloss = toPath(trace(`M ${-r * 0.12},${-r * 0.3} C ${-r * 0.42},${-r * 0.5} ${-r * 0.36},${-r * 0.95} ${-r * 0.02},${-r * 0.88} C ${-r * 0.2},${-r * 0.7} ${-r * 0.2},${-r * 0.5} ${-r * 0.12},${-r * 0.3} Z`))
  g.lineJoin = 'round'
  for (const pass of [0, 1]) for (let i = 0; i < 5; i++) {
    g.save()
    g.rotate((i * Math.PI * 2) / 5)
    if (pass === 0) { g.strokeStyle = INK; g.lineWidth = r * 0.24; g.stroke(petal) }
    else {
      g.fillStyle = body; g.fill(petal)
      g.strokeStyle = INK; g.lineWidth = r * 0.05; g.stroke(petal)
      g.fillStyle = light; g.fill(gloss)
    }
    g.restore()
  }
  ball(g, 0, 0, r * 0.26, '#ffc93c')
  g.restore()
}

/** Remate simétrico: volutas a los costados de una flor. `s` es media anchura. */
export function garland(g: G, x: number, y: number, s: number, flip: 1 | -1 = 1) {
  const [green, mint] = ['#1f8a5b', '#a6e8bd']
  for (const k of [1, -1] as const) {
    g.save()
    g.translate(x, y)
    g.scale(k, flip)
    leaf(g, smooth([[s * 0.1, 0], [s * 0.34, s * 0.09], [s * 0.6, s * 0.03], [s * 0.98, s * 0.02]]), s * 0.05, '#e9a320', '#fff0b8')
    leaf(g, curl(s * 0.3, s * 0.06, -0.5, s * 0.17, -1), s * 0.07, green, mint)
    leaf(g, curl(s * 0.5, s * 0.05, 0.5, s * 0.13, 1), s * 0.055, green, mint)
    leaf(g, curl(s * 0.14, s * 0.02, 0.9, s * 0.12, 1), s * 0.06, '#2f78b7', '#bfe6ff')
    ;[0.76, 0.84, 0.905, 0.955].forEach((t, i) => ball(g, s * t, -s * 0.045, s * (0.02 - i * 0.0038)))
    g.restore()
  }
  flower(g, x, y, s * 0.13)
}
