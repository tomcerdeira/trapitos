import type { FolkName } from './clips'

// Hair lives in two places of each crowd texture: the head island (top right) and the loose strands (bottom left).
// The result keeps the shirt and pants masks in red and green, puts the hair weight in blue
// and the brightness of the hair around each texel in alpha, so a dye covers scalp and strands evenly.

type Box = readonly [u0: number, v0: number, u1: number, v1: number]
type Color = readonly [number, number, number]
export type Pixels = Uint8ClampedArray | Uint8Array

interface Plan { hair: Box; strands?: boolean; lashes?: Box; tail?: Box[]; fair?: boolean; cropped?: boolean }
const PLANS: Partial<Record<FolkName, Plan>> = {
  m01: { hair: [0.52, 0.02, 0.6, 0.12], strands: true },
  m08: { hair: [0.68, 0.01, 0.82, 0.05], strands: true, cropped: true },
  m14: { hair: [0.55, 0.08, 0.62, 0.15] },
  m16: { hair: [0.55, 0.03, 0.64, 0.12], fair: true },
  f01: { hair: [0.54, 0.03, 0.62, 0.12], strands: true, lashes: [0.36, 0.91, 0.5, 1], tail: [[0.735, 0.43, 1, 0.5], [0.79, 0.387, 1, 0.5], [0.865, 0.33, 1, 0.5]], fair: true },
  f08: { hair: [0.53, 0.06, 0.6, 0.18], strands: true, lashes: [0.33, 0.8, 0.415, 1], tail: [[0.55, 0.33, 0.6, 0.43], [0.59, 0.345, 1, 0.43], [0.665, 0.42, 1, 0.5], [0.9, 0.31, 1, 0.36]] },
  f12: { hair: [0.53, 0.06, 0.6, 0.15], strands: true, lashes: [0.08, 0.92, 0.2, 1], tail: [[0.74, 0.35, 1, 0.5]] },
  rival: { hair: [0.52, 0.04, 0.6, 0.13] },
  policia: { hair: [0.52, 0.03, 0.6, 0.1], strands: true },
}
const CHEEK: Box = [0.69, 0.17, 0.72, 0.2]
const FACE = { u: 0.75, v: 0.195, ru: 0.095, rv: 0.07 }
const NAPE = 0.27
const BLACK = 85
const CELLS = 64
const SPREAD = 2

const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2)
const inside = ([a, b, c, d]: Box, u: number, v: number) => u >= a && u <= c && v >= b && v <= d
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const tone = (r: number, g: number, b: number): Color => {
  const l = (r + g * 2 + b) / 4 + 8
  return [Math.log(l) * 60, (r - g) / l * 90, (g - b) / l * 90]
}
const apart = (a: Color, b: Color) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const luminance = (map: Pixels, i: number) => lin[map[i]] * 0.2126 + lin[map[i + 1]] * 0.7152 + lin[map[i + 2]] * 0.0722

function average(map: Pixels, size: number, [u0, v0, u1, v1]: Box): Color {
  const sum = [0, 0, 0]
  let n = 0
  for (let y = Math.floor(v0 * size); y < v1 * size; y++) for (let x = Math.floor(u0 * size); x < u1 * size; x++) {
    const i = (y * size + x) * 4
    if (map[i] + map[i + 1] + map[i + 2] < 24) continue
    for (let k = 0; k < 3; k++) sum[k] += map[i + k]
    n++
  }
  return tone(sum[0] / n, sum[1] / n, sum[2] / n)
}

function* weigh(map: Pixels, size: number, plan: Plan): Generator<void, Float32Array> {
  const out = new Float32Array(size * size)
  const [hair, skin] = [average(map, size, plan.hair), average(map, size, CHEEK)]
  for (let y = 0; y < size; y++) {
    if (y % 64 === 63) yield
    for (let x = 0; x < size; x++) {
      const [u, v] = [(x + 0.5) / size, (y + 0.5) / size]
      if ((u < 0.5) === (v < 0.5)) continue
      if (u < 0.5) { out[y * size + x] = plan.strands && !(plan.lashes && inside(plan.lashes, u, v)) ? 1 : 0; continue }
      const tail = !!plan.tail?.some((b) => inside(b, u, v))
      if (v > NAPE + 0.03 && !tail) continue
      const i = (y * size + x) * 4
      if (map[i] + map[i + 1] + map[i + 2] < 24) { out[y * size + x] = 1; continue }
      const c = tone(map[i], map[i + 1], map[i + 2])
      if (plan.fair && c[0] < hair[0] - BLACK) continue
      const side = Math.abs(u - FACE.u)
      if (plan.fair && (tail || v < 0.055 || (v < 0.16 && side > 0.15))) { out[y * size + x] = 1; continue }
      if ((plan.fair || plan.cropped) && !tail && side > 0.16) { out[y * size + x] = 1 - smooth(v, 0.185, 0.215); continue }
      const [far, near] = [apart(c, skin), apart(c, hair)]
      const color = !plan.fair && c[0] < hair[0] ? 1 : smooth(far / (far + near), 0.38, 0.6)
      const face = smooth(Math.hypot((u - FACE.u) / FACE.ru, (v - FACE.v) / FACE.rv), 0.94, 1.1)
      const temple = Math.max(plan.fair && v < 0.155 ? smooth(side - 0.015 - (v - 0.05) * 1.1, -0.004, 0.012) : 0, plan.cropped && v < 0.15 ? Math.max(smooth(side, 0.082, 0.096), 1 - smooth(v, 0.052, 0.062)) : 0)
      out[y * size + x] = tail ? color : (plan.fair ? v > 0.155 : v > FACE.v && side < 0.09) ? 0 : Math.max(temple, color * face * (1 - smooth(v, NAPE - 0.03, NAPE + 0.03)))
    }
  }
  return out
}

/** Average brightness of the hair near each cell, so patches with other light end up alike. */
function shades(map: Pixels, size: number, weight: Float32Array): Float32Array {
  const [sum, count] = [new Float32Array(CELLS * CELLS), new Float32Array(CELLS * CELLS)]
  const [total, all] = [[0, 0], [1e-6, 1e-6]]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = y * size + x, i = o * 4
    if (weight[o] < 0.5 || map[i + 3] < 100 || map[i] + map[i + 1] + map[i + 2] < 12) continue
    const cell = Math.floor(y * CELLS / size) * CELLS + Math.floor(x * CELLS / size)
    const [l, part] = [luminance(map, i), x < size / 2 ? 0 : 1]
    sum[cell] += l; count[cell]++; total[part] += l; all[part]++
  }
  const strong = (size / CELLS) ** 2
  return Float32Array.from(sum, (_, cell) => {
    const [cx, cy] = [cell % CELLS, Math.floor(cell / CELLS)]
    const part = cx < CELLS / 2 ? 0 : 1
    let [s, n] = [total[part] / all[part] * strong, strong]
    for (let y = Math.max(0, cy - SPREAD); y <= Math.min(CELLS - 1, cy + SPREAD); y++) for (let x = Math.max(0, cx - SPREAD); x <= Math.min(CELLS - 1, cx + SPREAD); x++) { s += sum[y * CELLS + x]; n += count[y * CELLS + x] }
    return Math.max(0.004, s / n)
  })
}

function sample(cells: Float32Array, u: number, v: number) {
  const [x, y] = [Math.max(0, u * CELLS - 0.5), Math.max(0, v * CELLS - 0.5)]
  const [x0, y0] = [Math.floor(x), Math.floor(y)]
  const [x1, y1] = [Math.min(CELLS - 1, x0 + 1), Math.min(CELLS - 1, y0 + 1)]
  const [fx, fy] = [x - x0, y - y0]
  return (cells[y0 * CELLS + x0] * (1 - fx) + cells[y0 * CELLS + x1] * fx) * (1 - fy) + (cells[y1 * CELLS + x0] * (1 - fx) + cells[y1 * CELLS + x1] * fx) * fy
}

export function* hairMask(name: FolkName, map: Pixels, mask: Pixels, size: number): Generator<void, Uint8Array> {
  const plan = PLANS[name]
  const out = new Uint8Array(size * size * 4)
  const weight = plan ? yield* weigh(map, size, plan) : new Float32Array(size * size)
  yield
  const cells = shades(map, size, weight)
  yield
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = y * size + x, i = o * 4
    out[i] = mask[i]
    out[i + 1] = mask[i + 1]
    out[i + 2] = weight[o] * 255
    out[i + 3] = Math.sqrt(sample(cells, (x + 0.5) / size, (y + 0.5) / size)) * 255
  }
  return out
}
